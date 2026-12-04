#!/usr/bin/env python3
"""
Erzeugt public/data/bls-foods.json aus dem Bundeslebensmittelschlüssel (BLS) 4.0.

Quelle und Lizenz: Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS),
Version 4.0 – Deutsche Nährstoffdatenbank. Karlsruhe. DOI: 10.25826/Data20251217-134202-0
Lizenz: CC BY 4.0 (https://creativecommons.org/licenses/by/4.0/deed.de)

Aufruf (braucht Python 3 und openpyxl):
  curl -L -o /tmp/bls.zip https://blsdb.de/assets/uploads/BLS_4_0_2025_DE.zip
  unzip -o /tmp/bls.zip -d /tmp/bls
  python3 scripts/build-foods.py /tmp/bls/BLS_4_0_2025_DE/BLS_4_0_Daten_2025_DE.xlsx

Ausgabe: Liste von [Code, Name, englischer Name, kcal, Protein, Kohlenhydrate,
Fett, Ballaststoffe, Zucker, Salz] je 100 g. Ohne Energiewert wird ein Eintrag
ausgelassen; einzelne fehlende Nährstoffe (im BLS ohne Messwert) werden 0.
"""
import json
import sys
from pathlib import Path

import openpyxl

FIELDS = ["ENERCC", "PROT625", "CHO", "FAT", "FIBT", "SUGAR", "NACL"]


def num(v):
    return v if isinstance(v, (int, float)) else None


def main(src: str) -> None:
    wb = openpyxl.load_workbook(src, read_only=True)
    ws = wb.worksheets[0]
    rows = ws.iter_rows(values_only=True)
    header = next(rows)
    # Wertspalten erkennt man an der Einheit in eckigen Klammern
    col = {h.split(" ")[0]: i for i, h in enumerate(header) if h and "[" in h}
    out = []
    skipped = 0
    for r in rows:
        code, name, en = r[0], r[1], r[2]
        if not code or not name:
            continue
        vals = [num(r[col[f]]) for f in FIELDS]
        if vals[0] is None:
            skipped += 1
            continue
        kcal, prot, cho, fat, fib, sug, salt = (v if v is not None else 0 for v in vals)
        out.append([
            code,
            " ".join(str(name).split()),
            " ".join(str(en or "").split()),
            round(kcal),
            round(prot, 1),
            round(cho, 1),
            round(fat, 1),
            round(fib, 1),
            round(sug, 1),
            round(salt, 2),
        ])
    out.sort(key=lambda x: x[0])
    dest = Path(__file__).resolve().parent.parent / "public" / "data" / "bls-foods.json"
    dest.parent.mkdir(parents=True, exist_ok=True)
    dest.write_text(json.dumps({
        "source": "Max Rubner-Institut (2025): Bundeslebensmittelschlüssel (BLS), Version 4.0 – Deutsche Nährstoffdatenbank. Karlsruhe. DOI: 10.25826/Data20251217-134202-0",
        "license": "CC BY 4.0",
        "fields": ["code", "name", "en", "kcal", "proteinG", "carbsG", "fatG", "fiberG", "sugarG", "saltG"],
        "foods": out,
    }, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"{len(out)} Lebensmittel geschrieben, {skipped} ohne Energiewert übersprungen → {dest}")


if __name__ == "__main__":
    main(sys.argv[1])
