#!/usr/bin/env node
// 改修済み車体(prRefinedIds)の細かい形を、ゲームに入れる軽いデータ prBakedData に変える。
//   node bake-refined.js            全車を作り直す(4並列で約8分)
//   node bake-refined.js 27 1755    指定した車(内部番号=車番号-1)だけを作り直し、他はそのまま残す
//   --from <gitの版|HTML>           元の形を読む場所。既定は元のコードが揃っている最後の版
//   --dry                           書き込まずに結果だけを出す
const fs=require('fs'),path=require('path'),os=require('os'),{Worker}=require('worker_threads');
const {REPO,GAMES}=require('./lib/game');
const ORIGINAL='0d88fd6502765f2165bf6d21a453bdf7086285dd';
const av=process.argv.slice(2),take=k=>{const i=av.indexOf(k);return i<0?null:av.splice(i,2)[1]},dry=av.includes('--dry')&&av.splice(av.indexOf('--dry'),1);
const from=take('--from')||ORIGINAL,cache=take('--cache'),file=path.join(REPO,GAMES.world),html=fs.readFileSync(file,'utf8');
const START='const prBakedData={\n',END='\n};\n/* END BAKED CARS */',a=html.indexOf(START)+START.length,b=html.indexOf(END,a);
if(a<START.length||b<a)throw Error('prBakedDataが見つかりません');
const table=new Map(html.slice(a,b).split(',\n').map(l=>[parseInt(l),l]));
const refined=JSON.parse('['+html.match(/const prRefinedIds=new Set\(\[([\d,\s]*)\]\)/)[1]+']');
const ids=av.length?av.map(Number):refined;
if(ids.some(id=>!Number.isInteger(id)||!refined.includes(id)))throw Error('prRefinedIdsにない番号です');
const threads=Math.max(1,Math.min(4,os.cpus().length,ids.length)),done=[];let left=threads,failed=0;
for(let k=0;k<threads;k++)new Worker(path.join(__dirname,'bake-worker.js'),{workerData:{ids:ids.filter((_,i)=>i%threads===k),from,cache},resourceLimits:{maxOldGenerationSizeMb:3000}})
 .on('message',r=>{done.push(r);console.log(`${done.length}/${ids.length}`,r.id+1,r.name,`${r.was}→${r.now}面`,`誤差${r.tol}mm`,`色の変化 平均${r.mean.toFixed(2)}% 最大${r.worst.toFixed(2)}%`,r.text.length+'字')})
 .on('error',e=>{failed++;console.error('エラー:',e.message)}).on('exit',()=>{if(--left)return;
  if(failed||done.length!==ids.length){console.error('中止しました。HTMLは変更していません。');process.exit(1)}
  for(const r of done)table.set(r.id,r.id+':()=>"'+r.text+'"');
  for(const id of table.keys())if(!refined.includes(id))table.delete(id);
  const out=html.slice(0,a)+[...table].sort((p,q)=>p[0]-q[0]).map(p=>p[1]).join(',\n')+html.slice(b);
  if(!dry)fs.writeFileSync(file,out);
  console.log(dry?'書き込みなし':'保存: '+file,`${html.length}→${out.length}字`)});
