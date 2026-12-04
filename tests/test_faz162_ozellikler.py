"""Faz 162 — 5 yeni özellik (#1, #7, #8, #11, #12):

1. (#1) Etkileşimli GNO ve tekrar yükseltme simülatörü (`_yukseltilebilir_notlar`, `senaryoHesapla`, `Δ GNO`, İTÜ bantları)
2. (#7) Haftalık efor ve ders dışı zaman bütçesi (`eforButcesi`)
3. (#8) Kişisel vize/teslim takvimi ve gelişmiş `.ics` aktarımı (`VALARM`, `takvimDialog`, `kisiselTarihler`)
4. (#11) Ders ve görünüm hızlı arama komut paleti (`Ctrl+K` / `⌘K`, `hizliAraDialog`, `paletVerisi`)
5. (#12) Telefon kilit ekranı duvar kâğıdı (`9:19.5`, `bicim: "duvar"`) ve mürekkep dostu A4 yazdırma
"""
from __future__ import annotations

import json
import pathlib
import re
import shutil
import subprocess

from itucap import ceviri
from itucap import db
from itucap import ui as UI

KAYNAK = pathlib.Path(UI.__file__).read_text(encoding="utf-8")


# ------------------------------------------------------------------ #1 GNO ve tekrar simülatörü
def test_YUKSELTILEBILIR_NOTLAR_siralar_ve_aa_haric_tutar(tmp_path):
    con = db.connect(tmp_path / "ref.sqlite3", "schema.sql")
    for kod, kr in [("MAT 103E", 4), ("FIZ 101E", 3), ("BLG 101E", 3), ("TUR 121", 2), ("KIM 101E", 3)]:
        con.execute("INSERT INTO course(code,name,credits,ects) VALUES (?,?,?,?)",
                    (kod, "Ad " + kod, kr, kr + 2))
    con.commit()
    graded = {
        "MAT 103E": "DD",
        "FIZ 101E": "AA",   # AA zaten en yüksek — listede olmamalı
        "BLG 101E": "DC",
        "TUR 121": "BL",    # GPA_EXCLUDED — listede olmamalı
        "KIM 101E": "DD",
    }
    names = {k: "Ad " + k for k in graded}
    sonuc = UI._yukseltilebilir_notlar(con, graded, names)
    kodlar = [x["course"] for x in sonuc]
    # En düşük not (DD) + en yüksek kredi (MAT 103E: 4 kr > KIM 101E: 3 kr), sonra DC (BLG 101E)
    assert kodlar == ["MAT 103E", "KIM 101E", "BLG 101E"]
    assert sonuc[0]["credits"] == 4.0
    assert sonuc[0]["points"] == 4.0  # DD = 1.0 * 4
    con.close()


def test_GNO_TEKRAR_SIMULATORU_node_hesabi_ve_ui():
    for parca in ('id="nsTekrarEkle"', "notSenaryoTekrar", "nsdelta", "nsbantlar",
                  "Akademik yetersizlik sınırı", "Yüksek onur", "tekrar simülasyonu · eski"):
        assert parca in KAYNAK

    if not shutil.which("node"):
        return
    m_harf = re.search(r"const HARF_PUAN = \[.*?\];", KAYNAK, re.S)
    m_taban = re.search(r"function gnoTabani\(C0, P0, secili\)\{.*?\n\}", KAYNAK, re.S)
    m_hesap = re.search(r"function senaryoHesapla\(secili, notlar, ekstraListe\)\{.*?\n\}", KAYNAK, re.S)
    assert m_harf and m_taban and m_hesap
    js = (
        "const DATA = {gpa: {counted: 10, credits: 30, points: 75, retake: {}, secondGpa: []}};\n"
        + m_harf.group(0) + "\n"
        + "const NS_PUAN = Object.fromEntries(HARF_PUAN);\n"
        + m_taban.group(0) + "\n"
        + m_hesap.group(0) + "\n"
        "const secili = [{cand: {course: 'BLG 223E', credits: 3}}];\n"
        "const notlar = {'BLG 223E': 'AA'};\n"
        "// MAT 103E (4 kr, eski DD = 4.0 puan) -> BA (14.0 puan): +10 puan, toplam kredi 33\n"
        "const ekstra = [{course: 'MAT 103E', credits: 4, grade: 'DD', points: 4.0, hedef: 'BA'}];\n"
        "const r1 = senaryoHesapla(secili, notlar);\n"
        "const r2 = senaryoHesapla(secili, notlar, ekstra);\n"
        "console.log(JSON.stringify({gno1: r1.gno, gno2: r2.gno, donem2: r2.donem, toplamT: r2.toplamT}));\n"
    )
    out = json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout)
    # r1: (75 + 12) / (30 + 3) = 87 / 33 = 2.6363...
    assert abs(out["gno1"] - 87 / 33) < 1e-6
    # r2: C = 30 - 4 = 26, P = 75 - 4 = 71; toplamT = 3 + 4 = 7; (71 + 12 + 14) / (26 + 7) = 97 / 33 = 2.9393...
    assert out["toplamT"] == 7
    assert abs(out["gno2"] - 97 / 33) < 1e-6
    assert abs(out["donem2"] - (12 + 14) / 7) < 1e-6


