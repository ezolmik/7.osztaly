# Szögszámítás

Hetedikes gyakorló a nyolcadikos felvételik alapján. A 2. sprint játékában három mintafeladat próbálható ki. A böngésző egy feladatot mutat egyszerre. Az **Ellenőrzés** alkérdésenként jelez. Az **Új feladat** a bankból sorsol. Egy körön belül minden feladat egyszer jön elő. Az **Előző feladat** gombbal az adott körben vissza lehet térni a korábbi válaszokhoz.

## Helyi megnyitás

A ZIP kicsomagolása után futtasd a csomagot tartalmazó könyvtárban.

```bash
cd szogszamitas
python3 -m http.server 8000 --bind 127.0.0.1
```

A böngészőben nyisd meg a [http://127.0.0.1:8000/](http://127.0.0.1:8000/) címet. A feladatlista a csomagban van, ezért ehhez elég a Python 3.

## Új feladat felvétele

1. Hozd létre a `data/f038/` mappát, és tedd bele a `feladat.json` fájlt. Ábrás feladatnál az ábra is ebbe a mappába kerül.
2. Futtasd a feladatlista frissítését. A szkript ellenőrzi az adatokat és az ábrák meglétét.
3. Töltsd újra a játékot. Egy feladat törlésekor vedd ki a mappáját, és futtasd újra ugyanazt a szkriptet.

A frissítéshez szükséges függőség egyszeri telepítése a játék könyvtárában.

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r tools/requirements.txt
```

Frissítés a mappák változtatása után.

```bash
.venv/bin/python tools/frissit_feladatlistat.py
```

Sikeres futáskor a szkript újraírja a `data/index.json`-t. Ha nincs feladat, a fájlba `[]` kerül. Hibás feladatfájlnál a szkript kiírja a mappát és a hibás mezőt. A publikálási folyamatban ugyanez a lépés futtatható az oldalfájlok feltöltése előtt. A játék relatív útvonalakat használ, így például a `jatekok/szogszamitas/` útvonal alatt is fut.

## Melyik mintát másoljam?

| Mappa | Feladattípus |
|---|---|
| `data/f009/` | Ábrás feladat, szögértékekkel |
| `data/f033/` | Igen/nem kérdés, több lehetséges számsorral |
| `data/f034/` | Vázlat, szögek és hosszúság, mintamegoldással |

A kötelező mezőket a `tools/feladat.schema.json` rögzíti. A feladatok eredeti oldalszámát a `forras` mező őrzi.
