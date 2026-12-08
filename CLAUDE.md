# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

Hebrew (RTL) static web app: trip photos (flight / cruise / both) become an editable A4 travel booklet. No build step, no framework, no package.json. Everything runs in the browser (IndexedDB); photos and GPS never leave the device. Live at https://morbuzaglo.github.io/mom-travels/ (GitHub repo `morbuzaglo/mom-travels`). `README.md` has the user-facing description and known gaps. The workspace-level `../CLAUDE.md` conventions apply (talk to the user in English, write long scripts with the Write tool, no `.venv` in the project).

## Commands

```
start.bat                                       # serves web/ on http://127.0.0.1:8791 and opens it
python -m http.server 8791 --directory web      # same, any OS (file:// cannot load ES modules)

node tests/e2e.mjs        # full workflow, 22 checks, must print ALL PASSED (needs the server above running)
node tests/itinerary.mjs  # pasted-itinerary parser, real World Europa text (no server needed)
node tests/itin_ui.mjs    # itinerary paste box in the setup screen; also tests/itin_search.mjs (search button)
node tests/export_pdf.mjs # writes docs/sample_booklet_he.pdf from the demo trip
node tests/views.mjs, tests/mobile.mjs   # screenshots into _local/ (git-ignored)

node tools/build_catalog.mjs   # rebuild web/data/catalog.json + docs/catalog_coverage.md from data/catalog/*.json
node tools/make_ship_art.mjs   # regenerate web/assets/ships/*.svg
```

Tests are Playwright scripts, not a test runner: they import `playwright-core` from `%LOCALAPPDATA%\TerrainLabGmaps\node_modules` (relative or `file:///` path) and drive installed Chrome. There is no way to run a single check inside `e2e.mjs`; copy its setup into a small script instead. Test photo fixtures (EXIF/HEIC) are made with `tools/make_test_photos.py` using the BadgeForge venv.

## Deploying

GitHub Pages serves the `gh-pages` branch, which contains only the contents of `web/`. After a change: commit and push `main`, then `git branch -D gh-pages; git subtree split --prefix=web -b gh-pages; git push -f origin gh-pages`. Check the live file with curl after ~45 s. Safari/iPhone may keep a cached copy.

## Architecture (web/js, ES modules)

Data flow: `photos.js` (import, EXIF) → `organize.js` (assign each photo to a day/segment/place, flags) → `layouts.js` (generate pages) → `model.js` document (pages with elements in mm) → `render.js` (DOM, also used for print) → `editor.js` (edit, undo, autosave). `app.js` is the router and the start/setup/photo-review screens; `store.js` is IndexedDB (projects + photo Blobs `orig/full/preview/thumb`); `demo.js` builds a fictional trip with programmatically drawn photos.

Things that need several files to understand:
- **Document model**: A4 210x297 mm, each page is a list of elements (text/photo/shape/svg). Colours are palette tokens (`c1,c2,c3,ink,paper`) resolved to CSS vars; ship SVGs are recoloured through those vars. Print uses the browser print engine (`@page`, `.print-root`), `tests/export_pdf.mjs` uses `page.pdf()`.
- **Photo metadata**: capture date comes only from EXIF (never file/upload date). HEIC EXIF is read by a custom ISO-BMFF reader (`heicTiff` in `photos.js`) because `exifr` fails on some files; HEIC is converted to JPEG with `heic2any`. Decoding falls back from `createImageBitmap` to an `<img>` element for iOS Safari.
- **Assignment rules** (`organize.js`): 00:00–04:00 photo right after a previous-day photo stays with that day (flagged); a day shared by two segments goes before 12:00 to the earlier segment, from 12:00 to the later one (flagged); on a cruise GPS nearest-city is only a suggestion; user-confirmed assignments are never overwritten by re-running auto assign.
- **Places** (`gazetteer.js`): ~60 offline cities. The booklet and route use city names, not port names (`PORT_CITY`/`cityOf`: Civitavecchia→Rome, Piraeus→Athens); only these two pairs are mapped. Route map only uses verified points (itinerary ports with coordinates, confirmed photos).
- **Itinerary** (`itinerary.js`): parses pasted day-by-day text (English/Hebrew/ISO dates, Arrive/Depart times, "At Sea") into ports, sea days ("בים"), embark/disembark. There is no automatic web lookup on purpose: iCruise returns an empty page to non-browser requests, Gangwaze returns 403, and MSC's site returns 401; do not try to bypass those blocks.
- **Bidi**: Latin/number runs are wrapped in `<bdi dir="ltr">` (`isolate()` in `render.js`, a MutationObserver in `app.js` for UI text). Keep hyphen prefixes (ב-, ה-) RTL and join number+unit with NBSP.
- **Catalog**: `data/catalog/fleet_scope.json` (official fleet lists) and `ship_specs.json` (facts with source URL and verification date) are merged by `tools/build_catalog.mjs` into `web/data/catalog.json` (do not edit that file by hand). 78 NCL/RCI/MSC ships; null means "not stated by the official page" and is left out of the booklet.

## Rules for changes

- All Hebrew text follows the `hebrew-technical-writing` skill. Official ship names keep their original spelling.
- Never invent ship facts, itinerary stops, or layouts; leave fields empty. Ship art is schematic and labelled so. Do not reproduce copyrighted deck plans.
- Never substitute the upload date for a missing capture date. Every automatic assignment must stay overridable.
- Keep processing local; any external transfer must be explicit to the user.
- Run `node tests/e2e.mjs` before pushing; the Playwright scripts need the local server on port 8791.