# ------------------------------------------------------------------ #7 Haftalık efor bütçesi
def test_HAFTALIK_EFOR_BUTCESI_node_ve_ui():
    assert "function eforButcesi()" in KAYNAK
    assert 'class="eforbutce"' in KAYNAK
    assert "${eforButcesi()}" in KAYNAK

    if not shutil.which("node"):
        return
    m_efor = re.search(r"function eforButcesi\(\)\{.*?\n\}", KAYNAK, re.S)
    assert m_efor
    js = (
        "const DATA = {busy: [{ok: true, start: 540, end: 1020}]};\n"  # 8 saat meşgul
        "const picks = () => [\n"
        "  {cand: {course: 'A', credits: 4, ects: 6}, sec: {meetings: [{start: 540, end: 720}]}},\n"  # 3 sa
        "  {cand: {course: 'B', credits: 4, ects: 25}, sec: {meetings: [{start: 600, end: 780}]}},\n"  # 3 sa
        "];\n"
        + m_efor.group(0) + "\n"
        "console.log(eforButcesi());\n"
    )
    html = subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout
    # dersSa = 6, akts = 31 -> bireyselSa = 31*1.8 - 6 = 49.8, mesgulSa = 8 -> toplamSa = 63.8 (>55 uyarısı)
    assert "6 sa" in html
    assert "49.8 sa" in html
    assert "8 sa" in html
    assert "63.8 sa/hf" in html
    assert "55 saati aşmaktadır" in html


# ------------------------------------------------------------------ #8 Kişisel tarihler ve .ics
def test_KISISEL_TARIHLER_VE_GELISMIS_ICS_node_ve_ui():
    for parca in ("function takvimDialog()", "function kisiselTarihler()", "BEGIN:VALARM",
                  'id="kisiselTarihForm"', 'id="icsAlarmSec"', 'id="icsSinavAlarm"',
                  'id="icsIndirBtn"'):
        assert parca in KAYNAK

    if not shutil.which("node"):
        return
    m_ham = re.search(r"const icsKacisHam = .*?;\n", KAYNAK, re.S)
    m_kac = re.search(r"const icsKacis = .*?;\n", KAYNAK, re.S)
    m_al = re.search(r"function icsAlarm\(trigger, metin\)\{.*?\n\}", KAYNAK, re.S)
    m_ics = re.search(r"function icsMetni\(\)\{.*?\n\}", KAYNAK, re.S)
    assert m_kac and m_al and m_ics
    js = (
        "const DATA = {term: '209910'};\n"
        "const dilde = s => s;\n"
        "const ICS_HAFTA = 15, ICS_GUN = ['MO','TU','WE','TH','FR'];\n"
        "const KISISEL_TUR = {vize: 'Vize', odev: 'Ödev'};\n"
        "const icsDonemi = () => null;\n"
        "const icsTarih = (g, dk) => '20261005T090000';\n"
        "const yerTakvim = () => 'FEB D101';\n"
        "const finalSatirlari = () => [{p: {cand: {course: 'MAT 103E', name: 'Math'}, sec: {crn: '10001'}}, f: {date: '2027-01-15', start: 540, end: 660, place: 'MED', kind: 'final'}}];\n"
        "const picks = () => [{cand: {course: 'MAT 103E', name: 'Math'}, sec: {crn: '10001', instructor: 'Prof', meetings: [{day: 1, start: 540, end: 660}]}}];\n"
        "const kisiselTarihler = () => [\n"
        "  {id: '1', course: 'MAT 103E', kind: 'vize', title: '1. Vize', date: '2026-11-10', time: '14:30'},\n"
        "  {id: '2', course: 'BLG 101E', kind: 'odev', title: 'Rapor teslim', date: '2026-11-20', time: ''},\n"
        "];\n"
        + (m_ham.group(0) if m_ham else "") + "\n" + m_kac.group(0) + "\n" + m_al.group(0) + "\n" + m_ics.group(0) + "\n"
        "const varsayilan = icsMetni();\n"
        "const alarmli = icsMetni({alarmDk: 15, sinavAlarm: true, finalDahil: true, kisiselDahil: true});\n"
        "console.log(JSON.stringify({v: varsayilan, a: alarmli}));\n"
    )
    out = json.loads(subprocess.run(["node", "-e", js], capture_output=True, text=True, check=True).stdout)
    assert out["v"]["kisiselSay"] == 2
    assert "SUMMARY:Vize (MAT 103E): 1. Vize" in out["v"]["metin"]
    assert "DTSTART:20261110T143000" in out["v"]["metin"]
    assert "DTSTART;VALUE=DATE:20261120" in out["v"]["metin"]
    assert "BEGIN:VALARM" not in out["v"]["metin"]
    assert "BEGIN:VALARM" in out["a"]["metin"]
    assert "TRIGGER:-PT15M" in out["a"]["metin"]
    assert "TRIGGER:-P1D" in out["a"]["metin"]


# ------------------------------------------------------------------ #11 Ctrl+K Hızlı arama paleti
def test_KOMUT_PALETI_ctrl_k_ve_ui():
    for parca in ('id="hizliAraBtn"', "function paletVerisi()", "function hizliAraDialog()",
                  'id="paletAra"', 'id="paletSonuc"', 'e.key.toLowerCase() === "k"'):
        assert parca in KAYNAK


# ------------------------------------------------------------------ #12 Duvar kâğıdı & yazdırma
def test_DUVAR_KAGIDI_9_19_5_ve_murekkep_dostu_baski_ve_ceviri():
    for parca in ('const duvar = opt.bicim === "duvar";', "SAAT_PAY", "1170",
                  "ders-programi-duvar-kagidi.png", "Duvar kâğıdı", "(9:19.5)",
                  'id="resimYazdir"', "Yazdır (A4)", "print-color-adjust:economy"):
        assert parca in KAYNAK

    pak = ceviri.paket()
    for tr_metin in (
        "Geçmişten ders yükseltme simüle et:",
        "Haftalık efor bütçesi",
        "Takvim ve kişisel tarihler",
        "Hızlı arama (Ctrl+K)",
        "Duvar kâğıdı (9:19.5)",
        "Yazdır (A4)",
    ):
        assert tr_metin in pak["tam"], f"ceviri.py eksik: {tr_metin}"
