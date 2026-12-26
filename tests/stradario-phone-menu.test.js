'use strict';
// Phone home and driving menu: plain names, no dead tiles, options only on the play screen.
const fs=require('fs'),path=require('path'),assert=require('assert');
const editions={world:'pocket-rally-world',plaza:'stradario-farm'},shared=[];
for(const [edition,dir] of Object.entries(editions)){
 const html=fs.readFileSync(path.join(__dirname,'..','games',dir,'index.html'),'utf8');
 const between=(a,b)=>{const i=html.indexOf(a);assert(i>=0,edition+' lacks '+a);return html.slice(i,html.indexOf(b,i))};
 const apps=between('const prApps={','\nconst phTxt'),menu=between('const prOsNames={','function prOsMotion(');
 const {names,hints,groups,dock,tile,group,home}=new Function(apps+`
  const g={p:{}},phTxt=String,prLocalTown=()=>'青葉',areaName=()=>'青葉市街',prMailUnread=()=>2,prFirstInviteUnread=()=>0,prRegularChatUnread=()=>100;
  ${menu}
  return {names:prOsNames,hints:prOsHints,groups:prHomeGroups,dock:prHomeDock,tile:prTile,group:prTileGroup,home:prOsHome(0)}`)();
 const keys=[...groups.flatMap(([,k])=>k),...dock];
 assert.equal(new Set(keys).size,keys.length,'an app is listed twice');
 for(const k of keys){
  assert(names[k]&&hints[k],k+' has no name or hint');
  assert([...hints[k]].length<=6&&[...names[k]].length<=6,k+' would not fit under its icon');
  assert(home.includes('data-ph="app.'+k+'"'),k+' is missing from the home screen');
 }
 for(const [title,list] of groups)assert(title&&list.length<=4,'one row per group');
 assert.deepEqual([...home.matchAll(/aria-label="未読 (\d+)件"/g)].map(m=>+m[1]).sort((a,b)=>a-b),[2,100]);
 assert.equal((home.match(/class="prNews"/g)||[]).length,2);
 assert.equal(group('空',[false,null]),'');assert(tile('x','map','a','b',{off:true}).includes(' disabled'));
 // Options: a button on the play screen, none inside the phone.
 assert(!keys.includes('prefs')&&!names.prefs&&!/driveHud\.prefs|app\.prefs|prOptPhone/.test(html),'options are still inside the phone');
 assert.equal((html.match(/<button[^>]*id="prDriveOptions"[^>]*data-act="prefs"[^>]*aria-label="オプション"/g)||[]).length,1);
 // Every driving-menu tile reaches an action.
 if(names.drivehud){
  const body=between('function prDriveHudMenu(','function prDriveHudAction('),action=between('function prDriveHudAction(','\nfunction prPhone(');
  const used=[...body.matchAll(/act\('(\w+)'/g)].map(m=>m[1]);assert(used.length>=8);
  for(const k of used)assert(new RegExp("key==='"+k+"'|[{,]"+k+":'").test(action),'tile '+k+' does nothing');
  const maps=[...action.matchAll(/(\w+):'(map[^']*)'/g)].map(m=>m[2]);assert.equal(new Set(maps).size,maps.length,'two tiles open the same map');
 }
 for(const old of ['ことづて','よりみち','しごと便','たすけ帖','ガレージ街','レース便','旅の手帳','走景カメラ','BID GARAGE'])assert(!html.includes(old),'old name remains: '+old);
 shared.push(menu.slice(menu.indexOf('function prTile('),menu.indexOf('function prOsHome('))+between('/* Phone home: each tile','/* Official race correspondence'));
}
assert.equal(shared[0],shared[1],'the two editions drifted apart');
console.log('phone menu ok');
