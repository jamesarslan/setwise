"""Regenerate the optional offline picker from the USDA SR Legacy CSV archive."""
import csv
import hashlib
import io
import json
from pathlib import Path
import sys
import zipfile

archive = Path(sys.argv[1])
expected = "b80817294b8850530aaedf2e515c02593b1824f763a0ff356e5c2081643e6fd0"
if hashlib.sha256(archive.read_bytes()).hexdigest() != expected:
    raise ValueError("Expected the USDA FoodData Central April 2018 SR Legacy CSV archive")


def rows(z, file):
    base = "FoodData_Central_sr_legacy_food_csv_2018-04/"
    with z.open(base + file) as source:
        yield from csv.DictReader(io.TextIOWrapper(source, encoding="utf-8-sig"))


fields = ("1008", "1003", "1005", "1004")
with zipfile.ZipFile(archive) as source:
    names = {row["fdc_id"]: row["description"].strip() for row in rows(source, "food.csv")}
    values = {key: {} for key in names}
    for row in rows(source, "food_nutrient.csv"):
        key, nutrient = row["fdc_id"], row["nutrient_id"]
        if nutrient in fields and row["amount"]:
            values[key][nutrient] = float(row["amount"])

output = sorted(
    [names[key], *(data[n] for n in fields)]
    for key, data in values.items()
    if len(data) == len(fields) and min(data.values()) >= 0
)
target = Path(__file__).resolve().parents[1] / "public" / "foods.json"
target.write_text(json.dumps(output, ensure_ascii=False, separators=(",", ":")) + "\n", encoding="utf-8")
print(f"Indexed {len(output)} of {len(names)} foods with complete calorie and macro data.")
