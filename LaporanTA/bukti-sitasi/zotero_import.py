# -*- coding: utf-8 -*-
"""Mengganti isi koleksi Zotero "FUSE - Bab I" dengan 10 jurnal nasional Indonesia.

Sumber data: referensi-fuse.ris (hasil build_docs.py).
Prasyarat: Zotero tertutup.
"""
import os
import random
import re
import sqlite3
from datetime import datetime, timezone

HERE = os.path.dirname(os.path.abspath(__file__))
RIS = os.path.join(HERE, "referensi-fuse.ris")
DB = os.path.expanduser(r"~\Zotero\zotero.sqlite")
COLLECTION = "FUSE - Bab I"
ALPHABET = "23456789ABCDEFGHIJKLMNPQRSTUVWXYZ"


def parse_ris(path):
    records, cur, key = [], None, None
    with open(path, encoding="utf-8") as f:
        for line in f:
            line = line.rstrip("\r\n")
            if line.startswith("TY  - "):
                cur = {"authors": []}
            elif line.startswith("ER  -"):
                if cur:
                    records.append(cur)
                cur = None
            elif cur is not None and re.match(r"^[A-Z][A-Z0-9]  - ", line):
                tag, value = line[0:2], line[6:].strip()
                if tag == "AU":
                    last, _, first = value.partition(",")
                    cur["authors"].append((first.strip(), last.strip()))
                else:
                    cur[tag] = value
    return records


def new_key(used):
    while True:
        k = "".join(random.choice(ALPHABET) for _ in range(8))
        if k not in used:
            used.add(k)
            return k


def main():
    records = parse_ris(RIS)
    if len(records) != 10:
        raise SystemExit(f"harus 10 record, dapat {len(records)}")

    con = sqlite3.connect(DB)
    q = con.cursor()

    # hapus koleksi lama beserta item di dalamnya (item lain di library tidak disentuh)
    old = q.execute("select collectionID from collections where collectionName = ?", (COLLECTION,)).fetchall()
    for (cid,) in old:
        ids = [r[0] for r in q.execute("select itemID from collectionItems where collectionID = ?", (cid,))]
        q.execute("delete from collectionItems where collectionID = ?", (cid,))
        for item_id in ids:
            q.execute("delete from itemData where itemID = ?", (item_id,))
            q.execute("delete from itemCreators where itemID = ?", (item_id,))
            q.execute("delete from items where itemID = ?", (item_id,))
        q.execute("delete from collections where collectionID = ?", (cid,))
    print("item lama dihapus:", len(old))

    item_types = {r[1]: r[0] for r in q.execute("select itemTypeID, typeName from itemTypes")}
    field_ids = {r[1]: r[0] for r in q.execute("select fieldID, fieldName from fieldsCombined")}
    used = {r[0] for r in q.execute("select key from items")} | {r[0] for r in q.execute("select key from collections")}
    now = datetime.now(timezone.utc).strftime("%Y-%m-%d %H:%M:%S")

    q.execute(
        "insert into collections (collectionName, parentCollectionID, clientDateModified, libraryID, key, version, synced)"
        " values (?, NULL, ?, 1, ?, 0, 0)",
        (COLLECTION, now, new_key(used)),
    )
    cid = q.lastrowid

    def value_id(text):
        q.execute("insert or ignore into itemDataValues (value) values (?)", (text,))
        return q.execute("select valueID from itemDataValues where value = ?", (text,)).fetchone()[0]

    def creator_id(first, last):
        q.execute("insert or ignore into creators (firstName, lastName, fieldMode) values (?, ?, 0)", (first, last))
        return q.execute(
            "select creatorID from creators where firstName = ? and lastName = ? and fieldMode = 0", (first, last)
        ).fetchone()[0]

    for order, rec in enumerate(records):
        pages = rec.get("SP", "")
        if rec.get("EP") and rec.get("EP") != rec.get("SP"):
            pages = f"{rec.get('SP','')}-{rec.get('EP')}"
        fields = {
            "title": rec.get("TI", ""),
            "date": rec.get("PY", ""),
            "publicationTitle": rec.get("JO", ""),
            "volume": rec.get("VL", ""),
            "issue": rec.get("IS", ""),
            "pages": pages,
            "DOI": rec.get("DO", ""),
            "url": rec.get("UR", "") or (f"https://doi.org/{rec['DO']}" if rec.get("DO") else ""),
        }
        q.execute(
            "insert into items (itemTypeID, dateAdded, dateModified, clientDateModified, libraryID, key, version, synced)"
            " values (?, ?, ?, ?, 1, ?, 0, 0)",
            (item_types["journalArticle"], now, now, now, new_key(used)),
        )
        item_id = q.lastrowid
        for name, value in fields.items():
            if not value:
                continue
            if name not in field_ids:
                raise SystemExit(f"field tidak dikenal: {name}")
            q.execute(
                "insert into itemData (itemID, fieldID, valueID) values (?, ?, ?)",
                (item_id, field_ids[name], value_id(value)),
            )
        for i, (first, last) in enumerate(rec["authors"]):
            q.execute(
                "insert into itemCreators (itemID, creatorID, creatorTypeID, orderIndex) values (?, ?, 8, ?)",
                (item_id, creator_id(first, last), i),
            )
        q.execute(
            "insert into collectionItems (collectionID, itemID, orderIndex) values (?, ?, ?)", (cid, item_id, order)
        )

    con.commit()
    total = q.execute("select count(*) from collectionItems where collectionID = ?", (cid,)).fetchone()[0]
    print(f"koleksi '{COLLECTION}' (id {cid}) berisi {total} item")
    # bersihkan nilai/creator yang tidak lagi dipakai
    q.execute("delete from itemDataValues where valueID not in (select valueID from itemData)")
    q.execute("delete from creators where creatorID not in (select creatorID from itemCreators)")
    con.commit()
    con.close()


if __name__ == "__main__":
    main()
