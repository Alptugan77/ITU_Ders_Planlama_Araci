"""FAZ 150 — OBS Final Sınav Takvimi: yalnız ÇEKME.

    GET /public/FinalTakvimi/FinalTakvimiByDersBransKodu                (branş listesi)
    GET /public/FinalTakvimi/SearchFinalTakvimiByDersBransKodu?DersBransKoduId=3

Ayrıştırma ve saklama `itucap.finaller`de (tarayıcıya giden motorun parçası).
Uç ayrıntısı ve ölçülen tuzaklar: `docs/obs-endpoints.md` §6.
"""
from __future__ import annotations

from .. import config
from ..finaller import FinalExam, NotPublished, parse, parse_branches  # noqa: F401

PAGE = f"{config.OBS}/public/FinalTakvimi/FinalTakvimiByDersBransKodu"
SEARCH = f"{config.OBS}/public/FinalTakvimi/SearchFinalTakvimiByDersBransKodu"


def branches(client) -> list[tuple[str, str]]:
    """[(id, 'BLG'), …]. ⚠️ `client` bir `http.ObsClient` (istek aralığı onda)."""
    return parse_branches(client.get(PAGE))


def fetch(client, branch_id: str) -> list[FinalExam]:
    """Tek branşın bütün şubeleri. `NotPublished` fırlatabilir."""
    return parse(client.get(SEARCH, {"DersBransKoduId": branch_id}))
