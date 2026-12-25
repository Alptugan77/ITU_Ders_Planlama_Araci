/* itucap — MOTOR (Faz 250): Python burada, EKRANIN DIŞINDA çalışıyor.
 *
 * ★★ Neden ayrı dosya: Pyodide bugüne kadar sayfanın ana iş parçacığında
 * çalışıyordu. Telefonda açılışın ~11 saniyesi ve her "hesapla" isteği
 * sayfayı DONDURUYORDU: kaydırma yok, düğme basılmıyor, tarayıcı "sayfa yanıt
 * vermiyor" diyebiliyor. Aynı kod artık bir Web Worker'da (arka planda)
 * koşuyor; sayfa yalnız sonucu alıyor.
 *
 * Aynı dosya iki yerde çalışabiliyor:
 *   · Worker olarak (olağan yol): dosyanın sonundaki mesaj döngüsü.
 *   · Sayfanın içinde (`import("./motor.js")` + `motorKur`): Worker'ı ya da
 *     modül Worker'ı olmayan eski tarayıcı. O zaman davranış Faz 249'daki
 *     gibi: çalışır, ama hesap sürerken ekran donar.
 *
 * ★ GİZLİLİK: burası yalnız sitenin kendi dosyalarını okur (motor, katalog,
 * Pyodide). Kullanıcının verisi sayfadan mesajla gelir, mesajla döner; bu
 * dosya IndexedDB'ye de ağa da kullanıcı verisi yazmaz.
 */

const cdnUrl = (v) => `https://cdn.jsdelivr.net/pyodide/v${v}/full/`;
// Kullanıcının kalıcı dosyaları (app.js'teki listenin aynısı; test karşılaştırıyor).
const KULLANICI_DOSYALARI = [
  "/app/data/user.sqlite3",
  "/app/config/settings.toml",
  "/app/config/denklikler.toml",
];
const kokteki = globalThis;
const asilFetch = kokteki.fetch.bind(kokteki);

const KURULUM_PY = `
import sys, pathlib
sys.path.insert(0, "/app")
from itucap import config
# Sanal dosya sistemine yerleş — paket kökü burada /app.
config.ROOT     = pathlib.Path("/app")
config.DATA_DIR = config.ROOT / "data"
config.ARCHIVE_DIR = config.DATA_DIR / "raw_archive"
config.REF_DB   = config.DATA_DIR / "reference.sqlite3"
config.USER_DB  = config.DATA_DIR / "user.sqlite3"

from itucap import policy as POL, declared, server as SRV
POL.DEFAULT_PATH      = config.ROOT / "config" / "kurallar.toml"
declared.CATALOG_PATH = config.ROOT / "config" / "katalog-duzeltmeleri.toml"
declared.DEFAULT_PATH = config.ROOT / "config" / "denklikler.toml"

def _ayar_yoksa_yaz():
    if not (config.ROOT / "config" / "settings.toml").exists():
        (config.ROOT / "config" / "settings.toml").write_text(
            '[student]\\nanadal_program = ""\\nsecond_kind = "yok"\\n', encoding="utf-8")

_ayar_yoksa_yaz()
_state = SRV.State(label="ben", n_schedules=3)
# Faz 185 — yol haritasının "bu dönem alırsan" / yaz okulu hesabı görünüm
# açılınca (/api/yoletki); her açılışta ve değişiklikte 18 kurulum yapılmıyor.
_state.yol_etkisi_ertele = True

def _kullanici(ac):
    """Faz 266 — kullanıcı dosyaları değişirken bağlantıyı kapat, sonra aç."""
    if ac:
        _ayar_yoksa_yaz()
        _state.kullanici_ac()
    else:
        _state.ucon.close()

def _durum():
    import json
    return json.dumps(_state.snapshot(), ensure_ascii=False)

def _salt_okunur():
    import json
    return json.dumps(sorted(SRV.READ_ONLY_PATHS))

def _ekler():
    """Son tam cevapta duruma ait OLMAYAN alanlar (Faz 251)."""
    import json
    return json.dumps(_state.son_ekler)

def _yedek_ozet(db_yolu, ayar_metni):
    """Yedek dosyasının İÇİNİ doğrula ve özetle — uygulamadan önce (Faz 54)."""
    import json, sqlite3, tomllib
    out = {"ders": None, "anadal": None, "hata": ""}
    try:
        c = sqlite3.connect(db_yolu)
        out["ders"] = c.execute("SELECT COUNT(*) FROM earned_course").fetchone()[0]
        c.close()
    except Exception as exc:
        out["hata"] = f"veritabanı okunamadı ({exc})"
    if ayar_metni:
        try:
            out["anadal"] = tomllib.loads(ayar_metni).get("student", {}).get("anadal_program") or ""
        except Exception as exc:
            out["hata"] = (out["hata"] + " · " if out["hata"] else "") + f"ayar dosyası okunamadı ({exc})"
    return json.dumps(out, ensure_ascii=False)

def _cagir(path, govde):
    """Arayüzün api() çağrısı — HTTP yok, doğrudan State.dispatch.
    Sunucudakiyle AYNI yönlendirme; iki sürüm ayrışamaz."""
    import json
    try:
        r = _state.dispatch(path, json.loads(govde or "{}"))
    except ValueError as exc:
        return json.dumps({"error": str(exc)}, ensure_ascii=False)
    except Exception as exc:
        return json.dumps({"error": f"beklenmedik hata: {exc}"}, ensure_ascii=False)
    if r is None:
        return json.dumps({"error": "böyle bir uç yok: " + path})
    return json.dumps(r, ensure_ascii=False)
`;

