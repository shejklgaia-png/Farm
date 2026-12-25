// Run with node tests/stradario-lite.test.js. The light models of real Japanese
// cars in the STRADARIO Farm Plaza edition: budget, ground contact and lamps.
'use strict';
const assert = require('assert').strict;
const { load } = require('../tools/modeling/lib/game');
const game = load('plaza');
const cars = { 385: 'ビート', 27: 'GT-R-R32', 1013: 'エルフ', 1117: 'ポンチョ', 1100: 'エルガ2代目', 1786: 'クラウンコンフォート タクシー',
  387: 'N-BOX', 579: 'プリウス', 955: 'ハイエース200', 469: 'キャリイ', 883: 'ジムニーJB64', 737: 'アルファード' };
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
  assert.equal(mesh.contacts.length, 4);
  for (let i = 0; i < 4; i += 2) assert.equal(mesh.contacts[i][0], -mesh.contacts[i + 1][0]);
}
console.log('light models ok:', Object.keys(cars).length);
