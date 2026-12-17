// Run with node tests/bus-drive.test.js. Exercise the simulation embedded in the shipped game.
'use strict';
const assert = require('assert').strict;
const fs = require('fs');
const path = require('path');
const html = fs.readFileSync(path.join(__dirname, '../games/bus-drive/index.html'), 'utf8');
const script = html.match(/<script id="simulation">([\s\S]*?)<\/script>/);
assert(script, 'missing inline simulation');
let seed = 0x425553;
const math = Object.create(Math);
math.random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
const { newTrip, pose, upcoming, turnDue, chooseTurn, moveBus, brakeBus, advance } =
  new Function('Math', script[1] + '\nreturn {newTrip,pose,upcoming,turnDue,chooseTurn,moveBus,brakeBus,advance}')(math);

function near(a, b, eps = 1e-6) {
  assert(Math.abs(a - b) < eps, `expected ${a} near ${b}`);
}

function samePose(a, b) {
  near(a.x, b.x);
  near(a.z, b.z);
  near(Math.cos(a.a), Math.cos(b.a));
  near(Math.sin(a.a), Math.sin(b.a));
}

function checkRoad(r) {
  let s = 0;
  for (const seg of r.segments) {
    near(seg.s, s);
    assert(seg.len > 0);
    if (s > 0) samePose(pose(r, s - 1e-7), pose(r, s + 1e-7));
    s += seg.len;
  }
  near(s, r.length);
  samePose(pose(r, 0), pose(r, s));
  assert.equal(r.points.length, r.junctions.length + 1);
  const blocks = new Set();
  assert.equal(new Set(r.points.map(p => p.x + ',' + p.z)).size, r.junctions.length);
  for (let i = 0; i < r.junctions.length; i++) {
    const a = r.points[i], b = r.points[i + 1], j = r.junctions[i];
    blocks.add((a.x + b.x) + ',' + (a.z + b.z));
    near(b.x - a.x, r.step * Math.sin(j.a));
    near(b.z - a.z, r.step * Math.cos(j.a));
    near(b.x, j.x);
    near(b.z, j.z);
    near(Math.cos(pose(r, j.end).a - j.a - j.turn * Math.PI / 2), 1);
  }
  assert.equal(blocks.size, r.junctions.length, 'route reused a street block');
  assert.deepEqual(r.points[0], r.points[r.points.length - 1]);
  assert(r.stops.length >= 4 && r.stops.length <= 6);
  assert.equal(new Set(r.stops.map(stop => stop.name)).size, r.stops.length);
  assert.equal(r.dest, r.stops[r.stops.length - 1].name);
  for (const stop of r.stops) {
    const p = pose(r, stop.s);
    near(p.x, stop.x - 2.4 * Math.cos(stop.a));
    near(p.z, stop.z + 2.4 * Math.sin(stop.a));
  }
  assert.equal(r.events.length, r.stops.length + r.junctions.length + 1);
  assert(r.events.every((e, i) => e.s > (i ? r.events[i - 1].s : 0)));
  const depot = r.events[r.events.length - 1];
  assert.equal(depot.kind, 'depot');
  near(depot.s, s);
}

function checkBrakes(g) {
  moveBus(g);
  for (let i = 0; i < 45; i++) advance(g, 1 / 30);
  assert(g.v > 0);
  const start = g.s;
  brakeBus(g);
  for (let i = 0; i < 60; i++) advance(g, 1 / 30);
  assert.equal(g.mode, 'idle');
  assert(g.s > start && g.s < upcoming(g).s);
  assert.equal(g.v, 0);
  moveBus(g);
  for (let i = 0; i < 600 && upcoming(g).s - g.s > 20; i++) advance(g, 1 / 30);
  brakeBus(g);
  assert(g.manual, 'brake near stop should engage precision stopping');
  for (let i = 0; i < 600 && g.mode === 'drive'; i++) advance(g, 1 / 30);
  assert.equal(g.mode, 'board');
  near(g.s, upcoming(g).s);
  assert.equal(g.v, 0);
}