/* İsteğin yolu hangi beklenen dosya? Pyodide CDN'den gelirse yolu farklı
   (`/pyodide/v…/full/…`), o yüzden eşleme yolun SONUNA göre. */
function baytAnahtari(beklenen, url){
  let yol;
  try{ yol = new URL(url, kokteki.location.href).pathname; }catch(e){ return null; }
  for(const k of Object.keys(beklenen))
    if(yol === "/" + k || yol.endsWith("/" + k)) return k;
  return null;
}

/* `fetch` sarmalayıcısı: yanıt gövdesini SAYAN bir akışa çeviriyor (Faz 52;
   Faz 250'de indirmeyle birlikte buraya taşındı). Sayılan her parça sayfaya
   `bayt` haberi olarak gidiyor, çubuğu sayfa çiziyor.
   ⚠️ Başlıklar AYNEN korunuyor — `WebAssembly.instantiateStreaming`
   `application/wasm` türünü şart koşuyor; kaybolsaydı Pyodide dosyayı
   İKİNCİ KEZ indirirdi. Yükleme bitince asıl `fetch` geri konuyor.
   ★ Faz 251 — bağlantı koparsa bir kez daha deneniyor; yine olmazsa `dustu`.
   Pyodide kendi dosyası (en büyüğü, 9,6 MB `.wasm`) inmeyince hata VERMİYOR,
   sonsuza kadar bekliyordu: ekranda ne hata ne "Yeniden dene" vardı. */
function sayaciKur(beklenen, haber, dustu){
  const getir = async (girdi, secenek) => {
    try{ return await asilFetch(girdi, secenek); }
    catch(e){
      await new Promise(ok => setTimeout(ok, 1500));
      try{ return await asilFetch(girdi, secenek); }
      catch(e2){ dustu(String((girdi && girdi.url) || girdi), e2); throw e2; }
    }
  };
  kokteki.fetch = async function(girdi, secenek){
    const res = await getir(girdi, secenek);
    /* ⚠️ Pyodide `fetch`e DİZGE değil `URL` NESNESİ veriyor. İlk sürüm
       yalnız dizge ve `Request.url` okuyordu: ölçüldü, 17,3 MB'ın yalnız
       5,2'si sayıldı, `.wasm` (9,6 MB) hiç sayılmadı ve indirme sürerken
       yanlış "takıldı" uyarısı çıktı. `String(URL)` tam adresi veriyor. */
    const url = girdi && typeof girdi === "object" && typeof girdi.url === "string"
      ? girdi.url : String(girdi || "");
    const anahtar = baytAnahtari(beklenen, url);
    if(!anahtar || !res.body || !res.ok ||
       (secenek && (secenek.method || "").toUpperCase() === "HEAD")) return res;
    const okuyucu = res.body.getReader();
    const akis = new ReadableStream({
      async pull(denetim){
        try{
          const {done, value} = await okuyucu.read();
          if(done){ denetim.close(); return; }
          haber({tur: "bayt", ad: anahtar, n: value.byteLength});
          denetim.enqueue(value);
        }catch(e){ dustu(url, e); denetim.error(e); }
      },
      cancel(neden){ return okuyucu.cancel(neden); },
    });
    return new Response(akis, {status: res.status, statusText: res.statusText,
                               headers: res.headers});
  };
  /* `import()` ile gelenler (`pyodide.mjs`, `pyodide.asm.mjs`) akıtılamıyor;
     bitince tamamı sayılıyor. */
  let gozcu = null;
  try{
    gozcu = new PerformanceObserver(liste => {
      for(const g of liste.getEntries()){
        if(g.initiatorType === "fetch") continue;          // akıştan sayıldı
        const k = baytAnahtari(beklenen, g.name);
        if(k) haber({tur: "tamam", ad: k});
      }
    });
    gozcu.observe({type: "resource", buffered: true});
  }catch(e){ /* eski tarayıcı: adım kipi yine çalışır */ }
  return () => {
    kokteki.fetch = asilFetch;
    if(gozcu) gozcu.disconnect();
  };
}

