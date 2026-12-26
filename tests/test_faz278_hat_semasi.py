"""Faz 278 — Kademeler hat şeması: `onsartHatlari` saf bir işlev, burada rastgele
yerleşimlerle deneniyor. Hiçbir hat kart kesmiyor; hepsi yatay ya da dikey."""
import json
import shutil
import subprocess

import pytest

from itucap import ui as UI

JS = UI.uygulama_js()

_DENE = r"""
const yuvarlakYol = n => n;                       // köşe yuvarlama ayrı; burada noktalar
let tohum = 7;
const r = n => { tohum = (tohum * 1103515245 + 12345) % 2147483648; return Math.floor(tohum / 65536) % n; };
const EN = 196, ARA = 28, BOY = 92, sonuc = {deneme: 0, hat: 0, hata: []};
for(let t = 0; t < 400; t++){
  const tek = t % 4 === 3, sutun = tek ? 1 : 2 + r(4), kutu = {}, satir = [];
  let y = 10;
  const kademe = 2 + r(4);
  for(let k = 0; k < kademe; k++){
    const n = 1 + r(tek ? 4 : 7); satir.push([]);
    for(let i = 0; i < n; i++){
      const s = i % sutun; if(i && !s) y += BOY + 24;
      const ad = `${k}.${i}`, l = 168 + s * (EN + ARA);
      kutu[ad] = {l, r: l + EN, t: y, b: y + BOY, x: l + EN / 2}; satir[k].push(ad);
    }
    y += BOY + 48;
  }
  const bag = [];
  for(let k = 1; k < kademe; k++) satir[k].forEach(b => { const n = r(3);
    for(let i = 0; i < n; i++){ const o = satir[r(k)], a = o[r(o.length)];
      if(!bag.some(x => x[0] === a && x[1] === b)) bag.push([a, b]); } });
  const cikti = onsartHatlari(kutu, bag).hatlar;         // Faz 294: {serit, hatlar}
  sonuc.deneme++; sonuc.hat += cikti.length;
  if(cikti.length !== bag.length) sonuc.hata.push([t, "eksik hat"]);
  const yatay = [];
  cikti.forEach(h => { for(let i = 1; i < h.d.length; i++){
    const [x1, y1] = h.d[i - 1], [x2, y2] = h.d[i];
    if(Math.abs(x1 - x2) > .6 && Math.abs(y1 - y2) > .6) sonuc.hata.push([t, h.a, h.b, "çapraz"]);
    if(Math.abs(y1 - y2) <= .6 && Math.abs(x1 - x2) > 3) yatay.push({a: h.a, y: y1, l: Math.min(x1, x2), r: Math.max(x1, x2)});
    for(const [ad, k] of Object.entries(kutu))
      if(Math.max(x1, x2) > k.l + 1 && Math.min(x1, x2) < k.r - 1 && Math.max(y1, y2) > k.t + 1 && Math.min(y1, y2) < k.b - 1)
        sonuc.hata.push([t, h.a, h.b, "kart " + ad]);
  } });
  if(!tek) yatay.forEach((p, i) => yatay.slice(i + 1).forEach(q => {
    if(p.a !== q.a && Math.abs(p.y - q.y) < 1 && p.l < q.r - 1 && q.l < p.r - 1) sonuc.hata.push([t, p.a, q.a, "üst üste"]); }));
}
console.log(JSON.stringify({...sonuc, hataSayi: sonuc.hata.length, hata: sonuc.hata.slice(0, 5)}));
"""


def _node(betik: str) -> dict:
    node = shutil.which("node")
    if not node:
        pytest.skip("node yok")
    r = subprocess.run([node, "-e", betik], capture_output=True, text=True, timeout=60)
    assert r.returncode == 0, r.stderr[-2000:]
    return json.loads(r.stdout)


def _islev(ad: str) -> str:
    i = JS.index(f"function {ad}(")
    return JS[i:JS.index("\n}\n", i) + 3]


def test_HATLAR_dik_ve_kart_kesmiyor():
    o = _node(_islev("onsartHatlari") + _DENE)
    assert o["deneme"] == 400 and o["hat"] > 1500
    assert o["hataSayi"] == 0, o["hata"]


def test_KOSELER_yuvarlak_ve_dik():
    o = _node(_islev("yuvarlakYol") + "console.log(JSON.stringify({d: yuvarlakYol([[0,0],[0,40],[60,40],[60,46]]),"
              " duz: yuvarlakYol([[5,0],[5,20],[5,20],[5,50]])}));")
    # Yarıçap 9; son parça 6px olduğundan orada 3'e iniyor.
    assert o["d"] == "M0 0L0 31Q0 40 9 40L57 40Q60 40 60 43L60 46"
    assert o["duz"].startswith("M5 0") and "NaN" not in o["duz"]