let passengers = 0, waits = 0, crossings = 0, wrongTaps = 0;
const types = new Set();
function drive(g, style, dt) {
  const r = g.r, aboard = new Map(), seen = new Set();
  const reds = r.junctions.filter(j => j.red).length;
  assert(reds >= 2 && reds <= 4);
  const walks = r.junctions.filter(j => j.walking);
  assert(walks.length >= 1 && walks.length <= 3);
  assert(walks.every(e => !e.red && e.people.length >= 1 && e.people.length <= 4));
  let walked = 0;
  let served = 0, waited = 0;
  g.assist = style === 'assist';
  for (let frame = 0; frame < 360 / dt && g.mode !== 'done'; frame++) {
    const e = upcoming(g), before = g.s;
    if (g.mode === 'ready' || g.mode === 'green') {
      moveBus(g);
      if (style === 'early') moveBus(g); // Repeated taps must not skip a stop.
    }
    if (g.mode === 'red' || g.mode === 'walk' || g.mode === 'board') {
      const boarding = g.mode === 'board', state = g.mode;
      near(g.s, e.s);
      assert.equal(g.v, 0);
      moveBus(g);
      brakeBus(g);
      advance(g, (boarding ? e.duration : e.wait) - 0.001);
      assert.equal(g.mode, state, 'tap skipped a timed stop');
      near(g.s, before);
      assert.equal(g.load, aboard.size);
      advance(g, 0.002);
      if (boarding) {
        assert.equal(e, r.stops[served++]);
        for (const p of e.off) {
          assert(aboard.has(p.id), 'passenger exited twice or before boarding');
          assert.deepEqual(aboard.get(p.id), p);
          aboard.delete(p.id);
        }
        for (const p of e.on) {
          assert(!seen.has(p.id), 'duplicate ticket');
          seen.add(p.id);
          assert(p.type >= 0 && p.type < 8);
          types.add(p.type);
          aboard.set(p.id, { ...p });
        }
        assert(aboard.size <= 12);
        assert.equal(g.mode, 'ready');
        assert.equal(g.load, aboard.size);
        assert.equal(g.total, seen.size);
        assert.equal(g.served, served);
      } else {
        if (state === 'walk') {
          walked++;
          assert.equal(e.walking, false);
        } else waited++;
        assert.equal(e.red, false);
        assert.equal(g.mode, !g.assist && e.turn && !e.chosen ? 'turn' : 'green');
      }
      continue;
    }
    if (g.mode === 'turn') {
      assert.equal(style, 'late');
      assert(turnDue(g));
      moveBus(g);
      chooseTurn(g, -e.turn);
      advance(g, dt);
      assert.equal(g.mode, 'turn');
      near(g.s, before);
      assert(!e.chosen && g.turnHint > 0);
      wrongTaps++;
      chooseTurn(g, e.turn);
      assert.equal(g.mode, 'green');
      assert.equal(g.v, 0);
      moveBus(g);
    } else if (style === 'early' && turnDue(g)) {
      chooseTurn(g, e.turn);
      assert(e.chosen);
    } else if (e.turn && !e.chosen && e.s - g.s > 48) {
      chooseTurn(g, e.turn);
      assert(!e.chosen, 'turn chosen before navigation prompt');
    }
    advance(g, dt);
    assert(g.s >= before && g.s <= before + 12 * dt + 0.026);
    assert(g.v >= 0 && g.v <= 12);
  }
  assert.equal(g.mode, 'done', 'trip failed to finish');
  assert.equal(waited, reds);
  assert.equal(walked, walks.length);
  crossings += walked;
  assert.equal(served, r.stops.length);
  assert.equal(aboard.size, 0);
  assert.equal(g.load, 0);
  moveBus(g);
  brakeBus(g);
  advance(g, dt);
  assert.equal(g.mode, 'done');
  near(g.s, r.length);
  assert.equal(g.v, 0);
  waits += waited;
  passengers += seen.size;
}

checkBrakes(newTrip());
const layouts = new Set(), paths = new Set(), stopCounts = new Set();
let last;
for (let i = 0; i < 384; i++) {
  const g = newTrip(last);
  assert.notEqual(g.r.layout, last, 'consecutive route repeated');
  last = g.r.layout;
  checkRoad(g.r);
  paths.add(JSON.stringify(g.r.points.map(p => [p.x / g.r.step, p.z / g.r.step])));
  stopCounts.add(g.r.stops.length);
  const style = ['early', 'late', 'assist'][i % 3];
  layouts.add(style + ':' + last);
  drive(g, style, 1 / [20, 30, 60][Math.floor(i / 3) % 3]);
}
assert.equal(paths.size, 16, 'expected eight shapes and their mirrors');
assert.equal(layouts.size, 16 * 3, 'drive every layout in all three styles');
assert.equal(stopCounts.size, 3);
assert(wrongTaps > 0);
assert.equal(types.size, 8);
console.log({ trips: 384, paths: paths.size, passengers, waits, crossings, wrongTaps });
