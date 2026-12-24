"""Faz 263 — araç pencereleri küçük telefonda yana taşmıyor ve baştan açılıyor."""
import json
import os
import re
import subprocess
import sys
from pathlib import Path

import pytest

KOK = Path(__file__).resolve().parents[1]

_CANLI = r'''
import sys, os, json
sys.path[:0] = [os.environ["ITUCAP_SRC"], os.environ["ITUCAP_TOOLS"]]
import vitrin
adres, h = vitrin.ac()
from playwright.sync_api import sync_playwright
OLC = """async () => { DATA.canRefresh = false; const out = [];
  const P = [...ARACLAR.map(a => [a.ad, a.ac]), ["ders", () => courseDialog(picks()[0].cand.course)],
    ["ekle", () => addDialog(M().candidates.find(c => !sel.some(x => x.course === c.course)).course)],
    ["saat", () => slotDialog(1, 480)], ["program", () => programDialog()], ["tercih", () => tercihDialog()],
    ["isaretle", () => checklistDialog()]];
  for(const [ad, ac] of P){
    try{ ac(); }catch(e){ continue; }
    await new Promise(r => setTimeout(r, 120));
    const d = document.querySelector("dialog[open]");
    if(!d) continue;
    const kaydi = Math.round(d.scrollTop);
    d.querySelectorAll("details").forEach(x => { x.open = true; });
    out.push([ad, d.scrollWidth - d.clientWidth, kaydi]);
    d.close();
  }
  return out; }"""
with sync_playwright() as p:
    b = p.chromium.launch(); hata = []
    c = b.new_context(viewport={"width": 360, "height": 760}, is_mobile=True, has_touch=True, timezone_id="Europe/Istanbul")
    pg = c.new_page(); pg.on("pageerror", lambda e: hata.append(str(e)))
    pg.goto(adres, wait_until="networkidle"); pg.wait_for_timeout(400)
    print("TR:" + json.dumps(pg.evaluate(OLC), ensure_ascii=False))
    pg.evaluate("document.querySelector('#dilBtn').click()"); pg.wait_for_timeout(300)
    print("EN:" + json.dumps(pg.evaluate(OLC), ensure_ascii=False))
    pg.evaluate("crnDialog()"); pg.wait_for_timeout(200)
    print("SATIR:" + json.dumps(pg.evaluate("""() => [...document.querySelectorAll('.kgsol')].map(e =>
        [...e.querySelectorAll('b')].every(x => x.getClientRects().length === 1))""")))
    pg.evaluate("document.querySelector('dialog[open]').close()")
    pg.clock.set_fixed_time("2026-12-24T22:30:00Z"); pg.evaluate("danismanDialog()"); pg.wait_for_timeout(200)
    print("OZET:" + json.dumps(pg.locator("#detail .dozet .meta").first.inner_text()))
    print("HATA:" + json.dumps(hata)); b.close()
h.shutdown()
'''


def test_CANLI_pencereler_360px():
    pytest.importorskip("playwright")
    r = subprocess.run([sys.executable, "-c", _CANLI], capture_output=True, text=True, timeout=300,
                       env={**os.environ, "ITUCAP_SRC": str(KOK / "src"), "ITUCAP_TOOLS": str(KOK / "tools")})
    if "Executable doesn't exist" in r.stderr or "BrowserType.launch" in r.stderr:
        pytest.skip("tarayıcı başlatılamadı")
    assert r.returncode == 0, r.stderr[-2000:]
    c = {k: json.loads(v) for k, v in (s.split(":", 1) for s in r.stdout.splitlines() if re.match(r"[A-Z]+:", s))}
    assert c["HATA"] == []
    for dil in ("TR", "EN"):
        assert len(c[dil]) > 25, "bütün pencereler gezilmeli"
        assert [x for x in c[dil] if x[1] > 1] == [], f"{dil}: yana taşıyor"
        # Dilekçe aracı kendi bölümüne kaydırıyor; öbürleri baştan açılmalı.
        assert [x for x in c[dil] if x[2] > 40 and x[0] != "Dilekçe taslağı üretici"] == [], dil
    assert "25.12.2026 01:30" in c["OZET"], "özetin saati cihazın saati (UTC değil)"
    assert c["SATIR"] and all(c["SATIR"]), "CRN ve ders kodu bölünmemeli"
