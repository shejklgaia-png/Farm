const fs=require("fs"),path=require("path"),assert=require("assert");
const h=fs.readFileSync(path.join(__dirname,"../games/tumble-shape/index.html"),"utf8");
let js=h.match(/<script>([\s\S]*?)<\/script>/)[1];
js=js.replace('resize();\n})();','resize();globalThis.TEST={get body(){return body},get running(){return running},get scale(){return scale},get cameraOffset(){return cameraOffset},get effects(){return effects},get voices(){return voices},createBody,step,terrain,contacts,rotation,project,mv,add,freeRise,fivefoldLift,toss,halt,draw,resize,frame,get audio(){return audio}};\n})();');
const handlers={};
let calls=0,invalid=0,raf=0,queue={},clock=0,plays=0;
let seed=0xFA412026;const seeded=Object.create(Math);
seeded.random=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
const ctx=new Proxy({},{get(t,k){if(k in t)return t[k];return (...args)=>{calls++;for(const a of args)if(typeof a==="number"&&!Number.isFinite(a))invalid++;}},set(t,k,v){t[k]=v;return true;}});
function elem(id){return {id,clientWidth:960,clientHeight:290,hidden:false,disabled:id==="stop",getContext:()=>ctx,getBoundingClientRect(){return {width:this.clientWidth,height:this.clientHeight,left:0,top:0};},addEventListener(n,f){handlers[id+":"+n]=f;},setPointerCapture(){}};}
const elems={};["field","arena","volume","volumeValue","hint","generate","stop"].forEach(k=>elems[k]=elem(k));
const param=()=>({value:0,setValueAtTime(){},linearRampToValueAtTime(){},exponentialRampToValueAtTime(){}});
const audioNode=()=>({gain:param(),frequency:param(),Q:param(),threshold:param(),ratio:param(),playbackRate:param(),connect(){},disconnect(){},start(){plays++;},stop(){if(this.onended)this.onended();}});
class AudioContext{constructor(){this.sampleRate=48000;this.state="running";this.destination={};}get currentTime(){return clock/1000;} createGain(){return audioNode();}createDynamicsCompressor(){return audioNode();}createBuffer(){return {getChannelData:()=>new Float32Array(4800)}} createBufferSource(){return audioNode()}createBiquadFilter(){return audioNode()}createOscillator(){return audioNode()}}
const context={document:{getElementById:id=>elems[id],createElement:()=>elem("bg"),addEventListener(n,f){handlers["doc:"+n]=f;},hidden:false},window:{PointerEvent:true,AudioContext,matchMedia:()=>({matches:false}),addEventListener(n,f){handlers["win:"+n]=f;}},requestAnimationFrame(f){queue[++raf]=f;return raf;},cancelAnimationFrame(id){delete queue[id];}};
new Function("window","document","requestAnimationFrame","cancelAnimationFrame","Math",js)(context.window,context.document,context.requestAnimationFrame,context.cancelAnimationFrame,seeded);const T=globalThis.TEST;
let impacts=0,nonfinite=0,maxPen=0,groundHits=0,wallHits=0,maxY=0,sleep=0,minImpacts=1e9,maxImpacts=0,signatures=new Set(),maxAngular=0;
for(let i=0;i<100;i++){
 const b=T.createBody(),a=i*2.39996;
 signatures.add(JSON.stringify(b.verts));
 const edges=new Map();
 for(const face of b.faces)for(let j=0;j<3;j++){const a=face.ids[j],c=face.ids[(j+1)%3],k=[a,c].sort((a,b)=>a-b).join(":");edges.set(k,(edges.get(k)||0)+1);}
 assert([...edges.values()].every(n=>n===2),"closed mesh");
 assert(T.contacts(b,T.rotation(b.q)).length===0,"initial shape does not penetrate floor");
 b.v=[7*Math.cos(a),3.5,7*Math.sin(a)];b.w=[2,3,-4];
 let ct=0;
 for(let k=0;k<2400;k++){
  const done=T.step(b,1/120,(p,n,s)=>{impacts++;ct++;if(n[1]>.1)groundHits++;else wallHits++;});
  const vals=[...b.p,...b.v,...b.q,...b.w];
  if(!vals.every(Number.isFinite))nonfinite++;
  maxAngular=Math.max(maxAngular,Math.hypot(...b.w));maxY=Math.max(maxY,b.p[1]+b.r);
  for(const c of T.contacts(b,T.rotation(b.q)))maxPen=Math.max(maxPen,c.depth);
  if(done){sleep++;break;}
 }
 minImpacts=Math.min(minImpacts,ct);maxImpacts=Math.max(maxImpacts,ct);
}
console.log({impacts,groundHits,wallHits,nonfinite,maxPen,maxY,sleep,minImpacts,maxImpacts,unique:signatures.size,maxAngular});
assert.equal(nonfinite,0);assert.equal(signatures.size,100);assert(groundHits&&wallHits);assert(maxPen<.12);assert(minImpacts>=3);assert.equal(sleep,100);
// Calibrate the ascent at all normal/reduced launch-speed extremes.
let maxRiseError=0;
for(const base of [2.1,3,3.6,4.2])for(const horizontal of [0,3.2,4.7,5.8,7,8.5]){
 const ratio=T.freeRise(T.fivefoldLift(base,horizontal),horizontal)/T.freeRise(base,horizontal);
 maxRiseError=Math.max(maxRiseError,Math.abs(ratio-5));assert(Math.abs(ratio-5)<.001);
}
function measuredRise(v){
 const b=T.createBody();b.p=[0,10,0];b.v=[0,v,0];b.w=[0,0,0];let peak=b.p[1];
 while(b.v[1]>0){T.step(b,1/120,()=>{});peak=Math.max(peak,b.p[1]);}
 return peak-10;
}
for(const v of [2.1,3,3.6,4.2])assert(Math.abs(measuredRise(T.fivefoldLift(v,0))/measuredRise(v)-5)<.001);
console.log("fivefold free-flight rise: max absolute ratio error",maxRiseError);
function tick(ms){clock+=ms;const q=queue;queue={};Object.values(q).forEach(f=>f(clock));}
const ev={clientX:140,clientY:120,pointerId:1,preventDefault(){}};
handlers["generate:click"]();assert(T.body.v[1]>=3&&T.body.v[1]<=4.2);handlers["stop:click"]();
handlers["field:pointerdown"](ev);handlers["field:pointerup"](ev);assert(T.body.v[1]>6);handlers["stop:click"]();
handlers["field:pointerdown"](ev);handlers["field:pointerup"]({...ev,clientX:260});assert(T.body.v[1]>=3&&T.body.v[1]<=4.2);handlers["stop:click"]();

