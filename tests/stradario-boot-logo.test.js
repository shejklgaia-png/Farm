'use strict';
// Startup logo of STRADARIO WORLD: ends by itself, a tap or key skips it, nothing underneath is pressed.
const fs=require('fs'),path=require('path'),assert=require('assert');
const html=fs.readFileSync(path.join(__dirname,'..','games','pocket-rally-world','index.html'),'utf8');
const from=html.indexOf('<div id="prBootLogo"'),code=html.slice(html.indexOf('<script>',from)+8,html.indexOf('</script>',from));
assert(from>0&&from<html.indexOf('<canvas id="scene">'),'the logo must come before the game');
assert.equal(html.split('location.reload()').length-1,1,'in-game reloads must go through prReload');
function boot(store={}){
 let now=0,due=[],on={},reloads=0;
 const box={isConnected:true,dataset:{},remove(){this.isConnected=false}};
 const later=(fn,ms)=>{due.push({at:now+ms,fn});return due.length};
 const document={readyState:'loading',getElementById:()=>box,addEventListener:(t,fn)=>on[t]=[fn]};
 const window={addEventListener:(t,fn)=>(on[t]??=[]).push(fn),removeEventListener:(t,fn)=>on[t]=(on[t]||[]).filter(f=>f!==fn)};
 const sessionStorage={getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=String(v)},removeItem:k=>{delete store[k]}};
 new Function('window','document','sessionStorage','location','requestAnimationFrame','setTimeout','performance',code)(
  window,document,sessionStorage,{reload:()=>reloads++},fn=>later(fn,16),later,{now:()=>now});
 const run=ms=>{const end=now+ms;for(;;){due.sort((a,b)=>a.at-b.at);if(!due.length||due[0].at>end)break;const x=due.shift();now=x.at;x.fn()}now=end};
 const send=(type,e={})=>{let stopped=false;const event={timeStamp:now,pointerId:7,preventDefault(){},stopImmediatePropagation(){stopped=true},...e};for(const f of [...on[type]||[]]){f(event);if(stopped)break}return !stopped};
 return {box,window,run,send,ready:()=>send('DOMContentLoaded'),up:()=>box.isConnected,store,get reloads(){return reloads}}
}
{const t=boot();t.ready();t.run(1400);assert(t.up());t.run(600);assert(!t.up(),'ends by itself within two seconds')}
{const t=boot();t.run(5000);assert(t.up(),'waits for a slow game');t.ready();t.run(500);assert(!t.up())}
{const t=boot();t.ready();t.run(300);t.send('pointerdown');t.run(60);assert.equal(t.send('click'),false,'the skipping click reached the game');t.run(150);assert(!t.up(),'a tap skips at once');
 t.run(500);assert(t.send('pointerdown')&&t.send('click'),'a new tap must reach the game')}
{const t=boot();t.ready();t.run(300);t.send('pointerdown');t.run(3000);assert(t.up(),'covers the title while the finger is down');t.send('pointerup');t.run(500);assert(!t.up())}
{const t=boot();t.ready();t.run(300);assert.equal(t.send('keydown',{key:'Enter'}),false,'Enter must not start a drive');t.run(200);assert(!t.up());assert(t.send('keydown',{key:'Enter'}))}
{const t=boot();let measured=0;t.window.prAfterBootLogo(()=>measured++);t.ready();t.run(1400);assert.equal(measured,0,'measuring starts after the logo');t.run(600);assert(!t.up()&&measured===1);
 assert.equal(t.send('pointerdown',{timeStamp:1000}),false,'a late touch meant for the logo is dropped');assert.equal(t.send('click'),false)}
{const store={},t=boot(store);t.window.prReload();assert.equal(t.reloads,1);assert(!boot(store).up(),'no logo after loading a save slot');assert(boot(store).up(),'the next launch shows it again')}
console.log('STRADARIO boot logo: ok');
