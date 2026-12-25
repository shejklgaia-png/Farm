/* STRADARIO refined vehicles – consume the same-origin, shipped game's catalogue
   and renderer. No game start, audio playback, save modification or model copies. */
(function(root){
'use strict';
function loadRefinedCatalog(source){
  if(typeof source!=='string')throw new Error('データ形式を確認できません');
  const start=source.indexOf('const clamp=(x,a,b)'),end=source.indexOf('function tune(o)',start);
  const version=source.match(/const here='([0-9]{1,3}\.[0-9]{1,2}\.[0-9]{1,2})'/);
  if(start<0||end<=start||!version)throw new Error('データ形式を確認できません');
  const part=source.slice(start,end);
  if(!part.includes('const prRefinedIds=new Set([')||!part.includes('function preview(canvas,car,'))throw new Error('データ形式を確認できません');
  // The relative game URL serves our own reviewed code. Evaluate only its
  // catalogue and model declarations, never its game loop or audio subsystem.
  if(typeof window==='undefined')globalThis.window={};
  const model=new Function(part+';return {all:PRcars,ids:prRefinedIds,car:prCar,preview:PRmodel.preview,palette:prPaintPalette};')();
  const all=model.all,ids=model.ids;
  if(!Array.isArray(all)||all.length!==2025||!(ids instanceof Set)||ids.size===0||
      Array.from(ids).some(id=>!Number.isInteger(id)||!all[id]||all[id].id!==id))throw new Error('車両データ形式が一致しません');
  const cars=all.filter(v=>ids.has(v.id)).sort((a,b)=>a.id-b.id);
  if(cars.length!==ids.size)throw new Error('車両データ形式が一致しません');
  return {version:version[1],total:all.length,cars,car:model.car,preview:model.preview,palette:model.palette};
}
const norm=x=>String(x??'').normalize('NFKC').toLocaleLowerCase('ja').replace(/\s+/g,' ').trim();
function catalogNo(value){
  const text=norm(value),match=text.match(/^(?:no\s*\.?\s*)?([0-9]+)$/);
  if(!match)return null;
  const n=Number(match[1]);return Number.isSafeInteger(n)&&n>0?n:null;
}
function filterCars(rows,query,shape){
  const terms=norm(query).replace(/(^| )no\s*\.?\s*([0-9]+)(?= |$)/g,(_,space,n)=>space+'@no:'+n).split(' ').filter(Boolean);
  return rows.filter(v=>{
    if(shape&&v.shape!==shape)return false;
    const name=norm([v.make,v.name,v.sign,v.country].join(' ')),number=v.id+1;
    return terms.every(t=>{
      if(t.startsWith('@no:'))return catalogNo(t.slice(4))===number;
      if(/^[0-9]+$/.test(t))return catalogNo(t)===number||(!t.startsWith('0')&&name.includes(t));
      return name.includes(t);
    });
  });
}
// Public key from the existing signed WORLD3 reader. Public material only.
const PUBLIC_KEY='MIIBojANBgkqhkiG9w0BAQEFAAOCAY8AMIIBigKCAYEAsBF/BKJ0MIDEZB1CdYDMH872oJOeNFTDXWRRfutio3rZh/fJk6O2JQvNFUorkp6ARTjLZfwJ5YTg6poRwQBgFD3e9ph0MlBnILU24Wenb1LpNiQlIJayAj7aCB67D6EpW+B/sUG12Tni6rvSnOSth6hgtwHq4ADiTcf5dEtv1UwISE0HqtLxescQSyvAkENDPM1R2o7czqZW5gOoQ8dHMjIZloZor8Zj6t7qJAvjCFnItTbB+Zh8X+gLvVrAGprnJoTQfzJbmzfL2EQTxNtMBVYLGgmgysvCASQxud+dwKEO+rPu7dFKTKN8OsQ1DAGB2kmZEAAFfRVn4APvIwRy4GMEMn64eOlngR0dFAJ8OcbG5F2pOw/0JvHEUFet5yHtImKP5kc7AlvBHOgA3AoQVBmc4TgM5bOG9zpMN50ilIpNsjkSY6kWuxo09BtRkCw0NN53Yjk7Bi67AVmqy5cpqJP+G+c28UkGU97QEjhu3cP5Bpee0mBMyGnhwzroqqJPAgMBAAE=';
const bytes=s=>new TextEncoder().encode(s);
const decode=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0));
async function sha256(s){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(s))),x=>x.toString(16).padStart(2,'0')).join('')}
async function verifyPublishedGame(source,manifest,receipt){
 if(typeof manifest!=='string'||manifest.length>2097152)throw Error('署名形式が一致しません');
 const split=manifest.indexOf('\n'),signature=manifest.slice(0,split),body=manifest.slice(split+1);
 const head=body.match(/^WORLD3 ([0-9]{1,3}\.[0-9]{1,2}\.[0-9]{1,2})\nH ([a-f0-9]{64})\n/);
 if(split!==512||!head)throw Error('署名形式が一致しません');
 const key=await crypto.subtle.importKey('spki',decode(PUBLIC_KEY),{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
 if(!await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,decode(signature),bytes(body)))throw Error('署名が一致しません');
 if(receipt&&(receipt.version!==head[1]||receipt.world3HTMLSHA256!==head[2]||receipt.world3ManifestSHA256!==await sha256(manifest)))throw Error('公開版の情報が一致しません');
 if(await sha256(source)!==head[2]||!source.includes("const here='"+head[1]+"'"))throw Error('公開版車両データが一致しません');
 return head[1];
}
const api={loadRefinedCatalog,filterCars,catalogNo,verifyPublishedGame};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else root.StradarioRefined=api;
})(globalThis);
