"""Faz 269 — dört görünümde yazı, altındaki zemine göre okunuyor."""
from __future__ import annotations

import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

from itucap import tasarim as T
from itucap import ui as UI

KOK = Path(__file__).resolve().parents[1]

_CANLI = r'''
import sys, os, json, io
sys.path[:0] = [os.environ["ITUCAP_SRC"], os.environ["ITUCAP_TOOLS"]]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
OLC = """() => {
  const tuval = Object.assign(document.createElement("canvas"), {width: 1, height: 1}).getContext("2d", {willReadFrequently: true});
  const renk = z => { tuval.clearRect(0, 0, 1, 1); for(const c of z){ tuval.fillStyle = c; tuval.fillRect(0, 0, 1, 1); } return [...tuval.getImageData(0, 0, 1, 1).data]; };
  const zemin = e => { const z = []; for(let x = e; x; x = x.parentElement) z.unshift(getComputedStyle(x).backgroundColor); return z; };
  const par = c => { const [r, g, b] = c.map(v => (v /= 255) <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4); return .2126 * r + .7152 * g + .0722 * b; };
  const oran = (e, yazi) => { const z = zemin(e), a = par(renk(z)), b = par(renk([...z, yazi])); return (Math.max(a, b) + .05) / (Math.min(a, b) + .05); };
  const r = {};
  for(const s of [".bgsimdi .bgana", ".bgsimdi .bgalt", ".bgsimdi .bgust"]){ const e = document.querySelector(s); if(e) r[s] = oran(e, getComputedStyle(e).color); }
  const ip = [...document.querySelectorAll("input[placeholder],textarea[placeholder]")];
  r.ipucu = Math.min(...ip.map(e => oran(e, getComputedStyle(e, "::placeholder").color))); r.kutu = ip.length;
  r.saydam = Math.min(...ip.map(e => +getComputedStyle(e, "::placeholder").opacity));
  const u = document.querySelector("#ustMenuBtn"); r.nokta = getComputedStyle(u, "::after").content === "none" ? 0 : oran(u, getComputedStyle(u, "::after").backgroundColor);
  return r; }"""
son = {}
with sync_playwright() as p:
    b = p.chromium.launch(); hata = []
    pg = b.new_page(viewport={"width": 390, "height": 844}, reduced_motion="reduce"); pg.on("pageerror", lambda e: hata.append(str(e)))
    pg.goto(adres, wait_until="networkidle")
    pg.wait_for_function("() => typeof SETUP !== 'undefined' && !!SETUP && _acildi")
    def tur(ad):
        for g in json.loads(os.environ["GORUNUM"]):
            for t in ("light", "dark"):
                pg.evaluate("([g, t]) => { tasarimUygula(g); document.documentElement.dataset.theme = t; gorunumAc('bugunSection', false); }", [g, t])
                son[f"{ad}/{g}/{t}"] = pg.evaluate(OLC)
    tur("boş")
    r = {"bos": pg.evaluate("!!document.querySelector('.bgsimdi.bos')")}
    pg.evaluate("async () => { applyState(await api('/api/picks', {picks: M().schedules[0].picks.map(p => ({course: p.course, crn: p.section.crn}))})); renderBugun(); }")
    r["dolu"] = pg.evaluate("!document.querySelector('.bgsimdi.bos')")
    tur("kayıtlı")
    pg.evaluate("gorunumAc('takvimSection', false)")
    r["izgara"] = pg.evaluate("document.querySelector('.tkizgara').getAttribute('role')")
    r["hata"] = hata; b.close()
h.shutdown()
print(json.dumps({**r, "son": son}))
'''


@pytest.fixture(scope="module")
def r():
    pytest.importorskip("playwright", reason="playwright yok")
    out = subprocess.run([sys.executable, "-c", _CANLI], capture_output=True, text=True, timeout=120,
                         env={**os.environ, "ITUCAP_SRC": str(KOK / "src"), "ITUCAP_TOOLS": str(KOK / "tools"),
                              "GORUNUM": json.dumps(list(T.TASARIMLAR))})
    if out.returncode != 0:
        if "Executable doesn't exist" in out.stderr or "BrowserType.launch" in out.stderr:
            pytest.skip("tarayıcı başlatılamadı")
        pytest.fail(out.stderr[-2500:])
    return json.loads(out.stdout.strip().splitlines()[-1])


def test_YAZI_zeminine_gore_okunuyor(r):
    assert r["hata"] == [] and r["bos"] and r["dolu"]
    assert len(r["son"]) == 2 * 2 * len(T.TASARIMLAR)
    for ad, o in r["son"].items():
        assert o["kutu"] > 3 and o["saydam"] == 1, ad
        for ne in (".bgsimdi .bgana", ".bgsimdi .bgalt", ".bgsimdi .bgust", "ipucu"):
            assert o.get(ne, 9) >= (4.5 if ne != ".bgsimdi .bgana" else 3), f"{ad} {ne}: {o[ne]:.2f}"
        assert o["nokta"] == 0 or o["nokta"] >= 3, f"{ad} yenilik noktası: {o['nokta']:.2f}"
    assert any(o["nokta"] for o in r["son"].values())


def test_TAKVIM_ve_yedek_listesi_ekran_okuyucuda(r):
    assert r["izgara"] == "group"
    k = UI.kaynak()
    assert 'role="grid"' not in k
    assert 'aria-label="Yedek şubeler"' not in k          # Faz 310: yana kayan tablo yok, yedekler satırında
