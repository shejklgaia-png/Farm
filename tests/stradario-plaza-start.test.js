// Run with node tests/stradario-plaza-start.test.js. The Pocket Rally Farm Plaza edition
// starts at half resolution on the GPU and shows the twelve light models only.
'use strict';
const assert = require('assert').strict;
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '../games/stradario-farm/index.html'), 'utf8');
const inline = id => {
  const m = html.match(new RegExp('<script id="' + id + '">([\\s\\S]*?)<\\/script>'));
  assert(m, 'missing inline script ' + id);
  return m[1];
};
const checks = `
const light = [27, 385, 387, 469, 579, 737, 883, 955, 1013, 1100, 1117, 1786];
const only = (cars, what) => { for (const x of cars) assert(light.includes(x.id), what + ' offers ' + x.name) };

// Start settings. The player can still choose any other value.
const fresh = profile();
assert.equal(fresh.resolution, 50);
assert.equal(fresh.renderer, 'direct');
for (const n of prResolutionChoices) assert.equal(profile({ resolution: n }).resolution, n);
for (const r of ['auto', 'cpu', 'direct']) assert.equal(profile({ renderer: r }).renderer, r);

// Every car of the catalogue and of the standard fleet takes the shape of a light one.
assert.deepEqual(prShown.map(x => x.id), light);
for (const x of PRcars) {
  const twin = prLite(x);
  assert(twin, x.name + ' has no light model');
  only([twin], 'the catalogue');
  if (light.includes(x.id)) assert.equal(twin, x);
}
const size = o => { const { w, l } = PRmodel.curbBody(o); return w + ' ' + l };
const plain = id => ({ ...prCar(id), wing: 0, roof: 0, intake: 0, wheels: 0 });
const sizes = new Set(light.map(id => size(plain(id))));
for (let i = 0; i < PRcars.length; i += 7) assert(sizes.has(size(plain(i))), PRcars[i].name + ' is drawn with a full model');
fleet.forEach((f, i) => { if (!isBike({ body: f[0] })) assert(sizes.has(size(defaults(i))), f[1] + ' is drawn with a full model') });

// Garage, shops, rivals and traffic.
assert(!fresh.cars.some(isBike));
assert.equal(fresh.cars[fresh.n].prid, 27);
only(fresh.cars.filter(o => o.prid != null).map(o => PRcars[o.prid]), 'the garage');
for (const s of world.sites.filter(s => s.type === 2)) only(prStock(s), prService(s)[0]);
for (const r of [...raceMeets(), ...prActiveCircuits()]) {
  assert(!r.bike);
  only(raceRoster(r, fresh.cars[fresh.n]).map(q => PRcars[q.car.prid]), r.title);
  if (r.prize) only([r.prize], r.title);
}
for (let i = 0; i < 60; i++) {
  const mine = prCar(27), d = duelVehicle(undefined, mine);
  only([PRcars[d.car.prid]], 'a duel');
  assert.notEqual(d.car.paint, mine.paint);
}
for (let n = 0; n < 9; n++) {
  const g = newGame('free', fresh, n);
  assert(g.traffic.length > 50);
  only(g.traffic.map(m => PRcars[m.prid]), 'traffic');
  assert(new Set(g.traffic.map(m => m.prid)).size >= 10, 'traffic is short of variety');
}
`;
new Function('assert', 'window', ['simulation', 'prBusRoute', 'prHousingCatalog'].map(inline).join('\n') + checks)(assert, {});
// Nothing may put the start back on the CPU, and a missing GPU must still fall back to it.
assert(!/save\.renderer='cpu'/.test(html));
assert(html.includes("window.PR_RENDER_FAILURE=reason=>{"));
// A roadside rock next to a shop entrance may be refused a place. Without this guard the
// drawing stopped for good in about one town in fifty.
assert.match(html, /const o=put\(p,n===19\|\|n===20\?'rock':'wall',[^\n]*\n\s*if\(!o\)continue;/);
console.log('Pocket Rally plaza start: ok');
