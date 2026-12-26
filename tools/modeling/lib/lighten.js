// collect()の表から、見えない面を外し、面を減らし、車輪を1輪分にまとめる。
const {color,rgb,OPTIONS,SHIFT,FULL}=require('./collect'),{simplify,UNIT}=require('./simplify'),{View}=require('./view');
const BASE=[0,0,0,0,0,0];
// 部品の組み合わせ見本。すべての部品の値が1回以上出る。
const LOOKS=[[2,0,0,0,0,0],[1,1,1,1,1,0],[3,2,2,2,3,0],[0,1,2,1,4,1],[1,2,1,0,2,1]];
const has=(mask,v)=>{for(let i=0;i<v.length;i++)if(mask>>>(SHIFT[i]+v[i])&1)return false;return true};
// 部品を1つだけ付けた状態も見本にする(屋根の荷台などの下に隠れる面があるため)。
// それでも出ない条件の面があれば、その面が出る組み合わせを足す。
const SINGLE=OPTIONS.flatMap(([,n],i)=>Array.from({length:n-1},(_,v)=>BASE.map((_,j)=>j===i?v+1:0)));
function looksFor(tris,mats){
 const looks=LOOKS.concat([BASE],SINGLE);
 for(const mask of new Set(tris.map(t=>mats[t.m].mask)))if(!looks.some(v=>has(mask,v)))
  looks.push(SHIFT.map((s,i)=>Math.max(0,[...Array(OPTIONS[i][1]).keys()].findIndex(v=>!(mask>>>s+v&1)))));
 return looks
}
const PROBE=['#3f7fbf','#ffffff','#0c0d0f','#c81e28'].map(rgb);
const near=(a,b,t)=>a.every((c,i)=>Math.abs(c[0]-b[i][0])<=t&&Math.abs(c[1]-b[i][1])<=t&&Math.abs(c[2]-b[i][2])<=t);
function materials(tris){
 const list=[],key=new Map(),heads=[];
 const probe=new Map();
 return {list,of(t){
  const s=JSON.stringify(t.rule);let pr=probe.get(s);if(!pr){pr=PROBE.map(p=>color(t.rule,p));probe.set(s,pr);
   // 見分けられない色(各成分4以内)は1色にまとめ、色の境目を減らす。
   const h=heads.find(h=>(h.rule.type===undefined)===(t.rule.type===undefined)&&(h.rule.k===0)===(t.rule.k===0)&&near(h.pr,pr,4));pr.head=h||{rule:t.rule,pr};if(!h)heads.push(pr.head)}
  const H=pr.head,k=JSON.stringify(H.rule)+'|'+t.brake+'|'+t.phase+'|'+t.role+'|'+t.mask;
  let i=key.get(k);if(i===undefined){key.set(k,i=list.length);list.push({rule:H.rule,brake:t.brake,phase:t.phase,role:t.role,mask:t.mask})}return i}}
}
const flat=(tris,mul=1)=>{const a=new Float32Array(tris.length*9);tris.forEach((t,i)=>{for(let j=0;j<9;j++)a[i*9+j]=t.p[j]*mul});return a};
function extent(pos){let R=0,top=0;for(let i=0;i<pos.length;i+=3){R=Math.max(R,Math.hypot(pos[i],pos[i+2]));top=Math.max(top,pos[i+1])}return {R,top}}
const cache=new Map(),view=(w,h)=>{const k=w+'x'+h;if(!cache.has(k))cache.set(k,new View(w,h));return cache.get(k)};
function frame(pos,px){const {R,top}=extent(pos),scale=px/(2*R);return {scale,cy:top/2,w:Math.ceil(px*1.04),h:Math.ceil((top+R*1.3)*scale)}}
// どの部品・どの向きでも1画素も見えない面を外す。
function seen(tris,mats){
 const pos=flat(tris),n=tris.length,F=frame(pos,760),V=view(F.w,F.h),out=new Uint8Array(n),live=new Uint8Array(n);
 looksFor(tris,mats).forEach((v,s)=>{
  for(let i=0;i<n;i++)live[i]=has(mats[tris[i].m].mask,v)?1:0;
  const yaw=s===0||s===2?16:8;
  for(let a=0;a<yaw;a++)for(const pitch of [.02,.3,.75].slice(a%2?0:1,a%2?2:3)){
   const id=V.draw(pos,n,{angle:(a+.37)*2*Math.PI/yaw,pitch,scale:F.scale,cy:F.cy},live);for(let i=0;i<id.length;i++)if(id[i]>=0)out[id[i]]=1}
  if(s<3){const id=V.draw(pos,n,{angle:.1,pitch:1.5,scale:F.scale*.8,cy:F.cy},live);for(let i=0;i<id.length;i++)if(id[i]>=0)out[id[i]]=1}
 });
 // 片側だけ見えた面も左右の組で残す。左右対称なら半分だけ書けばよいため。
 const at=new Map(),key=(t,f)=>t.m+'|'+[0,3,6].map(j=>Math.round(t.p[j]*f*2000)+','+Math.round(t.p[j+1]*2000)+','+Math.round(t.p[j+2]*2000)).sort().join(';');
 tris.forEach((t,i)=>{if(out[i])at.set(key(t,-1),1)});
 return tris.filter((t,i)=>out[i]||at.has(key(t,1)))
}
// 元の形と比べ、色が大きく変わった画素の割合(車体に対する%)と、まとまって変わった所の割合を返す。
function compare(a,ma,b,mb,looks=LOOKS.slice(0,3),px=420){
 const pa=flat(a),pb=flat(b),F=frame(pa,px*2),A=view(F.w,F.h),col=(t,m,v,p)=>t.map(x=>{const c=color(m[x.m].rule,p);return c[0]<<16|c[1]<<8|c[2]});
 const B=new View(F.w,F.h);let worst=0,block=0,sum=0,cnt=0;
 looks.forEach((v,s)=>{const la=Uint8Array.from(a,t=>has(ma[t.m].mask,v)?1:0),lb=Uint8Array.from(b,t=>has(mb[t.m].mask,v)?1:0),ca=col(a,ma,v,PROBE[s%4]),cb=col(b,mb,v,PROBE[s%4]);
  for(const [angle,pitch] of s?[[2.45,.28],[.7,.28]]:[[2.45,.28],[.7,.28],[Math.PI/2,.03],[Math.PI,.08],[.0,.08],[1.2,.9]]){
   const V={angle,pitch,scale:F.scale,cy:F.cy},ia=A.draw(pa,a.length,V,la),ib=B.draw(pb,b.length,V,lb);
   let car=0,bad=0,W=F.w>>1,H=F.h>>1;const hot=new Uint8Array(W*H);
   for(let y=0;y<H;y++)for(let x=0;x<W;x++){let r=0,g=0,l=0,on=0;for(const o of [0,1,F.w,F.w+1]){const i=y*2*F.w+x*2+o,p=ia[i]<0?0xe9edf0:ca[ia[i]],w=ib[i]<0?0xe9edf0:cb[ib[i]];if(ia[i]>=0)on=1;r+=(p>>16)-(w>>16);g+=(p>>8&255)-(w>>8&255);l+=(p&255)-(w&255)}
    if(on)car++;if(Math.max(Math.abs(r),Math.abs(g),Math.abs(l))/4>40){bad++;hot[y*W+x]=1}}
   let blk=0;for(let y=1;y<H-1;y++)for(let x=1;x<W-1;x++){let k=0;for(let i=-1;i<2;i++)for(let j=-1;j<2;j++)k+=hot[(y+i)*W+x+j];if(k>=8)blk++}
   worst=Math.max(worst,bad/car*100);block=Math.max(block,blk/car*100);sum+=bad/car*100;cnt++}});
 return {worst,block,mean:sum/cnt}
}
// tolsは許す誤差(mm)。粗い方から試し、見た目の差が limit に収まった所で決める。
function lighten(c,tols=[30,22,15,9,6,4,2.5,1.5],limit={mean:1,block:.1}){
 const M=materials(c.tris),all=c.tris.map(t=>({p:t.p,m:M.of(t),wheel:t.wheel}));
 const shown=seen(all,M.list),mm=(l,tol)=>simplify(l,tol/1000).map(t=>({p:t.p.map(v=>v*UNIT),m:t.m}));
 // 共通の車輪はゲーム側が車軸から作るので、比較の時だけ元の面を使う。
 const body=shown.filter(t=>!t.wheel),own=c.tap?[]:shown.filter(t=>t.wheel),common=c.tap?all.filter(t=>t.wheel):[];
 let result=null;
 for(const tol of tols){
  const b=mm(body,tol),loose=mm(own,Math.min(tol,9)).map(t=>({...t,wheel:true})),full=[...b,...loose,...common],d=compare(all,M.list,full,M.list);
  result={tol,body:b,loose,mats:M.list,full,all,d};
  if(d.mean<=limit.mean&&d.block<=limit.block)break}
 return result
}
module.exports={lighten,compare,has,LOOKS,seen,flat};
