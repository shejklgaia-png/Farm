// Run with node tests/pocket-rally.test.js. No browser or third-party modules required.
'use strict';
const assert = require('assert').strict;
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '../games/pocket-rally/index.html'), 'utf8');
const script = html.match(/<script id="simulation">([\s\S]*?)<\/script>/);
assert(script, 'missing inline simulation');
let seed = 0x52414c4c;
const math = Object.create(Math);
math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
const {
  STEP, EDGE, DX, DZ, Q, fleet, parts, colors, tune, profile, install, zones, stars, jobs,
  allowed, route, firstTurn, driver, pose, tangent, geometry, enter, getPath, newGame, command, advance
} = new Function('Math', script[1] + `
  return {STEP,EDGE,DX,DZ,Q,fleet,parts,colors,tune,profile,install,zones,stars,jobs,
    allowed,route,firstTurn,driver,pose,tangent,geometry,enter,getPath,newGame,command,advance};
`)(math);

function near(a, b) {
  assert(Math.abs(a - b) < 1e-6, 'expected ' + a + ' near ' + b);
}
function samePose(a, b) {
  near(a.x, b.x);
  near(a.z, b.z);
  near(Math.cos(a.a - b.a), 1);
}
function press(g, button, count = 1) {
  for (let i = 0; i < count; i++) command(g, button);
}
function clearRoad(g) {
  g.traffic = [];
  g.coins = [];
  return g;
}

// The straight and both bends must join their neighbours at the same position
// and bearing, even partway through a lane change or when sliding sideways.
let joins = 0, routes = 0;
const radii = new Set();
for (const [, i, j] of zones) for (let h = 0; h < 4; h++) {
  const reach = tangent({i, j});
  radii.add(reach);
  for (const lane of [-6, -3.5, -2, 2, 6]) {
    for (const turn of [-1, 0, 1]) {
      for (const sway of turn ? [0, 3.4] : [0]) {
        const p = driver(i, j, h, reach, lane);
        const start = pose(p);
        enter(p, turn, sway);
        samePose(pose(p), start);
        assert.equal(p.h, (h + turn + 4) % 4);
        assert.equal(p.i, i + DX[p.h]);
        assert.equal(p.j, j + DZ[p.h]);
        if (turn) {
          near(p.arc.len, Q * (reach - turn * lane));
          p.arc.s = p.arc.len / 2;
          near(pose(p).a, Q * (h + turn / 2));
          const geo = geometry(p);
          assert(Object.values(geo).every(Number.isFinite) && geo.stretch > 0);
          p.arc.s = p.arc.len;
          const end = pose(p);
          const incoming = geometry(p);
          p.arc = null;
          samePose(pose(p), end);
          const outgoing = geometry(p);
          for (const key of ['stretch', 'grade', 'skew']) near(incoming[key], outgoing[key]);
          near(p.left, STEP - reach);
        } else near(p.left, STEP + reach);
        joins++;
      }
    }
  }
}
assert(radii.size >= 3);
for (let h = 0; h < 4; h++) {
  for (const [i, j] of [[0, 0], [0, EDGE], [EDGE, 0], [EDGE, EDGE], [4, 4]]) {
    for (let x = 0; x <= EDGE; x++) for (let z = 0; z <= EDGE; z++) {
      const r = route({i, j, h}, [x, z]);
      assert.deepEqual(r[0], [i, j, h]);
      assert.deepEqual(r[r.length - 1].slice(0, 2), [x, z]);
      for (let k = 1; k < r.length; k++) {
        const [a, b, prev] = r[k - 1], [u, v, next] = r[k];
        assert(u >= 0 && u <= EDGE && v >= 0 && v <= EDGE);
        assert.notEqual((prev + 2) % 4, next, 'unexpected U-turn');
        assert.equal(u, a + DX[next]);
        assert.equal(v, b + DZ[next]);
      }
      routes++;
    }
  }
}

