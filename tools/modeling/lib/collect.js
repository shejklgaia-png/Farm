// 改修済み車両の全部品・色・灯火を調べ、「どの部品の時にどの面が出るか」を1つの表にまとめる。
// 結果は {tris,wheels,contacts}。面ごとに頂点・色の決まり・灯火の役割・部品の条件(mask)を持つ。
const {axles}=require('./wheels');
const OPTIONS=[['stripe',4],['intake',3],['wing',3],['wheels',3],['roof',5],['prC2HeadlampsOpen',2]];
const SHIFT=OPTIONS.map((_,i)=>OPTIONS.slice(0,i).reduce((a,o)=>a+o[1],0));
const FULL=(1<<OPTIONS.reduce((a,o)=>a+o[1],0))-1;
const REF='#3f7fbf';
// 明るさの段階と赤系を含む塗装見本。灯火や文字の色が車体色で切り替わる車を見分ける。
const PAINTS=[REF,'#ffffff','#0c0d0f','#c81e28','#f4d21a','#17a760','#8a8f96','#5a3c78','#2b3f63','#d9702e','#b9c4cc','#e58ba4','#4a4d52','#6fb7e0','#7a1420','#e23a30','#a89468','#36573c'];
const rgb=c=>typeof c==='string'?[1,3,5].map(i=>parseInt(c.slice(i,i+2),16)):[c>>16&255,c>>8&255,c&255];
const P=PAINTS.map(rgb);
const luma=p=>.299*p[0]+.587*p[1]+.114*p[2],red=p=>p[0]-Math.max(p[1],p[2]);
const clip=v=>Math.max(0,Math.min(255,Math.round(v)));
const same=(a,b,t)=>Math.abs(a[0]-b[0])<=t&&Math.abs(a[1]-b[1])<=t&&Math.abs(a[2]-b[2])<=t;
// 1つの面の、塗装ごとの色の並びから決まりを求める。
function linear(cols,use){
 // 色 = 塗装×k + b。固定色は k=0。
 const id=use.length?use:[0];
 if(id.every(i=>same(cols[i],cols[id[0]],1)))return {k:0,b:cols[id[0]]};
 let best=null;
 for(let ch=0;ch<3;ch++){
  const pts=id.map(i=>[P[i][ch],cols[i][ch]]).filter(q=>q[1]<255&&q[1]>0);if(pts.length<2)continue;
  const lo=pts.reduce((a,q)=>q[0]<a[0]?q:a),hi=pts.reduce((a,q)=>q[0]>a[0]?q:a);if(hi[0]-lo[0]<40)continue;
  const k=(hi[1]-lo[1])/(hi[0]-lo[0]);
  for(const kk of [Math.round(k*1000)/1000,Math.round(k*100)/100]){
   const b=[0,1,2].map(c=>{const d=id.filter(i=>cols[i][c]<255&&cols[i][c]>0).map(i=>cols[i][c]-P[i][c]*kk);return d.length?Math.round(d.reduce((a,v)=>a+v,0)/d.length):0});
   const err=id.reduce((a,i)=>Math.max(a,...[0,1,2].map(c=>Math.abs(clip(P[i][c]*kk+b[c])-cols[i][c]))),0);
   if(!best||err<best.err)best={k:kk,b,err}
  }
 }
 return best&&best.err<=3?best:null
}
function rule(cols){
 const all=P.map((_,i)=>i),one=linear(cols,all);if(one)return {k:one.k,b:one.b};
 // 塗装の明るさ・赤さで2つの色を使い分ける面。
 let best=null;
 for(const [type,f] of [[0,luma],[1,red]]){
  const v=P.map(f),cut=[...new Set(v)].sort((a,b)=>a-b);
  for(let c=1;c<cut.length;c++){const t=Math.round((cut[c-1]+cut[c])/2),lo=all.filter(i=>v[i]<t),hi=all.filter(i=>v[i]>=t),A=linear(cols,lo),B=linear(cols,hi);
   if(!A||!B)continue;const score=Math.min(lo.length,hi.length)*(type?1:1.01);if(!best||score>best.score)best={score,type,t,A:{k:A.k,b:A.b},B:{k:B.k,b:B.b}}}
 }
 if(best)return {type:best.type,t:best.t,A:best.A,B:best.B};
 // きれいに分かれない時は、見本との食い違いが最も少ない分け方にする。
 const mode=ids=>{
  const n=new Map();for(const i of ids){const k=cols[i].join();n.set(k,(n.get(k)||0)+1)}const [k,c]=[...n].sort((a,b)=>b[1]-a[1])[0];
  let pick={rule:{k:0,b:k.split(',').map(Number)},miss:ids.length-c};
  // 明るさに上限がある色など: 塗装×k に合う見本が多ければ、そちらを使う。
  for(const i of ids){const ch=P[i].indexOf(Math.max(...P[i])),kk=Math.round(cols[i][ch]/P[i][ch]*1000)/1000;if(!kk)continue;
   const miss=ids.filter(j=>!same([0,1,2].map(c=>clip(P[j][c]*kk)),cols[j],3)).length;if(miss<pick.miss)pick={rule:{k:kk,b:[0,0,0]},miss}}
  return pick};
 const flat=mode(all);let pick={miss:flat.miss-.5,rule:flat.rule};
 for(const [type,f] of [[0,luma],[1,red]]){const v=P.map(f),cut=[...new Set(v)].sort((a,b)=>a-b);
  for(let c=1;c<cut.length;c++){const t=Math.round((cut[c-1]+cut[c])/2),A=mode(all.filter(i=>v[i]<t)),B=mode(all.filter(i=>v[i]>=t));
   if(A.miss+B.miss<pick.miss)pick={miss:A.miss+B.miss,rule:{type,t,A:A.rule,B:B.rule}}}}
 return {...pick.rule,rough:Math.ceil(pick.miss)}
}
function color(r,p){if(r.type!==undefined)return color((r.type?red(p):luma(p))<r.t?r.A:r.B,p);return [0,1,2].map(c=>clip(p[c]*r.k+r.b[c]))}

