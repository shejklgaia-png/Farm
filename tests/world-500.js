const fs=require('fs'),crypto=require('crypto'),assert=require('assert');
const s=fs.readFileSync(process.argv[2]||'games/pocket-rally-world/index.html','utf8');
// Data blocks such as the soundtrack pack (type="text/plain") are not JavaScript.
for(let m of s.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g))if(!/\btype\s*=\s*["'](?!text\/javascript|module)/i.test(m[1]))new Function(m[2]);
// Expose the private mesh builder without depending on the rest of PRmodel's export list.
let hooks=0,source=s.slice(s.indexOf('const clamp=(x,a,b)'),s.indexOf('function tune(o)')).replace(/^return \{(preview,draw,[\w,]*)\}$/gm,(_,names)=>{hooks++;return 'return {'+names+',build,masterId}'});
assert.equal(hooks,1,'PRmodel export list not found exactly once');
let {cars,car,model,fam}=new Function(source+';return {cars:PRcars,car:prCar,model:PRmodel,fam:bodyFamilies}')();
assert.equal(fam.length,500);assert.equal(cars.length,2025);assert.deepEqual(fam.flatMap(q=>q[3]).sort((a,b)=>a-b),cars.map(x=>x.id+1));
let issues=[],dupes=[],stats=[],extreme=[],meta={},modes=process.argv[3]?process.argv[3].split('').map(Number):[2,1,0,3];
for(let mode of modes){
 let lo=Infinity,hi=-Infinity,all=0,H=new Map(),normal=new Map(),famHash=new Map(),k=0;
 for(const x of cars){
 const o=car(x.id),id=model.masterId(x);o.paint='#bfcde0';
 if(mode===3)Object.assign(o,{roof:4,wing:1,wheels:2,intake:2,brake:true,stripe:3});
 let mesh;
 try{mesh=model.build(id,Math.min(2,mode),0,o,x,0)}catch(e){console.log(x.id+1,e.stack.slice(0,250));process.exit(1)}
 // The mesh supplies paired tyre contact patches, except on crawler tracks.
 const tyres=mesh.contacts;
 assert(tyres.length%2===0 && (tyres.length>=4 || ['loader','excavator','tractor','crane','plow','dump','truck'].includes(x.shape)),x.name);
 let prev=null;
 for(let j=0;j<tyres.length;j+=2){
  const [u,z,r,w]=tyres[j],other=tyres[j+1];
  assert(tyres[j].every(Number.isFinite)&&r>0&&w>0&&Math.abs(u+other[0])<.0001&&z===other[1]&&r===other[2],x.name);
  if(prev&&z!==prev.z)assert(z-prev.z>=r+prev.r-.0001,'Axle clearance '+(x.id+1)+' '+x.name);
  prev={z,r}
 }
 let {data:d,n}=mesh;if(!n||!d.every(Number.isFinite)){issues.push([x.id+1,'nan']);continue}
 lo=Math.min(lo,n);hi=Math.max(hi,n);all+=n;
 let xmin=1e5,xmax=-1e5,ymin=1e5,ymax=-1e5,zmin=1e5,zmax=-1e5;
 let dv=new Int32Array(n*9);
 for(let j=0;j<d.length;j+=10)for(let i=j;i<j+9;i+=3){
 xmin=Math.min(xmin,d[i]);xmax=Math.max(xmax,d[i]);ymin=Math.min(ymin,d[i+1]);ymax=Math.max(ymax,d[i+1]);zmin=Math.min(zmin,d[i+2]);zmax=Math.max(zmax,d[i+2])}
 if(mode===2){
 meta[x.id+1]=[+(xmax-xmin).toFixed(2),+(zmax-zmin).toFixed(2),+ymax.toFixed(2),n];
 if(ymin<-.02||ymin>.025||zmax>8||zmin< -8||xmax>2||ymax>5||ymax<.6)extreme.push([x.id+1,x.name,+ymin.toFixed(3),...meta[x.id+1]])}
 let a=0;for(let j=0;j<d.length;j+=10)for(let i=j;i<j+9;i+=3){
 dv[a++]=Math.round((d[i]-xmin)/(xmax-xmin)*2000);dv[a++]=Math.round(d[i+1]/ymax*2000);dv[a++]=Math.round((d[i+2]-zmin)/(zmax-zmin)*2000)}
 let key=crypto.createHash('sha256').update(dv).digest('hex');
 if(normal.has(key))dupes.push([mode,normal.get(key),x.id+1]);normal.set(key,x.id+1);
 if(!x.variant)famHash.set(key,x.id+1);
 H.set(crypto.createHash('sha256').update(d).digest('hex'),x.id)
 }
 stats.push({mode,min:lo,max:hi,mean:Math.round(all/cars.length),meshes:H.size,normalized:normal.size,families:famHash.size});
 console.log(stats.at(-1))
}
console.log('issues',issues.slice(0,10),'dupes',dupes.slice(0,25),'extreme',extreme.slice(0,16));
if(process.env.WORLD_AUDIT)fs.writeFileSync(process.env.WORLD_AUDIT,JSON.stringify({stats,dupes,issues,extreme,meta}))

assert.equal(issues.length+dupes.length+extreme.length,0);
for(const t of stats){assert.equal(t.meshes,2025);assert.equal(t.normalized,2025);assert.equal(t.families,500)}
