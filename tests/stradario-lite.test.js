// Run with node tests/stradario-lite.test.js. The light models of real Japanese
// cars in the STRADARIO Farm Plaza edition: budget, ground contact and lamps.
'use strict';
const assert = require('assert').strict;
const { load } = require('../tools/modeling/lib/game');
const game = load('plaza');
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
  // Lamps sit on the car. When they stood a few centimetres off it, they showed as
  // loose dots of colour beside the body.
  for (let i = 0; i < mesh.data.length; i += 10) {
    const t = mesh.data.subarray(i, i + 10), z = (t[2] + t[5] + t[8]) / 3;
    if (t[9] !== 0xf21e37 && (t[9] !== 0xfffef1 || z < .55)) continue;
    for (let k = 0; k < 9; k += 3) {
      let gap = Infinity;
      for (let j = 0; j < i; j += 10) gap = Math.min(gap, distance(t.subarray(k, k + 3), mesh.data.subarray(j, j + 9)));
      assert(gap < .008, name + ' has a lamp ' + (gap * 100).toFixed(1) + ' cm off the body');
    }
    // GPUs round corners to a fraction of a pixel, so a lamp needs at least a millimetre.
    const middle = [0, 1, 2].map(k => (t[k] + t[k + 3] + t[k + 6]) / 3);
    for (let j = 0; j < i; j += 10) {
      if (mesh.data[j + 9] !== t[9]) assert(distance(middle, mesh.data.subarray(j, j + 9)) > .001, name + ' has a lamp that a GPU may cut');
    }
  }
  assert.equal(mesh.contacts.length, 4);
  for (let i = 0; i < 4; i += 2) assert.equal(mesh.contacts[i][0], -mesh.contacts[i + 1][0]);
}
console.log('light models ok:', Object.keys(cars).length);
