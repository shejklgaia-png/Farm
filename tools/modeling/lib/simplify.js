// 見た目の誤差を指定の長さ以内に抑えて面を減らす。頂点は新しく作らず、隣の頂点へ寄せるだけ。
// 色・灯火・部品条件の境目は、その境目に沿ってしか動かさない。左右対称の形は左右同時に動かす。
const UNIT=.0005;                       // 頂点の刻み 0.5mm
const q=n=>Math.round(n/UNIT)||0;
function weld(tris){
 const map=new Map(),v=[],f=[];
 const at=(x,y,z)=>{const k=x+','+y+','+z;let i=map.get(k);if(i===undefined){map.set(k,i=v.length);v.push([x,y,z])}return i};
 for(const t of tris){const a=[0,3,6].map(j=>at(q(t.p[j]),q(t.p[j+1]),q(t.p[j+2])));if(a[0]!==a[1]&&a[1]!==a[2]&&a[2]!==a[0])f.push({a,m:t.m})}
 return {v,f,map}
}
const cross=(a,b,c)=>{const x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],w=c[2]-a[2];return[y*w-z*v,z*u-x*w,x*v-y*u]};
const len=n=>Math.hypot(n[0],n[1],n[2]);
// 左右で対角線の向きだけが違う四角形を、同じ向きに引き直す。形は変えず(3mm以内の平らな面だけ)、左右の組を増やす。
function symmetrize(f,v,mirror){
 const id=(a,m)=>m+'|'+a.slice().sort((x,y)=>x-y).join(),set=new Map();f.forEach((t,i)=>set.set(id(t.a,t.m),i));
 const back=(a,m)=>{const b=a.map(k=>mirror[k]);return b.includes(-1)?null:id(b,m)};
 for(let turn=0;turn<3;turn++){
  const edge=new Map();f.forEach((t,i)=>{for(let e=0;e<3;e++){const a=t.a[e],b=t.a[(e+1)%3],k=(a<b?a+'_'+b:b+'_'+a)+'|'+t.m;const r=edge.get(k);if(r)r.push(i);else edge.set(k,[i])}});
  const used=new Set();let done=0;
  for(const [k,r] of edge){if(r.length!==2||used.has(r[0])||used.has(r[1]))continue;const [i,j]=r,t=f[i],u=f[j],[a,b]=k.split('|')[0].split('_').map(Number);
   const c=t.a.find(q=>q!==a&&q!==b),d=u.a.find(q=>q!==a&&q!==b);if(c===d||v[a][0]+v[b][0]+v[c][0]+v[d][0]<=0)continue;
   const k1=back(t.a,t.m),k2=back(u.a,t.m);if(k1&&set.has(k1)||k2&&set.has(k2))continue;
   const n1=[c,d,a],n2=[d,c,b],m1=back(n1,t.m),m2=back(n2,t.m);if(!m1||!m2||!set.has(m1)||!set.has(m2))continue;
   const n=cross(v[t.a[0]],v[t.a[1]],v[t.a[2]]),l=len(n);if(l<1)continue;
   const p=v[d],o=v[a];if(Math.abs(n[0]*(p[0]-o[0])+n[1]*(p[1]-o[1])+n[2]*(p[2]-o[2]))/l>.003/UNIT)continue;
   const g=cross(v[n1[0]],v[n1[1]],v[n1[2]]),h=cross(v[n2[0]],v[n2[1]],v[n2[2]]);if((g[0]*h[0]+g[1]*h[1]+g[2]*h[2])<=0)continue;
   set.delete(id(t.a,t.m));set.delete(id(u.a,t.m));t.a=n1;u.a=n2;set.set(id(n1,t.m),i);set.set(id(n2,t.m),j);used.add(i);used.add(j);done++}
  if(!done)break}
}
function simplify(tris,tol){
 const {v,f,map}=weld(tris),T=tol/UNIT;
 const mirror=v.map(p=>map.get((p[0]?-p[0]:0)+','+p[1]+','+p[2])??-1);
 symmetrize(f,v,mirror);
 const faces=f.map((t,i)=>({...t,i,live:true}));
 const vf=v.map(()=>new Set());faces.forEach((t,i)=>t.a.forEach(k=>vf[k].add(i)));
 // 頂点ごとに、元の面と境目の面を覚える。寄せた先がすべての面から許容内なら動かしてよい。
 const planes=v.map(()=>[]);
 const push=(i,p)=>{const L=planes[i];for(const o of L)if(Math.abs(o[0]-p[0])+Math.abs(o[1]-p[1])+Math.abs(o[2]-p[2])<1e-4&&Math.abs(o[3]-p[3])<.05)return;L.push(p)};
 const edges=new Map();
 for(const t of faces){const [A,B,C]=t.a.map(i=>v[i]),n=cross(A,B,C),l=len(n);if(l<1e-6){t.live=false;t.a.forEach(k=>vf[k].delete(t.i));continue}
  const u=n.map(x=>x/l),d=-(u[0]*A[0]+u[1]*A[1]+u[2]*A[2]);t.n=u;for(const k of t.a)push(k,[u[0],u[1],u[2],d]);
  for(let e=0;e<3;e++){const a=t.a[e],b=t.a[(e+1)%3],k=a<b?a+'_'+b:b+'_'+a;let r=edges.get(k);if(!r)edges.set(k,r=[]);r.push(t)}}
 for(const [k,r] of edges){if(r.length===2&&r[0].m===r[1].m)continue;const [a,b]=k.split('_').map(Number),A=v[a],B=v[b],e=[B[0]-A[0],B[1]-A[1],B[2]-A[2]];
  for(const t of r){const n=[e[1]*t.n[2]-e[2]*t.n[1],e[2]*t.n[0]-e[0]*t.n[2],e[0]*t.n[1]-e[1]*t.n[0]],l=len(n);if(l<1e-6)continue;const u=n.map(x=>x/l),p=[u[0],u[1],u[2],-(u[0]*A[0]+u[1]*A[1]+u[2]*A[2])];push(a,p);push(b,p)}}
 const cost=(u,w)=>{const p=v[w];let m=0;for(const o of planes[u]){const d=Math.abs(o[0]*p[0]+o[1]*p[1]+o[2]*p[2]+o[3]);if(d>m){m=d;if(m>T)return Infinity}}
  const d=Math.hypot(v[u][0]-p[0],v[u][1]-p[1],v[u][2]-p[2]);return m+d*1e-4};
 const around=u=>{const s=new Set();for(const i of vf[u])for(const k of faces[i].a)if(k!==u)s.add(k);return s};
 // 1つの寄せが面を裏返したり、つぶしたり、離れた面をくっつけたりしないか。
 function allowed(u,w){
  let shared=0;for(const i of vf[u])if(faces[i].a.includes(w))shared++;
  if(!shared)return false;
  const un=around(u),wn=around(w);let common=0;for(const k of un)if(wn.has(k))common++;
  if(common>shared)return false;
  for(const i of vf[u]){const t=faces[i];if(t.a.includes(w))continue;const a=t.a.map(k=>v[k===u?w:k]),n=cross(...a),l=len(n);if(l<2)return false;
   if((n[0]*t.n[0]+n[1]*t.n[1]+n[2]*t.n[2])/l<.55)return false;
   const ids=t.a.map(k=>k===u?w:k).sort((x,y)=>x-y).join();for(const j of vf[w])if(j!==i&&faces[j].m===t.m&&faces[j].a.slice().sort((x,y)=>x-y).join()===ids)return false}
  // 境目の頂点は、境目の線に沿ってのみ動かす。
  return true
 }
 function apply(u,w){
  for(const i of [...vf[u]]){const t=faces[i];if(t.a.includes(w)){t.live=false;for(const k of t.a)vf[k].delete(i);continue}
   t.a=t.a.map(k=>k===u?w:k);vf[u].delete(i);vf[w].add(i)}
  for(const p of planes[u])push(w,p);planes[u]=[]
 }
 const pair=(u,w)=>{const mu=mirror[u],mw=mirror[w];if(mu<0||mw<0||!vf[mu].size)return null;if(mu===u)return mw===w?null:false;if(mw===u||mu===w)return false;return [mu,mw]};
 // 最小の誤差から順に。小さな形なので、変わった周りだけ計算し直す簡単なヒープで足りる。
 const heap=[],ver=new Int32Array(v.length);
 const up=i=>{const x=heap[i];while(i){const p=i-1>>1;if(heap[p][0]<=x[0])break;heap[i]=heap[p];i=p}heap[i]=x};
 const add=e=>{heap.push(e);up(heap.length-1)};
 const pop=()=>{const r=heap[0],x=heap.pop();if(heap.length){let i=0;for(;;){let c=2*i+1;if(c>=heap.length)break;if(c+1<heap.length&&heap[c+1][0]<heap[c][0])c++;if(heap[c][0]>=x[0])break;heap[i]=heap[c];i=c}heap[i]=x}return r};
 const queue=u=>{let best=null;for(const w of around(u)){const c=cost(u,w);if(c<Infinity)add([c,u,w,ver[u]])}return best};
 for(let u=0;u<v.length;u++)if(vf[u].size)queue(u);
 const touch=new Set();
 while(heap.length){const [,u,w,s]=pop();if(s!==ver[u]||!vf[u].size||!vf[w].size)continue;
  const p=pair(u,w);if(p===false||!allowed(u,w))continue;
  if(p&&(cost(p[0],p[1])===Infinity||!allowed(p[0],p[1])))continue;
  touch.clear();for(const k of around(u))touch.add(k);if(p)for(const k of around(p[0]))touch.add(k);
  apply(u,w);if(p&&vf[p[0]].size&&vf[p[1]].size&&allowed(p[0],p[1]))apply(p[0],p[1]);
  for(const k of touch){ver[k]++;if(vf[k].size)queue(k)}}
 return faces.filter(t=>t.live).map(t=>({p:t.a.flatMap(k=>v[k]),m:t.m}))   // 単位は UNIT
}
module.exports={simplify,UNIT};