for(const size of [[975,418],[390,844],[768,1024],[320,568],[1280,800]]){
 for(const id of ["field","arena"]){elems[id].clientWidth=size[0];elems[id].clientHeight=size[1]-120;}
 handlers["win:resize"]();assert(T.scale>0);
 const y=T.body.p[1];T.body.p[1]=9;T.draw();
 const highMin=Math.min(...T.body.verts.map(v=>T.project(T.add(T.body.p,T.mv(T.rotation(T.body.q),v)))[1]+T.cameraOffset));
 assert(highMin>=11.999,"high-flying model is framed");
 T.body.p[1]=y;T.draw();
 const prior=JSON.stringify(T.body.verts);
 handlers["field:pointerdown"](ev);handlers["field:pointerup"](ev);assert(T.running);
 for(let i=0;i<120;i++)tick(1000/60);
 assert(T.body.impactCount>0);
 handlers["stop:click"]();assert(!T.running);
 handlers["generate:click"]();assert(T.running);assert(JSON.stringify(T.body.verts)!==prior);
 for(let i=0;i<120;i++)tick(1000/60);
 handlers["stop:click"]();assert(!T.running);
 console.log("size",size,"ok");
}
handlers["volume:input"]({target:{value:"0"}});assert.equal(elems.volumeValue.textContent,"0%");
const beforeMute=plays;handlers["generate:click"]();for(let i=0;i<240;i++)tick(1000/60);assert.equal(plays,beforeMute);
for(let i=0;i<120;i++){T.toss(1,.5,true);tick(1000/60);assert(T.body.p[1]<7.5,"repeated high launches cannot climb indefinitely");}
context.document.hidden=true;handlers["doc:visibilitychange"]();assert(!T.running);assert.equal(Object.keys(queue).length,0);
context.document.hidden=false;
// Reinitialize in a browser lacking PointerEvent and exercise the Touch Events fallback.
context.window.PointerEvent=undefined;
new Function("window","document","requestAnimationFrame","cancelAnimationFrame","Math",js)(context.window,context.document,context.requestAnimationFrame,context.cancelAnimationFrame,seeded);
const touch={identifier:30,clientX:140,clientY:80};
handlers["field:touchstart"]({changedTouches:[touch],preventDefault(){}});
handlers["field:touchend"]({changedTouches:[{...touch,clientX:260,clientY:115}],preventDefault(){}});
assert(globalThis.TEST.running);for(let i=0;i<120;i++)tick(1000/60);
assert(globalThis.TEST.body.impactCount>0);handlers["stop:click"]();assert(!globalThis.TEST.running);
assert.equal(invalid,0);assert(plays>0);console.log("draw calls",calls,"sound node starts",plays,"invalid draw args",invalid);
