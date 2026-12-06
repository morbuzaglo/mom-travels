// Parser test with the real iCruise text for MSC World Europa, 1-8 Dec 2025 from Civitavecchia. node tests/itinerary.mjs
import { parseItinerary } from '../web/js/itinerary.js';
const txt = `Day 1 - Monday - Dec 1, 2025
Civitavecchia (Rome), Italy Depart: 18:00:00
Day 2 - Tuesday - Dec 2, 2025
Messina, Italy Arrive: 12:00:00 Depart: 20:00:00
Day 3 - Wednesday - Dec 3, 2025
Valletta, Malta Arrive: 09:00:00 Depart: 17:00:00
Day 4 - Thursday - Dec 4, 2025
At Sea
Day 5 - Friday - Dec 5, 2025
Barcelona, Spain Arrive: 08:00:00 Depart: 18:00:00
Day 6 - Saturday - Dec 6, 2025
Marseille, France Arrive: 08:00:00 Depart: 18:00:00
Day 7 - Sunday - Dec 7, 2025
Genoa, Italy Arrive: 08:00:00 Depart: 18:00:00
Day 8 - Monday - Dec 8, 2025
Civitavecchia (Rome), Italy Arrive: 07:00:00`;
const r = parseItinerary(txt, { dateFrom: '2025-12-01', dateTo: '2025-12-08' });
console.log(JSON.stringify(r, null, 1));
const exp = ['2025-12-02 Messina', '2025-12-03 Valletta', '2025-12-04 בים', '2025-12-05', '2025-12-06', '2025-12-07'];
if (r.ports.length !== 6 || r.ports[2].name !== 'בים' || !r.embark || !r.disembark) { console.error('FAIL'); process.exit(1); } console.log('OK');
const r2 = parseItinerary('2 Dec - Naples\n3.12.2025 קטניה\nsea day', { year: 2025 }); console.log(JSON.stringify(r2.ports), r2.skipped);
