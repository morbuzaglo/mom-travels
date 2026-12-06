"""Merges the MSC data read from each ship's official page (https://www.msccruises.com/int/our-cruises/ships/msc-<slug>, 'In Numbers'
block and the headings of 'Main features' / restaurants / bars) into data/catalog/ship_specs.json.
The pages were read in a browser on 2026-12-06 because MSC answers automated fetches with HTTP 401. Only what the page printed is stored:
- 'Number of passengers' has no stated basis on the page, so capacity_basis stays null.
- MSC World Asia / World Atlantic print 'Gross tonnage: N/A' -> null.
- MSC World America prints its figures in a shifted order on the page; values were matched to their labels by hand."""
import json, os
P = os.path.join(os.path.dirname(__file__), '..', 'data', 'catalog', 'ship_specs.json')
db = json.load(open(P, encoding='utf-8'))
BASE = 'https://www.msccruises.com/int/our-cruises/ships/msc-'
# slug: (gross_tonnage, passengers, crew, length_m, class printed on the page or None, facilities)
D = {
 'armonia': (65542, 2658, 742, 275, None, ['Il Girasole', 'La Pergola', 'Surf & Turf', 'La Brasserie', 'The White Lion Pub', 'Bar del Duomo']),
 'bellissima': (171598, 5654, 1596, 316, 'Meraviglia Class', ['Galleria Bellissima', 'The London Theatre', 'Carousel Productions at Sea', 'Atmosphere pool', 'MSC Aurea Spa', 'MSC Yacht Club']),
 'divina': (139072, 4345, 1388, 333, None, ['Villa Rossa', 'The Black Crab', "Butcher's Cut", 'Galaxy Kaito restaurant', 'Black and white lounge']),
 'euribia': (184011, 6334, 1704, 331, None, ['MSC Euribia Pools', 'Galleria Euribia', 'MSC Yacht Club']),
 'fantasia': (137936, 4363, 1370, 333, None, ['La Cantina Toscana', 'Red Velvet Restaurant', "L'Etoile Restaurant", 'Zanzibar buffet restaurant', 'Sports Bar']),
 'grandiosa': (181541, 6334, 1704, 331, 'Meraviglia Class', ['Galleria Grandiosa', 'Carousel Productions at Sea', 'The Théâtre La Comédie', 'Atmosphere pool', 'MSC Aurea Spa', 'MSC Yacht Club']),
 'lirica': (65591, 2658, 742, 275, None, ['La Pergola', "L'Ippocampo Restaurant", 'Kaito Sushi Bar', 'The Beverly Hills Bar']),
 'magnifica': (95128, 3223, 1038, 294, None, ['Quattro Venti Restaurant', 'Oriental Plaza', "L'Ametista Lounge", "L'Olimpiade Sporting Bar", 'Ruby Bar']),
 'meraviglia': (171598, 5714, 1536, 316, 'Meraviglia Class', ['Galleria Meraviglia', 'Horizon pool', 'The Broadway Theatre', 'Carousel Productions at Sea', 'MSC Aurea Spa', 'MSC Yacht Club']),
 'musica': (92409, 3223, 1014, 294, None, ['MSC Yacht Club']),
 'opera': (65591, 2658, 742, 275, None, ['La Caravella Restaurant', "L'Approdo Restaurant", 'Cotton Club', 'La Cabala Piano Bar']),
 'orchestra': (92409, 3223, 1054, 294, None, ['MSC Yacht Club']),
 'poesia': (92627, 3223, 1039, 294, None, ["Butcher's Cut", 'Il Palladio Ristorante', 'Kaito Sushi Bar', 'Pigalle Lounge']),
 'preziosa': (139072, 4345, 1388, 333, None, ['MSC Yacht Club', 'MSC Aurea Spa']),
 'seascape': (170412, 5877, 1648, 339, None, ['The Marina Pool', 'ROBOTRON', 'MSC Aurea Spa']),
 'seashore': (170412, 5877, 1648, 339, None, ['The Long Island Pool', 'MSC Aurea Spa', 'MSC Yacht Club']),
 'seaside': (153516, 5334, 1508, 323, None, ['Waterfront Boardwalk', 'Miami Beach Pool', 'South Beach Pool', 'Four decks atrium', 'MSC Yacht Club', 'MSC Aurea Spa']),
 'seaview': (153516, 5329, 1513, 323, None, ['Sunset Beach Pool', 'Panorama Pool', 'Waterfront Boardwalk', 'Four decks atrium', 'MSC Yacht Club', 'MSC Aurea Spa']),
 'sinfonia': (65542, 2658, 742, 275, None, ['La Terrazza Buffet', 'Il Covo Restaurant', 'Buddha Bar', 'Manhattan Bar']),
 'splendida': (137936, 4363, 1370, 333, None, ['MSC Yacht Club']),
 'virtuosa': (181541, 6334, 1704, 331, 'Meraviglia Class', ['MSC Starship Club', 'Galleria Virtuosa', 'Carousel Productions at Sea', 'MSC Yacht Club']),
 'world-america': (216638, 6764, 2138, 333, None, ['All-Stars Sports Bar', 'Masters of The Sea', 'The Loft - Comedy & Live Music', 'Panorama Lounge']),
 'world-asia': (None, 6758, 2138, 333, None, ['Pan-Asian Street Bar', 'The Terraces bar & lounge', 'Sky Box Bar', 'Venchi Chocogelateria']),
 'world-atlantic': (None, 6758, 2138, 333, None, ['Viva la Musica', 'MSC Signature Casino', 'Masters of The Sea', 'Panorama Lounge']),
 'world-europa': (215863, 6762, 2138, 333, None, ['Elixir - Mixology Bar', 'Raj Polo Tea House', 'Masters of The Sea', 'Botanic Garden', 'Zen Pool Bar']),
}
n = 0
for slug, (gt, pax, crew, ln, cls, fac) in D.items():
    name = 'MSC ' + ' '.join(w.capitalize() for w in slug.split('-'))
    db['ships'][name] = {'line': 'MSC', 'source': BASE + slug, 'class': cls, 'year_built': None, 'entered_service_year': None, 'length_m': ln, 'gross_tonnage': gt,
                         'capacity': pax, 'capacity_basis': None, 'capacity_basis_note': "page says 'Number of passengers' without a basis", 'crew': crew, 'facilities': fac}
    n += 1
# NCL Hebrew pages print the length labelled 'feet' but the numbers (322, 294, 333) match the ships' lengths in metres: do not publish a length until confirmed
for name, v in db['ships'].items():
    if v.get('line') == 'NCL' and 'length_ft' in v:
        v['length_printed'] = v.pop('length_ft'); v['length_note'] = "the NCL Hebrew page labels this number 'feet' but it looks like metres; not published until confirmed"; v.pop('length_basis', None)
db['verified_on_msc'] = '2026-12-06'
json.dump(db, open(P, 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('MSC ships ingested:', n)
