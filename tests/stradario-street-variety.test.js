// Run with node tests/stradario-street-variety.test.js. STRADARIO's trees, signs, shops,
// street furniture, passers-by and birds: enough of each, chosen from the fixed map alone.
'use strict';
const assert = require('assert').strict;
const { readFileSync } = require('fs');
const { join } = require('path');
const html = readFileSync(join(__dirname, '../games/pocket-rally-world/index.html'), 'utf8');
const from = html.indexOf('const PRScene=(()=>{'), to = html.indexOf('const drawCity = (function', from);
assert(from > 0 && to > from);
const code = html.slice(from, to);
assert(!/Math\.random|randomStream|Date\.now/.test(code), 'looks come from positions, never from chance or the clock');
const S = new Function('wards', 'npcLook', code + ';return PRScene')(
  Array.from({ length: 54 }, () => Array(8).fill('neon')),
  () => ({ skin: '#b98064', hair: '#4d4038' }));

// ---- trees
const used = new Set(), forms = new Set();
for (const [town, sets] of Object.entries(S.flora)) {
  const here = new Set(Object.values(sets).flat());
  assert(here.size >= (town === 'ru' ? 5 : 9), town + ' has too few kinds of plant');
  for (const n of here) { assert(S.species[n], town + ': unknown plant ' + n); used.add(n); forms.add(S.species[n][0]); }
}
assert(used.size >= 55 && forms.size >= 18, `${used.size} plants in ${forms.size} shapes`);
// Low shrubs must not stand in for a tree: a tree's slot is up to 14 m high.
for (const sets of Object.values(S.flora)) for (const slot of ['tree', 'sakura', 'pine', 'palm']) for (const n of sets[slot])
  assert(!['shrub', 'cube', 'agave', 'grass'].includes(S.species[n][0]), n + ' would be a giant shrub');
for (const form of forms) if (form !== 'shrub') assert(html.includes(`form==='${form}'`), 'no drawing for ' + form);