// Purchasing unlocks a part across the fleet. Equipping and painting are per car.
assert.equal(new Set(fleet.map(f => f[0])).size, fleet.length);
const save = profile({cash: 50000});
const stock = tune(save.cars[0]);
for (const [key, [, options, prices]] of Object.entries(parts)) {
  assert.equal(options.length, prices.length);
  for (let v = 0; v < options.length; v++) {
    const before = save.cash;
    for (let n = 0; n < fleet.length; n++) {
      save.n = n;
      assert(install(save, key, v));
      assert.equal(save.cars[n][key], v);
      assert.equal(save.cash, before - prices[v], 'charged twice for ' + key);
      const s = tune(save.cars[n]);
      assert(s.top > 0 && s.accel > 0 && s.brake > 0 && s.grip > 0 && s.hi > s.lo);
    }
  }
}
save.n = 0;
save.cars[0].paint = colors[4];
assert(install(save, 'engine', 1));
assert.equal(save.cars[1].engine, 2);
assert.deepEqual(profile(JSON.parse(JSON.stringify(save))), save);
const poor = profile({cash: 0});
assert.equal(install(poor, 'engine', 1), false);
assert.equal(install(poor, 'engine', 99), false);
assert.deepEqual(poor, profile({cash: 0}));
const mod = options => tune({...poor.cars[0], ...options});
assert(mod({engine: 1}).top > stock.top && mod({engine: 2}).accel > stock.accel);
assert(mod({brake: 2}).brake > stock.brake && mod({intake: 1}).top > stock.top);
assert(mod({wheels: 1}).grip > stock.grip && mod({wheels: 2}).hi > stock.hi);
assert.deepEqual(mod({roof: 2, stripe: 3, paint: colors[1]}), stock);

// Three accelerator and brake settings, mutual exclusion and no reverse.
const speeds = [], losses = [];
for (let n = 1; n <= 3; n++) {
  const g = clearRoad(newGame('free', profile()));
  press(g, 'gas', n);
  assert.equal(g.gas, n);
  advance(g, 1);
  speeds.push(g.p.v);
  press(g, 'gas', 4);
  assert.equal(g.gas, 3);
  g.p.v = 85;
  press(g, 'brake', n);
  assert.equal(g.gas, 0);
  assert.equal(g.brake, n);
  advance(g, .5);
  losses.push(85 - g.p.v);
  press(g, 'brake', 4);
  assert.equal(g.brake, 3);
  advance(g, 3);
  near(g.p.v, 0);
  press(g, 'gas');
  assert.equal(g.brake, 0);
}
for (const arr of [speeds, losses]) assert(arr[0] > 0 && arr[0] < arr[1] && arr[1] < arr[2]);

const street = clearRoad(newGame('free', profile()));
const here = pose(street.p);
press(street, 'gripL');
assert.equal(street.p.queued, -1);
press(street, 'driftR');
assert.equal(street.p.queued, 1);
assert(street.p.slide);
press(street, 'gripR');
assert(!street.p.slide);
press(street, 'gripR');
assert.equal(street.p.queued, 0);
samePose(pose(street.p), here);
press(street, 'gas');
press(street, 'laneL', 2);
assert.equal(street.p.aim, -6);
advance(street, .1);
assert(street.p.lane < -2 && street.p.lane > -6);
advance(street, .5);
near(street.p.lane, -6);
press(street, 'laneR', 4);
advance(street, 1.5);
near(street.p.lane, 6);
street.p = driver(0, 3, 0, 30);
press(street, 'driftL');
assert.equal(street.p.queued, 0, 'turn off the map');

