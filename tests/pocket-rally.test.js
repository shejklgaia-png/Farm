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
  fleet, parts, colors, tune, profile, install, zones, jobs, world, generate, roadPoint, wrap, distance,
  accessPlan,visitPath,visitSample,exitDriveway,roadSide,siteRoute,siteLeft,siteDistance,setSite,roadY, services, navigate, remaining, lotPoint,lotVehicle,startLot,footPaths,footSample,walkTime, roadside, serviceCar, buyNew, lotFor, bid, nextLot,
  setDestination, clearNavigation, selectedExit, buttonAngle,steerWheel,padTech,padAngle,turnPad,endPad, switchControls, turnPoint, raceControl, manualDrive,
  allowed, route, firstTurn, driver, pose, trafficNear, tangent, geometry, enter, getPath, newGame, command, advance, choices, bendLimit
} = new Function('Math', script[1] + `
  return {fleet,parts,colors,tune,profile,install,zones,jobs,world,generate,roadPoint,wrap,distance,
    accessPlan,visitPath,visitSample,exitDriveway,roadSide,siteRoute,siteLeft,siteDistance,setSite,roadY,services,navigate,remaining,lotPoint,lotVehicle,startLot,footPaths,footSample,walkTime,roadside,serviceCar,buyNew,lotFor,bid,nextLot,
    setDestination,clearNavigation,selectedExit,buttonAngle,steerWheel,padTech,padAngle,turnPad,endPad,switchControls,turnPoint,raceControl,manualDrive,
    allowed,route,firstTurn,driver,pose,trafficNear,tangent,geometry,enter,getPath,newGame,command,advance,choices,bendLimit};
`)(math);
const stars = world.stars;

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

// Seeded topology must be repeatable, reachable, and genuinely non-orthogonal.
let joins = 0, routes = 0;
const signature = m => m.roads.map(e => [e.a,e.b,e.len.toFixed(2)]);
const signatures = new Set();
for (const id of [1, 71, 729, 20261217, 383263, 4294967295]) {
  const city = generate(id);
  assert.deepEqual(signature(city), signature(generate(city.seed)));
  signatures.add(JSON.stringify(signature(city)));
  assert.equal(city.starts.length, 9);
  assert.equal(city.islands.length,5);assert.equal(city.links.length,5);
  assert.equal(new Set(city.roads.map(e=>e.ward)).size,45);
  assert(city.links.every(e=>e.width>=11&&e.run>300));
  assert(city.roads.every(e=>Number.isFinite(e.length3)));
  assert.equal(new Set(city.stars).size, 16);
  assert(city.points.some(p => p.arms.length === 3));
  assert(city.points.some(p => p.arms.length === 4));
  const angles = city.ways.flatMap(w => w.choices.map(q => q.angle));
  assert(new Set(angles).size > 60 && Math.max(...angles) > 118);
  assert(city.roads.some(r => r.len > 165));
  assert(city.roads.some(r => r.len < 85));
  assert(city.roads.some(r => r.points.some(p => distance(p, city.nodes[r.a]) +
    distance(p, city.nodes[r.b]) > distance(city.nodes[r.a], city.nodes[r.b]) + .5)));
  for (const v of city.points) assert(v.arms.length >= 2 && v.arms.length <= 4);
  for (const w of city.ways) {
    assert.equal(w.choices.length, new Set(w.choices.map(q => q.t)).size);
    assert(w.choices.every(q => q.radius > 8.6));
    assert(w.choices.every(q => !q.t || Math.sign(q.delta) === q.t), 'misleading direction');
    assert(w.choices.some(q => q.t === w.auto), 'no default route');
  }
}
assert.equal(signatures.size, 6);
// The fast bounds check must keep every possible contact and every car in view.
function withinReach(p, pos) {
  for (const reach of [2.19, 180]) for (const side of [-1,1]) {
    assert(trafficNear(p, {x:pos.x+side*(reach-.001), z:pos.z}, reach));
    assert(trafficNear(p, {x:pos.x, z:pos.z+side*(reach-.001)}, reach));
  }
  assert(!trafficNear(p, {x:pos.x+3000, z:pos.z}, 180));
}
const bends = new Set();
for (const [h, w] of world.ways.entries()) {
  for (const lane of [-6, -3.5, -2, 2, 6]) {
    for (const fraction of [0,.1,.35,.76,1]) {
      const a = roadPoint(h, w.len * fraction, lane);
      withinReach(driver(h, w.len * (1-fraction), lane), a);
      const b = roadPoint(h ^ 1, w.len * (1-fraction), -lane);
      near(a.x,b.x); near(a.z,b.z); near(Math.cos(a.a-b.a),-1);
    }
    for (const q of w.choices) for (const sway of [0,3.4]) {
      const reach = world.nodes[w.to].r;
      const p = driver(h,reach,lane);
      const a = pose(p);
      enter(p,q.t,sway);
      samePose(a, pose(p));
      assert.equal(p.h,q.h);
      assert.equal(p.i,world.ways[q.h].to);
      assert(p.arc.len > 0);
      near(p.arc.len,q.length-q.delta*lane);
      bends.add(Math.round(p.arc.len));
      p.arc.s=p.arc.len/2;
      withinReach(p, pose(p));
      near(Math.cos(pose(p).a-a.a-q.delta/2),1);
      const geo=geometry(p);
      assert(Object.values(geo).every(Number.isFinite) && geo.stretch > 0);
      p.arc.s=p.arc.len;
      const end=pose(p);
      p.arc=null;
      samePose(pose(p),end);
      near(p.left,world.ways[q.h].len-reach);
      joins++;
    }
  }
}
assert(bends.size>30);
for (const h of world.starts) {
  const incoming = route({h}, world.ways[0].to, 0, true);
  assert.equal(incoming.at(-1), 0, 'road zero is a valid required arrival');
}
for (const h of world.starts.concat(world.starts.map(n=>n^1),[0,1,2,3,4,5])) {
  for (const v of world.points) {
    const r=route({h},v.id);
    assert.equal(r[0],h);
    assert.equal(world.ways[r[r.length-1]].to,v.id);
    for (let k=1;k<r.length;k++) {
      assert.notEqual(r[k-1]^1,r[k]);
      assert.equal(world.ways[r[k-1]].to,world.ways[r[k]].from);
      assert(allowed({h:r[k-1]},firstTurn(r.slice(k-1))));
    }
    // All queries may share the search, but never a mutable response.
    const copy = r.slice();
    r.pop();
    const byDistance = route({h}, v.id, null, true);
    assert.equal(world.ways[byDistance.at(-1)].to, v.id);
    assert.deepEqual(route({h}, v.id), copy);
    routes++;
  }
}

