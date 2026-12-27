'use strict';
// STRADARIO WORLD, 「何からやる？」: the page after the first drive, what it remembers, and the
// step the guide derives from the live game.
const fs=require('fs'),path=require('path'),assert=require('assert').strict;
const html=fs.readFileSync(path.join(__dirname,'../games/pocket-rally-world/index.html'),'utf8');
const cut=(from,to)=>{const a=html.indexOf(from),b=html.indexOf(to,a);assert(a>0&&b>a,from);return html.slice(a,b)};
const code=cut("const prNextKey=","// The pages form a ring").replace(/data:image\/webp;base64,[\w+/=]+/g,'art');
const names=Function(cut("const prOsNames=","const prOsHints=")+'return prOsNames')();
function boot(stored,more={}){
 const disk=stored===undefined?{}:{'main.next-guide.v1':typeof stored==='string'?stored:JSON.stringify(stored)},ran=[];
 return new Function('disk','ran','prOsNames','more',`
  const prMainStorage='main',prStorage=()=>({getItem:k=>disk[k]??null,setItem:(k,v)=>{disk[k]=v}});
  let prDebugDisk=more.debug||null,prFirstDebug=false,panel=more.panel||'',ph={app:'home'},prFirstPractice=null,prPlacement=null;
  const save={cash:600,n:0,cars:[{name:'A'}],social:{},prCivic:{homes:[]},buttonDrive:!!more.button,...more.save};
  let g={mode:'free',p:{h:0,v:20,...more.p},gas:2,car:save.cars[0],...more.g};
  const world={seed:1,nodes:[],ways:[],excursions:[]},cities=[['jp','青葉']],services=[['ガレージ'],['カスタムショップ']];
  const CIVIC_HOME=3600,CIVIC_FEE=750,prFreightPay=4200,jobs={delivery:[0,0,120]},PRcars=[],PRworkDescription={delivery:'配達'},fsNights={motel:[0,45],hotel:[0,100]};
  const credit=n=>n+' C',phTxt=s=>s,carName=o=>o.name,phCity=()=>0,direction=()=>({road:{city:0}}),pose=()=>({x:0,z:0}),raceMeets=()=>more.races||[],prRaceGate=()=>true,prRaceVehicle=()=>true;
  const raceMeeting=id=>raceMeets().find(r=>r.id===id),nearbyRace=()=>more.near||null,getPath=()=>[],remaining=()=>more.metres??1840,siteDistance=remaining,route=()=>[],civicFacilities=()=>[],civicVisitable=()=>true;
  const siteById=id=>more.sites?.[id],entrySite=()=>more.door||null,inShop=()=>more.shop||null,prStore=s=>s.store,prService=s=>[s.name],el=()=>({hidden:true}),overlay={querySelector:()=>null,querySelectorAll:()=>[]},clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
  const phShell=h=>ran.push(h),phBtn=(a,l,c,off)=>'<button data-ph="'+a+'"'+(off?' disabled':'')+'>'+l+'</button>',prPhone=a=>ran.push('phone '+(a||'home')),runAction=a=>ran.push('act '+a);
  const prNextFlick=()=>{},prSightCameraPlace=()=>null,phSights=[],tab='',choice=0;
  ${code}
  return {disk,ran,g,save,list:prNextList,back:prNextBack,art:prNextArt,start:prNextStart,act:prNextAct,mark:prNextMark,marks:prNextMarks,step:prNextStep,block:prNextBlock,busy:prNextBusy,arm:prNextArm,page:prNextPage,card:prNextHomeCard,get state(){return prNextState}}`)(disk,ran,names,more);
}
const item=(t,id)=>t.list.find(x=>x.id===id);
{ // Every page has its own picture, words and guide; the last one leads back to the drive.
 const t=boot(),pages=[...t.list,t.back];
 assert.deepEqual(pages.map(x=>x.id),['help','cargo','race','street','custom','dealer','photo','rest','home','back']);
 for(const x of pages){
  assert(t.art[x.art||x.id],x.id+' has a picture');assert(x.text.length<=58,x.id+' stays short');
  const h=t.page(x,0,pages.length);assert(h.includes('<h2>'+x.name+'</h2>'));assert.equal(h.split('data-ph="next.').length,2,x.id+' has one button');
 }
 for(const x of t.list){assert.equal(typeof x.track,'function');assert.equal(typeof x.done,'function');assert(x.of>=2)}
 assert(t.page(t.back,9,10).includes('>ドライブにもどる</button>'));
 t.act('back');assert.deepEqual(t.ran,['act close']);
}
{ // The end of the first drive arms the page, and a restart before the answer keeps it.
 assert(cut('function prFirstFinishPractice()','function prFirstPracticeTick(').includes("prFirstCommit('done');prFirstInviteArm();prNextArm();"));
 const t=boot();assert.equal(t.state.open,false);assert.equal(t.busy(),false);t.arm();assert.equal(t.busy(),true);
 assert.equal(boot(t.disk['main.next-guide.v1']).state.open,true);
}
{ // A choice is stored, survives a restart and can be dropped again.
 const t=boot({v:1,open:true,now:null,base:0,done:[]});t.start('help');
 assert.equal(t.state.now,'help');assert.equal(t.state.open,false);assert.deepEqual(t.ran,['phone home']);
 const again=boot(t.disk['main.next-guide.v1']);assert.equal(again.state.now,'help');assert(again.card().includes('案内中'));
 again.act('stop');assert.equal(JSON.parse(again.disk['main.next-guide.v1']).now,null);assert(!again.card().includes('案内中'));
}
{ // Broken or foreign records start clean; unknown activities are ignored.
 for(const bad of ['{','null','[]','{"v":2,"open":true}'])assert.deepEqual(boot(bad).state,{v:1,open:false,now:null,base:0,done:[]});
 assert.deepEqual(boot({v:1,open:1,now:'fly',base:'x',done:['rest','fly','help','rest']}).state,{v:1,open:false,now:null,base:0,done:['help','rest']});
}
{ // The debug drive neither shows the guide nor writes its record.
 const t=boot(undefined,{debug:{}});assert.equal(t.card(),'');t.arm();assert.deepEqual(t.disk,{});assert.equal(t.step(),null);
}
{ // Work, races and an empty purse hold a page back and say why; nothing starts.
 const busy=boot(undefined,{g:{mode:'race'}});busy.start('help');assert.equal(busy.state.now,null);assert(busy.page(item(busy,'help'),0,10).includes('disabled'));
 const poor=boot(undefined,{save:{cash:10}});assert.equal(poor.block(item(poor,'rest')),'あと 35 C あれば泊まれます。');poor.start('rest');assert.equal(poor.state.now,null);
 const t=boot();assert.equal(t.block(item(t,'rest')),'');assert(t.block(item(t,'race')),'no race to enter');
}
{ // The step follows the game itself, also after a detour.
 const t=boot({v:1,now:'help',base:0,done:[]});assert.deepEqual(t.step().cue,['prDrivePhone']);assert.equal(t.step().n,1);
 t.g.prTask={id:0,key:'help1',name:'鍵のお届け'};t.g.goal=0;assert.equal(t.step().n,2);assert(t.step().copy.includes('（約1.9 km）'));
 t.g.goal=5;assert(t.step().copy.includes('お手伝い'),'another destination: the phone brings the errand back');
 t.g.prTask=null;assert.equal(t.step().n,1,'a cancelled errand starts over');
 assert.equal(item(t,'help').done(),false);t.save.social.help1=1;assert.equal(item(t,'help').done(),true);
}
{ // Finished ones can be done again: an earlier errand does not count.
 const t=boot({v:1,done:['help']},{save:{social:{help1:1}}});t.start('help');assert.equal(item(t,'help').done(),false);t.save.social.help2=1;assert.equal(item(t,'help').done(),true);
}
{ // Arriving at a shop: ease off, press the entry button, then act inside.
 const site={id:7,type:1,name:'ショップ'},at=more=>boot({v:1,now:'custom'},{sites:{7:site},g:{via:7,...more.g},p:more.p,metres:more.metres,door:more.door,button:more.button}).step();
 assert.equal(at({}).n,2);assert.deepEqual(at({metres:90,p:{v:60}}).cue,['brake']);assert.deepEqual(at({metres:90,p:{v:60},g:{navGas:true}}).cue,[],'a guided car slows down by itself');
 assert.deepEqual(at({p:{v:0},g:{gas:0}}).cue,['gas']);assert(at({p:{v:0},g:{gas:0},button:true}).copy.startsWith('画面をタップ'));
 assert.deepEqual(at({door:site}).cue,['enterSite']);
}
{ // On a forecourt the phone refuses destinations, so the guide waits for the road.
 const wait=boot({v:1,now:'help'},{p:{lot:{}}});assert.equal(wait.step().cue,undefined);assert(wait.step().copy.includes('道路に出るまで'));
 assert.deepEqual(boot({v:1,now:'help'},{p:{lot:{}},panel:'phone'}).step().pick,['[data-act="close"]']);
}
{ // Only the activity being followed takes a report from a shop.
 const t=boot({v:1,now:'rest'});t.mark('custom');assert.equal(t.marks.size,0);t.mark('rest');assert.equal(item(t,'rest').done(),true);
}
{ // Shops, the camera and the bed report; the first-drive test clears the record.
 for(const k of ['custom','dealer','photo','rest'])assert.equal(html.split("prNextMark('"+k+"')").length,2,k);
 assert(html.includes('for(const k of [storage,prRegionStorage,prFirstKey,prNextKey])prDebugDisk.removeItem(k);'));
}
console.log('stradario-next-guide: ok');