function corner(key, speed) {
  const g = clearRoad(newGame('free', profile()));
  g.p.left = tangent(g.p) + .01;
  g.p.v = speed;
  press(g, 'gas', 3);
  press(g, key);
  advance(g, 1 / 90);
  assert(g.p.arc && !g.p.queued && !g.p.slide);
  return g;
}
const grip = corner('gripR', 110), drift = corner('driftR', 110);
near(grip.p.v, grip.s.grip);
assert(drift.p.v > grip.p.v && drift.p.arc.fast);
assert.equal(drift.drifts, 1);
assert.equal(drift.combo, 1);
press(drift, 'gripL'); // The next reservation cannot change the bend in progress.
assert.equal(drift.p.arc.dir, 1);
advance(drift, 1);
assert.equal(drift.p.queued, -1);
assert(drift.p.boost > 0 && drift.earned > 0);
press(drift, 'brake');
assert.equal(drift.p.boost, 0);
for (const g of [grip, corner('driftL', 35), corner('driftR', 164)]) {
  advance(g, 2);
  assert(!g.p.arc && !g.p.boost && !g.drifts && !g.earned);
}

// A star can pay only once, including after restoring the saved mask.
let mask = 0;
for (const [i, j] of [...stars, ...stars]) {
  const start = driver(i, j, j ? 0 : 2, tangent({i, j}) + 1);
  const g = clearRoad(newGame('free', profile({stars: mask}), 0, start));
  g.goal = [i, j];
  press(g, 'gas', 3);
  advance(g, 1);
  assert.equal(g.goal, null);
  assert.equal(g.earned, mask === 65535 ? 0 : 150);
  mask = g.stars;
}
assert.equal(mask, 65535);