// Purchasing unlocks a part across the fleet. Equipping and painting are per car.
assert.equal(new Set(fleet.map(f => f[0])).size, fleet.length);
const legacy=profile().cars.slice(0,15);
legacy.push({...legacy[2],series:2,paint:colors[4],odo:2400});
const migrated=profile({cars:legacy,n:15});
assert.equal(migrated.n,20);assert.deepEqual(migrated.cars[20],legacy[15]);
assert.equal(migrated.cars[15].body,'motoGP');
assert.equal(fleet.length,20);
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

// Two sustained speeds. Service brake steps down, handbrake always targets zero.
const speeds=[];
for (const n of [1,2]) {
  const g=clearRoad(newGame('free',profile()));
  g.p=driver(world.ways.findIndex(w=>!w.road.site&&w.road.run>160));
  press(g,'gas',n); assert.equal(g.gas,n);
  advance(g,1);speeds.push(g.p.v);
  press(g,'gas',4);assert.equal(g.gas,2);
  g.p.v=100;
  press(g,'brake');assert.equal(g.gas,1);assert.equal(g.brake,1);
  advance(g,.5);assert(g.p.v<100 && g.p.v>55);
  advance(g,1);near(g.p.v,55);assert(!g.brake);
  press(g,'brake');assert.equal(g.gas,0);
  advance(g,3);near(g.p.v,0);
  press(g,'gas');assert(!g.brake);
  g.p.v=100;press(g,'hand');assert.equal(g.gas,0);assert.equal(g.brake,2);
  advance(g,.5);assert(g.p.v<60);
  advance(g,2);near(g.p.v,0);
  press(g,'gas');assert.equal(g.gas,1);assert(!g.brake);
}
assert(speeds[0]>0 && speeds[0]<speeds[1]);

const street = clearRoad(newGame('free', profile()));
const both=world.ways.findIndex(w=>w.choices.length===3&&w.choices[2].radius<21&&w.choices[2].radius>12&&w.choices[1].angle<33);
assert(both>=0);
street.p=driver(both);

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
street.p = driver(world.ways.findIndex(w=>!w.choices.some(q=>q.t===-1)),30);
press(street, 'driftL');
assert.equal(street.p.queued, 0, 'turn off the map');

function corner(key, speed) {
  const g = clearRoad(newGame('free', profile()));
  g.p=driver(both);g.p.left = tangent(g.p) + .01;
  g.p.v = speed;
  press(g, 'gas', 2);
  press(g, key);
  advance(g, 1 / 90);
  assert(g.p.arc && !g.p.queued && !g.p.slide);
  return g;
}
const grip = corner('gripR', 110), drift = corner('driftR', 110);
near(grip.p.v, bendLimit(grip.s,world.ways[both].choices[2]));
assert(drift.p.v > grip.p.v && drift.p.arc.fast);
assert.equal(drift.drifts, 1);
assert.equal(drift.combo, 1);
const queued=choices(drift.p).find(q=>q.t);
if(queued)press(drift,queued.t>0?'gripR':'gripL'); // The next reservation cannot change the bend in progress.
assert.equal(drift.p.arc.dir, 1);
while(drift.p.arc)advance(drift,1/90);
if(queued)assert.equal(drift.p.queued,queued.t);
assert(drift.p.boost > 0 && drift.earned > 0);
press(drift, 'brake');
assert.equal(drift.p.boost, 0);
for (const g of [grip, corner('driftL', 35), corner('driftR', 164)]) {
  for(let i=0;g.p.arc&&i<400;i++)advance(g,1/90);
  assert(!g.p.arc && !g.p.boost && !g.drifts && !g.earned);
}

