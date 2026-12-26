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

// Both editions: the entry button stays put while its place is clear, and otherwise
// moves to a gap that touches neither the map, the controls nor the phone.
{
 const [code,other]=Object.values(editions).map(dir=>{
  const html=fs.readFileSync(path.join(__dirname,'..','games',dir,'index.html'),'utf8'),at=html.indexOf('function prDockEntry(');
  assert(at>0&&html.includes('prDockEntry(d,phone.getBoundingClientRect());'));return html.slice(at,html.indexOf('\n}\n',at)+2)
 });
 assert.equal(code,other,'the two editions place the entry button differently');
 const box=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height});
 const run=(screen,home,phone,keys,rest)=>{
  const button={hidden:true,style:{},getBoundingClientRect:()=>home};
  const document={querySelectorAll:q=>(q.includes('#buttons')?keys:[...rest,phone]).map(r=>({getBoundingClientRect:()=>r}))};
  new Function('el','document','clamp',code+';return prDockEntry')(()=>button,document,(x,a,b)=>Math.max(a,Math.min(b,x)))(screen,phone);
  assert(button.hidden&&!button.style.visibility,'measuring must not reveal the button');
  if(!button.style.left)return null;
  const n=k=>parseFloat(button.style[k]),at=box(screen.left+n('left'),screen.bottom-n('bottom')-home.height,n('width'),home.height);
  for(const r of [...keys,...rest,phone])assert(at.right<=r.left||at.left>=r.right||at.bottom<=r.top||at.top>=r.bottom,'entry button covers a control');
  assert(at.left>=screen.left&&at.right<=screen.right&&at.top>=screen.top&&at.bottom<=screen.bottom&&at.width>=86);
  return at
 };
 const wide=box(10,10,620,340),map=box(10,254,92,92);
 // manual, left hand, 640x360: the phone and the grip pad were covered
 assert(run(wide,box(230,174,179,54),box(381,132,44,44),[box(381,184,180,86),box(381,276,180,70),box(566,184,64,54),box(566,246,64,46),box(566,300,64,46)],[map]));
 // drag, left hand, 640x360: brake and handbrake were covered
 assert(run(wide,box(109,261,173,54),box(110,127,44,44),[box(110,180,110,42),box(110,226,110,42),box(110,273,110,42)],[map]));
 // automatic, portrait: already clear, so nothing moves
 assert.equal(run(box(10,10,370,824),box(28,541,148,54),box(336,617,44,44),[box(156,669,70,50),box(231,669,70,50),box(307,669,74,50)],[box(10,710,120,120)]),null);
}
// Farm Plaza: a battle request must not share space with the map or any button.
{
 const html=fs.readFileSync(path.join(__dirname,'..','games',editions.plaza,'index.html'),'utf8'),at=html.indexOf('function prDockDuel(');assert(at>0);
 const code=html.slice(at,html.indexOf('\n}\n',at)+2);
 const box=(left,top,width,height)=>({left,top,width,height,right:left+width,bottom:top+height}),rect=r=>({getBoundingClientRect:()=>r});
 const run=(screen,home,taken)=>{
  const bar={...rect(home),hidden:false,style:{},offsetParent:rect(box(0,0,screen.right+9,screen.bottom+9))};
  new Function('el','document',code+';return prDockDuel')(()=>bar,{querySelectorAll:()=>taken.map(rect)})(screen);
  if(!bar.style.top)return null;
  const now=box(parseFloat(bar.style.left),parseFloat(bar.style.top),home.width,home.height);
  for(const r of taken)assert(now.right<=r.left||now.left>=r.right||now.bottom<=r.top||now.top>=r.bottom,'request covers a control');
  assert(now.left>=screen.left&&now.right<=screen.right&&now.bottom<=screen.bottom);return now
 };
 const top=box(9,9,300,38),view=box(276,52,88,42);
 assert(run(box(9,9,622,342),box(190,53,260,54),[top,view,box(9,254,92,92),box(381,132,44,44)]));       // landscape
 assert(run(box(9,9,622,342),box(178,53,284,54),[top,view,box(9,57,92,92),box(9,202,44,44)]).top>=94);   // landscape, map on top
 assert(run(box(9,9,302,550),box(68,116,243,54),[top,box(138,52,44,42),box(9,57,108,108)]).top>=165); // 320 px
 assert.equal(run(box(9,9,372,826),box(121,160,260,54),[top,box(151,52,88,42),box(9,709,121,121)]),null); // already clear
}
console.log('phone menu ok');
