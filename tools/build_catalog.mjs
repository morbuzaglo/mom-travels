// Merges data/catalog/fleet_scope.json + ship_specs.json into web/data/catalog.json (what the app loads)
// and writes the per-ship coverage table (docs/catalog_coverage.md). Run: node tools/build_catalog.mjs
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
import { archOf, slug } from './make_ship_art.mjs';
const here = path.dirname(fileURLToPath(import.meta.url)), root = path.join(here, '..');
const scope = JSON.parse(fs.readFileSync(path.join(root, 'data/catalog/fleet_scope.json'), 'utf8'));
const specsRoot = JSON.parse(fs.readFileSync(path.join(root, 'data/catalog/ship_specs.json'), 'utf8')), specs = specsRoot.ships;
const verifiedFor = sp => sp.line === 'MSC' ? specsRoot.verified_on_msc : sp.line === 'RCI' ? specsRoot.verified_on_rci : (specsRoot.verified_on_ncl || specsRoot.verified_on);
const LINE_HE = { NCL: 'נורווגיאן קרוז ליין', RCI: 'רויאל קריביאן אינטרנשיונל', MSC: 'MSC קרוזס' };
const FIELDS = ['class', 'year_built', 'entered_service_year', 'length_m', 'length_ft', 'gross_tonnage', 'capacity', 'facilities'];
const ships = [];
for (const [code, line] of Object.entries(scope.lines)) {
  const classOf = {}; for (const [cls, list] of Object.entries(line.classes_shown_on_page || line.classes_secondary_source || {})) if (Array.isArray(list)) list.forEach(n => classOf[n] = cls);
  for (const s of line.ships) {
    const sp = specs[s.name] || {};
    const cls = sp.class ?? classOf[s.name] ?? null;
    ships.push({
      slug: slug(s.name), name: s.name, line: code, lineHe: LINE_HE[code], status: s.status, statusNote: s.note || null,
      archetype: archOf(s.name), art: `assets/ships/${slug(s.name)}.svg`, scopeSource: line.source, scopeChecked: scope.checked_on,
      class: cls, classSource: sp.class ? sp.source : (classOf[s.name] ? line.class_source : null),
      yearBuilt: sp.year_built ?? s.card_year ?? null, enteredServiceYear: sp.entered_service_year ?? null,
      lengthM: sp.length_m ?? null, lengthFt: null, grossTonnage: sp.gross_tonnage ?? null,
      capacity: sp.capacity ?? null, capacityBasis: sp.capacity_basis ?? null, crew: sp.crew ?? null,
      facilities: sp.facilities ?? [], specSource: sp.source ?? null, specVerified: sp.source ? verifiedFor(sp) || scope.checked_on : null, specNote: sp.length_basis || null,
    });
  }
}
fs.mkdirSync(path.join(root, 'web/data'), { recursive: true });
fs.writeFileSync(path.join(root, 'web/data/catalog.json'), JSON.stringify({ checkedOn: scope.checked_on, lines: Object.fromEntries(Object.entries(LINE_HE).map(([k, v]) => [k, { name: v, source: scope.lines[k].source }])), ships }, null, 1));
// coverage table
const mark = v => (v == null || (Array.isArray(v) && !v.length)) ? '·' : '✓';
let md = `# Catalog coverage (generated ${new Date().toISOString().slice(0, 10)}, fleet lists checked ${scope.checked_on})\n\n✓ = filled from a cited source, · = empty (not verified, hidden in the booklet)\n\n`;
for (const code of Object.keys(scope.lines)) {
  const L = ships.filter(s => s.line === code);
  md += `## ${code}: ${L.length} ships (${L.filter(s => s.status === 'in_service').length} in service, ${L.filter(s => s.status === 'announced').length} announced, ${L.filter(s => s.status === 'unverified').length} status unverified)\n\n| Ship | Status | Class | Built | Length | GT | Capacity | Facilities | Art |\n|---|---|---|---|---|---|---|---|---|\n`;
  for (const s of L) md += `| ${s.name} | ${s.status} | ${mark(s.class)} | ${mark(s.yearBuilt)} | ${mark(s.lengthFt ?? s.lengthM)} | ${mark(s.grossTonnage)} | ${mark(s.capacity)} | ${mark(s.facilities)} | ✓ |\n`;
  md += '\n';
}
fs.mkdirSync(path.join(root, 'docs'), { recursive: true }); fs.writeFileSync(path.join(root, 'docs/catalog_coverage.md'), md);
console.log('catalog:', ships.length, 'ships');
