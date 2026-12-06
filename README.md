# mom-travels: ספר טיול משפחתי

A Hebrew (RTL) web app that turns trip photos (flight, cruise, or both) into an editable A4 travel booklet.
Everything runs in the browser. Photos, GPS and the booklet stay on your computer (IndexedDB); nothing is uploaded.

## Run it

Needs Node or Python only to serve the folder (a browser cannot run the modules from `file://`).

```
start.bat                      (Windows: serves web/ on http://127.0.0.1:8791 and opens it)
python -m http.server 8791 --directory web      (any OS)
```

Then open http://127.0.0.1:8791/ . Press **לנסות עם טיול לדוגמה** to see a finished demo booklet with original (programmatically drawn) pictures.
Use Chrome or Edge. To save a PDF: editor → **ייצוא והדפסה** → PDF להדפסה (איכות מלאה), then in the print window choose "Save as PDF" (margins: none).
The PDF has the pages in reading order, page 1 = cover. For a Hebrew booklet open it with right-to-left binding.

## What is where

| Folder | Content |
|---|---|
| `web/` | the app (static files, no build step). `js/` modules: `photos.js` (EXIF/HEIC), `organize.js` (days, sea days, segments), `layouts.js` (page generators), `model.js` (document model), `render.js` (page to DOM), `editor.js`, `app.js` (screens), `store.js` (IndexedDB), `demo.js` |
| `web/data/catalog.json` | the ship catalog the app loads (built, do not edit by hand) |
| `web/assets/ships/` | one schematic SVG per ship (78) |
| `data/catalog/` | catalog sources: `fleet_scope.json` (official fleet lists), `ship_specs.json` (facts with source URL and date) |
| `docs/catalog_coverage.md` | per-ship coverage table (what is filled, what is empty) |
| `docs/sample_booklet_he.pdf` | a real exported booklet (the demo trip) |
| `tools/` | `make_ship_art.mjs` (SVGs), `build_catalog.mjs`, `ingest_msc.py`, `ingest_ncl.py`, `make_test_photos.py` |
| `tests/` | `e2e.mjs` (full workflow), `export_pdf.mjs`, `smoke.mjs`, fixtures with real EXIF/HEIC photos |

Rebuild the catalog after editing `data/catalog/*.json`: `node tools/build_catalog.mjs` (also regenerate art: `node tools/make_ship_art.mjs`).

## How the booklet is built

1. **Trip setup**: name, dates, palette (6 presets + custom), optional segments (flight, land, cruise with ship, ports).
2. **Photos**: JPEG, PNG, HEIC/HEIF. The capture date, UTC offset and GPS come from EXIF only. A photo without a capture date is never given the file date or the upload date.
3. **Review**: every automatic assignment can be overridden, many photos at once. Overrides are kept when the automatic assignment is run again.
4. **Draft**: cover, overview, route map (only if there are at least 2 verified places), ship profile (one page or a two-page spread, or none), photo spreads, closing page.
5. **Editor**: move/resize/rotate/crop, edit or remove any text, change colours and fonts, move photos between pages, add/delete/duplicate/reorder pages, undo/redo, autosave. "Build page again" is explicit and can be undone.

Rules the code follows (see `web/js/organize.js`):
- 00:00–04:00 photos right after a late photo of the previous day stay with that day (midnight flights) and are flagged.
- A day shared by a flight and a cruise (landing day = boarding day): before 12:00 the earlier segment, from 12:00 the later one, always flagged.
- On a cruise, the nearest coastal city from GPS is only a suggestion; the place comes from the itinerary or the user.

## Limits and known gaps

- Ship facts: see `docs/catalog_coverage.md`. MSC (25 ships) has tonnage, passengers, crew, length and named venues from the official ship pages. NCL has year built, capacity (double occupancy) and crew for 21 of 22 ships; lengths are NOT published (the NCL pages print the unit inconsistently). Royal Caribbean's official pages give no numeric specs, so those fields are empty. Gross tonnage is missing for all NCL and RCI ships, and the entry-into-service year for all ships. Empty fields are left out of the booklet.
- Ship art is schematic (13 class archetypes, not a drawing of each real ship).
- PDF export uses the browser's print engine (embedded fonts, vector art). There is no one-click download button: Chrome's print window opens and you choose "Save as PDF".
- Place names come from a small built-in list (about 60 cities and ports) and your itinerary; there is no online geocoding, so no coordinates leave your computer.
- The demo trip is fictional. Its pictures are drawn by the app.
