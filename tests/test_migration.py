"""Eski bir veritabanı dosyası yeni şemayla açılabilmeli (sütun ekleme)."""
import re
import sqlite3

from itucap import config, db


def _old_schema() -> str:
    """Mevcut schema.sql'den sonradan eklenen sütunları çıkarıp 'eski' sürümü üretir."""
    sql = (config.PKG_DIR / "schema.sql").read_text(encoding="utf-8")
    for table, column, coltype in db.ADDED_COLUMNS:
        m = re.search(rf"^CREATE TABLE IF NOT EXISTS {table} \(\n.*?^\);", sql, flags=re.MULTILINE | re.DOTALL)
        if not m:
            continue                                 # kullanıcı veritabanının tablosu
        # sütun satırı + varsa devam eden yorum satırları (Faz 303: yalnız o tabloda; sütun
        # sondaysa önceki satırın virgülü de gider)
        govde = re.sub(rf"^\s*{column}\s+{coltype}\b.*\n(?:\s*--.*\n)*", "", m.group(0), flags=re.MULTILINE)
        govde = re.sub(r",(\s*(?:--.*)?\n\);)$", r"\1", govde)
        sql = sql[:m.start()] + govde + sql[m.end():]
    return sql


def test_old_db_gets_new_columns(tmp_path):
    path = tmp_path / "old.sqlite3"
    con = sqlite3.connect(path)
    con.executescript(_old_schema())
    con.execute("INSERT INTO plan(id,program_code,plan_type,title) VALUES (1,'HTAE','lisans','x')")
    con.commit()
    # ön koşul: yeni sütunlar gerçekten yok
    for table, column, _ in db.ADDED_COLUMNS:
        assert column not in {r[1] for r in con.execute(f"PRAGMA table_info({table})")}
    con.close()

    con = db.connect(path, "schema.sql")
    tablolar = {r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    for table, column, _ in db.ADDED_COLUMNS:
        if table in ("saved_pick", "saved_alt"):     # Faz 163: kullanıcı veritabanının tabloları
            assert table not in tablolar
            continue
        cols = {r[1] for r in con.execute(f"PRAGMA table_info({table})")}
        assert column in cols, f"{table}.{column} eklenmedi"

    # veri kaybı olmamalı
    assert con.execute("SELECT COUNT(*) FROM plan").fetchone()[0] == 1


def test_migration_is_idempotent(tmp_path):
    path = tmp_path / "fresh.sqlite3"
    db.connect(path, "schema.sql").close()
    con = db.connect(path, "schema.sql")
    assert db._migrate(con) == []
