// Run with node tests/stradario-ultra-scenery.test.js. The "ultra low-poly" scenery of
// STRADARIO, in both editions: town palettes, skylines, readable signs and grounded props.
'use strict';
const assert = require('assert').strict;
const { readFileSync } = require('fs');
const { join } = require('path');
const files = ['stradario-farm', 'pocket-rally-world'].map(g => readFileSync(join(__dirname, '../games', g, 'index.html'), 'utf8'));
const cut = (html, from, to) => {
  const a = html.indexOf(from), b = html.indexOf(to, a);
  assert(a > 0 && b > a, 'missing section: ' + from);
  assert.equal(html.indexOf(from, a + 1), -1, 'section appears twice: ' + from);
  return html.slice(a, b);
};
const scene = files.map(h => cut(h, ' // ---- "Ultra low-poly" scenery direction', ' // Query only nearby batches.'));
const shapes = files.map(h => cut(h, '   function decal(x,y,z,w,tall,img', "   kind=5;\n   if(shape==='torii')"));
const earth = files.map(h => cut(h, '  function* earthworks(){', '  const transitForCity='));
for (const [name, part] of Object.entries({ scene, shapes, earth })) assert.equal(part[0], part[1], 'the two editions differ: ' + name);

// ---- town table and skylines, run without a browser
const stream = seed => { let x = seed >>> 0; return () => { x = (x + 0x6D2B79F5) >>> 0; let y = Math.imul(x ^ x >>> 15, x | 1); y ^= y + Math.imul(y ^ y >>> 7, y | 61); return ((y ^ y >>> 14) >>> 0) / 4294967296; }; };
const { scenes, skyline, signFace, signLit } = new Function('randomStream', 'pixels16', 'world',
  'const {abs,max,min,floor,ceil,sin,cos,PI}=Math,TAU=2*PI;' + scene[0] +
  ';return {scenes:ultraScenes,skyline:ultraSkyline,signFace,signLit}')(stream, {}, { country: null });
const keys = ['0', '1', '2', '3', '4', '5', 'ru', 'za'], rgb = c => [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16));
assert.deepEqual(Object.keys(scenes).sort(), keys);
// The night grade treats these colours as lamps. Ground, sky or leaves must never match them.
const lamp = c => {
  const [r, g, b] = rgb(c).map(v => (v >> 3) * 8 + 4);
  return r === 252 && g === 108 && b === 108 || r === 84 && g === 228 && b === 172 || r === 236 && g === 140 && b === 252 ||
    r >= 244 && g > 160 && b < 148 || g >= 236 && b >= 236 && r < 140 || r >= 244 && b >= 156 && g <= 100;
};
const lists = ['sky', 'land', 'peak', 'leaf', 'bloom', 'pine'], single = ['haze', 'sea', 'field', 'rock', 'pave'];
const size = { sky: 4, land: 5, peak: 5, leaf: 3, bloom: 3, pine: 2 };
for (const k of keys) {
  const T = scenes[k];
  for (const part of lists) {
    assert.equal(T[part].length, size[part], k + ' ' + part);
    for (const c of T[part]) { assert.match(c, /^#[0-9a-f]{6}$/); assert(!lamp(c), `${k} ${part} ${c} would glow at night`); }
  }
  for (const part of single) { assert.match(T[part], /^#[0-9a-f]{6}$/); assert(!lamp(T[part]), `${k} ${part} would glow at night`); }
}
// Towns must be told apart at a glance: sky at the horizon, plain, leaves and tree outline together.
const gap = (a, b) => Math.hypot(...rgb(a).map((v, i) => v - rgb(b)[i]));
for (const a of keys) for (const b of keys) if (a < b) {
  const A = scenes[a], B = scenes[b];
  const total = gap(A.sky[3], B.sky[3]) + gap(A.land[2], B.land[2]) + gap(A.leaf[1], B.leaf[1]) + gap(A.peak[2], B.peak[2]) + (A.crown === B.crown ? 0 : 60);
  assert(total > 150, `towns ${a} and ${b} look alike (${total.toFixed(0)})`);
}
for (const k of keys) {
  const { items, clouds } = skyline(k.length === 1 ? +k : k);
  let day = 0;
  for (const item of [...items, ...clouds]) {
    assert(Number.isFinite(item.az) && item.w > 0);
    for (const [color, corners, night] of item.faces) {
      assert.match(color, /^#[0-9a-f]{6}$/, k); assert(corners.length >= 3);
      if (!night) day++;
      for (const [u, v] of corners) { assert(Number.isFinite(u) && Number.isFinite(v)); assert(Math.abs(u) <= item.w + 1e-6, 'wider than its culling width'); }
      if (night) assert(lamp(color), `${k}: night light ${color} would stay dark`);
    }
  }
  // The whole compass; about a quarter of it is in view at once.
  assert(day > 150 && day < 700, `${k}: ${day} skyline faces`);
  assert.deepEqual(skyline(k.length === 1 ? +k : k).items.map(i => i.az), items.map(i => i.az), 'the skyline must be the same every time');
}

// ---- signs: the board is the painted rectangle, without the post under it
const image = { width: 10, height: 12, rgba: new Uint32Array(120) };
for (let y = 1; y < 6; y++) for (let x = 1; x < 9; x++) image.rgba[y * 10 + x] = 0xff403020;
for (let y = 6; y < 12; y++) image.rgba[y * 10 + 4] = 0xff202020;
image.rgba[2 * 10 + 3] = 0xffffffff;
assert.deepEqual(signFace(image), [1 / 10, 1 / 12, 9 / 10, 6 / 12]);
assert.equal(signLit(image).rgba[23], 0xff8ce6ff, 'white lettering is lit after dark');
assert.equal(signLit(image).rgba[24], 0xff403020, 'the board itself is not');
assert.equal(image.rgba[23], 0xffffffff, 'the daytime picture is kept');
// A parameter named H once hid the screen height, and every sign picture was dropped.
for (const h of files) assert(!/function decal\([^)]*\bH\b/.test(h), 'decal must not shadow the screen height');
// Dry sand used to shine in the dark.
for (const h of files) { const c = h.match(/beach:\['(#[0-9a-f]{6})'/)[1]; assert(!lamp(c), 'sand glows at night'); }
console.log('ultra low-poly scenery ok:', keys.map(k => `${k}:${skyline(k.length === 1 ? +k : k).items.length}`).join(' '));