async function dosyaYaz(py, hedef, yol){
  const res = await kokteki.fetch(yol);
  if(!res.ok) throw new Error(`${yol} alınamadı (${res.status})`);
  py.FS.writeFile(hedef, await res.text());
}

/** ★ Faz 268 — dosyanın sürümlü adresi (`?v=<içerik özeti>`): değişmeyen
    dosya yayından sonra yeniden inmiyor (sw.js). */
const adresi = (manifest, yol) => {
  const v = (manifest.ozet || {})[yol];
  return "./" + yol + (v ? "?v=" + v : "");
};

async function katalogBaytlari(manifest, haber){
  const res = await kokteki.fetch(adresi(manifest, manifest.catalog.file));
  /* Faz 60 — katalog cihazdaki kopyadan geldiyse (sw.js işaretliyor) sayfa
     bunu SÖYLEYECEK: eski kontenjanı canlıymış gibi göstermemek için. */
  if(res.headers.get("X-Itucap-Onbellek")) haber({tur: "onbellek"});
  if(!res.ok) throw new Error("katalog alınamadı");
  let buf;
  if(typeof DecompressionStream === "function"){
    buf = await new Response(
      res.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer();
  }else{
    // Eski tarayıcı: sunucu Content-Encoding ile açmış olabilir.
    buf = await res.arrayBuffer();
  }
  return new Uint8Array(buf);
}

/** Motor nesnesi. `haber(olay)`: ilerleme olayları —
    {tur:"asama", ad} · {tur:"bayt", ad, n} · {tur:"tamam", ad} ·
    {tur:"onbellek"} · {tur:"vtYukleniyor"}. */
export function motorKur(haber){
  let py = null, cagirPy = null, yedekPy = null, saltOkunur = new Set();

  const kullaniciDosyalari = () => {
    const out = {};
    for(const yol of KULLANICI_DOSYALARI){
      let veri;
      try{ veri = py.FS.readFile(yol); }
      catch(e){ continue; }                       // dosya henüz yok
      out[yol] = yol.endsWith(".toml") ? new TextDecoder().decode(veri) : veri;
    }
    return out;
  };

  return {
    /** Her şeyi kur. `kullanici`: {yol: metin | bayt}. Durumu HESAPLAMAZ:
        sayfa kayıtlı durumla açıldıysa ona gerek yok (Faz 251). */
    async baslat({manifest, kullanici}){
      let dusur;
      const kopma = new Promise((_, hata) => { dusur = hata; });
      kopma.catch(() => {});
      const sayaciSok = sayaciKur((manifest.yuk && manifest.yuk.dosyalar) || {}, haber,
        (url, e) => dusur(new Error(`${url.split("/").pop()} indirilemedi (${(e && e.message) || e})`)));
      try{
        /* ★ Faz 185 — katalog Pyodide'yle AYNI ANDA iniyor. Eskiden Pyodide
           (~13 MB) bitince başlıyordu: telefonda 4 MB katalog yolun sonuna
           birkaç saniye ekliyordu. Hata burada yutulmuyor; aşağıda
           beklenince ortaya çıkıyor. */
        const katalogSozu = katalogBaytlari(manifest, haber);
        katalogSozu.catch(() => {});        // erken "işlenmemiş ret" uyarısı olmasın

        haber({tur: "asama", ad: "python"});
        const surum = (manifest.pyodide && manifest.pyodide.version) || "";
        // Pakete alınmış kopya asıl yol: CDN'e istek atmıyoruz (gizlilik) ve
        // CDN engellense de site çalışıyor. CDN yalnız son çare.
        let indexURL = new URL("./pyodide/", kokteki.location.href).href;
        try{
          if(!(await asilFetch(indexURL + "pyodide.mjs", {method: "HEAD"})).ok)
            indexURL = cdnUrl(surum);
        }catch(e){ indexURL = cdnUrl(surum); }
        let yukle;
        try{ yukle = (await import(indexURL + "pyodide.mjs")).loadPyodide; }
        catch(e){ throw new Error("Pyodide yüklenemedi: " + indexURL + "pyodide.mjs"); }
        py = await Promise.race([yukle({indexURL}), kopma]);

        /* Motorun her modülü `import sqlite3` ile ayakta. Bazı Pyodide
           sürümlerinde sqlite3 stdlib'den ayrılmış ve ayrı yükleniyor;
           bazılarında vendor edilmiş. İkisini de karşılayalım — ve olmuyorsa
           anlaşılır bir hata verelim, ham bir ModuleNotFoundError değil. */
        try{
          py.runPython("import sqlite3");
        }catch(e){
          haber({tur: "vtYukleniyor"});
          try{
            await py.loadPackage("sqlite3");
            py.runPython("import sqlite3");
          }catch(e2){
            throw new Error(
              `Bu Pyodide sürümünde (${surum || "?"}) sqlite3 yok ve yüklenemedi. ` +
              `Site sqlite3 içeren bir sürümle kurulmalı ` +
              `(tools/site_kur.py → PYODIDE_VERSION).`);
          }
        }

        haber({tur: "asama", ad: "motor"});
        for(const d of ["/app/itucap", "/app/config", "/app/data"]) py.FS.mkdirTree(d);
        await Promise.all([
          ...manifest.engine.map(f => `itucap/${f}.py`),
          ...manifest.schema.map(f => `itucap/${f}`),
          ...manifest.config.map(f => `config/${f}`),
        ].map(yol => dosyaYaz(py, "/app/" + yol, adresi(manifest, yol))));

        haber({tur: "asama", ad: "katalog"});
        py.FS.writeFile("/app/data/reference.sqlite3", await katalogSozu);

        haber({tur: "asama", ad: "veri"});
        for(const yol of KULLANICI_DOSYALARI){
          const veri = kullanici && kullanici[yol];
          if(veri == null) continue;                // yoksa ilk ziyaret
          py.FS.writeFile(yol, typeof veri === "string" ? veri : new Uint8Array(veri));
        }

        haber({tur: "asama", ad: "hesap"});
        await py.runPythonAsync(KURULUM_PY);
        cagirPy = py.globals.get("_cagir");
        yedekPy = py.globals.get("_yedek_ozet");
        try{ saltOkunur = new Set(JSON.parse(py.globals.get("_salt_okunur")())); }
        catch(e){ /* sahte Pyodide testi */ }
        return {dosyalar: kullaniciDosyalari(),    // ilk kurulum da saklansın
                saltOkunur: [...saltOkunur]};
      }finally{
        sayaciSok();                         // sarmalayıcı yalnız yükleme için
      }
    },
    /** Kullanıcı dosyalarını değiştir (başka sekme yazmış): bağlantı kapanıp
        yeni dosyayla açılıyor. Dosya listede yoksa siliniyor (Faz 266). */
    yukle({kullanici}){
      const kapatAc = py.globals.get("_kullanici");
      kapatAc(false);
      for(const yol of KULLANICI_DOSYALARI){
        const veri = kullanici && kullanici[yol];
        for(const ek of yol.endsWith(".sqlite3") ? ["-wal", "-shm", "-journal", ""] : [""])
          try{ py.FS.unlink(yol + ek); }catch(e){ /* dosya yok */ }
        if(veri != null) py.FS.writeFile(yol, typeof veri === "string" ? veri : new Uint8Array(veri));
      }
      kapatAc(true);
    },
    /** Bütün durumu baştan hesapla (JSON metni). */
    durum(){
      const t = performance.now();
      const ham = py.globals.get("_durum")();
      return {ham, ms: Math.round(performance.now() - t)};              // Faz 185
    },
    /** Arayüzün api() çağrısı. Salt-okunur uçlarda (arama, önizleme, yol
        haritası) kullanıcı dosyaları dönmüyor: kaydedecek bir şey yok.
        `ekler`: cevap içinde duruma ait olmayan alanlar (Faz 251). */
    cagir({yol, govde}){
      const ham = cagirPy(yol, govde);
      if(saltOkunur.has(yol)) return {ham, dosyalar: null, ekler: []};
      let ekler = [];
      try{ ekler = JSON.parse(py.globals.get("_ekler")()); }catch(e){ /* sahte Pyodide */ }
      return {ham, dosyalar: kullaniciDosyalari(), ekler};
    },
    /** Yedekteki veritabanının içini, uygulamadan önce doğrula ve özetle. */
    yedekOzet({bayt, ayar}){
      py.FS.writeFile("/tmp/yedek-kontrol.sqlite3", bayt);
      return yedekPy("/tmp/yedek-kontrol.sqlite3", ayar || "");
    },
  };
}

/* ---------------------------------------------------------- Worker döngüsü
   Sayfa {no, is, veri} gönderiyor; cevap {no, sonuc} ya da {no, hata}.
   İlerleme olayları {haber}. İlk haber "burada": app.js bunu görmeden
   Worker'ı çalışıyor saymıyor (görmezse aynı motoru sayfada kuruyor). */
if(typeof WorkerGlobalScope !== "undefined" && kokteki instanceof WorkerGlobalScope){
  const motor = motorKur(olay => kokteki.postMessage({haber: olay}));
  kokteki.onmessage = async (e) => {
    const {no, is, veri} = e.data || {};
    try{
      kokteki.postMessage({no, sonuc: await motor[is](veri)});
    }catch(err){
      kokteki.postMessage({no, hata: String((err && err.message) || err)});
    }
  };
  kokteki.postMessage({haber: {tur: "burada"}});
}
