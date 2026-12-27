'use strict';
// STRADARIO WORLD, はじめから: every catalog category offers its own representative, the chosen
// car stands in the open garage, and it joins the garage only when the first drive starts.
const fs=require('fs'),path=require('path'),assert=require('assert').strict;
const html=fs.readFileSync(path.join(__dirname,'../games/pocket-rally-world/index.html'),'utf8');
const cut=(from,to)=>{const a=html.indexOf(from),b=html.indexOf(to,a);assert(a>0&&b>a,from);return html.slice(a,b)};
const catalog=cut('const clamp=(x,a,b)','function tune(o)');
const code=cut('const prFirstKey=','function prFirstTeachUI()');
function boot(journal,n=2){
 const disk={};if(journal)disk['main.first-drive.v1']=JSON.stringify(journal);
 return new Function('disk','n',catalog+`
  const prMainStorage='main',prStorage=()=>({getItem:k=>disk[k]??null,setItem:(k,v)=>{disk[k]=v}}),prDebugDisk=null,prFirstHasPrior=false;
  const save={n,cars:[Object.assign(defaults(0),{garageId:'fleet:0:0'}),Object.assign(defaults(1),{garageId:'fleet:1:0'}),prCar(PRstarter)]};
  let g=null;const start=()=>{g={mode:'race'}};
  ${code}
  return {save,PRcats,PRcars,PRstarter,PR_FIRST_CARS,choices:prFirstChoices,held:prFirstCar,drive:prFirstOnDrive,commit:prFirstCommit,get first(){return prFirst},disk}`)(disk,n);
}
{ // One car per category, in the order of the catalog.
 const t=boot(),rows=t.choices();
 assert.equal(rows.length,t.PRcats.length-1);
 rows.forEach((r,i)=>{assert.equal(r.tag,t.PRcats[i+1]);assert.equal(t.PRcars[r.car.prid].cat,i+1,r.tag+' shows '+t.PRcars[r.car.prid].name)});
 assert.equal(t.held().prid,t.PRstarter,'the starter is selected at first');
}
{ // Looking does not hand out cars; starting the drive adds the chosen one, once.
 const t=boot(),id=t.PR_FIRST_CARS[12];t.first.car='catalog:'+id;t.commit('garage');t.choices();
 assert.equal(t.save.cars.length,3);assert.equal(t.save.n,2);
 t.drive('auto');assert.equal(t.save.cars.length,4);assert.equal(t.save.cars[t.save.n].prid,id);
 t.drive('auto');assert.equal(t.save.cars.length,4,'resuming the drive adds nothing');
 assert.equal(JSON.parse(t.disk['main.first-drive.v1']).car,'catalog:'+id);
}
{ // The choice survives a restart, before and after departure.
 const id=boot().PR_FIRST_CARS[18];assert.equal(boot({v:1,stage:'garage',car:'catalog:'+id}).held().prid,id);
 const t=boot({v:1,stage:'road',car:'catalog:'+id});t.drive('auto');assert.equal(t.save.cars[t.save.n].prid,id);
}
{ // Journals of 2.13.55 and earlier named a garage slot; unknown cars fall back to the current one.
 const t=boot({v:1,stage:'garage',slot:1});assert.equal(t.held(),t.save.cars[1]);assert.equal(t.choices()[0].car,t.save.cars[1]);
 for(const j of [{v:1,stage:'garage',slot:99},{v:1,stage:'garage',car:'catalog:999999'},{v:1,stage:'garage',car:7}])assert.equal(boot(j).held().prid,boot().PRstarter);
}
{ // A car picked in the garage menu first stays selectable.
 const t=boot(null,1),rows=t.choices();assert.equal(rows[0].car,t.save.cars[1]);assert.equal(rows.length,t.PRcats.length);
}
// The car appears once the shutter is up, not before: the shutter is painted behind it.
assert(html.includes('carVisible:moving||parked||prFirstFrontShutter(now)>=1'));
console.log('STRADARIO first car: ok');
