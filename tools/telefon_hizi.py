"""Faz 220 — telefonda hız bütçesi (PR'larda).

Kurulmuş statik siteyi (``tools/site_kur.py`` çıktısı) yerelde sunar ve
Chromium'da 390 px telefon görünümü + **4x yavaş işlemci** altında Faz 185'in
ölçtüğü üç adımı, sayfanın ne zaman göründüğünü ve en uzun donmayı ölçer:

* ``ilkEkran``, ``ikinciEkran`` — sayfa görünene kadar (``[itucap] ekran``;
  Faz 251'den eski sitede sayfa ancak motor hazır olunca görünüyor).
* ``ilk``     — ilk ziyaret: sayfa açılışından ``[itucap] hazır`` satırına.
* ``anadal``  — sayfa görünür görünmez bölüm kaydedilirse (``/api/programs``)
  açılıştan yeni ekranın çizilmesine kadar geçen süre. Faz 251'e kadar yalnız
  kaydın kendisiydi; artık istek motoru beklerken de verilebiliyor.
* ``ikinci``  — kayıtlı veriyle yeniden açılış (IndexedDB'den geri yükleme).
* ``notlu``   — planı Türkçe kodlu bir bölümde (``NOTLU_ANADAL``) dört yarıyılın
  notlarını kaydetmek (``/api/transcript``) + ekranın çizilmesi. ★ Faz 324:
  yukarıdaki adımların hepsi NOTSUZ öğrenciyle koşuyordu; notu olanda bir
  tıklamayı 1 saniyeden 30 saniyeye çıkaran bir hata bütçeden geçmişti.
* ``donma``   — bütün tur boyunca sayfanın yanıt vermediği en uzun süre.

★ Faz 250 — yavaşlatma artık SÜRECİN TAMAMINA: CDP'nin
``setCPUThrottlingRate``ı yalnız sayfanın ana iş parçacığını yavaşlatıyor;
motor Web Worker'a taşınınca tam hızda koşar ve ölçüm "4 kat hızlandık" derdi.
``Yavaslatici`` çizim sürecini (bütün iş parçacıklarıyla) SIGSTOP/SIGCONT ile
zamanın yalnız dörtte birinde çalıştırıyor. Ölçülen: aynı iş 3,9–4,1 kat
sürüyor, Worker'da da sayfada da.

Ağ süresi dahil değil (dosyalar aynı makineden). Koşucular arası fark büyük
olduğu için mutlak sayı değil, AYNI koşucuda taban (main) ile PR'ın farkı
anlamlı: ``olc`` iki siteyi sırayla, dönüşümlü ölçer; her adımın en iyisi
(en küçüğü) alınır.

    python tools/telefon_hizi.py olc --taban ../taban/site --pr site --cikti hiz.json
    python tools/telefon_hizi.py rapor hiz.json --ozet "$GITHUB_STEP_SUMMARY"

``rapor`` bütçeyi aşan adım varsa 1 ile çıkar: PR'daki en iyi süre tabanın
``ORAN`` katından VE ``PAY_MS`` fazlasından büyükse (ikisi birden; küçük
adımlarda yüzde, büyüklerde mutlak gürültü elensin).
"""
from __future__ import annotations

import argparse
import functools
import http.server
import json
import os
import re
import signal
import sys
import threading
import time
from pathlib import Path

ADIMLAR = ("ilkEkran", "ilk", "anadal", "ikinciEkran", "ikinci", "notlu", "donma")
ADLAR = {"ilkEkran": "İlk açılış, sayfa görünüyor", "ilk": "İlk açılış",
         "anadal": "Açılıştan bölüm kaydına", "ikinciEkran": "Kayıtlı veriyle açılış, sayfa görünüyor",
         "ikinci": "Kayıtlı veriyle açılış", "notlu": "Dört yarıyılın notlarını kaydetme",
         "donma": "En uzun donma"}
