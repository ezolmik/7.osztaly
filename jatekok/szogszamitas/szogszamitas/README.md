# Szögszámítás

Hetedikes szögszámítási gyakorló a háromszögek témaköréhez, a nyolcadikos felvételik feladatai alapján. A játékban 37 feladat próbálható ki. A böngésző egy feladatot mutat egyszerre. Az **Ellenőrzés** alkérdésenként jelez. Az **Új feladat** a bankból sorsol. Egy körön belül minden feladat egyszer jön elő. Az **Előző feladat** gombbal az adott körben vissza lehet térni a korábbi válaszokhoz.

## Helyi megnyitás

A ZIP kicsomagolása után futtasd a csomagot tartalmazó könyvtárban.

```bash
cd szogszamitas
python3 -m http.server 8000 --bind 127.0.0.1
```

A böngészőben nyisd meg a [http://127.0.0.1:8000/](http://127.0.0.1:8000/) címet. A feladatlista a csomagban van, ezért ehhez elég a Python 3.

## Új feladat felvétele

1. Hozd létre a `data/f038/` mappát, és tedd bele a `feladat.json` fájlt. Ábrás feladatnál az ábra is ebbe a mappába kerül.
2. Add meg a feladathoz tartozó témákat a `cimkek` mezőben. A választható címkéket lejjebb találod.
3. Futtasd a feladatlista frissítését. A szkript ellenőrzi az adatokat, a címkéket és az ábrák meglétét.
4. Töltsd újra a játékot. Egy feladat törlésekor vedd ki a mappáját, és futtasd újra ugyanazt a szkriptet.

A feladatlista frissítése a mappák változtatása után a játék könyvtárából.

```bash
python3 tools/frissit_feladatlistat.py
```

A frissítő szkript a `jsonschema` csomag 4.18-as vagy újabb 4-es verzióját használja. Ha a rendszer Pythonjával lefut, ennyi elég. Ha a csomag hiányzik, vagy túl régi, használhatsz külön környezetet.

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r tools/requirements.txt
.venv/bin/python tools/frissit_feladatlistat.py
```

Sikeres futáskor a szkript újraírja a `data/index.json`-t. Ha nincs feladat, a fájlba `[]` kerül. Hibás feladatfájlnál a szkript kiírja a mappát és a hibás mezőt. A publikálási folyamatban ugyanez a lépés futtatható az oldalfájlok feltöltése előtt. A játék relatív útvonalakat használ, így például a `jatekok/szogszamitas/` útvonal alatt is fut.

## Témacímkék

A teljes listát a `tools/cimkek.json` tárolja. A feladat `cimkek` mezőjében a címke azonosítója szerepel. Például a 34. feladatnál `"cimkek": ["egyenlo-szaru-haromszog", "szogfelezes"]`.

| Azonosító | Téma |
|---|---|
| `egyenlo-szaru-haromszog` | Egyenlő szárú háromszög |
| `szogfelezes` | Szögfelezés |
| `magassag-es-meroleges` | Magasság és oldalfelező merőleges |
| `negyszogek` | Négyszögek |
| `szogek-aranya` | Szögek aránya |

Olyan címkéket adj meg, amelyek a megoldásban ténylegesen szerepelnek. Több téma is megadható. A címkék a későbbi kereséshez kerültek a feladatfájlokba. A sorszámot a mappa azonosítója adja, például `f025` a 25. feladat.

## Melyik mintát másoljam?

| Mappa | Feladattípus |
|---|---|
| `data/f009/` | Ábrás feladat, szögértékekkel |
| `data/f033/` | Igen/nem kérdés, több lehetséges számsorral |
| `data/f034/` | Vázlat, szögek és hosszúság, mintamegoldással |

A kötelező mezőket a `tools/feladat.schema.json` rögzíti. A feladatok eredeti oldalszámát a `forras` mező őrzi.