// A star can pay only once, including after restoring the saved mask.
let mask = 0;
for (const i of [...stars, ...stars]) {
  const start = driver(world.nodes[i].arms[0]^1, world.nodes[i].r+1);
  const g = clearRoad(newGame('free', profile({stars: mask}), 0, start));
  g.goal = i;
  press(g, 'gas', 2);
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
    const atGoal = target && p.i === target;
    const pass = skipFirst && !missed && atGoal;
    if (g.wait) {
      assert(atGoal && stops.includes(g.mode));
      near(p.v, 0);
      press(g, 'gas');
      assert.equal(g.gas, 0);
    } else if (!g.count) {
      if (atGoal && stops.includes(g.mode) && !pass && !p.arc && p.left <= tangent(p)+16) {
        press(g, 'hand');
      } else {
        // Avoid a slower car in our lane when the adjacent lane is clear.
        // Use only the public lane buttons and positions visible ahead.
        if (g.mode === 'taxi' && !p.arc && p.lane === p.aim && p.left > tangent(p)+6) {
          const ahead = g.traffic.filter(a => !a.arc && a.h===p.h && a.left<p.left+5 && a.left>p.left-30);
          if (ahead.some(a=>a.lane===p.lane) && !ahead.some(a=>a.lane!==p.lane)) {
            press(g,p.lane===-6?'laneR':'laneL');
          }
        }
        const next = atGoal && g.goals[stage + 1];
        const turn = g.mode === 'escape' ? (allowed(p, 1) ? 1 : -1)
          : firstTurn(next ? route(p, next) : getPath(g));
        const slide = turn && !stops.includes(g.mode);
        if (!p.arc && turn && allowed(p,turn) && p.queued !== turn) {
          press(g, (slide ? 'drift' : 'grip') + (turn < 0 ? 'L' : 'R'));
        }
        if (slide && !p.arc && p.left < tangent(p)+22 && p.v > g.s.hi - 2) {
          if (!g.brake) press(g, 'hand');
        } else if (g.gas < 2 && (!g.brake || p.v <= g.s.hi - 8 || !turn || p.arc)) {
          press(g, 'gas', 2);
        }
      }
    }
    const prevWait = g.wait;
    advance(g, dt);
    if (!prevWait && g.wait) waits++;
    if (pass && p.i !== target) {
      assert.equal(g.stage, stage);
      const path = getPath(g);
      assert(path.length > 2);
      assert.equal(world.ways[path[path.length-1]].to, target);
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
  for(let i=0;g.p.arc&&i<400;i++)advance(g,1/90);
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
  press(fail, 'hand');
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
// Traffic approaches from all other arms. Reserve the junction even
// against green traffic, with no car removal, reversal or teleport.
for (const sign of [-1,1]) for(const drift of [false,true]){
  const h=world.ways.findIndex(w=>w.choices.length===3&&!world.nodes[w.to].lights&&
    w.choices.every(q=>!q.t||q.angle>55));
  assert(h>=0);
  const g=clearRoad(newGame('free',profile()));
  g.p=driver(h);const r=tangent(g.p);
  g.p.left=r+18;g.p.v=86;
  const cars=choices(g.p).map(q=>({...driver(q.h^1,r+9),cruise:18}));
  g.traffic=cars.slice();
  press(g,(drift?'drift':'grip')+(sign<0?'L':'R'));press(g,'gas',2);
  let entered=false;
  for(let i=0;i<240;i++){
    const before=cars.map(a=>a.left);
    advance(g,1/60);
    if(g.p.arc)entered=true;
    if(entered&&!g.p.arc)break;
    assert.equal(g.traffic.length,cars.length);
    cars.forEach((a,k)=>{
      assert.equal(g.traffic[k],a);
      assert(!a.arc&&a.left>=r+5&&a.left<=before[k]);
      assert(before[k]-a.left<=a.cruise/60+1e-7);
    });
  }
  assert(entered&&!g.p.arc&&g.hurt===0);
  advance(g,.15);
  assert(cars.every(a=>a.left<r+4),'traffic did not resume after exit');
}
// A late reservation can meet a car already in the junction. Keep that car
// moving, and suppress only its overlap until the two have separated.
{
  const h=world.ways.findIndex(w=>w.choices.length===3&&w.choices[2].angle>65);
  const g=clearRoad(newGame('free',profile()));
  g.p=driver(h);g.p.left=tangent(g.p)+.05;g.p.v=75;
  const other=driver(h);other.cruise=9;
  enter(other,1);g.traffic.push(other);
  press(g,'gripR');press(g,'gas',2);advance(g,.08);
  assert(g.p.arc&&other.arc.s>.6&&other.clearing&&g.hurt===0);
  advance(g,1.7);
  assert(!other.clearing);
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
  g.traffic = [{...driver(g.p.h^1,world.ways[g.p.h].len-g.p.left+6,-g.p.lane),cruise:15}];
  press(g, 'gas', 2);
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
// Highway access is only through a junction. Cross streets cannot spawn on its deck.
const deck = newGame('free', profile(),5);
assert.equal(deck.road,5);
assert(world.ways[deck.p.h].road.kind==='express');
assert(deck.traffic.every(a=>distance(pose(a),pose(deck.p))>52));
const grid = newGame('race', profile());
assert(grid.rival.left < grid.p.left && grid.rival.lane !== grid.p.lane);
console.log({joins, routes, cars: fleet.length, stars: stars.length, wins, losses: lossesCount});

// Road samples stay level at junction tangents, and reverse approaches see
// equal heights with opposite grades. Entering and leaving a tunnel is local.
let slopes = 0;
for (const e of world.roads) {
  near(roadY(e,e.lo),world.nodes[e.a].y);
  near(roadY(e,e.hi),world.nodes[e.b].y);
  assert(e.length3+1e-6 >= e.len);
  for (const t of [.1,.25,.5,.8]) {
    const s=e.lo+e.run*t, a=geometry(driver(e.id,e.len-s)), b=geometry(driver(e.id^1,s));
    near(a.alt,b.alt);near(a.grade,-b.grade);
    assert(Math.abs(a.grade)<.29);
    if(e.tunnel)assert.equal(a.tunnel,+(t>.22 && t<.78));
    slopes++;
  }
}
assert(world.roads.some(e=>e.high>.21));
assert(world.roads.some(e=>e.tunnel));
assert(world.points.filter(n=>n.bridge).every(n=>n.y-n.floor>7.49));
assert.equal(world.sites.length,100);
assert(!html.includes('warp.') && !html.includes("btn('from."));
assert.equal(world.nodes.filter(n=>n?.site).length,0);
for(let country=0;country<5;country++){
 const group=world.sites.filter(s=>s.city===country);
 assert.deepEqual(services.map((_,k)=>group.filter(s=>s.type===k).length),[3,3,3,2,4,5])
}
let arrivals=0;
for (let i=0;i<services.length;i++) {
  const g=clearRoad(newGame('free',profile()));
  const origin=pose(g.p);
  const previous=navigate(g,'drive',3);
  const v=navigate(g,'site',i);
  assert(v && previous && g.via===v.id && g.goal===previous.id);
  samePose(pose(g.p),origin);
  const alternatives=world.sites.filter(s=>s.type===i).map(s=>siteRoute(g.p,s).metres);
  near(v.metres,Math.min(...alternatives));
  assert.equal(world.sites[v.id-1].type,i);
  press(g,'gas',2);
  for(let tick=0;tick<2500 && !g.parked;tick++){
    const turn=firstTurn(getPath(g));
    if (!g.p.arc && turn && !g.p.queued) press(g,turn<0?'gripL':'gripR');
    if (!g.p.lot && !g.p.arc && world.ways[g.p.h].road.site?.id===v.id && g.p.left<siteLeft(world.sites[v.id-1],g.p.h)+3 && !g.brake) press(g,'brake',2);
    advance(g,.05);
  }
  assert.equal(g.parked,v.id,'missed '+services[i][0]);
  assert.equal(g.p.v,0);
  const arrived=pose(g.p);
  exitDriveway(g);
  samePose(pose(g.p),arrived);advance(g,22);assert(!g.p.lot);
  assert.equal(g.via,null);
  assert.equal(getPath(g).slice(-1)[0],previous.h);
  assert(!roadside(g));arrivals++;
}
for (const [kind,len] of [['zone',zones.length],['drive',4]]) {
  const g=newGame('free',profile()),start=pose(g.p);
  for(let i=0;i<len;i++){
    const dest=navigate(g,kind,i);
    assert(dest && g.goal===dest.id);
    if(kind==='drive')assert.equal(world.ways[getPath(g).slice(-1)[0]].road.sight,i);
    samePose(pose(g.p),start);
  }
}
const during=newGame('delivery',profile());
const pickup=during.goal;
assert(!navigate(during,'zone',1) && !navigate(during,'site',3));
assert(navigate(during,'site',5) && during.goal===pickup);
const bent=corner('driftR',98);
advance(bent,.16);
const resumed=newGame('free',profile(),0,bent.p);
samePose(pose(bent.p),pose(resumed.p));
assert(bent.fx.trail && bent.fx.tracks.length && bent.fx.slip>.75 && bent.fx.lean>0);
const sharp=world.ways.findIndex(w=>w.choices.some(q=>q.t && q.angle>83));
assert(sharp>=0);
const marks=clearRoad(newGame('free',profile()));
marks.p=driver(sharp);marks.p.v=100;marks.p.left=tangent(marks.p)+.5;
const side=choices(marks.p).find(q=>q.t && q.angle>83).t;
press(marks,side<0?'gripL':'gripR');
assert(marks.fx.lead*side>0);
press(marks,'gas',2);advance(marks,.28);
assert(marks.fx.tracks.length && marks.fx.slip>0 && marks.fx.slip<.6 && !marks.fx.trail);
const pedal=clearRoad(newGame('free',profile()));
press(pedal,'gas',2);advance(pedal,1);
assert(pedal.fx.dive>.35 && pedal.car.fuel<100 && pedal.car.odo>0);
press(pedal,'hand');advance(pedal,.21);
assert(pedal.fx.dive<-.55 && pedal.fx.zoom>.02);
pedal.p.boost=.9;press(pedal,'gas',2);advance(pedal,.28);
assert(pedal.fx.zoom<-.05);
assert(loaded.car.hp<100 && loaded.fx.hit>0);
const empty=clearRoad(newGame('free',profile()));
empty.car.fuel=0;press(empty,'gas',2);advance(empty,3);
assert(empty.p.v<=32);

const funds=profile({cash:8000,lotSeed:77});
funds.cars[0].fuel=54;funds.cars[0].hp=33;
assert(serviceCar(funds,'fuel',25));
assert.equal(funds.cars[0].fuel,79);
assert(serviceCar(funds,'hp',100));assert.equal(funds.cars[0].hp,100);
assert(!serviceCar(funds,'hp',25));assert.equal(funds.cash,8000-25-108);
assert(buyNew(funds,4));assert(!buyNew(funds,4));
assert.equal(funds.cars[funds.n].body,'ambulance');
assert.equal(funds.cars[funds.n].series,1);
const wallets=[[],[]],prices=new Set(),cabins=new Set(),paintwork=new Set();
let counters=0;
for(let i=0;i<640;i++){
  let s=profile({cash:5000,lotSeed:71,lot:i});
  const lot=lotFor(s);
  const {car,market,value,offset}=lot;
  assert.equal(value,Math.round(market*(100+offset)/100));
  assert(Math.abs(offset)<=18 && car.series===2 && car.hp<100 && car.odo>0);
  cabins.add([car.seat,car.cabin,car.steering].join());
  paintwork.add([car.paint,car.wing,car.roof].join());
  prices.add(offset);
  let result;
  for(let j=0;j<40;j++){
    result=bid(s,j%3===2?3:1);
    assert(result);
    if(result.won)break;
    assert.equal(s.cash,5000);
    assert.equal(lotFor(s).leader,result.leader);
    assert.equal(lotFor(s).price,result.price);
    counters++;
    const copy=profile(JSON.parse(JSON.stringify(s)));
    assert.deepEqual(lotFor(copy),lotFor(s));
    s=copy;
  }
  assert(result.won && s.cash===5000-result.price);
  assert.deepEqual(profile(JSON.parse(JSON.stringify(s))).cars[s.n],car);
  if(lot.luxury<.28)wallets[0].push(result.price/value);
  if(lot.luxury>.8)wallets[1].push(result.price/value);
}
const average=a=>a.reduce((sum,v)=>sum+v,0)/a.length;
assert(prices.size===37 && cabins.size>28 && paintwork.size>80 && counters>640);
assert(wallets.every(a=>a.length>20) && average(wallets[1])>average(wallets[0])+.12);
const broke=profile({cash:0}),before=lotFor(broke);
assert(!bid(broke) && !buyNew(broke,0));
assert.deepEqual(lotFor(broke),before);
nextLot(broke);
assert.equal(broke.cash,0);assert.equal(broke.round,0);
console.log({slopes,arrivals,counters,auctionPriceRatios:wallets.map(average)});

// A selected map route should drive itself from rest. No steering, acceleration
// or braking events are injected on the way to these destinations.
let guidedTrips=0,guidedTurns=0;
function ride(g,site=false){
  const id=site?g.via:g.goal, final=site?null:g.finishRoad;
  let steps=0;
  while((site?!g.parked:g.goal)&&steps++<10500){
    const old=g.p.h, expected=getPath(g)[1];
    advance(g,.1);
    if(old!==g.p.h){
      assert.equal(g.p.h,expected);
      assert(!g.p.arc.slide && !g.p.arc.fast && !g.p.queued);
      guidedTurns++;
    }
  }
  assert.equal(site?g.parked:g.goal,site?id:null,'missed map destination');
  if(site){
    const shop=world.sites[id-1];
    assert.equal(world.ways[g.p.h].road.site,shop);
    assert(g.p.lot&&g.p.lot.path.plan.site===shop);
    const room=g.p.lot.path.plan;
    near(g.p.lot.sample.y,room.bay);
    const bay=lotPoint(shop,room.flow*(room.ramp?5.2:room.berth),room.bay);
    near(distance(bay,pose(g.p)),0);near(bay.y,pose(g.p).y);
    if(room.ramp)assert(bay.y<shop.center.y-2.6)
  }else assert.equal(g.p.i,id);
  if(final!=null)assert.equal(g.p.h,final);
  assert(!g.p.v&&!g.gas&&!g.go);
  const stopped=pose(g.p);advance(g,1);samePose(stopped,pose(g.p));
  guidedTrips++;
}
for(const [kind,len] of [['zone',zones.length],['drive',4],['site',services.length]]){
  for(let i=0;i<len;i++){
    const g=clearRoad(newGame('free',profile(),(i+2)%zones.length));
    const here=pose(g.p);
    assert(navigate(g,kind,i));
    samePose(here,pose(g.p));
    assert(g.go && g.gas===1 && !g.brake,'start on a map selection');
    ride(g,kind==='site');
  }
}
assert(guidedTurns>10);
for(const shop of world.sites){
 const e=world.ways[shop.h].road;
 assert(e.site===shop&&!e.tunnel&&!e.bridge&&!e.link);
 assert(shop.s-e.lo>=21&&e.hi-shop.s>=21);
 assert(world.points.every(n=>distance(shop.center,n)>=n.r+17));
 for(const h of [shop.h,shop.h+1]){
  const g=clearRoad(newGame('free',profile({oneHand:!!(h&1)})));
  const target=siteLeft(shop,h);
  g.p=driver(h);setSite(g,shop.id);
  assert.deepEqual(getPath(g),[h]);
  near(siteRoute(g.p,shop).metres,(g.p.left-target)*e.factor);
  ride(g,true);
  const plan=accessPlan(g,shop),entry=visitPath(plan,false),out=visitPath(plan,true);
  const hand=(shop.city===0||shop.city===2)?-1:1;
  assert.equal(roadSide(h,target),hand);
  assert.equal(plan.near,(h&1?-shop.side:shop.side)===hand);
  assert.equal(entry.legs.some(l=>l.pass==='traffic'),!plan.near);
  assert(out.legs.some(l=>l.pass==='merge'));
  // A three-point swept envelope covers the front, centre and rear.
  // Check the closest parts of islands, bridge rails and occupied spaces.
  const fixed=[];
  const baseLane=plan.lane-(plan.deep?4.08:0);
  for(const [u,v] of plan.pumps)for(const a of [-.62,0,.62])
   fixed.push([u+a,baseLane+v,1.34]);
  for(const j of [-1,1]){
   if(plan.box)fixed.push([j*(plan.door/2+.14),plan.wall,1.16]);
   if(plan.canal)for(const d of [-1,1])for(const v of [2.3,4.4])
    fixed.push([j*plan.gate+d*2.4,v,1.2]);
  }
  if(plan.k===2||plan.k===3)for(const dy of [-1,0,1])
   fixed.push([plan.flow*4.35,plan.bay+dy,2.02]);
  function clearance(sample){
   for(const f of [-1.08,0,1.08]){
    const u=plan.flow*(sample.x+Math.sin(sample.angle)*f);
    const v=sample.y+Math.cos(sample.angle)*f;
    for(const [a,b,r] of fixed)assert((u-a)**2+(v-b)**2>r*r,'blocked driveway '+shop.id)
   }
  }
  for(const path of [entry,out]){
   assert(path.legs.some(l=>l.pass==='bike'||shop.city!==4&&l.pass==='walk'));
   let pose=visitSample(path,0);
   for(let i=1;i<=240;i++){
    const next=visitSample(path,path.time*i/240);clearance(next);
    assert(Math.hypot(next.x-pose.x,next.y-pose.y)<.6);
    assert(Math.cos(next.angle-pose.angle)>.87);
    pose=next
   }
  }
  const a=visitSample(entry,entry.time),b=visitSample(out,0),c=visitSample(out,out.time);
  near(a.x,plan.ramp?5.2:plan.berth);near(a.y,plan.bay);near(b.x,a.x);near(b.y,a.y);near(Math.cos(b.angle-a.angle),1);
  if(plan.staff){
   assert(plan.box&&!plan.through&&plan.bay>plan.wall);
   assert(entry.legs.some(l=>/受付/.test(l.action)))
  }
  if(plan.k===5){
   assert(plan.pumps.length&&plan.through&&!entry.legs.concat(out.legs).some(l=>l.back));
   assert(plan.pumps.every(([x,y])=>y>=1.5&&plan.lane+y-(plan.deep?4.08:0)<plan.wall))
  }
  if(plan.k===2||plan.k===3){
    const before=g.car;g.car={...before};
    const newer=accessPlan(g,shop),pickUp=visitPath(newer,true);
    assert(newer.delivery&&newer.parkedCar===before);
    for(const dy of [-1,0,1])fixed.push([0,plan.bay+dy,2.02]);
    for(let j=0;j<=240;j++)clearance(visitSample(pickUp,pickUp.time*j/240));
    near(visitSample(pickUp,0).x,-4.35);near(visitSample(pickUp,pickUp.time).x,15);
    g.car=before
  }
  near(c.x,15);near(c.y,plan.exitY);near(Math.sin(c.angle),1);
  if(shop.city===2&&!plan.through&&!plan.staff)assert(plan.reverse&&!out.legs.some(l=>l.back));
  exitDriveway(g);assert(!roadside(g)&&!g.parked);
  assert(g.p.lot?.path.out&&g.go);
  const start=pose(g.p),meters=g.car.odo;
  command(g,'brake');advance(g,.3);samePose(start,pose(g.p));
  command(g,'gas');
  let last=start;
  for(let frame=0;g.p.lot&&frame<800;frame++){
    advance(g,1/30);const pos=pose(g.p);
    assert(distance(pos,last)<.7&&Math.abs(pos.y-last.y)<.4);
    last=pos
  }
  assert(!g.p.lot&&!g.parked&&!g.go&&g.car.odo>meters+12);
  near(distance(last,lotVehicle(out,c)),0);
  near(g.p.left,target-30);assert(g.p.h===h&&g.p.left>tangent(g.p));
  near(g.p.lane,hand*(plan.near?6:2));near(g.p.v,0);
  g.p=driver(h,target-2);
  const pass=siteRoute(g.p,shop);
  assert(pass.metres>0&&pass.path.length>1&&pass.h!==h);
  g.passedShop=null;g.p=driver(h,target+5);g.p.v=36;g.go=true;
  press(g,'brake');advance(g,1);
  assert(g.p.lot&&!g.parked);advance(g,22);
  assert.equal(g.parked,shop.id);
  exitDriveway(g);advance(g,22);g.p=driver(h,target+6);g.gas=1;g.go=true;g.p.v=55;
  advance(g,1);assert(!g.parked&&g.p.v>0);
 }
}
// A pedestrian has a single bounded path shared by normal driving and
// facility access. Test both reversals and actual world-space clearance.
const feet=zones.map(()=>[0,0]),keys=new Set();
for(const e of world.roads){
 const paths=footPaths(e);
 assert.equal(paths,footPaths(e));
 if(e.bridge||e.link||e.tunnel||e.zone===5){assert.equal(paths.length,0);continue}
 feet[e.zone][1]+=2*Math.max(0,e.run-14);
 if(e.site)assert(paths.some(w=>w.site===e.site&&!w.bike));
 for(const w of paths){
  if(!w.bike)feet[e.zone][0]++;
  assert(!keys.has(w.key));keys.add(w.key);
  assert(w.a>=e.lo+6.99&&w.b<=e.hi-6.99);
  const width=w.b-w.a;
  for(const edge of [2,3]){
   const time=(edge*width-w.phase)/w.speed;
   const before=footSample(w,time-.01,null,{}),after=footSample(w,time+.01,null,{});
   near(before.s,after.s);near(before.speed,-after.speed)
  }
  for(let i=0;i<=10;i++){
   const pos=roadPoint(e.id,w.a+width*i/10,w.side*(e.width+w.v));
   for(const n of world.points){
    if(Math.abs(pos.x-n.x)>n.r+6||Math.abs(pos.z-n.z)>n.r+6)continue;
    assert(distance(pos,n)>n.r+4.4,'junction or crossing intrusion')
   }
  }
 }
}
const rates=feet.map(([count,len])=>count*100/(len||1));
assert(rates[1]>rates[2]&&rates[2]>rates[6]&&rates[6]>rates[0]);
assert(rates[0]>rates[3]&&rates[3]>rates[4]&&rates[5]===0);
console.log({sidewalks:keys.size,density:rates.map(n=>+n.toFixed(1))});

// Live traffic and crossing users are part of the same simulation as the
// parking manoeuvre. Arrange an approaching driver at the outbound stop.
let checks=0,waited=0;
for(const shop of world.sites)for(const h of [shop.h,shop.h+1]){
 const game=clearRoad(newGame('free',profile()));
 const lane=(shop.city===0||shop.city===2)?-2:2;
 game.p=driver(h,siteLeft(shop,h));
 const other=h^1,car=driver(other,siteLeft(shop,other)-5,lane);
 car.id=2;car.cruise=12;game.traffic=[car];
 const walk=footPaths(world.ways[h].road).find(w=>w.site);
 const sample=()=>footSample(walk,walkTime(game),game.walkDelay,{});
 const old=sample();startLot(game,shop);assert.deepEqual(sample(),old);
 advance(game,.25);
 assert(car.left<siteLeft(shop,other)-5||car.arc||car.h!==other);
 advance(game,23);assert.equal(game.parked,shop.id);
 const atRest=sample();exitDriveway(game);assert.deepEqual(sample(),atRest);
 const l=game.p.lot.path,merge=l.legs.find(r=>r.pass==='merge');
 advance(game,merge.start-.5);
 const approaching=driver(h,siteLeft(shop,h)-15-l.plan.outGate+11,lane);
 approaching.cruise=10;approaching.id=8;game.traffic=[approaching];
 let seen=false;
 for(let j=0;game.go&&j<460;j++){
  advance(game,.05);
  if(game.p.lot?.action==='本線の車を先に通す')seen=true
 }
 assert(!game.p.lot&&!game.parked&&!game.go);checks++;
 if(seen)waited++
}
assert(waited>0);
console.log({driveways:checks,mergeWaits:waited});
// Starting at either end of the same trunk, the far city's address must
// remain routable before the first destination blocks have been drawn.
for(const e of world.links)for(let dir=0;dir<2;dir++){
  const g=clearRoad(newGame('free',profile({oneHand:!!dir})));
  g.p=driver(e.id+dir);
  const before=pose(g.p),city=e.link[1-dir];
  assert(navigate(g,'ward',city*9));samePose(before,pose(g.p));
  assert.equal(world.nodes[g.goal].city,city);
  ride(g);
}
for(let i=0;i<45;i++){
  const g=clearRoad(newGame('free',profile()));
  assert(navigate(g,'ward',i));
  assert.equal(world.ways[g.finishRoad].road.ward,i);
}
// A manual reservation takes precedence at one junction only. The next
// guidance instruction is recalculated on the actual road taken.
for(const racing of [false,true]){
  const g=clearRoad(newGame('free',profile({racing})));
  g.p=driver(both);g.p.left=tangent(g.p)+.1;
  const [left,,right]=choices(g.p);
  assert(setDestination(g,world.ways[left.h].to,left.h));
  assert.equal(selectedExit(g).h,left.h);
  if(racing){
    // With no steering, the map must still drive through the junction.
    ride(g);continue;
  }
  press(g,'gripR');
  assert.equal(selectedExit(g).h,right.h);
  for(let i=0;i<10&&!g.p.arc;i++)advance(g,.1);
  assert.equal(g.p.h,right.h);

  assert(!g.p.queued);
  assert.equal(selectedExit(g).h,getPath(g)[1]);
  ride(g);
  assert(navigate(g,'zone',4));
  press(g,'hand');advance(g,.6);
  assert(!g.navGas&&!g.gas&&!g.p.v&&g.goal);
  clearNavigation(g);assert(!g.goal&&!g.via);
  assert(navigate(g,'zone',3));
  clearNavigation(g);assert(!g.go&&!g.gas&&!g.navGas);
}
assert(!selectedExit(newGame('delivery',profile())));
const settings=profile({hand:'left',sim:true,orbit:0,tilt:555});
assert.equal(settings.orbit,0);assert.equal(settings.tilt,400);
assert.equal(settings.hand,'left');assert.equal(profile().hand,'right');
// Manual steering changes world heading, even between junctions.
const straight=world.ways.findIndex(w=>w.road.run>100&&!w.road.tunnel);
function manual(sim,speed=55,h=straight){
  const g=clearRoad(newGame('free',profile({sim,racing:!sim})));
  g.p=driver(h);g.p.v=speed;press(g,'gas',speed>55?2:1);
  return g
}
// Upgrade old settings without changing a player's mode. The one-handed
// layout uses the simulator physics, with its own persistent selection.
assert(!profile().sim&&!profile().oneHand&&!profile().racing);
assert(profile({sim:true}).sim&&profile({sim:true}).oneHand);
assert(!profile({racing:true}).racing&&!profile({racing:true}).sim);
const one=profile(JSON.parse(JSON.stringify(profile({oneHand:true,pressTime:true,hand:'left',response:'soft'}))));
assert(one.oneHand&&one.sim&&!one.racing&&one.pressTime);
assert.equal(one.hand,'left');assert.equal(one.response,'soft');
assert.equal(profile({response:'invalid'}).response,'normal');
assert.equal(buttonAngle(0,1,false,'normal'),0);
for(const timed of [false,true]){
  for(const k of ['soft','normal','fast']){
    let last=0;
    for(let i=0;i<=100;i++){
      const v=buttonAngle(i/100,i/100,timed,k);
      assert(v>=last&&v<=96);last=v;
      near(buttonAngle(-i/100,i/100,timed,k),-v);
    }
    assert.equal(last,96);
  }
  const angles=['soft','normal','fast'].map(k=>buttonAngle(.5,.16,timed,k));
  assert(angles[0]<angles[1]&&angles[1]<angles[2]);
}
for(const side of [-1,1]){
  const g=clearRoad(newGame('free',one));
  g.p=driver(both);g.p.left=tangent(g.p)+.01;g.p.v=120;press(g,'gas',2);
  steerWheel(g,buttonAngle(side*.8,.4,false,'normal'));
  for(const [i,pedal] of ['','brake','hand'].entries()){
    if(pedal)press(g,pedal);
    advance(g,.045);assert.equal(g.p.free.tech,i+1);
    assert.equal(Math.sign(g.p.free.rate),side);
  }
  steerWheel(g,0);advance(g,.05);assert.equal(g.p.free.tech,0);
}
// Direct technique selection and pedal restoration in the four-row thumb pad.
assert.deepEqual(padTech,[1,0,2,3]);
for(const side of [-1,1]){
 assert.equal(padAngle(.08*side,'fast'),0);
 assert.equal(padAngle(.9*side,'normal'),96*side);
 const x=.5*side;
 assert(Math.abs(padAngle(x,'soft'))<Math.abs(padAngle(x,'normal')));
 assert(Math.abs(padAngle(x,'normal'))<Math.abs(padAngle(x,'fast')));
 for(const tech of padTech){
  for(const speed of [52,110]){
   const g=manual(true,speed,both),t={cruise:g.gas,brake:0};
   g.p.left=tangent(g.p)+.01;
   turnPad(g,t,side*96,tech);
   assert.equal(g.brake,tech===2?1:0);
   if(tech===1)assert.equal(g.gas,2);
   advance(g,.06);assert.equal(g.p.free.tech,speed===110?tech:0);
   assert.equal(Math.sign(g.p.free.rate),side);
   endPad(g,t);assert.equal(g.gas,t.cruise);assert.equal(g.brake,0);
   assert.equal(g.steer,0);assert.equal(g.padTech,null)
  }
 }
 const g=manual(true,130,both),t={cruise:g.gas,brake:0};
 g.p.left=tangent(g.p)+.01;
 for(const tech of [0,1,2,3,0]){
  turnPad(g,t,side*82,tech);advance(g,.025);
  assert.equal(g.p.free.tech,tech)
 }
 turnPad(g,t,0,3);assert.equal(g.brake,0);assert.equal(g.gas,2);
 turnPad(g,t,side*40,3);
 const before=g.p.v;advance(g,.15);assert(g.p.v<before-8);assert.equal(g.sidePulse,0);
 for(let i=0;i<15;i++){turnPad(g,t,side*(36+i),3);assert.equal(g.sidePulse,0);advance(g,.05)}
 endPad(g,t);assert(g.p.v>0);assert.equal(g.gas,2);assert.equal(g.brake,0);
 press(g,'hand');advance(g,3);assert.equal(g.p.v,0)
}
{
 const shop=world.ways.findIndex(w=>w.road.site);
 assert(shop>=0);
 const g=manual(true,28,shop),t={cruise:g.gas,brake:0};
 g.p.left=siteLeft(world.ways[shop].road.site,shop)+.1;
 turnPad(g,t,42,2);advance(g,.04);
 assert(!g.parked);assert(g.p.v>20);
 endPad(g,t);
}
{
 const g=manual(true,0,both),t={cruise:1,brake:0};
 turnPad(g,t,50,1);assert.equal(g.gas,2);
 endPad(g,t);assert.equal(g.gas,1);
}
// Scraping must carry the car forward while the chassis catches up, on
// both walls, with no instantaneous change to its heading or speed.
for(const side of [-1,1])for(const hz of [30,60,120]){
  const g=manual(true,100),p=g.p,w=world.ways[p.h];
  const edge=w.road.width-.95;
  p.lane=side*(edge-.01);p.left-=8;
  const base=pose(p);
  p.free={...base,rate:0,slip:0,tech:0,a:base.a+side*Math.PI/4};
  const before=pose(p),start=p.left;
  advance(g,1/hz);
  assert.equal(g.fx.wallSide,side);
  assert(g.fx.scrape>0 && p.v>91 && p.v<100);
  assert(Math.abs(wrap(pose(p).a-before.a))<2.2/hz);
  assert(p.left<start && Math.abs(p.lane)<=edge);
  advance(g,.27);
  assert(p.left<start-3 && g.fx.scrape>0);
  assert(Math.abs(wrap(pose(p).a-base.a))<.65);
  steerWheel(g,-side*78);advance(g,.6);
  assert(side*p.lane<edge-.3 && !g.fx.scrape);
}
// The very first step of a perpendicular hit also has bounded yaw.
for(const sign of [-1,1]){
  const g=manual(true,110),p=g.p;
  p.left-=10;p.lane=sign*(world.ways[p.h].road.width-.96);
  const start=pose(p);p.free={...start,rate:0,slip:0,tech:0,a:start.a+sign*1.55};
  advance(g,.1);
  assert(Math.abs(wrap(pose(p).a-start.a))>1.3 && g.fx.scrape>0);
  assert(p.dist<1,'count only distance travelled, not motion into the wall');
}
const wheel=manual(true);
for(const n of [-180,-45,45,190,0]){
  steerWheel(wheel,n);
  assert(!wheel.p.queued&&Math.abs(wheel.steer)<=120);
}
const original=pose(wheel.p);
steerWheel(wheel,32);advance(wheel,.3);
assert(wrap(pose(wheel.p).a-original.a)>.05);
steerWheel(wheel,0);advance(wheel,.3);
const held=pose(wheel.p);
advance(wheel,.15);
assert(Math.abs(wrap(pose(wheel.p).a-held.a))<.003);
assert(distance(held,pose(wheel.p))>1);
switchControls(wheel,false);
assert(!wheel.steer&&!wheel.p.queued&&[-6,-2,2,6].includes(wheel.p.aim));
const racer=manual(false);
press(racer,'laneL');advance(racer,.2);
assert(racer.p.lane < -2 && racer.p.lane > -6);
assert(racer.p.yaw<0);
assert(!manualDrive(racer));
advance(racer,.3);near(racer.p.lane,-6);
for(const sim of [true]){
  const g=manual(sim,55,both);
  g.p.left=tangent(g.p)+2;
  advance(g,.22);
  assert(g.p.cross&&g.p.free&&!g.p.arc);
  const start=pose(g.p);
  if(sim)steerWheel(g,70);else raceControl(g,'gripR');
  advance(g,.2);const right=pose(g.p);
  assert(wrap(right.a-start.a)>.08);
  if(sim)steerWheel(g,-85);else raceControl(g,'gripL');
  advance(g,.24);
  assert(wrap(pose(g.p).a-right.a)<-.08);
  assert(!g.p.arc,'a reservation must never lock a free trajectory');
  const guided=clearRoad(newGame('free',profile({sim,racing:!sim})));
  assert(navigate(guided,'zone',4));ride(guided);
}
function cornering(input,speed=110){
  const g=manual(true,speed,both);
  g.p.left=tangent(g.p)+.01;
  steerWheel(g,80);if(input)press(g,input);
  advance(g,.1);return g;
}
const tiers=['','brake','hand'].map(k=>cornering(k));
assert.equal(cornering('hand',52).p.free.tech,0);
const curvature=g=>g.p.free.rate/(g.p.v/3.6);
for(const [i,g] of tiers.entries()){
  assert.equal(g.p.free.tech,i+1);assert.equal(g.drifts,1);
  if(i){
    assert(curvature(g)>curvature(tiers[i-1]));
    assert(g.p.free.slip>tiers[i-1].p.free.slip);
    assert(g.p.v<tiers[i-1].p.v);
  }
}
const changing=cornering('');
for(const input of ['brake','hand']){
  const was=pose(changing.p),t=changing.p.free.tech;
  press(changing,input);advance(changing,.02);
  assert(distance(was,pose(changing.p))<1 && changing.p.free.tech>t);
}
assert.equal(changing.drifts,1);
console.log({guidedTrips,guidedTurns,driftRadii:tiers.map(g=>+(1/curvature(g)).toFixed(2))});
