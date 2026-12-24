"""★ Faz 258 — öğrencinin sınıfı ve kayıt saatinin sınıfı."""
from __future__ import annotations

import sqlite3

from . import policy as POL
from . import rules as R
from .yolharitasi import ortak_program


def ogrenci_sinifi(con: sqlite3.Connection, notlu, settings, donem: int,
                   plan_kredisi: float | None) -> dict | None:
    """Sınıf MADDE 15/1'den (anadal planında tamamlanan kredi). Kayıt takvimi
    sınıfa göre, iki istisnayla: ÇAP ve UOLP öğrencisi 4. sınıf saatinde
    kaydoluyor (ÖİDB 2026-2027 Güz lisans ders kayıt takvimi ve genel
    duyurular, madde 10). UOLP planında yalnız İTÜ'deki yarıyıllar var;
    krediden sınıf çıkmaz, beyan edilen yarıyıl kullanılıyor."""
    uolp = ortak_program(con, settings.anadal_program)
    bos = {"no": None, "kredi": None, "esik": [], "sonraki": None, "dayanak": "", "source": ""}
    if uolp:
        s = {**bos, "no": POL.sinif(donem), "dayanak": "yariyil"} if donem else None
    else:
        s = POL.sinif_durumu(plan_kredisi if notlu else None, donem)
    neden = ("uolp" if uolp else "cap" if settings.cap_program
             and "cap" in settings.second_kinds else "")
    return {**(s or bos), "kayitNeden": neden} if s or neden else None


def sinif_no(con, ucon, notlu, gecen, settings, donem, plan_id) -> int | None:
    """Raporu kurmadan yalnız numara (`not_sonrasi.durum` için)."""
    kredi = (R.plan_progress(con, plan_id, gecen, R.load_equivalences(con, ucon=ucon))
             ["credits_done"] if plan_id and notlu else None)
    return (ogrenci_sinifi(con, notlu, settings, donem, kredi) or {}).get("no")