ORAN = 1.30          # en fazla %30 yavaş
PAY_MS = 2000        # ve en fazla 2 sn
YAVASLATMA = 4
ANADAL = "HTAE"      # Faz 185 senaryosu; katalogda yoksa ilk lisans programı
NOTLU_ANADAL = "BLG" # planı Türkçe, şubeleri çoğunlukla İngilizce (Faz 320)
HAZIR = re.compile(r"\[itucap\] hazır ([\d.]+)s")


class _Sessiz(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a):          # noqa: D401 — günlük gürültüsü yok
        pass


def sun(dizin: Path) -> tuple[str, http.server.ThreadingHTTPServer]:
    h = http.server.ThreadingHTTPServer(
        ("127.0.0.1", 0), functools.partial(_Sessiz, directory=str(dizin)))
    threading.Thread(target=h.serve_forever, daemon=True).start()
    return f"http://127.0.0.1:{h.server_address[1]}/", h


class Yavaslatici:
    """Çizim süreçlerini zamanın ``1/oran``ında çalıştırır (20 ms'lik dilimler)."""
    DILIM = 0.020

    def __init__(self, tarayici, oran: float) -> None:
        self.oran, self._dur = oran, threading.Event()
        self._cdp = tarayici.new_browser_cdp_session()
        self.pidler: list[int] = []
        self.yenile()
        self._is = threading.Thread(target=self._don, daemon=True)

    def yenile(self) -> None:
        """Yeni sekme = yeni süreç: süreç listesini tazele."""
        self.pidler = [s["id"] for s in self._cdp.send("SystemInfo.getProcessInfo")["processInfo"]
                       if s["type"] == "renderer"]

    def _yolla(self, sinyal: int) -> None:
        for pid in self.pidler:
            try:
                os.kill(pid, sinyal)
            except ProcessLookupError:
                pass

    def _don(self) -> None:
        acik = self.DILIM / self.oran
        while not self._dur.is_set():
            self._yolla(signal.SIGCONT)
            time.sleep(acik)
            self._yolla(signal.SIGSTOP)
            time.sleep(self.DILIM - acik)
        self._yolla(signal.SIGCONT)

    def __enter__(self) -> Yavaslatici:
        if self.oran > 1:
            self._is.start()
        return self

    def __exit__(self, *a) -> None:
        self._dur.set()
        if self._is.is_alive():
            self._is.join()


# Bölümü değiştirip planın ilk dört yarıyılının dersleri geçilmiş yazılıyor.
# Süre yalnız not kaydının: bölüm değişikliğini ``anadal`` zaten ölçüyor.
NOTLU_JS = """async (tercih) => {
  const kodlar = [...new Set((SETUP.programs || []).filter(p => p.plan_type === 'lisans').map(p => p.code))];
  const kod = kodlar.includes(tercih) ? tercih : kodlar.sort()[0];
  applyState(await api('/api/programs', {anadalProgram: kod, secondKind: 'yok',
                                         secondPrograms: {}, programCodes: []}));
  const items = (SETUP.checklist[0]?.terms || []).filter(t => t.term >= 1 && t.term <= 4)
    .flatMap(t => t.slots).filter(s => s.required).map(s => ({course: s.options[0].course, grade: 'BB'}));
  const bas = performance.now();
  applyState(await api('/api/transcript', {items, replace: true}));
  await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
  return [performance.now() - bas, items.length]; }"""


def _hazir_bekle(pg, kayitlar: list[str], once: int, sure_ms: int = 240_000) -> dict:
    """``[itucap] hazır`` satırını bekler; satırdaki aşama sürelerini döner."""
    pg.wait_for_function("() => window.__hazirSay > " + str(once), timeout=sure_ms)
    satir = [k for k in kayitlar if HAZIR.search(k)][-1]
    m = re.search(r"(\{.*\})\s*$", satir)
    return json.loads(m.group(1)) if m else {}


