// Run with node tests/stradario-lite.test.js. The light models of real Japanese
// cars in the Pocket Rally Farm Plaza edition: budget, ground contact, lamps and pictures.
'use strict';
const assert = require('assert').strict;
const { readFileSync } = require('fs');
const { join } = require('path');
const { load } = require('../tools/modeling/lib/game');
const game = load('plaza'), html = readFileSync(join(__dirname, '../games/stradario-farm/index.html'), 'utf8');
const cars = { 385: 'ビート', 27: 'GT-R-R32', 1013: 'エルフ', 1117: 'ポンチョ', 1100: 'エルガ2代目', 1786: 'クラウンコンフォート タクシー',
  387: 'N-BOX', 579: 'プリウス', 955: 'ハイエース200', 469: 'キャリイ', 883: 'ジムニーJB64', 737: 'アルファード' };
// Shortest distance from a point to a triangle.
function distance(p, t) {
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const q = [0, 3, 6].map(i => t.subarray(i, i + 3)), u = sub(q[1], q[0]), v = sub(q[2], q[0]), w = sub(p, q[0]);
  const uu = dot(u, u), uv = dot(u, v), vv = dot(v, v), wu = dot(w, u), wv = dot(w, v), d = uu * vv - uv * uv;
  const a = (vv * wu - uv * wv) / d, b = (uu * wv - uv * wu) / d;
  if (a >= 0 && b >= 0 && a + b <= 1) return Math.hypot(...w.map((x, i) => x - a * u[i] - b * v[i]));
  return Math.min(...[[0, 1], [1, 2], [2, 0]].map(([i, j]) => {
    const e = sub(q[j], q[i]), f = sub(p, q[i]), k = Math.max(0, Math.min(1, dot(e, f) / (dot(e, e) || 1)));
    return Math.hypot(...f.map((x, n) => x - k * e[n]));
  }));
}
for (const [id, name] of Object.entries(cars)) {
  const x = game.cars[id];
  assert.equal(x.name, name);
  const mesh = game.mesh(x), far = game.mesh(x, { lod: 0 }), red = game.mesh(x, { paint: '#ff0000' });
  assert(mesh.n >= 90 && mesh.n <= 110, name + ' has ' + mesh.n + ' triangles');
  assert.deepEqual(far.data, mesh.data, name + ' must be one model at every distance');
  assert.equal(red.n, mesh.n);
  assert(mesh.data.every(Number.isFinite));
  let low = Infinity, painted = 0;
  const head = [0, 0], tail = [0, 0];
  for (let i = 0; i < mesh.data.length; i += 10) {
    const t = mesh.data.subarray(i, i + 10), z = (t[2] + t[5] + t[8]) / 3, x = (t[0] + t[3] + t[6]) / 3, side = x > 0 ? 1 : 0;
    low = Math.min(low, t[1], t[4], t[7]);
    // The night lamp pass looks for exactly these colours away from the centre
    // and puts one glow on each side, so every side needs its own lamp.
    if (Math.abs(x) > .225 && z > .55 && (t[9] === 0xfffef1 || t[9] === 0xe3edf1)) head[side]++;
    if (Math.abs(x) > .225 && z < -.55 && t[9] === 0xf21e37) tail[side]++;
    if (red.data[i + 9] !== t[9]) painted++;
  }
  assert(Math.abs(low) < .02, name + ' floats at ' + low);
  for (const lamps of [head, tail]) assert(lamps[0] >= 1 && lamps[0] === lamps[1], name + ' lamps ' + head + ' / ' + tail);
  if (name !== 'ポンチョ') assert(painted >= 8, name + ' ignores its paint');
  // Lamps are part of the body: every corner of a lamp panel lies on another panel. When
  // they stood a few centimetres off it, they showed as loose dots of colour.
  for (let i = 0; i < mesh.data.length; i += 10) {
    const t = mesh.data.subarray(i, i + 10), z = (t[2] + t[5] + t[8]) / 3;
    if (t[9] !== 0xf21e37 && (t[9] !== 0xfffef1 || z < .55)) continue;
    for (let k = 0; k < 9; k += 3) {
      let gap = Infinity;
      for (let j = 0; j < mesh.data.length; j += 10) if (j !== i) gap = Math.min(gap, distance(t.subarray(k, k + 3), mesh.data.subarray(j, j + 9)));
      assert(gap < .008, name + ' has a lamp ' + (gap * 100).toFixed(1) + ' cm off the body');
    }
    // GPUs round corners to a fraction of a pixel, so no other colour may lie in the same plane.
    const middle = [0, 1, 2].map(k => (t[k] + t[k + 3] + t[k + 6]) / 3);
    for (let j = 0; j < mesh.data.length; j += 10) {
      if (mesh.data[j + 9] !== t[9]) assert(distance(middle, mesh.data.subarray(j, j + 9)) > .001, name + ' has a lamp that a GPU may cut');
    }
  }
  // The picture: every corner points into it, the paint reaches the body panels, the brake
  // lamps burn on the tail only and the rims take their colour.
  const skin = mesh.skin, brake = game.mesh(x, { parts: { brake: true } }).skin, gold = game.mesh(x, { parts: { wheels: 1 } }).skin;
  assert.equal(skin.id, +id);
  assert(skin.uv.length === mesh.n * 6 && skin.mode.length === mesh.n && skin.tone.length === mesh.n);
  assert(skin.uv.every(v => v >= 0 && v <= 1), name + ' points outside its picture');
  assert(skin.mode.filter(Boolean).length >= 60, name + ' has too few panels with a picture');
  let burning = 0, rims = 0;
  for (let i = 0; i < mesh.n; i++) {
    if (skin.mode[i] && i < mesh.chassis) assert.equal(red.skin.tone[i], 0xff0000);
    if (brake.mode[i] === 2) { burning++; assert(mesh.data[i * 10 + 2] < -.55, name + ' brakes at the front') }
    if (gold.mode[i] === 3) { rims++; assert(i >= mesh.chassis) }
  }
  assert(burning >= 4 && rims === 16, name + ' brake ' + burning + ', rims ' + rims);
  assert.equal(mesh.contacts.length, 4);
  for (let i = 0; i < 4; i += 2) assert.equal(mesh.contacts[i][0], -mesh.contacts[i + 1][0]);
}
// The pictures are inside the file, one per car, small enough for old tablets, and as
// large as the map of the views says. Sizes come from the VP8X header of the WebP file.
const table = html.slice(html.indexOf('const liteCars={'), html.indexOf('const liteSkins={'));
const pictures = new Map([...html.matchAll(/^ (\d+):"(UklG[A-Za-z0-9+/=]+)"/gm)].map(m => [m[1], Buffer.from(m[2], 'base64')]));
assert.deepEqual([...pictures.keys()].sort(), Object.keys(cars).sort());
let total = 0;
for (const [id, file] of pictures) {
  assert.equal(file.toString('latin1', 8, 16), 'WEBPVP8X');
  const size = [24, 27].map(i => file.readUIntLE(i, 3) + 1), map = table.match(new RegExp('^ ' + id + ':[\\s\\S]*?map:\\[(\\d+),(\\d+),', 'm'));
  assert.deepEqual(size, [+map[1], +map[2]], cars[id] + ' has a picture of another size');
  assert(size[0] <= 1024 && size[1] <= 1024 && file.length < 64 * 1024, cars[id] + ' has a heavy picture');
  total += file.length;
}
assert(total < 512 * 1024, 'the pictures weigh ' + total);
console.log('light models ok:', Object.keys(cars).length);
