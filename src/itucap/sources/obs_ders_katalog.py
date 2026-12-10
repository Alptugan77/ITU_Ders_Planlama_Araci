"""FAZ 196 — OBS Ders Katalog Formu: yalnız ÇEKME.

    GET /public/DersKatalog/DersKatalogBilgiBransDersKodu?bransKodu=BLG&dersNo=223

Ayrıştırma ve saklama `itucap.ders_katalog`ta (tarayıcıya giden motorun
parçası; bkz. `sources/obs_notdagilimi.py` başındaki not).
"""
from __future__ import annotations

from .. import config
from ..ders_katalog import Bulunamadi, istek_parametreleri, parse  # noqa: F401

ENDPOINT = f"{config.OBS}/public/DersKatalog/DersKatalogBilgiBransDersKodu"


def adres(kod: str) -> str:
    p = istek_parametreleri(kod)
    return f"{ENDPOINT}?bransKodu={p['bransKodu']}&dersNo={p['dersNo']}"


def fetch(client, kod: str) -> dict:
    """Tek ders. `Bulunamadi` fırlatabilir. `client` bir `http.ObsClient`."""
    return parse(client.get(ENDPOINT, istek_parametreleri(kod)), kod)
