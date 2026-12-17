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
  const target = { width, height, stack: 0, paths: 0 };
  const gradient = { addColorStop() {} };
  const context = new Proxy({ canvas: target, globalAlpha: 1 }, {
    get(obj, key) {
      if (key in obj) return obj[key];
      return obj[key] = (...args) => {
        for (const a of args) if (typeof a === 'number' && !Number.isFinite(a)) assert.fail(key + ' received ' + a);
        if (key === 'save') target.stack++;
        if (key === 'restore') assert(target.stack-- > 0);
        if (key === 'fill') target.paths++;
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
  chaseCamera, vehicle, sprite, sprites, trafficSprites, world, zones, fleet, rasterSize, drawMap, nearestJunction, mapNode, MAP_X, MAP_Z, MAP_SIZE
} = new Function('Math', 'document', sources.join('\n') + `
  return {profile, newGame, defaults, pose, driver, tangent, enter, scene, carAspect,
    chaseCamera, vehicle, sprite, sprites, trafficSprites, world, zones, fleet, rasterSize, drawMap, nearestJunction, mapNode, MAP_X, MAP_Z, MAP_SIZE};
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
for (const item of surfaces) assert.equal(item.stack, 0, 'unbalanced canvas save/restore');
assert(sprites.size <= 18 && trafficSprites.size <= 46);
console.log('Pocket Rally projection OK', {poses, scenes});
