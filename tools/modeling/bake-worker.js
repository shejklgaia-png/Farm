const {parentPort,workerData:{ids,from,cache}}=require('worker_threads'),fs=require('fs'),path=require('path');
const {load}=require('./lib/game'),{tap}=require('./lib/wheels'),{collect}=require('./lib/collect'),{lighten,has}=require('./lib/lighten'),{pack}=require('./lib/pack');
let g=null;
for(const id of ids){
 const file=cache&&path.join(cache,id+'.json');let c;
 if(file&&fs.existsSync(file))c=JSON.parse(fs.readFileSync(file));
 else{g??=load(from,null,tap);c=collect(g,id);if(file)fs.writeFileSync(file,JSON.stringify(c))}
 const r=lighten(c),p=pack(r,c),v=[2,0,0,0,0,0],count=l=>l.filter(t=>has(r.mats[t.m].mask,v)).length;
 parentPort.postMessage({id,name:c.name,text:p.text,bytes:p.bytes,parts:p.parts,stored:p.stored,verts:p.verts,tol:r.tol,was:count(r.all),now:count(r.full),faces:p.faces,mean:r.d.mean,worst:r.d.worst,block:r.d.block,common:!!c.tap,steady:c.steady,loose:c.loose})
}
