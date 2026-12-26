// STRADARIO WORLD draws in ultra low-poly 3D only, and its refined cars come from the baked table.
const fs=require('fs'),path=require('path'),assert=require('assert');
const html=fs.readFileSync(path.join(__dirname,'../games/pocket-rally-world/index.html'),'utf8');
// 1. No other drawing mode can be chosen or restored from an old save.
for(const gone of ['data-graphics=','data-renderer=','prChooseRender','prCalRunning','renderAuto','prAfterBootLogo','prFormerUpper'])assert(!html.includes(gone),gone+' is back');
assert(html.includes('window.prUltra3DActive=prCanChooseUltra;')&&html.includes('window.prFlatActive=()=>false;'));
assert(/window\.PR_RENDER_FAILURE=reason=>\{[^}]*PR_RENDER_MODE='cpu'/.test(html),'the CPU picture stays as the automatic fallback');
// 2. The table and the list of refined cars name the same cars.
let source=html.slice(html.indexOf('const clamp=(x,a,b)'),html.indexOf('function tune(o)')).replace(/^return \{(preview,draw,[\w,]*)\}$/gm,(_,n)=>'return {'+n+',build,masterId}');
const {cars,car,model,baked,refined}=new Function(source+';return {cars:PRcars,car:prCar,model:PRmodel,baked:prBakedData,refined:prRefinedIds}')();
const ids=Object.keys(baked).map(Number);
assert.deepEqual(ids,[...refined].sort((a,b)=>a-b));assert(ids.length>=303);
// 3. Every string unpacks to a sound car, and parts, paint, brake lamps and lamp roles work.
const none={stripe:0,intake:0,wing:0,wheels:0,roof:0};let chars=0,faces=0,most=0;
const tries={wing:{wing:1},roof:{roof:1},wheels:{wheels:1},stripe:{stripe:1},paint:{paint:'#c81e28'},brake:{brake:true}},idle=Object.fromEntries([...Object.keys(tries),'front','tail'].map(k=>[k,[]]));
for(const id of ids){
 const x=cars[id],name=(id+1)+' '+x.name,make=(parts,lod=2)=>model.build(model.masterId(x),lod,0,{...car(id),...none,paint:'#3f7fbf',...parts},x,0);
 const m=make({}),d=m.data;chars+=baked[id]().length;faces+=m.n;most=Math.max(most,m.n);
 assert(d.length===m.n*10&&m.lightRoles.length===m.n&&m.chassis>100&&m.chassis<m.n&&d.every(Number.isFinite),name);
 let lo=9,hi=-9;for(let i=0;i<d.length;i+=10)for(const j of [1,4,7]){lo=Math.min(lo,d[i+j]);hi=Math.max(hi,d[i+j])}
 assert(lo>-.03&&lo<.03&&hi>.6&&hi<5,name+' height '+lo+' '+hi);
 assert(m.contacts.length>=4&&m.contacts.every(c=>c.every(Number.isFinite)&&c[2]>0),name+' tyres');
 const roles=[...make({prC2HeadlampsOpen:true}).lightRoles];if(!roles.some(r=>r&1))idle.front.push(name);if(!roles.some(r=>r&2))idle.tail.push(name);
 assert.deepEqual(make({},0).data,d,name+' has one shape at every distance');
 const same=(a,b)=>a.n===b.n&&a.data.every((v,i)=>v===b.data[i]);
 for(const [k,p] of Object.entries(tries))if(same(make(p),m))idle[k].push(name);
}
// Racing cars with a wing of their own take no extra one, two cars never showed a stripe, and F1 cars have no headlamps.
for(const [k,most] of Object.entries({wing:25,roof:3,wheels:0,stripe:2,paint:0,brake:0,front:3,tail:0}))assert(idle[k].length<=most,k+' is missing on '+idle[k].join(', '));
assert(faces/ids.length<1650&&chars/ids.length<6700,'the refined cars grew: '+(faces/ids.length|0)+' faces, '+(chars/ids.length|0)+' characters');
console.log('STRADARIO baked cars: ok',ids.length,'cars, faces',Math.round(faces/ids.length),'(most '+most+'), characters',chars);
