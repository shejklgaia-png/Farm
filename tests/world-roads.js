// Run node tests/world-roads.js [WORLD HTML file] from the repository root.
const fs=require('node:fs'),assert=require('node:assert/strict');
const file=process.argv[2]||'games/pocket-rally-world/index.html';
const seeds=[73019,17,220,20261218,2024,999999];
function load(file){
 const text=fs.readFileSync(file,'utf8');
 const part=text.slice(text.indexOf('const clamp=(x,a,b)'),text.indexOf('function insideTube')).replace(/let world=generate\([^\n]+/,'let world;');
 return Function(part+'; return seed=>{world=generate(seed);return {world,cities,pose,driver,sampleRoad,arcPoint,wrap,services,distance,nearestCity}}')();
};
// Count true junctions (degree >= 3). Degree-two corners use the same arc as the driver.
// City metrics exclude seven intercity bridges. Samples are reverse-deduplicated.
const DEGREES=180/Math.PI;
const sum=v=>v.reduce((a,b)=>a+b,0),mean=v=>sum(v)/v.length;
const pct=(v,p)=>v.slice().sort((a,b)=>a-b)[Math.floor((v.length-1)*p)];
const round=n=>Math.round(n*100)/100;
function explore(src,seed){
 const t=performance.now(),{world:m,pose,driver,services,cities,sampleRoad,arcPoint,wrap,distance,nearestCity}=src(seed);
 const issues=[],bad=(message,v)=>issues.push([message,v]),ck=(yes,msg,v)=>{if(!yes)bad(msg,v)};
 const {ways,points,nodes,roads,sites,starts}=m;
 const finite=p=>p&&[p.x,p.z,p.y].every(Number.isFinite);
 ck(cities.length===6&&m.islands.length===6&&m.links.length===7,'city, bridge count',m.links.length);
 ck(starts.length===9&&new Set(starts).size===9,'starts',starts);
 ck(ways.length===2*roads.length,'road directions',ways.length);
 ck(m.stars.length===16&&m.stars.every(id=>points.includes(nodes[id])),'stars',m.stars.length);
 const seen=new Set([starts[0]]),rev=ways.map(()=>[]);
 for(const [h,w] of ways.entries()){
  ck(w.road.id===(h&~1)&&ways[h^1].from===w.to&&ways[h^1].to===w.from,'missing reverse',h);
  const v=nodes[w.to];
  ck(w.choices.length===v.arms.length-1&&w.choices.some(q=>q.t===w.auto),'exits',h);
  for(const q of w.choices){
   ck(q.h!==(h^1)&&ways[q.h].from===w.to&&q.radius>8.6&&q.length>0&&Number.isFinite(q.length),'exits unreachable',h);
   rev[q.h].push(h);
   const start=arcPoint(v,w.end,q.delta,0,0),end=arcPoint(v,w.end,q.delta,0,1);
   const exit=sampleRoad(ways[q.h].road,q.h,v.r),entry=sampleRoad(w.road,h,w.len-v.r);
   ck(distance(start,entry)<.002&&distance(end,exit)<.002&&Math.abs(wrap(end.a-exit.a))<.0001,'tangent mismatch',h);
  }
 }
 for(const h of seen)for(const q of ways[h].choices)seen.add(q.h);
 const back=new Set([starts[0]]);for(const h of back)for(const k of rev[h])back.add(k);
 ck(seen.size===ways.length&&back.size===ways.length,'unreachable directed routes',[seen.size,back.size,ways.length]);
 for(const v of points){
  ck(finite(v)&&v.arms.length>=2&&nodes[v.id]===v&&v.arms.every(h=>seen.has(h)&&ways[h].from===v.id),'node',v.id);
 }
 for(const [i,h] of starts.entries()){
  const w=ways[h],left=w.len-nodes[w.from].r,p=driver(h,Math.min(left,Math.max(86,left*.82)));
  ck(finite(pose(p))&&left>=p.left&&p.left>nodes[w.to].r&&w.road.zone===i&&w.road.city===0&&seen.has(h),'bad start',i);
 }
 const stats=cities.map(([country,name],i)=>({name,city:i,nodes:0,junctions:0,sites:0,paths:[],raw:[],legs:0,angle:0,meters:0,innerTurn:0,misclassified:0}));
 for(const s of sites){
  const e=ways[s.h].road,c=sampleRoad(e,s.h,s.s);stats[s.city].sites++;
  ck(finite(s.plot)&&finite(s.center)&&e.site===s&&s.id===sites.indexOf(s)+1&&s.city===e.city&&s.zone===e.zone&&seen.has(s.h)&&s.s>e.lo+15&&s.s<e.hi-15&&distance(c,s.center)<.002,'bad site',s.id);
  ck(s.prRole!=='special'||s.zone===2,'suburban specialist',s.id);
 }
 for(const q of stats){
  const local=sites.filter(s=>s.city===q.city);
  ck(services.every((s,i)=>local.filter(x=>x.type===i).length>=s[4].length)&&local.filter(x=>x.prRole==='special').length===2&&['hotel','motel'].every(r=>local.some(x=>x.prRole===r)),'missing services',q.city);
  ck(new Set(roads.filter(e=>e.city===q.city&&!e.link).map(e=>e.zone)).size===9,'missing district',q.city);
 }
 const bridges={angle:0,meters:0};
 for(const e of roads){
  const q=e.link?bridges:stats[e.city];
  ck(e.run>8&&e.len>e.run&&e.factor>0&&Number.isFinite(e.length3)&&distance(nodes[e.a],e.points[0])<.002&&distance(nodes[e.b],e.points.at(-1))<.002,'bad road',e.id);
  q.meters+=e.run*e.factor;
  if(!e.link)q.legs++;
  for(let i=1;i<e.points.length;i++){
   const a=e.points[i-1],b=e.points[i];
   if(!finite(b)||!Number.isFinite(a.da)||!(b.s>a.s)||Math.abs(distance(a,b)-(b.s-a.s))>.001)bad('sample',e.id);
   q.angle+=Math.abs(a.da)*DEGREES
  }
 }
 const used=new Set();
 for(const n of points){
  const q=stats[n.city];q.nodes++;
  if(nearestCity(n.x,n.z)!==n.city)q.misclassified++;
  if(n.arms.length<3)continue;
  q.junctions++;
  for(const first of n.arms){
   if(used.has(first&~1)||ways[first].road.link)continue;
   let h=first,run=0;
   while(true){
    const w=ways[h],e=w.road;
    assert(!used.has(e.id),'repeated edge');used.add(e.id);
    run+=e.run*e.factor;
    const end=nodes[w.to];
    if(end.arms.length>=3){q.raw.push(run);q.paths.push(run+n.r+end.r);break}
    const next=w.choices[0];
    run+=next.length;q.innerTurn+=Math.abs(next.delta)*DEGREES;h=next.h
   }
  }
 }
 ck(used.size===roads.length-m.links.length,'missed road',used.size);
 return {seed,usedSeed:m.seed,ms:round(performance.now()-t),stats,issues,bridges,reachable:seen.size}
}
function report(xs){
 const all=xs.flatMap(s=>s.stats);
 return [...xs[0].stats.map(s=>s.name),'ALL'].map(name=>{
  const a=all.filter(s=>name==='ALL'||name===s.name),total=k=>sum(a.map(x=>x[k])),allPaths=a.flatMap(x=>x.paths),open=a.flatMap(x=>x.raw);
  return {name,nodes:total('nodes'),forks:total('junctions'),sites:total('sites'),paths:allPaths.length,center_m:round(mean(allPaths)),median_m:round(pct(allPaths,.5)),drive_m:round(mean(open)),deg100:round(100*total('angle')/total('meters')),inclArcsDeg100:round(100*(total('angle')+total('innerTurn'))/sum(open)),cityMismatch:total('misclassified')}
 })
}

const src=load(file),samples=seeds.map(seed=>explore(src,seed));
for (const s of samples) assert.deepEqual(s.issues,[], 'Street layout '+s.seed+' '+JSON.stringify(s.issues.slice(0,5)));
const summary=report(samples);
console.table(summary);
for(const city of summary)assert.equal(city.cityMismatch,0,city.name);
// With these seeds WORLD 2.2.0 measured 156.96 m between centres,
// 120.62 m outside the junctions and 59.24 degrees per 100 m on road segments.
const all=summary.at(-1);
assert.ok(all.center_m>200&&all.drive_m>160,'Streets are too short');
assert.ok(all.deg100<32&&all.inclArcsDeg100<45,'Roads turn too sharply');
