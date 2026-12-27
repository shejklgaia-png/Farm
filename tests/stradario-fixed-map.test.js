'use strict';
// STRADARIO WORLD: one fixed map. Its roads, shops, houses and street names must never move by accident,
// because players learn them and save files point at them.
const fs=require('fs'),path=require('path'),assert=require('assert').strict,crypto=require('crypto');
const html=fs.readFileSync(path.join(__dirname,'../games/pocket-rally-world/index.html'),'utf8');
const sim=html.slice(html.indexOf('const clamp=(x,a,b)'),html.indexOf('function insideTube'));
const at=html.indexOf('<script id="prHousingCatalog">')+'<script id="prHousingCatalog">'.length,homes=html.slice(at,html.indexOf('</script>',at));
const t=Function(sim+homes.replace("'use strict';",'')+';return {world,PR_FIXED_MAP,prStreets,prStreetNames,prStreetName,prJunctionName,prFixedMapDeeds,prHousingCatalog,wards,cities}')();
const {world:m}=t;
assert.equal(t.PR_FIXED_MAP,73019);assert.equal(m.seed,73019,'the number builds without skipping to another map');
{ // Whole-map fingerprint. If this changes, every save, street name and learned route is affected.
 const r=n=>Math.round(n*10)/10,catalog=t.prHousingCatalog(m);
 const print=[m.points.map(n=>[n.id,r(n.x),r(n.z),r(n.y)]),m.roads.map(e=>[e.id,e.a,e.b,e.ward,r(e.run)]),m.sites.map(s=>[s.id,s.type,s.h,r(s.s)]),m.stars,m.starts,
  catalog.homes.concat(catalog.offices).map(h=>[h.id,h.frontage.h,r(h.frontage.s)])];
 const hash=crypto.createHash('sha256').update(JSON.stringify(print)).digest('hex').slice(0,16);
 assert.equal(hash,'4bd0ff0e748c9b1e');
 assert.equal(catalog.homes.length,162);assert.equal(catalog.shortfalls.length,0);
}
{ // Every road has a name, no two streets share one, and every junction can be named.
 const {list,of}=t.prStreets(m),names=list.map(s=>s.name);
 for(const e of m.roads)assert(of.get(e.id)?.name,'road '+e.id+' has a name');
 assert.equal(new Set(names).size,names.length);assert.equal(names.length,295);assert.equal(t.prStreetNames.length,t.wards.length);
 for(const n of m.points)assert(t.prJunctionName(n.id));
 const where=n=>list.find(s=>s.name===n).roads.map(e=>e.id).sort((a,b)=>a-b)[0];
 assert.deepEqual(['桜大通り','カジノ大通り','中央運河通り','古書店大通り'].map(where),[84,1240,1044,566]);
 const other=Object.create(m,{seed:{value:1}});assert.equal(t.prStreets(other).list.length,0,'no wrong names on an old map');
}
{ // Houses bought on random maps: same district and plot here; a clash takes the next free plot.
 const home=(seq,id)=>({seq,kind:'home',id,price:3600}),ids=new Set(t.prHousingCatalog(m).homes.map(h=>h.id));
 const old={v:2,legacy:false,entries:[home(1,'aoba:5:0:0'),home(2,'aoba:777:0:0'),{seq:3,kind:'address',id:'aoba:777:0:0'},home(4,'vegas:5:8:2'),{seq:5,kind:'passport',id:'aoba:5:0:office',price:750}]};
 const before=JSON.stringify(old),now=t.prFixedMapDeeds(old);
 assert.equal(JSON.stringify(old),before,'the stored record is not edited in place');
 assert.deepEqual(now.entries.map(e=>e.id),['aoba:73019:0:0','aoba:73019:0:1','aoba:73019:0:1','vegas:73019:8:2','aoba:5:0:office']);
 assert.deepEqual(now.entries.map(e=>e.seq),[1,2,3,4,5]);
 for(const e of now.entries)if(e.kind==='home')assert(ids.has(e.id),e.id+' stands on the map');
 assert.equal(t.prFixedMapDeeds(now),now,'a moved record is left alone');
 const kept=t.prFixedMapDeeds({v:2,entries:[home(1,'aoba:5:0:0'),home(2,'aoba:73019:0:0')]});
 assert.deepEqual(kept.entries.map(e=>e.id),['aoba:73019:0:1','aoba:73019:0:0'],'a house already on this map keeps its plot');
}
{ // No way to roll or type another map is left in the game.
 for(const s of ['街番号','別の街を生成','新しい街ができ','freshSeed','[?&]seed='])assert(!html.includes(s),s);
 for(const a of ["case 'lookup'","case 'shuffle'","case 'usualMap'"])assert(!html.includes(a),a);
}
console.log('STRADARIO fixed map: ok');
