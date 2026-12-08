// Small offline list of well-known cities and ports (Hebrew name, Latin name, lat, lon).
// Used ONLY to suggest a place for a photo that has GPS. Suggestions are labelled and never applied
// silently on a cruise: the nearest coastal city is often wrong for a photo taken on a ship.
export const PLACES = [
  ['ברצלונה', 'Barcelona', 41.3851, 2.1734], ['רומא', 'Rome', 41.9028, 12.4964], ['צ׳יוויטבקיה', 'Civitavecchia', 42.0924, 11.7960],
  ['נאפולי', 'Naples', 40.8518, 14.2681], ['ונציה', 'Venice', 45.4408, 12.3155], ['דוברובניק', 'Dubrovnik', 42.6507, 18.0944],
  ['אתונה', 'Athens', 37.9838, 23.7275], ['פיראוס', 'Piraeus', 37.9420, 23.6465], ['סנטוריני', 'Santorini', 36.3932, 25.4615],
  ['מיקונוס', 'Mykonos', 37.4467, 25.3289], ['רודוס', 'Rhodes', 36.4349, 28.2176], ['הרקליון', 'Heraklion', 35.3387, 25.1442],
  ['קורפו', 'Corfu', 39.6243, 19.9217], ['איסטנבול', 'Istanbul', 41.0082, 28.9784], ['קושדאסי', 'Kusadasi', 37.8579, 27.2610],
  ['לרנקה', 'Larnaca', 34.9229, 33.6233], ['לימסול', 'Limassol', 34.6786, 33.0413], ['פאפוס', 'Paphos', 34.7720, 32.4297],
  ['חיפה', 'Haifa', 32.7940, 34.9896], ['אשדוד', 'Ashdod', 31.8044, 34.6553], ['תל אביב', 'Tel Aviv', 32.0853, 34.7818], ['ירושלים', 'Jerusalem', 31.7683, 35.2137],
  ['אילת', 'Eilat', 29.5577, 34.9519], ['נמל התעופה בן גוריון', 'Ben Gurion Airport', 32.0114, 34.8867],
  ['מרסיי', 'Marseille', 43.2965, 5.3698], ['ג׳נואה', 'Genoa', 44.4056, 8.9463], ['לה ספציה', 'La Spezia', 44.1025, 9.8241], ['פלרמו', 'Palermo', 38.1157, 13.3615],
  ['מסינה', 'Messina', 38.1938, 15.5540], ['מלטה', 'Valletta', 35.8989, 14.5146], ['פלמה דה מיורקה', 'Palma de Mallorca', 39.5696, 2.6502],
  ['ולנסיה', 'Valencia', 39.4699, -0.3763], ['מלגה', 'Malaga', 36.7213, -4.4214], ['ליסבון', 'Lisbon', 38.7223, -9.1393], ['מדריד', 'Madrid', 40.4168, -3.7038],
  ['פריז', 'Paris', 48.8566, 2.3522], ['לונדון', 'London', 51.5074, -0.1278], ['אמסטרדם', 'Amsterdam', 52.3676, 4.9041], ['ברלין', 'Berlin', 52.5200, 13.4050],
  ['פראג', 'Prague', 50.0755, 14.4378], ['וינה', 'Vienna', 48.2082, 16.3738], ['בודפשט', 'Budapest', 47.4979, 19.0402], ['קופנהגן', 'Copenhagen', 55.6761, 12.5683],
  ['שטוקהולם', 'Stockholm', 59.3293, 18.0686], ['אוסלו', 'Oslo', 59.9139, 10.7522], ['ברגן', 'Bergen', 60.3913, 5.3221], ['רייקיאוויק', 'Reykjavik', 64.1466, -21.9426],
  ['מיאמי', 'Miami', 25.7617, -80.1918], ['פורט לודרדייל', 'Fort Lauderdale', 26.1224, -80.1373], ['פורט קנוורל', 'Port Canaveral', 28.4104, -80.6188],
  ['נסאו', 'Nassau', 25.0443, -77.3504], ['קוזומל', 'Cozumel', 20.4230, -86.9223], ['סן חואן', 'San Juan', 18.4655, -66.1057], ['ניו יורק', 'New York', 40.7128, -74.0060],
  ['דובאי', 'Dubai', 25.2048, 55.2708], ['אבו דאבי', 'Abu Dhabi', 24.4539, 54.3773], ['קהיר', 'Cairo', 30.0444, 31.2357], ['בנגקוק', 'Bangkok', 13.7563, 100.5018],
  ['סינגפור', 'Singapore', 1.3521, 103.8198], ['טוקיו', 'Tokyo', 35.6762, 139.6503], ['הונג קונג', 'Hong Kong', 22.3193, 114.1694],
];
// Booklet and route use the city a traveller knows, not the technical port name (Civitavecchia is "Rome", Piraeus is "Athens").
export const PORT_CITY = { 'צ׳יוויטבקיה': 'רומא', 'פיראוס': 'אתונה', civitavecchia: 'Rome', piraeus: 'Athens' };
export const CITY_PLACES = PLACES.filter(p => !(p[0] in PORT_CITY));        // for suggestion lists: port-only names are left out
export function cityOf(name) {
  const k = String(name || '').trim(); const to = PORT_CITY[k] || PORT_CITY[k.toLowerCase()]; if (!to) return null;
  const f = PLACES.find(p => p[0] === to || p[1] === to); return f ? { he: f[0], en: f[1], lat: f[2], lon: f[3] } : null;
}
const R = 6371, rad = d => d * Math.PI / 180;
export function distKm(a, b, c, d) {
  const dLat = rad(c - a), dLon = rad(d - b), x = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a)) * Math.cos(rad(c)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(x));
}
export function nearestPlace(lat, lon, maxKm = 40) {
  let best = null;
  for (const [he, en, la, lo] of CITY_PLACES) { const k = distKm(lat, lon, la, lo); if (!best || k < best.km) best = { he, en, lat: la, lon: lo, km: k }; }
  return best && best.km <= maxKm ? best : null;
}
export const findPlace = q => { q = String(q || '').trim().toLowerCase(); if (!q) return []; return PLACES.filter(p => p[0].includes(q) || p[1].toLowerCase().includes(q)).map(([he, en, lat, lon]) => ({ he, en, lat, lon })); };
