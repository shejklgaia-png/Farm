// ゲームHTMLから車両モデル生成部だけを取り出す。HTML自体は変更しない。
const fs=require('fs'),cp=require('child_process'),path=require('path');
const REPO=process.env.FARM||path.resolve(__dirname,'../../..');
const GAMES={world:'games/pocket-rally-world/index.html',plaza:'games/stradario-farm/index.html'};
function source(src='world',ref){
 const rel=GAMES[src];
 if(ref)return cp.execFileSync('git',['-C',REPO,'show',ref+':'+(rel||src)],{maxBuffer:1<<28}).toString();
 return fs.readFileSync(rel?path.join(REPO,rel):src,'utf8');
}
function load(src,ref){
 const s=source(src,ref),a=s.indexOf('const clamp=(x,a,b)'),b=s.indexOf('function tune(o)');
 if(a<0||b<a)throw Error('モデル生成部が見つかりません: '+src);
 let hooks=0;
 const code=s.slice(a,b).replace(/^return \{(preview,draw,[\w,]*)\}$/gm,(_,n)=>{hooks++;return 'return {'+n+',build,masterId}'});
 if(hooks!==1)throw Error('PRmodelの公開行が'+hooks+'件（1件のはず）');
 const g=new Function(code+';return {cars:PRcars,car:prCar,model:PRmodel,fam:bodyFamilies}')();
 g.find=q=>{
  if(/^\d+$/.test(q)){const c=g.cars[q-1];if(!c)throw Error('番号は1〜'+g.cars.length);return c}
  const c=g.cars.find(x=>x.name===q)||g.cars.find(x=>x.name.includes(q));
  if(!c)throw Error('車が見つかりません: '+q);return c};
 // detail: 0=走行用 1=ガレージ等の高精細（対応車のみ）
 g.mesh=(x,{lod=2,paint,parts={},detail=false}={})=>{
  const o=g.car(x.id);if(paint)o.paint=paint;Object.assign(o,parts);
  return g.model.build(g.model.masterId(x),lod,0,o,x,0,detail)};
 return g;
}
module.exports={load,REPO,GAMES};