def _adimlar(yeni_sekme, adres: str, kayitlar: list[str], out: dict) -> None:
    donmalar: list[float] = []
    pg = yeni_sekme()

    def donma_al() -> None:
        donmalar.append(pg.evaluate("() => Math.max(0, ...window.__uzun)"))

    pg.goto(adres, wait_until="commit")
    pg.wait_for_function("() => window.__ekran > 0", timeout=240_000)
    out["anadal"] = round(pg.evaluate("""async (tercih) => {
      const kodlar = [...new Set((SETUP.programs || []).filter(p => p.plan_type === 'lisans').map(p => p.code))];
      const kod = kodlar.includes(tercih) ? tercih : kodlar.sort()[0];
      applyState(await api('/api/programs', {anadalProgram: kod, secondKind: 'yok',
                                             secondPrograms: {}, programCodes: []}));
      await new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
      return performance.now(); }""", ANADAL))
    _hazir_bekle(pg, kayitlar, 0)
    out["ilkEkran"], out["ilk"] = pg.evaluate("() => [window.__ekran, window.__hazir].map(Math.round)")
    pg.wait_for_timeout(1500)          # IndexedDB'ye yazılsın (app.js kaydı erteliyor)
    donma_al()

    # ⚠️ Yeni SEKME, yenileme değil: aynı sekme yenilenince tarayıcı derlenmiş
    # Python'u süreçte tutuyor ve açılış olduğundan hızlı görünüyor (Faz 250'de
    # ölçüldü). Öğrenci siteyi ertesi gün yeni bir süreçte açıyor.
    pg.close()
    pg = yeni_sekme()
    pg.goto(adres, wait_until="commit")
    asama = _hazir_bekle(pg, kayitlar, 0)
    out["ikinciEkran"], out["ikinci"] = pg.evaluate(
        "() => [window.__ekran, window.__hazir].map(Math.round)")
    sure, out["notluDers"] = pg.evaluate(NOTLU_JS, NOTLU_ANADAL)
    out["notlu"] = round(sure)
    donma_al()
    out["donma"] = round(max(donmalar))
    out["asamalar"] = asama
    out["geriYuklendi"] = any("kayıtlı veri geri yüklendi" in k for k in kayitlar if HAZIR.search(k))


def bir_tur(adres: str, yavaslatma: int = YAVASLATMA) -> dict:
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch()
        c = b.new_context(viewport={"width": 390, "height": 844}, is_mobile=True,
                          has_touch=True, device_scale_factor=1, service_workers="block")
        c.add_init_script("""(() => { window.__hazirSay = 0; const o = console.log;
          console.log = function(...a){ if(String(a[0]).startsWith('[itucap] ')) window.__ekran = window.__ekran || performance.now();
            if(String(a[0]).startsWith('[itucap] hazır')) { window.__hazirSay++; window.__hazir = performance.now(); }
            return o.apply(this, a); };
          window.__uzun = [];
          new PerformanceObserver(l => l.getEntries().forEach(e => window.__uzun.push(e.duration)))
            .observe({type: "longtask", buffered: true}); })();""")
        # Yalnız yerel site: dış istekler (ör. ziyaret sayacı) ölçüme girmesin.
        c.route(re.compile(r"^(?!http://127\.0\.0\.1)"), lambda r: r.abort())
        kayitlar: list[str] = []
        hatalar: list[str] = []
        out: dict = {}
        with Yavaslatici(b, yavaslatma) as yavas:
            def yeni_sekme():
                pg = c.new_page()
                pg.on("console", lambda m: kayitlar.append(m.text))
                pg.on("pageerror", lambda e: hatalar.append(str(e)))
                yavas.yenile()
                return pg
            _adimlar(yeni_sekme, adres, kayitlar, out)
        out["hatalar"] = hatalar[:5]
        b.close()
    return out


def olc(siteler: dict[str, Path], tekrar: int) -> dict:
    sonuc: dict = {ad: [] for ad in siteler}
    sunucular = {ad: sun(d) for ad, d in siteler.items()}
    try:
        for i in range(tekrar):
            for ad, (adres, _) in sunucular.items():
                r = bir_tur(adres)
                print(f"{ad} #{i + 1}: " + json.dumps(r, ensure_ascii=False), flush=True)
                sonuc[ad].append(r)
    finally:
        for _, h in sunucular.values():
            h.shutdown()
    return sonuc


