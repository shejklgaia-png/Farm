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
    if (g.mode === 'drive' && (e.kind==='stop'||e.red||e.walking) && !g.manual && e.s-g.s<24)brakeBus(g);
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
  assert.equal(g.missed+g.redRuns+g.escapes,0);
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

// Keep the actual signal, passengers and departure lane through route changes.
function checkSteering() {
  const g = newTrip(null, true);
  const stop = upcoming(g), cross = g.r.next;
  const here = pose(g.r, g.s);
  chooseTurn(g, 1);
  assert.equal(cross.turn, 1);
  chooseTurn(g, 1);
  assert.equal(cross.turn, 0);
  samePose(pose(g.r, g.s), here);
  moveBus(g);
  while (stop.s - g.s > 33) advance(g, 1 / 30);
  brakeBus(g);
  while (g.mode === 'drive') advance(g, 1 / 30);
  assert.equal(g.mode, 'board');
  advance(g, stop.duration);
  assert.equal(upcoming(g), cross);
  cross.red = true;
  cross.walking = false;
  moveBus(g);
  while (cross.s - g.s > 15) advance(g, 1 / 30);
  brakeBus(g);
  while (g.mode === 'drive') advance(g, 1 / 30);
  assert.equal(g.mode, 'red');
  advance(g, 1);
  const before = g.nav;
  const turn = before.turn === 1 ? -1 : 1;
  chooseTurn(g, turn);
  const after = g.nav;
  assert.equal(after.turn, turn);
  assert.notDeepEqual(after.via, before.via);
  assert.equal(g.t, 1);
  assert.equal(g.mode, 'red');
  assert.equal(upcoming(g), cross);
  chooseTurn(g, turn);
  assert.equal(cross.turn, 0);
  near(g.nav.arrival, before.arrival);
  assert.deepEqual(g.nav.via, before.via);
  chooseTurn(g, -1);
  chooseTurn(g, 1);
  assert.equal(g.nav.turn, 1);
  advance(g, cross.wait - 1);
  assert.equal(g.mode, 'green');
}
checkSteering();

let detours = 0, passedStops = 0, passedLights = 0, fled = 0;
function detourTrip(free, i) {
  const g = newTrip(null, free), start = pose(g.r, 0);
  const missed = g.r.stops[i % g.r.stops.length];
  const skipped = new Set(), chosen = new Set();
  const dt = 1 / [20, 30, 60][i % 3];
  let bends = free ? 1 + i % 6 : 0;
  g.assist = !free && i % 2 === 0;
  let red, walk;
  for (let frame = 0; g.mode !== 'done' && frame < 720 / dt; frame++) {
    const e = upcoming(g), target = g.r.stops[g.served] || g.r.depot;
    if (g.mode === 'ready' || g.mode === 'green') moveBus(g);
    if (g.mode === 'board') {
      assert.equal(e, target, 'skipped or reordered a stop');
      const p = pose(g.r, g.s);
      near(p.x, e.x - 2.4 * Math.cos(e.a));
      near(p.z, e.z + 2.4 * Math.sin(e.a));
      near(Math.cos(p.a - e.a), 1);
      const load = g.load + e.on.length - e.off.length;
      advance(g, e.duration + 0.01);
      assert.equal(g.load, load);
      continue;
    }
    if (g.mode === 'red' || g.mode === 'walk') {
      assert.equal(g.v, 0);
      advance(g, e.wait + 0.01);
      continue;
    }
    const d = e.s - g.s;
    if (e.kind === 'cross' && d < 40 && !chosen.has(e)) {
      chosen.add(e);
      if (!red || !walk) {
        if (!red) {
          red = e;
          e.red = true;
          e.walking = false;
        } else {
          walk = e;
          e.red = false;
          e.pedestrian = e.walking = true;
          e.people = [{ type: 1, id: 0, color: 1 }];
        }
        skipped.add(e);
      }
      if (free) {
        const old = pose(g.r, g.s);
        let t = g.nav.turn;
        if (bends > 0) {
          t = t === -1 ? 1 : -1;
          bends--;
          detours++;
        }
        if (t) chooseTurn(g, t);
        assert.equal(e.turn, t);
        assert.equal(g.nav.turn, t);
        samePose(old, pose(g.r, g.s));
      } else if (turnDue(g)) chooseTurn(g, e.turn);
    }
    if (g.mode === 'turn') chooseTurn(g, e.turn);
    const ignore = skipped.has(e) || (e === missed && !g.missed);
    if (!ignore && !g.manual && (e.kind === 'stop' || e.red || e.walking) && d <= 5 + i % 31) brakeBus(g);
    const load = g.load, total = g.total, served = g.served;
    const prediction = g.nav && g.nav.arrival;
    if (g.nav) {
      const end = g.nav.via[g.nav.via.length - 1];
      near(end.x, target.x);
      near(end.z, target.z);
      assert(prediction >= g.s - 1e-6);
      assert(g.r.segments.length <= 5, 'street history grew');
    }
    const old = pose(g.r, g.s);
    const s = g.s;
    advance(g, dt);
    if (e === upcoming(g)) continue;
    samePose(old, pose(g.r, s));
    if (e.kind === 'cross' && prediction != null) near(g.nav.arrival, prediction);
    if (!ignore) continue;
    assert.equal(g.mode, 'drive', 'unrequested stop');
    assert(g.v > 0);
    assert.equal(g.reaction.event, e);
    assert.equal(g.load, load);
    assert.equal(g.total, total);
    assert.equal(g.served, served);
    if (e === missed) {
      assert.equal(g.reaction.kind, 'wave');
      assert.equal(g.r.stops[g.served], missed);
      assert(g.nav.arrival > g.s + g.r.step);
    } else assert.equal(g.reaction.kind, e === red ? 'red' : 'escape');
  }
  assert.equal(g.mode, 'done');
  assert.equal(g.load, 0);
  assert.equal(g.served, g.r.stops.length);
  assert.equal(g.total, g.r.stops.reduce((n, s) => n + s.on.length, 0));
  assert.equal(g.missed, 1);
  assert.equal(g.escapes, 1);
  assert.equal(g.redRuns, 1);
  assert(!g.reaction);
  samePose(start, pose(g.r, g.s));
  passedStops += g.missed;
  passedLights += g.redRuns;
  fled += g.escapes;
}
for (let i = 0; i < 96; i++) {
  detourTrip(false, i);
  detourTrip(true, i);
}
console.log({ recoveryTrips: 192, detours, passedStops, passedLights, fled });