// Run real trips with traffic, time limits and rivals. The driver can read the
// navigation and send button presses, but cannot move the car or skip a stop.
const stops = ['delivery', 'taxi', 'rescue', 'fire'];
function drive(g, dt, skipFirst) {
  const p = g.p;
  let missed = false, waits = 0;
  for (let frame = 0; !g.done && frame < 120 / dt; frame++) {
    const target = g.goal, stage = g.stage;
    const atGoal = target && p.i === target[0] && p.j === target[1];
    const pass = skipFirst && !missed && atGoal;
    if (g.wait) {
      assert(atGoal && stops.includes(g.mode));
      near(p.v, 0);
      press(g, 'gas');
      assert.equal(g.gas, 0);
    } else if (!g.count) {
      if (atGoal && stops.includes(g.mode) && !pass && !p.arc && p.left <= 36) {
        press(g, 'brake', 3);
      } else {
        const next = atGoal && g.goals[stage + 1];
        const turn = g.mode === 'escape' ? (allowed(p, 1) ? 1 : -1)
          : firstTurn(next ? route(p, next) : getPath(g));
        const slide = turn && !stops.includes(g.mode);
        if (!p.arc && turn && p.queued !== turn) {
          press(g, (slide ? 'drift' : 'grip') + (turn < 0 ? 'L' : 'R'));
        }
        if (slide && !p.arc && p.left < 39 && p.v > g.s.hi - 2) {
          if (!g.brake) press(g, 'brake', 3);
        } else if (g.gas < 3 && (!g.brake || p.v <= g.s.hi - 8 || !turn || p.arc)) {
          press(g, 'gas', 3);
        }
      }
    }
    const prevWait = g.wait;
    advance(g, dt);
    if (!prevWait && g.wait) waits++;
    if (pass && (p.i !== target[0] || p.j !== target[1])) {
      assert.equal(g.stage, stage);
      const path = getPath(g);
      assert(path.length > 2);
      assert.deepEqual(path[path.length - 1].slice(0, 2), target);
      missed = true;
    }
    if (g.stage !== stage) {
      assert.equal(g.stage, stage + 1);
      assert(atGoal);
      if (stops.includes(g.mode)) assert(prevWait > 0);
    }
  }
  assert.equal(missed, skipFirst);
  if (stops.includes(g.mode)) assert.equal(waits, 2);
  if (g.mode === 'race') assert(g.stage === 4 && g.passed < 4);
  if (g.mode === 'chase') near(g.progress, 1);
  if (g.mode === 'escape') assert((g.gap >= 100 || !g.clock) && g.track.length <= 112);
}
function result(g, win) {
  assert(g.done && g.done.win === win, g.mode + ' unexpected result: ' + JSON.stringify(g.done));
  assert.equal(g.done.reward > 0, win);
  assert.equal(g.done.rank > 0, win);
  assert.equal(g.events.filter(e => e.kind === (win ? 'finish' : 'fail')).length, 1);
  const coins = g.events.filter(e => e.kind === 'coin').reduce((n, e) => n + e.value, 0);
  assert.equal(g.earned, coins + g.done.reward);
  const before = JSON.stringify(g);
  press(g, 'gas');
  advance(g, 2);
  assert.equal(JSON.stringify(g), before, 'result changed after the finish');
}
let wins = 0, lossesCount = 0;
for (const mode of Object.keys(jobs).filter(m => m !== 'free')) {
  const save = profile();
  const fail = newGame(mode, save);
  if (mode === 'race') {
    advance(fail, 2.5);
    near(fail.p.dist, 0);
    near(fail.rival.dist, 0);
  }
  press(fail, 'brake', 3);
  advance(fail, 120);
  result(fail, false);
  lossesCount++;
  for (const [fps, zone] of [[20, 1], [30, 4], [60, 6]]) {
    const retry = newGame(mode, save, zone);
    assert(!retry.done && !retry.stage && !retry.earned && retry.quality === 100);
    drive(retry, 1 / fps, fps === 30 && stops.includes(mode));
    result(retry, true);
    wins++;
  }
}
// Lower acceleration must still allow a stock heavy vehicle to reach the first bend.
for (const body of ['bus', 'dump', 'trash']) {
  const n = fleet.findIndex(f => f[0] === body);
  assert(n >= 0);
  const g = newGame('escape', profile({n}));
  drive(g, 1 / 30, false);
  assert(g.drifts > 0);
  result(g, true);
  wins++;
}
// One long frame crosses the other car completely. The impact must count once
// and only affect cargo/passengers already on board.
function impact(mode, body, stage, frames) {
  const n = fleet.findIndex(f => f[0] === body);
  assert(n >= 0);
  const g = newGame(mode, profile({n}));
  g.stage = stage;
  g.goal = g.goals[stage];
  g.p.v = 150;
  g.traffic = [{i: g.p.i, h: 2, lane: -g.p.lane, pos: pose(g.p).z + 6, v: 15}];
  press(g, 'gas', 3);
  for (let i = 0; i < frames; i++) advance(g, .25 / frames);
  assert.equal(g.hurt, 1);
  return g;
}
const loaded = impact('delivery', 'race', 1, 1);
assert.equal(loaded.quality, impact('delivery', 'race', 1, 15).quality);
assert(loaded.quality < 100);
assert.equal(impact('delivery', 'race', 0, 1).quality, 100);
assert(impact('delivery', 'dump', 1, 1).p.v > loaded.p.v);
for (const [mode, body] of [['rescue', 'ambulance'], ['taxi', 'taxi']]) {
  assert(impact(mode, body, 1, 1).quality > impact(mode, 'race', 1, 1).quality);
}
// A crossing surface street below the deck must not cause a collision.
const deck = newGame('free', profile(), 5);
deck.p.left = STEP + 2;
const onDeck = pose(deck.p);
deck.traffic = [{i: 1, h: 0, lane: -2, pos: onDeck.z, v: 12}];
deck.p.v = 55;
press(deck, 'gas');
advance(deck, .03);
assert.equal(deck.road, 5);
assert.equal(deck.hurt, 0);
const grid = newGame('race', profile());
assert(grid.rival.left < grid.p.left && grid.rival.lane !== grid.p.lane);
console.log({joins, routes, cars: fleet.length, stars: stars.length, wins, losses: lossesCount});
