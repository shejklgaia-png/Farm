// lighten()の結果を、ゲームの prBakedRead が読む短い文字列にする。
// 並び: 色の表 / 材質の表 / 車軸 / 接地点 / 面の並び(材質) / 頂点の参照 / 頂点の差分。
const lz4=require('./lz4');
function writer(){const b=[];return {b,u(n){n=Math.round(n);if(n<0||n>2**31)throw Error('範囲外 '+n);while(n>127){b.push(n&127|128);n=Math.floor(n/128)}b.push(n)},s(n){n=Math.round(n);this.u(n<0?-n*2-1:n*2)}}}
function pack(r,car){
 const w=writer(),used=[...new Set([...r.body,...r.loose].map(t=>t.m))].sort((a,b)=>a-b),slot=new Map(used.map((m,i)=>[m,i]));
 // 色
 const colors=[],find=new Map(),col=c=>{const k=JSON.stringify(c);let i=find.get(k);if(i===undefined){if(c.type!==undefined){c={...c,a:col(c.A),b:col(c.B)}}i=colors.length;colors.push(c);find.set(k,i)}return i};
 const fixed=n=>n<0?0:col({k:0,b:[n>>16&255,n>>8&255,n&255]})+1;
 const mats=used.map(m=>{const M=r.mats[m],{rough,...rule}=M.rule;
  // 塗装色でほとんど変わらない色は固定色として書く。
  if(rule.k<0)Object.assign(rule,{b:rule.b.map(v=>Math.max(0,Math.min(255,Math.round(v+rule.k*128)))),k:0});
  return [col(rule),fixed(M.brake),fixed(M.phase),M.role,M.mask]});
 w.u(colors.length);for(const c of colors){if(c.type!==undefined){w.u(2+c.type);w.s(c.t);w.u(c.a);w.u(c.b)}else if(c.k){w.u(1);w.u(c.k*1000);c.b.forEach(v=>w.s(v))}else{w.u(0);c.b.forEach(v=>w.b.push(v))}}
 w.u(mats.length);mats.forEach(m=>m.forEach(v=>w.u(v)));
 // 車輪: 共通の形なら車軸の値、独自の形なら面として持つ。
 const T=car.tap;w.u(T?T.axles.length:0);
 if(T){w.u((T.openAxle?1:0)|(T.heavy?2:0)|(T.kart?4:0));w.u(T.lip===undefined?0:T.lip+1);
  for(const a of T.axles){w.s(a.x*1e5);w.s(a.center*1e5);w.u(a.radius*1e5);w.u(a.outer*1e5);w.u(a.style);w.u(a.rim===undefined?0:a.rim+1)}}
 else{w.u(car.contacts.length);for(const c of car.contacts)c.forEach(v=>w.s(v*1e5))}
 // 面。左右対称の組は片側だけを書く。
 const key=t=>{const c=[0,3,6].map(j=>t.q.slice(j,j+3).join(','));return t.m+'|'+c.sort().join(';')},flip=t=>({m:t.m,q:t.q.map((v,i)=>i%3||!v?v:-v)});
 const grid=l=>l.map(t=>({m:slot.get(t.m),q:t.p.map(v=>Math.round(v/.0005)||0)}));
 const runs=writer(),refs=writer(),pos=writer();let faces=0,verts=0;
 const recent=[];let stored=0;
 const rank=t=>[0,3,6].map(j=>{const k=t.q.slice(j,j+3).join();const i=recent.findIndex(r=>r.k===k);return i<0?1e9:i});
 // 同じ材質の面どうしは順番を変えても絵が同じ。直前の面とつながる順に書くと、参照も差分も短くなる。
 const chain=list=>{const rest=list.slice();while(rest.length){let pick=0,score=Infinity,R=null;
  for(let i=0;i<rest.length;i++){const r=rank(rest[i]),known=r.filter(v=>v<1e9);const c=(3-known.length)*300+known.reduce((a,v)=>a+Math.min(v,200),0)+(known.length?0:i);if(c<score){score=c;pick=i;R=r}}
  const t=rest.splice(pick,1)[0],P=[t.q.slice(0,3),t.q.slice(3,6),t.q.slice(6,9)],order=[0,1,2].sort((a,b)=>R[a]-R[b]);
  face(order.map(i=>P[i]))}};
 // 1面 = 先頭2頂点の参照を1バイト(各0〜14)、入らない時は255と2つの値。3つ目は別に1つ。
 const face=P=>{const code=[];let near=recent[0]?.p||[0,0,0];const fresh=[];
  for(const p of P){const k=p.join(),i=recent.findIndex(r=>r.k===k);if(i>=0){code.push(i+1);recent.unshift(recent.splice(i,1)[0])}else{code.push(0);for(let j=0;j<3;j++)pos.s(p[j]-near[j]);recent.unshift({k,p});verts++}near=p}
  if(code[0]<15&&code[1]<15)refs.b.push(code[0]*16+code[1]);else{refs.b.push(255);refs.u(code[0]);refs.u(code[1])}refs.u(code[2])};
 const section=list=>{
  const g=grid(list),bag=new Map();g.forEach((t,i)=>{const k=key(t);if(!bag.has(k))bag.set(k,[]);bag.get(k).push(i)});
  const done=new Uint8Array(g.length),out=[];
  g.forEach((t,i)=>{if(done[i])return;done[i]=1;const a=bag.get(key(t));a.splice(a.indexOf(i),1);const m=bag.get(key(flip(t)));let two=0;if(m?.length){done[m.shift()]=1;two=1}out.push({...t,two})});
  w.u(out.length);faces+=g.length;stored+=out.length;
  for(let i=0;i<out.length;){let n=1;while(i+n<out.length&&out[i+n].m===out[i].m&&out[i+n].two===out[i].two)n++;runs.u(out[i].m*2+out[i].two);runs.u(n);chain(out.slice(i,i+n));i+=n}
 };
 section(r.body);section(r.loose);
 const raw=Uint8Array.from([...w.b,...runs.b,...refs.b,...pos.b]);
 return {text:'~'+raw.length+':'+Buffer.from(lz4.compress(raw)).toString('base64'),bytes:raw.length,faces,stored,verts,parts:[w.b.length,runs.b.length,refs.b.length,pos.b.length]}
}
module.exports={pack};
