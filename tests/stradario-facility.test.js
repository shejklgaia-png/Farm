'use strict';
// STRADARIO WORLD facilities: the filling station has no menu, and every other place is one
// 3D scene whose floor and ceiling reach past the window in any shape, with any vehicle.
const fs=require('fs'),path=require('path'),assert=require('assert').strict;
const html=fs.readFileSync(path.join(__dirname,'../games/pocket-rally-world/index.html'),'utf8');
const cut=(from,to)=>{const a=html.indexOf(from),b=html.indexOf(to,a);assert(a>0&&b>a,from);return html.slice(a,b)};
const catalog=cut('const clamp=(x,a,b)','function tune(o)');

// ---- Filling station: pay once on arrival, wait a moment, drive on ----
{
 const service=cut('const prServiceFleet=','function serviceCost')+cut('function serviceCost','function edition(n,series)');
 const make=(fuel,cash)=>new Function('fuel','cash',catalog+service+`
  const carId=o=>fleet.findIndex(f=>f[0]===o.body);
  const node=()=>({hidden:true,dataset:{},style:{},append(){},setAttribute(){},kids:{},querySelector(q){return this.kids[q]||(this.kids[q]=node())}});
  const box=node(),out=[];let panel='',prev=1,dirty=false;
  const o=Object.assign(defaults(0),{fuel}),save={n:0,cash,cars:[o]},site={id:7,type:5},g={car:o,parked:7,go:true,p:{lot:{}}};
  const el=id=>id==='prFuelCard'?box:node(),document={hidden:false,createElement:node},matchMedia=()=>({matches:false});
  const credit=n=>n+' C',clearInput=()=>{},hud=()=>{},saveNow=()=>{},useCar=()=>out.push('paid'),radio={play(){}},exitDriveway=g=>{out.push('left');g.parked=null};
  ${cut('let prFuelStop=null;','function openService(){')}
  return {o,save,g,out,box,say:()=>box.querySelector('p').textContent,label:()=>prFuelLabel(o),here:prFuelHere,arrive:()=>prFuelArrive(site),tick:prFuelTick,leave:prFuelLeave,cost:()=>serviceCost(o,'fuel',100),open:v=>panel=v}`)(fuel,cash);
 { // Enough money: full tank, charged once.
  const t=make(40,5000),cost=t.cost();assert(cost>0);assert.equal(t.label(),'満タン '+cost+' C');
  t.arrive();t.arrive();assert.equal(t.o.fuel,100);assert.equal(t.save.cash,5000-cost);assert.deepEqual(t.out,['paid']);assert.equal(t.box.hidden,false);assert(t.here()&&!t.g.go);
  for(let i=0;i<20;i++)t.tick(.1);assert(t.here(),'still at the pump after 2 s');
  t.open('pause');for(let i=0;i<100;i++)t.tick(.1);assert(t.here(),'the pause menu holds the car');
  t.open('');for(let i=0;i<5;i++)t.tick(.1);assert(!t.here());assert.deepEqual(t.out,['paid','left']);assert.equal(t.box.hidden,true);assert.equal(t.save.cash,5000-cost);
 }
 { // Part of a tank for the money at hand.
  const t=make(10,20),full=t.cost();assert(full>20);assert.equal(t.label(),'20 C 分を給油');t.arrive();
  assert.equal(t.save.cash,0);assert(t.o.fuel>10&&t.o.fuel<100);
  const gained=t.o.fuel-10;assert(Math.abs(gained/90-20/full)<.03,'about as much fuel as the money buys');
 }
 { // No money, or nothing to fill: nothing is charged, and the car still leaves by itself.
  for(const [fuel,cash,text] of [[30,0,'所持金がなく、給油できませんでした'],[100,900,'燃料は満タンです']]){
   const t=make(fuel,cash);t.arrive();assert.equal(t.say(),text);assert.equal(t.o.fuel,fuel);assert.equal(t.save.cash,cash);for(let i=0;i<40;i++)t.tick(.1);assert.deepEqual(t.out,['left']);
  }
 }
 // It never opens a panel, and the old pump choices are gone.
 assert(cut('function openService(){','\n}\n').includes('case 5:prFuelArrive(loc);break;'));
 const station=cut('let prFuelStop=null;','function openService(){');assert(!/\b(sheet|fsScreen)\(/.test(station));
 assert(!/service\.fuel|service\.\d+\.fuel/.test(html));
}

// ---- Every other place goes through the shared screen with its own scene ----
const places=['garage','custom','dealer','auction','repair','hotel','motel','rest','dine','hall','home','air','sea'];
for(const key of ['service','garage','dealer','auction','purchased','catalog','restArea','dining','camp','civicDesk','civicRest','civicWoke','civicGarage','travel','travelDesk','travelArrived'])
 assert(new RegExp("fsScreen\\('"+key+"'").test(html),key+' does not use the facility screen');
for(const old of ['shopBackdrop','prDisposeShopRoom','prDineRoom','prTransitDeskArt','staffFrame','lotNap'])assert(!html.includes(old),'left over: '+old);

// ---- The scenes, drawn by the version for phones without a GPU ----
{
 const shots=[];
 const pen=canvas=>new Proxy({canvas,createImageData:(w,h)=>({width:w,height:h,data:new Uint8ClampedArray(w*h*4)}),putImageData:i=>shots.push(i),getImageData:(x,y,w,h)=>({data:new Uint8ClampedArray(w*h*4)}),measureText:t=>({width:String(t).length*9,actualBoundingBoxAscent:9,actualBoundingBoxDescent:2}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})},{get:(o,k)=>k in o?o[k]:()=>{},set:(o,k,v)=>(o[k]=v,true)});
 const canvas=()=>{const c={width:1,height:1,dataset:{},style:{},setAttribute(){},addEventListener(){},remove(){c.parentNode=null},parentNode:null};c.getContext=t=>t==='2d'?c.pen||(c.pen=pen(c)):null;return c};
 const host=(w,h)=>({isConnected:true,clientWidth:w,clientHeight:h,getBoundingClientRect:()=>({left:0,top:0,width:w,height:h}),prepend(c){c.parentNode=this}});
 const window={PR_RENDER_MODE:'cpu',devicePixelRatio:1},document={createElement:canvas,hidden:false};
 const {PRStage,defaults,prCar}=new Function('window','document','matchMedia','console',catalog+'const carId=o=>fleet.findIndex(f=>f[0]===o.body);'+cut('const PRStage=(()=>{','</script>')+';return {PRStage,defaults,prCar}')(window,document,()=>({matches:true}),{warn(){},log(){}});
 assert.deepEqual(Object.keys(PRStage.scenes).sort(),[...places].sort());
 const look={shade:1,skin:'#edc4a3',hair:'#9a653e',hairStyle:4,face:5,eyes:1,brow:0,nose:3,mouth:1,beard:0,glasses:0,freckles:true,coat:'#254e57',outfit:2,shirt:'#7d95a4',pants:'#384b54',accessory:'#824e78',cap:false};
 const cars={small:prCar(120),bus:defaults(6),dump:defaults(13),bike:defaults(17)},house={w:6,d:5,h:6,faces:[{p:[[-.5,0,0],[.5,0,0],[.5,1,0],[-.5,1,0]],col:'#ddccbb'}]};
 const crew=[{look},{look},{look}],looks=[look,look,look];let drawn=0;
 for(const place of places)for(const [kind,car] of Object.entries(cars)){
  if((place==='dine'||place==='hall')&&kind!=='small')continue;
  for(const [w,h] of [[150,220],[210,130]]){
   PRStage.show(host(w,h),{place,site:place+kind+w,city:0,night:0,seed:77,sign:'MOTORS',look,look2:look,looks,crew:place==='rest'?crew:undefined,car:place==='dine'||place==='hall'?null:car,others:[],house,angle:2.45,pitch:.28,action:'idle',board:{lot:'LOT 1',price:'100 C',note:''}});
   const at=place+' / '+kind+' / '+w+'x'+h,{spec,view}=PRStage.state,im=shots.at(-1);drawn++;
   for(const list of [spec.set.solid,spec.set.floorList,spec.set.over])assert(!Array.prototype.some.call(list,v=>!Number.isFinite(v)),at+': broken geometry');
   if(spec.roof)assert(view.eye[1]<spec.roof,at+': the viewer is above the ceiling');
   // The bare background colour must not show below the floor or, indoors, above the walls.
   const bare=spec.set.clear.map(v=>Math.round(v*255)),row=y=>{let n=0;for(let x=0;x<im.width;x++){const i=(y*im.width+x)*4;if(bare.every((c,k)=>Math.abs(im.data[i+k]-c)<=1))n++}return n/im.width};
   assert(row(im.height-1)<.2,at+': the floor ends inside the window');if(spec.roof)assert(row(0)<.2,at+': the ceiling ends inside the window');
  }
 }
 assert(drawn>90);
 // Another dish is another picture on the same counter.
 const dish=n=>{PRStage.show(host(150,150),{place:'dine',site:'d',city:0,night:0,seed:5,looks,variant:0,dish:n,car:null,angle:2.45,pitch:.28});return PRStage.state.spec};
 assert.notEqual(dish(0),dish(1));assert.equal(dish(1),dish(1));
 PRStage.close();assert.equal(PRStage.state,null);
}
console.log('stradario-facility ok');
