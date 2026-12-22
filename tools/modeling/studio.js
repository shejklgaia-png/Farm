#!/usr/bin/env node
const fs=require('fs'),path=require('path'),crypto=require('crypto'),cp=require('child_process');
const {load,REPO,GAMES}=require('./lib/game'),{sheet,bounds}=require('./lib/render'),{toGLB}=require('./lib/glb'),viewer=require('./lib/viewer');
const av=process.argv.slice(2),cmd=av.shift(),opt={},pos=[];
while(av.length){const a=av.shift();if(a.startsWith('--')){opt[a.slice(2)]=av[0]!==undefined&&!av[0].startsWith('--')?av.shift():true}else pos.push(a)}
const src=opt.src||'world',OUT=path.join(__dirname,'out');fs.mkdirSync(OUT,{recursive:true});
const mo={lod:opt.lod===undefined?2:+opt.lod,paint:opt.paint,detail:!!opt.detail},no=x=>String(x.id+1).padStart(4,'0');
const save=(n,b)=>{const f=path.join(OUT,n);if(b)fs.writeFileSync(f,b);console.log('保存:',f);return f};
const hash=m=>crypto.createHash('sha256').update(m.data).digest('hex');
function check(x,m){
 const e=[],w=[],d=m.data,b=bounds(m);let flat=0;
 if(!m.n||!d.every(Number.isFinite))e.push('数値異常(NaN/無限大)または面なし');
 for(let j=0;j<d.length;j+=10){const p=[3,4,5].map(i=>d[j+i]-d[j+i-3]),q=[6,7,8].map(i=>d[j+i]-d[j+i-6]);if(Math.hypot(p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0])<1e-9)flat++}
 if(b.lo[1]<-.02||b.lo[1]>.025)e.push('接地高さ '+b.lo[1].toFixed(3)+'m');
 if(b.hi[2]>8||b.lo[2]<-8||b.hi[0]>2||b.hi[1]>5||b.hi[1]<.6)e.push('寸法が上限外');
 const c=m.contacts;if(c.some(p=>!c.some(q=>q!==p&&Math.abs(p[0]+q[0])<1e-4&&Math.abs(p[1]-q[1])<1e-4&&Math.abs(p[2]-q[2])<1e-4)))e.push('左右のタイヤ位置が不一致');
 if(flat)w.push('面積ほぼゼロの面 '+flat);
 return{e,w,b,size:[0,2,1].map(k=>(b.hi[k]-b.lo[k]).toFixed(2))};
}
const usage=`使い方: node studio.js <命令> [車番号|車名] [オプション]
  list [語句]      車を検索 (--refined で改修済み車体のみ)
  check <車...>    寸法・接地・左右タイヤ・面数を検査
  sheet <車>       6方向×3表示(ゲーム色/陰影/面)の確認画像
  view <車...>     スマホで回せる単体HTML
  glb <車>         Blender等で開けるGLB
  diff [車]        変更前(git)と比較。全車から変化した車を洗い出し、並べた画像を出す
  verify           全2,025台の回帰テスト
オプション: --src world(通常版)|plaza(広場版)|HTMLパス  --lod 0-2  --detail  --paint "#rrggbb"  --ref HEAD`;
(async()=>{
 if(cmd==='verify'){const f=GAMES[src]?path.join(REPO,GAMES[src]):path.resolve(src);process.exit(cp.spawnSync('node',[path.join(REPO,'tests/world-500.js'),f],{stdio:'inherit'}).status??1)}
 if(!['list','check','sheet','view','glb','diff'].includes(cmd)){console.log(usage);process.exit(cmd?1:0)}
 const g=load(src);
 if(cmd==='list'){const h=g.cars.filter(x=>x.name.includes(pos[0]||'')&&(!opt.refined||hash(g.mesh(x,{lod:0}))===hash(g.mesh(x,{lod:2}))));h.slice(0,opt.refined?999:40).forEach(x=>console.log(no(x),x.name,'/',x.shape));console.log(h.length+'台');return}
 if(cmd==='diff'){
  const o=load(src,opt.ref||'HEAD'),n=Math.max(g.cars.length,o.cars.length),ch=[];
  for(let i=0;i<n;i++){const a=o.cars[i],b=g.cars[i];if(!a||!b||[0,1,2].some(lod=>hash(o.mesh(a,{lod}))!==hash(g.mesh(b,{lod})))||hash(o.mesh(a,{detail:true}))!==hash(g.mesh(b,{detail:true})))ch.push(i+1)}
  console.log('変化した車:',ch.length+'台',ch.slice(0,60).join(' '));
  const x=pos[0]?g.find(pos[0]):ch.length?g.cars[ch[0]-1]:null;if(!x||!o.cars[x.id])return;
  const A=o.mesh(o.cars[x.id],mo),B=g.mesh(x,mo);
  await sheet([{label:'変更前 '+A.n+'面',mesh:A,mode:'game'},{label:'変更後 '+B.n+'面',mesh:B,mode:'game'},{label:'変更前・陰影',mesh:A,mode:'clay'},{label:'変更後・陰影',mesh:B,mode:'clay'}],save(`diff-${no(x)}.png`),{title:no(x)+' '+x.name});return}
 if(!pos.length)throw Error('車番号か車名を指定してください');
 const xs=pos.map(g.find),x=xs[0],m=g.mesh(x,mo);
 if(cmd==='check'){let bad=0;for(const y of xs){const q=g.mesh(y,mo),r=check(y,q);bad+=r.e.length;console.log(no(y),y.name,'|',q.n+'面','| 幅×長×高',r.size.join('×')+'m','|',r.e.length?'NG '+r.e.join(', '):'OK',r.w.join(', '))}process.exitCode=bad?1:0}
 if(cmd==='sheet')await sheet([['ゲーム色','game'],['陰影','clay'],['面','wire']].map(([label,mode])=>({label,mode,mesh:m})),save(`sheet-${no(x)}.png`),{title:`${no(x)} ${x.name}　${m.n}面`});
 if(cmd==='glb')save(`car-${no(x)}.glb`,toGLB(m,'car-'+no(x)));
 if(cmd==='view')save(xs.length>1?'viewer.html':`viewer-${no(x)}.html`,viewer(xs.map(y=>({name:no(y)+' '+y.name,mesh:g.mesh(y,mo)}))));
})().catch(e=>{console.error('エラー:',e.message);process.exit(1)});