// ---- shops and signs
assert(S.trades.length >= 36);
for (const [icon, hue, names] of S.trades) {
  assert(S.icons[icon] && S.icons[icon].split('|').every(r => r.length === 8), 'pictogram ' + icon);
  assert.equal(S.icons[icon].split('|').length, 8, icon);
  assert.match(hue, /^#[0-9a-f]{6}$/); assert.equal(names.length, 6); assert(names.every(Boolean));
}
for (const list of [S.works, S.towers]) { assert.equal(list.length, 6); for (const l of list) assert.equal(new Set(l).size, 6); }

// ---- street furniture: every kind has a height and a drawing, boards clear the kerb
const kinds = new Set(Object.values(S.spots).flat().filter(k => k !== 'sign' && k !== 'easel'));
assert(kinds.size >= 35, kinds.size + ' kinds of furniture');
for (const k of kinds) { assert(S.heights[k] > 0, k + ' has no height'); assert(html.includes(`kind==='${k}'`), k + ' is never drawn'); }
for (const [form, [width]] of Object.entries(S.signSize)) assert(width <= 4.4, form + ' would hang over the lane');
const spot = (x, z) => S.spot({ type: 'local', n: 0, x, z, size: 7 });
assert.deepEqual(spot(120.5, 33), spot(120.5, 33), 'the same place always looks the same');
const seen = new Set(), run = [];
for (let i = 0; i < 400; i++) { const s = spot(i * 15, 900 - i * 7), k = s ? s.shape + (s.image || '') : 'emblem'; seen.add(k); run.push(k); }
assert(seen.size >= 15, 'one street shows only ' + seen.size + ' kinds');
assert(run.filter(k => k === 'emblem').length > 40, 'a district keeps its own emblem');

// ---- people
const people = Array.from({ length: 400 }, (_, i) => S.person({ key: i % 97 + '-' + i, e: { city: i % 6 } }));
assert(new Set(people.map(p => p.kind)).size >= 18);
assert(new Set(people.map(p => [p.kind, p.coat, p.pants, p.hat, p.style].join())).size > 370, 'passers-by repeat');

// ---- open lots: every theme, size and town stays inside its own ground
const lotThemes = new Set(Object.values(S.lotThemes).flat());
assert(lotThemes.size >= 20, lotThemes.size + ' uses for open ground');
const poses = new Set(), pieces = (L, X, Z, name) => {
  const inside = (u, v, m) => assert(Math.abs(u) <= X + m && Math.abs(v) <= Z + m, `${name}: a piece leaves the lot at ${u.toFixed(1)}, ${v.toFixed(1)}`);
  for (const [u, v, U, V] of L.pave) { assert(u < U && v < V, name + ': inside-out paving'); inside(u, v, .01); inside(U, V, .01); }
  for (const [u, v, w, d, y, Y, c] of L.box) { assert(w > 0 && d > 0 && Y > y && c, name + ': empty block'); inside(Math.abs(u) + w / 2, Math.abs(v) + d / 2, .35); }
  for (const [u, v, w, d] of L.gable) inside(Math.abs(u) + w / 2, Math.abs(v) + d / 2, .6);
  for (const [k, u, v, size] of L.item) { inside(u, v, 0); assert(size > 0); assert(html.includes(`kind==='${k}'`), k + ' is never drawn'); }
  for (const [, u, v] of L.tree) inside(u, v, 0);
  for (const [u, v, , pose] of L.folk) { inside(u, v, 0); poses.add(pose); }
  for (const [u, v] of L.car) inside(Math.abs(u) + .9, Math.abs(v) + 2.4, 0);
  for (const [k] of L.move) assert(html.includes(`k==='${k}'`) || ['sheep', 'cow', 'horse'].includes(k), k + ' is never drawn');
};
for (const theme of lotThemes) for (const [X, Z] of [[20, 13], ...S.lotSizes]) for (let n = 0; n < 60; n++) {
  const L = S.lotPlan(theme, X, Z, n * 7919 + 13, n % 6, n % 5 === 4);
  assert(L.base, theme); assert(L.box.length + L.item.length + L.gable.length + L.car.length > 0, theme + ' is empty');
  pieces(L, X, Z, `${theme} ${X}×${Z} #${n}`);
}
assert.deepEqual(S.lotPlan('garden', 12, 8.5, 99, 3), S.lotPlan('garden', 12, 8.5, 99, 3), 'a lot always looks the same');
for (let n = 0; n < 400; n++) pieces(S.pausePlan(n, n % 6, n % 9), 2, 1, 'pause ' + n);
for (const pose of poses) if (pose !== 'idle') assert(html.includes(`==='${pose}'`), 'no drawing for a person who does ' + pose);

// ---- birds belong to a place: rare, never following the camera
const watch = (x, z, t) => { const out = []; S.flocks(x, z, t, false, q => out.push(q)); return out; };
const id = q => [q.x, q.y, q.z].map(v => v.toFixed(3)).join();
let shared = 0;
for (let t = 0; t < 3000; t += 7) {
  const a = watch(500, 500, t), b = new Set(watch(530, 520, t).map(id));
  shared += a.length; assert(a.every(q => b.has(id(q))), 'moving the camera moved a bird');
}
assert(shared > 0, 'there are birds at all');
let inView = 0, looks = 0;
for (let r = 0; r < 30; r++) for (let s = 0; s < 400; s++) {
  const yaw = r * 1.7, x = r * 733 + Math.sin(yaw) * s * 15, z = -r * 911 + Math.cos(yaw) * s * 15; looks++;
  if (watch(x, z, r * 1000 + s).some(q => { const dx = q.x - x, dz = q.z - z, d = dx * Math.sin(yaw) + dz * Math.cos(yaw); return d > 9 && d < 170 && Math.abs(dx * Math.cos(yaw) - dz * Math.sin(yaw)) < d * .6; })) inView++;
}
assert(inView / looks > .01 && inView / looks < .1, 'birds are in view ' + (100 * inView / looks).toFixed(1) + '% of the time');
for (let t = 0; t < 600; t++) for (const q of watch(0, 0, t)) assert(q.fade >= 0 && q.fade <= 1 && q.y > 12, 'a bird pops in or flies too low');
console.log(`street variety ok: ${used.size} plants, ${S.trades.length} trades, ${kinds.size} fixtures, ${lotThemes.size} lots, birds in view ${(100 * inView / looks).toFixed(1)}%`);