def en_iyi(turlar: list[dict]) -> dict:
    return {a: min(t[a] for t in turlar) for a in ADIMLAR}


def degerlendir(sonuc: dict) -> list[dict]:
    satirlar = []
    pr = en_iyi(sonuc["pr"])
    taban = en_iyi(sonuc["taban"]) if sonuc.get("taban") else None
    for a in ADIMLAR:
        s = {"adim": a, "pr": pr[a], "taban": taban[a] if taban else None, "asti": False}
        if taban:
            s["asti"] = pr[a] > taban[a] * ORAN and pr[a] - taban[a] > PAY_MS
        satirlar.append(s)
    return satirlar


def rapor_metni(sonuc: dict, satirlar: list[dict]) -> str:
    sn = lambda ms: f"{ms / 1000:.1f} sn"                     # noqa: E731
    out = [f"## Telefonda hız (390 px, {YAVASLATMA}x yavaş işlemci)", "",
           "| Adım | main | Bu PR | Fark |", "|---|---:|---:|---:|"]
    for s in satirlar:
        if s["taban"] is None:
            out.append(f"| {ADLAR[s['adim']]} | – | {sn(s['pr'])} | |")
            continue
        fark = s["pr"] - s["taban"]
        isaret = " ⚠️ bütçe aşıldı" if s["asti"] else ""
        out.append(f"| {ADLAR[s['adim']]} | {sn(s['taban'])} | {sn(s['pr'])} | "
                   f"{'+' if fark >= 0 else '−'}{abs(fark) / 1000:.1f} sn "
                   f"({fark / s['taban'] * 100:+.0f}%){isaret} |")
    out += ["", f"Her adımın {len(sonuc['pr'])} ölçümünden en iyisi. Bütçe: PR, main'den hem "
            f"%{round((ORAN - 1) * 100)} hem {PAY_MS / 1000:.0f} sn'den fazla yavaşsa iş kırmızı olur. "
            "Ağ süresi dahil değil."]
    hata = sorted({h for t in sonuc["pr"] for h in t.get("hatalar", [])})
    if hata:
        out += ["", "**Sayfa hataları (PR):** " + " · ".join(hata)[:600]]
    son = sonuc["pr"][-1].get("asamalar")
    if son:
        out += ["", "Kayıtlı veriyle açılışın aşamaları (ms, son ölçüm): `" + json.dumps(son) + "`"]
    return "\n".join(out) + "\n"


def main(argv: list[str] | None = None) -> int:
    ap = argparse.ArgumentParser(description=__doc__.splitlines()[0])
    alt = ap.add_subparsers(dest="komut", required=True)
    o = alt.add_parser("olc")
    o.add_argument("--pr", type=Path, required=True)
    o.add_argument("--taban", type=Path)
    o.add_argument("--tekrar", type=int, default=3)
    o.add_argument("--cikti", type=Path, required=True)
    r = alt.add_parser("rapor")
    r.add_argument("girdi", type=Path)
    r.add_argument("--ozet", type=Path)
    a = ap.parse_args(argv)
    if a.komut == "olc":
        siteler = {"pr": a.pr}
        if a.taban:
            siteler = {"taban": a.taban, "pr": a.pr}
        a.cikti.write_text(json.dumps(olc(siteler, a.tekrar), ensure_ascii=False, indent=1),
                           encoding="utf-8")
        return 0
    sonuc = json.loads(a.girdi.read_text(encoding="utf-8"))
    satirlar = degerlendir(sonuc)
    metin = rapor_metni(sonuc, satirlar)
    print(metin)
    if a.ozet:
        with open(a.ozet, "a", encoding="utf-8") as f:
            f.write(metin)
    asan = [s for s in satirlar if s["asti"]]
    for s in asan:
        print(f"::error::{ADLAR[s['adim']]}: {s['taban']} ms → {s['pr']} ms (bütçe aşıldı)")
    return 1 if asan else 0


if __name__ == "__main__":
    sys.exit(main())
