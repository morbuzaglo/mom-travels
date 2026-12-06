"""Merges the numbers printed in the 'facts and figures' block of each NCL ship page (Hebrew locale, https://www.ncl.com/il/he/cruise-ships/<slug>,
read in a browser on 2026-12-06) into data/catalog/ship_specs.json.
Stored: year built / year renovated, guest capacity (printed as double occupancy), crew. NOT stored: length (the pages print the unit as 'feet' next to
values such as 322, 333, 1069, 1094: the unit is inconsistent, so it is kept only as length_printed), gross tonnage (never printed).
Facilities: only named venues that appear as headings of the ship's own page."""
import json, os
P = os.path.join(os.path.dirname(__file__), '..', 'data', 'catalog', 'ship_specs.json')
db = json.load(open(P, encoding='utf-8'))
BASE = 'https://www.ncl.com/il/he/cruise-ships/'
# name: (slug, year_built, year_renovated, capacity_double_occ, crew, length_printed, facilities)
D = {
 'Norwegian Breakaway': ('norwegian-breakaway', 2013, 2025, 3903, 1657, 326, ["Syd Norman's Pour House", 'The Waterfront']),
 'Norwegian Dawn': ('norwegian-dawn', 2002, 2024, 2290, 1032, 294, []),
 'Norwegian Encore': ('norwegian-encore', 2019, 2024, 3958, 1735, 333, []),
 'Norwegian Epic': ('norwegian-epic', 2010, 2025, 4070, 1724, 329, ['The Haven']),
 'Norwegian Escape': ('norwegian-escape', 2015, 2022, 4218, 1733, 1069, ['The Choir of Man']),
 'Norwegian Gem': ('norwegian-gem', 2007, 2026, 2388, 1070, 294, []),
 'Norwegian Getaway': ('norwegian-getaway', 2014, 2024, 3903, 1646, 326, ['The Waterfront']),
 'Norwegian Jade': ('norwegian-jade', 2006, 2026, 2352, 1037, 294, []),
 'Norwegian Jewel': ('norwegian-jewel', 2005, 2025, 2368, 1069, 294, []),
 'Norwegian Joy': ('norwegian-joy', 2017, 2024, 3776, 1821, 1094, []),
 'Norwegian Luna': ('norwegian-luna', 2026, None, 3565, 1597, 322, ['ELTON: A Celebration of Elton John (show)']),
 'Norwegian Pearl': ('norwegian-pearl', 2006, 2025, 2344, 1072, 294, []),
 'Norwegian Spirit': ('norwegian-spirit', 1998, 2022, 1972, 904, 880, []),
 'Norwegian Star': ('norwegian-star', 2001, 2021, 2298, 1031, 294, ['Spice H2O']),
 'Norwegian Sun': ('norwegian-sun', 2001, 2024, 1878, 906, 258, []),
 'Norwegian Viva': ('norwegian-viva', 2023, None, 3195, 1506, 965, []),
 'Pride of America': ('pride-of-america', 2005, 2025, 2180, 927, 280, []),
 'Norwegian Bella': ('norwegian-bella', 2028, None, 3921, 1757, 1129, []),
}
for name, (slug, built, reno, cap, crew, ln, fac) in D.items():
    v = db['ships'].get(name, {}); v.update({'line': 'NCL', 'source': BASE + slug, 'year_built': built, 'entered_service_year': None, 'capacity': cap, 'capacity_basis': 'double occupancy', 'crew': crew,
        'length_printed': ln, 'length_note': "page prints the unit as 'feet' but the values are inconsistent (e.g. 322 vs 1069); not published until confirmed"})
    if reno: v['year_renovated'] = reno
    if fac and not v.get('facilities'): v['facilities'] = fac
    v.setdefault('class', None); v.setdefault('gross_tonnage', None); db['ships'][name] = v
for name in ('Norwegian Aqua', 'Norwegian Prima', 'Norwegian Bliss'):
    db['ships'][name].setdefault('year_renovated', None)
db['ships']['Norwegian Bliss']['year_renovated'] = 2025
db['verified_on_ncl'] = '2026-12-06'
json.dump(db, open(P, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('NCL ships with page data:', sum(1 for v in db['ships'].values() if v.get('line') == 'NCL'))
