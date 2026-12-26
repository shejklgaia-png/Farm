// Run with node tests/stradario-names.test.js. The WORLD edition and its Android app are
// called ストラダーリオ, the Farm Plaza edition is called ポケットラリー.
'use strict';
const assert = require('assert').strict;
const fs = require('fs');
const path = require('path');
const read = f => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const brand = {
  'games/pocket-rally-world/index.html': ['ストラダーリオ', 'STRADARIO'],
  'games/stradario-farm/index.html': ['ポケットラリー', 'POCKET RALLY'],
};
const logos = [];
for (const [file, [name, latin]] of Object.entries(brand)) {
  const html = read(file);
  assert.equal(html.match(/<title>([^<]*)<\/title>/)[1], name);
  assert.equal(html.match(/const titleBrand='([^']*)'/)[1], name);
  assert(html.includes('content:"' + latin + '   /   メインメニュー"'), file + ' menu heading');
  assert(html.includes("update.textContent='" + latin + "'"), file + ' standalone label');
  assert.deepEqual([...html.matchAll(/prFirstBarTitle">([A-Z ]+) </g)].map(m => m[1]), [latin, latin]);
  // The title logo is drawn from outlines, once as SVG and once on the canvas.
  const paths = html.match(/prStradarioTitlePaths=\["(M[^"]+)","(M[^"]+)"|prStradarioTitlePaths=\["(M[^"]+)", "(M[^"]+)"/).slice(1).filter(Boolean);
  for (const d of paths) assert.equal(html.split(d).length, 3, file + ' logo drawings differ');
  logos.push(paths.join());
}
assert.notEqual(logos[0], logos[1], 'both editions show the same logo');

const plaza = read('games/stradario-farm/index.html');
const edition = plaza.match(/content="plaza-([\d.]+)"/)[1];
assert(plaza.includes("titleBrand+'｜ファーム広場版 " + edition + "'"));
assert(read('README.md').includes('（plaza-' + edition + '）'));

const gallery = read('index.html');
for (const [link, title] of [['games/pocket-rally/', 'ポケットラリー（無印）'], ['games/pocket-rally-world/index.html', 'ストラダーリオ'], ['games/stradario-farm/', 'ポケットラリー（ファーム広場版）']]) {
  const card = gallery.slice(gallery.indexOf('href="' + link));
  assert.equal(card.match(/<h2>(.*?)<\/h2>/)[1].replace(/<[^>]*>/g, ''), title);
}

const shell = read('pocket-rally-world-android/android/MainActivity.java');
assert(read('pocket-rally-world-android/android/AndroidManifest.xml').includes('android:label="ストラダーリオ"'));
assert(!/"[^"\n]*(ポケットラリー|WORLD の|の WORLD|WORLD "|PocketRally_)/.test(shell), 'old name in the Android shell');
console.log('Names: ok');
