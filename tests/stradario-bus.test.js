// Run with node tests/stradario-bus.test.js. Exercise the bus service of the
// Pocket Rally Farm Plaza edition embedded in the shipped game.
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
// A head count can never leave 0..capacity, whatever the waiting crowd is.
const dice = randomStream(20261224);
for (let i = 0; i < 20000; i++) {
  const cap = 1 + Math.floor(dice() * 130), riders = Math.floor(dice() * (cap + 1)), waiting = Math.floor(dice() * 200);
  const first = dice() < .1, last = !first && dice() < .1;
  const q = prBusExchange(first ? 0 : riders, waiting, cap, first, last, dice);
  assert(q.off >= 0 && q.off <= riders && q.on >= 0 && q.on <= waiting);
  assert(q.after >= 0 && q.after <= cap);
  assert.equal(q.after, (first ? 0 : riders) - q.off + q.on);
  if (first) assert.equal(q.off, 0);
  if (last) { assert.equal(q.after, 0); assert.equal(q.on, 0) }
}
{
  // Both ends of the random draw are reachable, and a full bus boards nobody extra.
  const seen = new Set();
  for (let i = 0; i < 2000; i++) seen.add(prBusExchange(5, 0, 36, false, false, dice).off);
  assert.deepEqual([...seen].sort(), [0, 1, 2, 3, 4, 5]);
  assert.equal(prBusExchange(36, 50, 36, false, false, () => 0).on, 0);
}
assert.equal(PRcars[1117].name, 'ポンチョ');
// The same town and traffic every time, so a failure can always be repeated.
world = generate(12345);
Math.random = randomStream(12345);

const wallet = prid => ({ cars: [prCar(prid)], n: 0, stars: 0, social: {}, prCivic: { passport: false }, rest: 0,
  orbit: 100, tilt: 100, cornerShift: 100, follow: 50, drawDistance: 100, encounter: 0 });
function begin(id, prid, seed, style) {
  const save = wallet(prid), line = prBusBuild(PRbusLines.find(l => l.id === id), save, randomStream(seed));
  assert(line, id + ' has no line');
  assert(line.stops.length >= 4 && line.stops.length <= 6);
  assert.equal(new Set(line.stops.map(s => s.name)).size, line.stops.length);
  prBusDressDepot(line, prid);
  return newGame('taxi', save, 0, prBusPose(line), { line, style });
}
function drive(g, each) {
  const b = g.prBusLine;
  for (let n = 0; n < 90 * 700 && !g.done; n++) {
    each?.(g, b);
    step(g, 1 / 90);
    assert(Number.isInteger(b.riders) && b.riders >= 0 && b.riders <= b.cap, 'riders ' + b.riders);
  }
}
// Every home-seed line reaches its depot without a touch on the controls.
PRbusLines.filter(l => l.city != null && !l.country).forEach((l, i) => {
  const prid = [1117, 1100, 1107, 1172][i % 4], g = begin(l.id, prid, 31 + i, 'full'), b = g.prBusLine;
  drive(g);
  assert.equal(g.done?.win, true, l.id + ' did not finish');
  assert.match(g.done.reason, /営業所に到着$/);
  assert.equal(b.index, b.stops.length);
  assert.equal(b.riders, 0);
  assert(!b.stops.some(s => s.skip), l.id + ' missed a stop');
  assert.equal(b.stops.reduce((n, s) => n + s.on - s.off, 0), 0);
  assert.equal(b.carried, b.stops.reduce((n, s) => n + s.on, 0));
  assert(b.carried > 0);
  assert.equal(g.hurt, 0);
});
// Towns and traffic where cross traffic used to start into a bus that was still
// going straight over the junction after the lights had changed.
for (const [town, id, prid, seed, traffic] of [
  [4141274243, 'fr', 1172, 38, [1, 10, 21]],
  [2832787046, 'nl', 1117, 39, [12]],
  [578646661, 'vegas', 1100, 36, [2, 26]],
  [1948148035, 'us', 1117, 35, [5]],
]) {
  world = generate(town);
  for (const k of traffic) {
    Math.random = randomStream(k);
    const g = begin(id, prid, seed, 'full');
    drive(g);
    assert.equal(g.done?.win, true, id + ' did not finish');
    assert.equal(g.hurt, 0, id + ' was hit in traffic ' + k);
  }
}
world = generate(12345);
Math.random = randomStream(5);
// Automatic: stops by itself at a stop, then waits for the player to depart.
{
  const g = begin('jp-city', 1117, 5, 'auto'), b = g.prBusLine;
  for (let n = 0; n < 90 * 5; n++) step(g, 1 / 90);
  assert.equal(g.p.v, 0);
  assert(prBusGo(g));
  for (let n = 0; n < 90 * 60 && !b.visit; n++) step(g, 1 / 90);
  assert(b.visit && Math.abs(g.p.left - b.stops[0].left) < 1);
  assert.equal(prBusGo(g), false, 'must not leave with open doors');
  for (let n = 0; n < 90 * 60 && b.visit; n++) step(g, 1 / 90);
  for (let n = 0; n < 90 * 5; n++) step(g, 1 / 90);
  assert.equal(b.index, 1);
  assert.equal(g.p.v, 0);
  drive(g, g => prBusGo(g));
  assert.equal(g.done?.win, true);
}
`;
Date.now = () => 1790000000000; // the weather and garage numbers follow the clock
// One function scope keeps the simulation as fast as in the browser.
new Function('assert', 'window', ['simulation', 'prBusRoute', 'prHousingCatalog'].map(inline).join('\n') + checks)(assert, {});
console.log('Pocket Rally bus service: ok');
