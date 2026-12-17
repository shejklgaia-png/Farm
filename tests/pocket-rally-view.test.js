// Run with node tests/pocket-rally-view.test.js. Exercise the published inline scripts.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const html = fs.readFileSync(path.join(__dirname, '../games/pocket-rally/index.html'), 'utf8');
const sources = [...html.matchAll(/<script id="([^"]+)">([\s\S]*?)<\/script>/g)]
  .filter(([,id]) => !['sound', 'controls'].includes(id)).map(m => m[2]);
let seed = 48373;
const math = Object.create(Math);
math.random = () => ((seed = Math.imul(1664525, seed) + 1013904223 >>> 0) / 4294967296);

// Reject invalid drawing commands even on CI without a native rasterizer.
const surfaces = [];
function canvas(width = 1, height = 1) {
  const target = { width, height, stack: 0, paths: 0, images: 0, edges: 0 };
  const gradient = { addColorStop() {} };
  const context = new Proxy({ canvas: target, globalAlpha: 1 }, {
    get(obj, key) {
      if (key in obj) return obj[key];
      return obj[key] = (...args) => {
        for (const a of args) if (typeof a === 'number' && !Number.isFinite(a)) assert.fail(key + ' received ' + a);
        if (key === 'save') target.stack++;
        if (key === 'restore') assert(target.stack-- > 0);
        if (key === 'fill') target.paths++;
        if (key === 'drawImage') target.images++;
        if (key === 'lineTo') target.edges++;
        if (key === 'drawImage') assert(args[0]?.width > 0 && args[0]?.height > 0);
        if (key === 'arc' || key === 'ellipse') assert(args[2] >= 0);
        if (key === 'createLinearGradient' || key === 'createRadialGradient') return gradient;
      };
    }
  });
  target.getContext = () => context;
  surfaces.push(target);
  return target;
}
const {
  profile, newGame, defaults, pose, driver, tangent, enter, scene, carAspect,
  chaseCamera, cabinView, vehicle, sprite, sprites, trafficSprites, world, zones, fleet, rasterSize, drawMap, nearestJunction, mapNode, MAP_X, MAP_Z, MAP_SIZE
} = new Function('Math', 'document', sources.join('\n') + `
  return {profile, newGame, defaults, pose, driver, tangent, enter, scene, carAspect,
    chaseCamera, cabinView, vehicle, sprite, sprites, trafficSprites, world, zones, fleet, rasterSize, drawMap, nearestJunction, mapNode, MAP_X, MAP_Z, MAP_SIZE};
`)(math, { createElement: () => canvas() });

const surface = canvas(960, 540), c = surface.getContext('2d');
const cam = { x: 0, z: 0, eye: 4, skew: 0 };
function aspect(x, z, a = 0) { return carAspect(cam, {x,z,a}) }
assert.equal(aspect(0, 6).angle, 0);
assert(aspect(-4, 7).angle > 0 && aspect(4, 7).angle < 0);
assert.equal(aspect(4, 0).angle, -Math.PI / 2);
assert.equal(aspect(0, 7, Math.PI).angle, Math.PI);
assert(aspect(0, 6).pitch > aspect(0, 40).pitch);
for (const pitch of [.1, .1, .7]) sprite(c, 200, 250, 150, 0, {...defaults(0), pitch}, true);
assert.equal(sprites.size, 2, 'camera elevation must affect the cache key');