function collect(game,id){
 const x=game.cars[id],m0=game.model.masterId(x);
 const make=(v,paint=REF,brake=false,phase=0)=>{const o={...game.car(id),paint,brake};OPTIONS.forEach(([k],i)=>{o[k]=k==='prC2HeadlampsOpen'?v[i]===1:v[i]});return game.model.build(m0,2,0,o,x,phase)};
 const count=OPTIONS.map(([k,n])=>k==='prC2HeadlampsOpen'&&id!==310?1:n),zero=[0,0,0,0,0,0];
 const states=[zero];
 for(let a=0;a<6;a++)for(let i=1;i<count[a];i++){const v=[...zero];v[a]=i;states.push(v);
  for(let b=a+1;b<6;b++)for(let j=1;j<count[b];j++){const w=[...v];w[b]=j;states.push(w)}}
 const rows=new Map(),seq=[];
 const rough=n=>Math.round(n*20000);
 const read=(mesh,v)=>{
  const d=mesh.data,seen=new Map(),keys=[],roles=mesh.lightRoles??mesh.lamps;
  for(let i=0;i<mesh.n;i++){let k=i<mesh.chassis?'':'w';for(let j=0;j<9;j++)k+=rough(d[i*10+j])+',';k+=d[i*10+9]+'/'+(roles?.[i]||0);
   const c=seen.get(k)||0;seen.set(k,c+1);if(c)k+='#'+c;keys.push(k)}
  return keys
 };
 let anchor=null,contacts=null,steady=true;const combos=[];
 for(const v of states){
  const mesh=make(v),keys=read(mesh,v);const list=JSON.stringify(mesh.contacts.map(c=>c.map(n=>+n.toFixed(5))));
  if(contacts===null)contacts=list;else if(list!==contacts)steady=false;
  let prev=null;
  keys.forEach((k,i)=>{let r=rows.get(k);
   if(!r){const roles=mesh.lightRoles??mesh.lamps;r={k,p:Array.from(mesh.data.subarray(i*10,i*10+9)),c:mesh.data[i*10+9],role:roles?.[i]||0,wheel:i>=mesh.chassis,states:[],explicit:!!roles};rows.set(k,r);
    const at=prev?seq.indexOf(prev)+1:0;seq.splice(at,0,r)}
   r.states.push(combos.length);prev=r});
  combos.push(v)
 }
 // 部品の条件: 「この値の時は出ない」の最小の組で表す。調べたのは2部品までの組み合わせなので、
 // 3部品以上でも正しくなるよう、出ない理由がある値だけを外す。1組で表せない面は、部品の値で分けて
 // 重複なしの複数枚にする。
 const bit=combos.map(v=>v.map((n,i)=>1<<SHIFT[i]+n));
 const exclude=(set,within)=>{
  let shown=0;for(const s of within)if(set.has(s))for(const b of bit[s])shown|=b;
  let out=0,rest=within.filter(s=>!set.has(s));
  while(rest.length){
   const n=new Map();for(const s of rest)for(const b of bit[s])if(!(shown&b))n.set(b,(n.get(b)||0)+1);
   if(!n.size)break;const [b]=[...n].sort((p,q)=>q[1]-p[1]||q[0]-p[0])[0];out|=b;rest=rest.filter(s=>!bit[s].includes(b))}
  return {out,wrong:rest.length}
 };
 const infer=(set,within)=>{
  const one=exclude(set,within);if(!one.wrong)return [one.out];
  let best=null;
  for(let a=0;a<6;a++){const parts=[];for(let v=0;v<count[a];v++){const w=within.filter(s=>combos[s][a]===v);if(!w.some(s=>set.has(s)))continue;
    const e=exclude(set,w);for(let q=0;q<OPTIONS[a][1];q++)if(q!==v)e.out|=1<<SHIFT[a]+q;parts.push(e)}
   const wrong=parts.reduce((n,q)=>n+q.wrong,0);if(!best||wrong<best.wrong||wrong===best.wrong&&parts.length<best.parts.length)best={wrong,parts}}
  if(best.wrong)infer.loose=(infer.loose||0)+1;
  return best.parts.map(q=>q.out)
 };
 const every=combos.map((_,i)=>i);
 // 色: 全部品の単独状態を各塗装で作り、面の位置で対応させる。
 // 明るい塗装の時だけ面の分け方が変わる車がある。その面は、同じ色の他の面がどう変わったかに合わせる。
 const place=(m,i)=>{let k='';for(let j=0;j<9;j++)k+=rough(m.data[i*10+j])+',';return k};
 const paired=(base,m)=>{
  let same=m.n===base.n;for(let i=0;same&&i<m.n*10;i++)if(i%10!==9&&Math.abs(m.data[i]-base.data[i])>1e-6)same=false;
  if(same)return i=>m.data[i*10+9];
  geo++;const at=new Map(),out=[],by=new Map();for(let i=0;i<m.n;i++){const k=place(m,i);if(!at.has(k))at.set(k,[]);at.get(k).push(i)}
  for(let i=0;i<base.n;i++){const c=base.data[i*10+9],j=at.get(place(base,i))?.shift();if(j===undefined){out.push(-1);continue}
   out.push(m.data[j*10+9]);if(!by.has(c))by.set(c,new Map());const n=by.get(c);n.set(out[i],(n.get(out[i])||0)+1)}
  return i=>{if(out[i]>=0)return out[i];const c=base.data[i*10+9],n=by.get(c);return n?[...n].sort((a,b)=>b[1]-a[1])[0][0]:c}
 };
 const byColor=new Map(),cols=new Map();
 const singles=states.filter(v=>v.filter(Boolean).length<=1);
 let geo=0;
 for(const v of singles){
  const base=make(v),keys=read(base,v),alts=PAINTS.map((p,i)=>paired(base,i?make(v,p):base));
  const brake=make(v,REF,true),phase=make(v,REF,false,1);
  for(let i=0;i<keys.length;i++){const r=rows.get(keys[i]);if(r.cols)continue;
   r.cols=alts.map(c=>rgb(c(i)));
   r.brake=brake.data[i*10+9]!==base.data[i*10+9]?brake.data[i*10+9]:-1;
   r.phase=phase.n===base.n&&phase.data[i*10+9]!==base.data[i*10+9]?phase.data[i*10+9]:-1;
   const s=r.c+'/'+r.role;if(!byColor.has(s))byColor.set(s,r)}
 }
 let guessed=0,rough0=0;
 const rules=new Map();
 const tris=[];
 for(const r of seq){
  let src=r;if(!r.cols){src=byColor.get(r.c+'/'+r.role);if(!src){guessed++;src={cols:P.map(()=>rgb(r.c)),brake:-1,phase:-1}}}
  const ck=src.cols.join('|');let rl=rules.get(ck);if(!rl){rl=rule(src.cols);rules.set(ck,rl);if(rl.rough)rough0++}
  for(const m of infer(new Set(r.states),every))tris.push({p:r.p,rule:rl,brake:src.brake,phase:src.phase,role:r.role,wheel:r.wheel,mask:m})
 }
 const explicit=seq.some(r=>r.explicit);
 // 役割の表がない古い車は、ゲームと同じく色で前照灯と尾灯を見分ける。
 if(!explicit)for(const r of tris){const c=r.rule.k===0?(r.rule.b[0]<<16|r.rule.b[1]<<8|r.rule.b[2]):-1;r.role=c===0xe3edf1||c===0xfffef1?1:c===0xf21e37?2:0}
 const tap=axles((wheels,paint)=>make([2,0,0,wheels,0,0],paint));
 return {id,name:x.name,tap,tris,contacts:JSON.parse(contacts),steady,explicit,loose:infer.loose||0,guessed,rough:rough0,geo}
}
module.exports={collect,color,rgb,OPTIONS,SHIFT,FULL,PAINTS,luma,red,clip};
