'use strict';
// Startup logo of STRADARIO WORLD: ends by itself, a tap or key skips it, nothing underneath is pressed.
const fs=require('fs'),path=require('path'),assert=require('assert');
const html=fs.readFileSync(path.join(__dirname,'..','games','pocket-rally-world','index.html'),'utf8');
const from=html.indexOf('<div id="prBootLogo"'),code=html.slice(html.indexOf('<script>',from)+8,html.indexOf('</script>',from));
assert(from>0&&from<html.indexOf('<canvas id="scene">'),'the logo must come before the game');
assert.equal(html.split('location.reload()').length-1,1,'in-game reloads must go through prReload');
function boot(store={},sfx=true,block=false){
 let now=0,due=[],on={},reloads=0;
 const box={isConnected:true,dataset:{sfx:sfx?'on':'off'},remove(){this.isConnected=false}};
 const hear={hidden:true},starts=[];
 const later=(fn,ms)=>{const job={at:now+ms,fn};due.push(job);return job};
 const cancel=job=>{due=due.filter(j=>j!==job)};
 const document={readyState:'loading',getElementById:id=>id==='prBootLogo'?box:hear,addEventListener:(t,fn)=>on[t]=[fn]};
 let player;
 class Audio{
  constructor(url){
   const bytes=Buffer.from(url.split(',')[1],'base64');
   assert.equal(bytes.subarray(0,4).toString(),'OggS');
   player=this;
  }
  play(){
   if(block){block=false;return {catch:reject=>reject({name:'NotAllowedError'})}}
   starts.push(now);
  }
  pause(){this.stopped=true}
  removeAttribute(){}
  load(){}
 }
 const window={addEventListener:(t,fn)=>(on[t]??=[]).push(fn),removeEventListener:(t,fn)=>on[t]=(on[t]||[]).filter(f=>f!==fn)};
 const sessionStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
 new Function('window','document','sessionStorage','location','requestAnimationFrame','setTimeout','performance','clearTimeout','Audio',code)(
  window,document,sessionStorage,{reload:()=>reloads++},fn=>later(fn,16),later,{now:()=>now},cancel,Audio);
 const run=ms=>{const end=now+ms;for(;;){due.sort((a,b)=>a.at-b.at);if(!due.length||due[0].at>end)break;const x=due.shift();now=x.at;x.fn()}now=end};
 const send=(type,e={})=>{let stopped=false;const event={timeStamp:now,pointerId:7,preventDefault(){},stopImmediatePropagation(){stopped=true},...e};for(const f of [...on[type]||[]]){f(event);if(stopped)break}return !stopped};
 return {box,hear,starts,get player(){return player},window,run,send,ready:()=>send('DOMContentLoaded'),up:()=>box.isConnected,store,get reloads(){return reloads}}
}
{const t=boot();t.ready();t.run(588);assert.equal(t.starts.length,0);t.run(1);assert.deepEqual(t.starts,[589]);
 t.run(1500);t.player.onended();t.run(1092);assert(!t.box.dataset.out);t.run(1);assert.equal(t.box.dataset.out,'slow');
 t.run(350);assert(!t.up(),'3.5 s total after the first painted frame');assert.equal(t.starts.length,1)}
{const t=boot();t.run(5000);assert(t.up(),'waits for a slow game');t.ready();t.run(1500);
 assert.deepEqual(t.starts,[5032]);t.player.onended();t.run(799);assert(!t.box.dataset.out);t.run(351);assert(!t.up())}
{const t=boot({},false);t.ready();t.run(3550);assert(!t.up());assert(!t.player&&t.hear.hidden,'SFX off is silent')}
{const t=boot({},true,true);t.ready();t.run(2400);assert(!t.hear.hidden);assert(!t.send('click',{target:t.hear}));
 t.run(1500);assert(t.up());t.player.onended();t.run(1150);assert(!t.up());assert.deepEqual(t.starts,[2400])}
{const t=boot({},true,true);t.ready();t.run(3600);assert(!t.up(),'blocked autoplay never requires a tap')}
{const t=boot();t.ready();t.run(900);t.send('keydown',{key:'Enter'});t.run(150);assert(!t.up()&&t.player.stopped)}
{const t=boot();t.ready();t.run(900);t.send('pagehide');assert(t.player.stopped);t.run(3000);assert(!t.up())}
{const t=boot();t.ready();t.run(6000);assert(!t.up(),'stalled audio cannot block launch')}
{const t=boot();t.ready();t.run(300);t.send('pointerdown');t.run(60);assert.equal(t.send('click'),false,'the skipping click reached the game');t.run(150);assert(!t.up(),'a tap skips at once');
 t.run(500);assert(t.send('pointerdown')&&t.send('click'),'a new tap must reach the game')}
{const t=boot();t.ready();t.run(300);t.send('pointerdown');t.run(3000);assert(t.up(),'covers the title while the finger is down');t.send('pointerup');t.run(500);assert(!t.up())}
{const t=boot();t.ready();t.run(300);assert.equal(t.send('keydown',{key:'Enter'}),false,'Enter must not start a drive');t.run(200);assert(!t.up());assert(t.send('keydown',{key:'Enter'}))}
{const t=boot();t.ready();t.run(2400);t.player.onended();t.run(1300);assert(!t.up());
 assert.equal(t.send('pointerdown',{timeStamp:1000}),false,'a late touch meant for the logo is dropped');assert.equal(t.send('click'),false)}
{const store={},t=boot(store);t.window.prReload();assert.equal(t.reloads,1);assert(!boot(store).up(),'no logo after loading a save slot');assert(boot(store).up(),'the next launch shows it again')}
console.log('STRADARIO boot logo: ok');