let poses = 0, scenes = 0;
for (let n = 0; n < fleet.length; n++) {
  for (const pitch of [.05, .35, .95, 1.36]) for (let k = 0; k < 8; k++) {
    const before = surface.paths;
    vehicle(c, 240, 395, 160, k * Math.PI / 4, {
      ...defaults(n), pitch, wing: k % 3, intake: k % 3, roof: k % 5
    });
    assert(surface.paths > before, fleet[n][0]);
    poses++;
  }
}
const saved = profile();
for (const [w,h,dpr] of [[1280,720,1],[390,844,3],[960,540,2],[1024,768,1],[320,568,1]]) {
  for (const low of [true,false]) {
    const size = rasterSize(w,h,dpr,low);
    assert(Math.max(size.w,size.h) <= (low?368:480));
    assert(Math.abs((size.w/size.h)/(w/h)-1) < .005);
  }
}
const atlas = canvas(720,720).getContext('2d');
const radar = canvas(264,264).getContext('2d');
for (const node of world.points) {
  const p = mapNode(node);
  const u = .5 + (p.x - MAP_X) / MAP_SIZE;
  const v = .5 - (p.z - MAP_Z) / MAP_SIZE;
  assert(u > 0 && u < 1 && v > 0 && v < 1);
  assert.equal(nearestJunction(u,v), node.id, 'map hit test');
}
for (let zone = 0; zone < zones.length; zone++) {
  const g = newGame(['free','race','delivery','rescue','chase','fire','taxi','escape','free'][zone], saved, zone);
  g.car = defaults(zone);
  g.goal = g.p.i;
  for (const corner of [false,true]) {
    if (corner) {
      // The elevated mountain turn previously projected a cliff through the camera.
      if (zone === 4) g.p = driver(world.starts[4], 12, -5.6);
      g.p.left = tangent(g.p);
      enter(g.p, -1, 2.3);
      g.p.arc.s = g.p.arc.len * .56;
      g.p.v = 110;
      g.p.arc.fast = g.p.arc.slide = true;
    }
    const pos = pose(g.p);
    const nav = {...g, goal: world.stars[zone]};
    drawMap(atlas, nav, true);
    const cached = world.map;
    assert(cached && cached.width === 720);
    drawMap(radar, nav);
    assert.equal(world.map, cached);
    assert.deepEqual(pose(g.p), pos);
    for (const [w,h] of [[960,540],[396,840]]) for (let view = 0; view < 4; view++) {
      g.view = view % 3;
      g.rear = view === 3;
      const rig = chaseCamera(w,h,g,false);
      const a = carAspect(rig.cam,pos);
      if (!corner) {
        if (view === 0) assert(Math.abs(a.angle) < 1e-8);
        if (view === 1) assert(a.angle > .1);
        if (view === 2) assert(rig.cam.eye > 10);
        if (view === 3) assert(Math.abs(a.angle) > 3.1);
      }
      assert(rig.cam.subjectDepth > 0);
      surface.width = w;
      surface.height = h;
      scene(c,w,h,g,w < h);
      assert.deepEqual(pose(g.p),pos,'rendering changed the simulation');
      scenes++;
    }
  }
}
const demo = newGame('free',profile());
let terrainScenes = 0;
for (const k of [0,1,2,3]) {
  const road = world.roads.find(e=>e.sight===k);
  assert(road);
  for(const h of [road.id, road.id^1]) for(const f of [.24,.5,.81]){
    const s=road.lo+road.run*f;
    demo.p=driver(h,h&1?s:road.len-s);
    demo.road=road.zone;demo.view=k===3?2:0;
    const {cam}=chaseCamera(480,270,demo,false);
    assert(Math.abs(cam.alt-pose(demo.p).y) < 1e-8);
    if(k===3 && f===.5)assert(cam.inside && cam.eye<5);
    for (const low of [true,false]){
      surface.width=480;surface.height=270;
      scene(c,480,270,demo,low);terrainScenes++;
    }
  }
}
demo.view=0;
const neutral=chaseCamera(432,244,demo,false).cam;
for(const turn of [-1,1]){
  demo.fx.lead=turn;demo.fx.lean=turn;demo.fx.hit=.5;
  demo.fx.slip=1;demo.fx.trail=.8;demo.fx.dive=turn;
  const shifted=chaseCamera(432,244,demo,false).cam;
  const extra=turn*(shifted.a-neutral.a);
  assert(extra>0 && extra<.11);
  const state=JSON.stringify(demo.fx);
  for(const zoom of [-.079,.046]){
    demo.fx.zoom=zoom;
    const {cam}=chaseCamera(432,244,demo,false);
    assert.equal(Math.sign(cam.f-neutral.f),Math.sign(zoom));
    scene(c,432,244,demo,false);
  }
  demo.fx.zoom=0;
  assert.equal(JSON.stringify(demo.fx),state);
}
for(let n=0;n<fleet.length;n++){
  for (const suspension of [-.084,.084]) {
    vehicle(c,132,250,140,1.29,{...defaults(n),pitch:.22,suspension});
  }
}
for(const seat of [0,1,2,3])for(const cabin of [0,1,2,3])for(const steering of [0,1,2]){
  cabinView(c,168,96,{...defaults(1),seat,cabin,steering});
}
for(const site of world.sites){
  const node=world.nodes[site.id];
  demo.p=driver(node.arms[0]^1,node.r+14);demo.via=site.id;
  drawMap(atlas,demo,true);scene(c,432,244,demo,true);
}
// Stable work counts on a fixed town. Measure the driving surface alone,
// excluding caches and moving traffic. Reusing buffers across a different
// camera size must leave the next full view intact.
const check = new Function('Math','document','location', sources.join('\n') +
  '\nreturn {profile, newGame, scene}')(math, {createElement: () => canvas()}, {search:'?seed=23'});
const testView = canvas(427,240), portrait = canvas(166,320);
function drawDistricts() {
  testView.paths = testView.images = testView.edges = 0;
  const stats = [];
  for (let z = 0; z < zones.length; z++) {
    const g = check.newGame('free', check.profile({lotSeed:101}), z);
    g.traffic = []; g.coins = []; g.stars = 65535;
    check.scene(testView.getContext('2d'), 427, 240, g, false);
    stats.push([testView.paths,testView.images,testView.edges]);
    g.rear = true;
    check.scene(portrait.getContext('2d'), 166, 320, g, true);
  }
  return stats;
}
const work = drawDistricts();
assert.deepEqual(drawDistricts(), work, 'changed geometry after switching cameras');
// v1.3 drew 5,613 fills, 1,011 images and 47,476 edges here. Allow
// headroom for minor artwork changes and also catch a missing render.
const [fills, images, edges] = work.at(-1);
assert(fills > 3100 && fills < 4200, 'road/terrain fills: ' + fills);
assert(images > 750 && images < 980, 'wall/sprite draws: ' + images);
assert(edges > 29000 && edges < 39000, 'path edges: ' + edges);
console.log('Town 23', {fills, images, edges});
for (const item of surfaces) assert.equal(item.stack, 0, 'unbalanced canvas save/restore');
assert(sprites.size <= 18 && trafficSprites.size <= 46);
console.log('Pocket Rally projection OK', {poses, scenes, terrainScenes});
