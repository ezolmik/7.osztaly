"""Ellenőrzi a feladatmappákat és előállítja a játék és a kereső listáját."""

import json
import math
from pathlib import Path
import re
import sys
from tempfile import NamedTemporaryFile

from jsonschema import Draft202012Validator


TOOLS = Path(__file__).resolve().parent
DATA = TOOLS.parent / "data"
TASK_ID = re.compile(r"f[0-9]{3,}")


def reject_constant(value):
    raise ValueError(f"érvénytelen JSON-szám: {value}")


def read_json(path):
    return json.loads(
        path.read_text(encoding="utf-8"),
        parse_constant=reject_constant,
    )


def image_error(folder, value, field):
    if value and not (folder / value).is_file():
        return f"{field}: hiányzó képfájl ({value})"
    return None


def validate_content(folder, task, known_tags):
    for tag in task.get("cimkek", []):
        if tag not in known_tags:
            yield f"cimkek: ismeretlen címke ({tag})"

    problem = image_error(folder, task.get("abra"), "abra")
    if problem:
        yield problem

    for index, question in enumerate(task["kerdesek"], start=1):
        label = f"kerdesek ({index}. kérdés)"
        problem = image_error(folder, question.get("megoldoabra"), f"{label}.megoldoabra")
        if problem:
            yield problem

        kind = question.get("tipus", "szam")
        if kind == "onellenorzes":
            continue

        expected = question["valasz"]
        if kind == "valasztas" and expected not in question["lehetosegek"]:
            yield f"{label}.valasz: nincs a megadott lehetőségek között"
        elif kind == "szam" and not is_browser_number(expected):
            yield f"{label}.valasz: a böngészőben kezelhető véges szám kell"
        elif kind == "szamlistak":
            if any(not is_browser_number(number) for row in expected for number in row):
                yield f"{label}.valasz: a böngészőben kezelhető véges számok kellenek"
                continue
            if any(len(row) != len(expected[0]) for row in expected):
                yield f"{label}.valasz: a sorok hossza legyen azonos"
            if len({tuple(sorted(row)) for row in expected}) != len(expected):
                yield f"{label}.valasz: egy eset csak egyszer szerepelhet"


def is_browser_number(number):
    if isinstance(number, int):
        return abs(number) <= 2**53 - 1
    return math.isfinite(number)


def read_task(folder, validator, known_tags):
    try:
        task = read_json(folder / "feladat.json")
    except (OSError, ValueError) as exc:
        return None, [f"feladat.json: {exc}"]

    errors = list(validator.iter_errors(task))
    if errors:
        messages = []
        for error in errors:
            location = ".".join(map(str, error.absolute_path)) or "feladat.json"
            messages.append(f"{location}: {error.message}")
        return None, messages
    return task, list(validate_content(folder, task, known_tags))


def write_index(filename, content):
    index = DATA / filename
    with NamedTemporaryFile(
        mode="w", encoding="utf-8", dir=DATA, prefix=".index-", delete=False
    ) as temporary:
        temporary_path = Path(temporary.name)
        json.dump(content, temporary, ensure_ascii=False, indent=2)
        temporary.write("\n")

    try:
        temporary_path.chmod(0o644)
        temporary_path.replace(index)
    finally:
        temporary_path.unlink(missing_ok=True)


def main():
    validator = Draft202012Validator(read_json(TOOLS / "feladat.schema.json"))
    topics = read_json(TOOLS / "cimkek.json")
    known_tags = set(topics)
    DATA.mkdir(exist_ok=True)
    folders = sorted(
        (p for p in DATA.iterdir() if p.is_dir() and TASK_ID.fullmatch(p.name)),
        key=lambda p: (int(p.name[1:]), p.name),
    )

    problems = []
    records = []
    for folder in folders:
        task, errors = read_task(folder, validator, known_tags)
        if errors:
            problems.extend(f"{folder.name}: {error}" for error in errors)
        else:
            records.append({
                "id": folder.name,
                "cim": task["cim"],
                "cimkek": task.get("cimkek", []),
            })
    if problems:
        print("\n".join(problems), file=sys.stderr)
        return 1

    write_index("kereso.json", {"cimkek": topics, "feladatok": records})
    write_index("index.json", [record["id"] for record in records])
    print(f"data/index.json és data/kereso.json · {len(records)} feladat")
    return 0


if __name__ == "__main__":
    sys.exit(main())
