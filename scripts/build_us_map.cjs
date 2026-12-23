// Rebuilds src/data/us-states-map.json (state outlines for the Medicaid map on the home page).
// Outlines: us-atlas (U.S. Census Bureau cartographic boundaries, public domain; package ISC-licensed).
// Run in an empty folder, not here, so these packages never join the site's dependencies:
//   npm i us-atlas@3 topojson-client@3 topojson-simplify@3 d3-geo@3
//   NODE_PATH=./node_modules node <repo>/scripts/build_us_map.cjs
const fs = require('node:fs');
const path = require('node:path');
const { feature } = require('topojson-client');
const simplify = require('topojson-simplify');
const { geoPath, geoIdentity } = require('d3-geo');
const atlas = require('us-atlas/states-albers-10m.json');   // 975 x 610, Alaska and Hawaii inset

const data = path.join(__dirname, '../src/data');
const { medicaid } = JSON.parse(fs.readFileSync(path.join(data, 'federal-spending.json'), 'utf8'));
const code = Object.fromEntries(medicaid.states.map(([c, name]) => [name, c]));

// Simplify shared borders once (no gaps between neighbors), then drop tiny islands but never a whole state.
let us = simplify.simplify(simplify.presimplify(atlas), 1.2);
us = simplify.filter(us, simplify.filterAttachedWeight(us, 14));

const draw = geoPath(geoIdentity()).digits(1);
const out = {};
for (const f of feature(us, us.objects.states).features) {
  const c = code[f.properties.name];
  if (!c) continue;
  const [x, y] = draw.centroid(f).map(Math.round);
  out[c] = { x, y, d: draw(f) };
}
const keys = Object.keys(out).sort();
if (keys.length !== 51) throw new Error(`expected 51 outlines, got ${keys.length}`);
fs.writeFileSync(path.join(data, 'us-states-map.json'), `{\n${keys.map((k) => `"${k}":${JSON.stringify(out[k])}`).join(',\n')}\n}\n`);
