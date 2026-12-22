// ゲームのbake()と同じ投影・同じ色。確認用に陰影(clay)と面(wire)も描ける。
const sharp=require('./sharp');
function raster(mesh,{angle,pitch,w,h,scale,mode='game',cy}){
 const S=2,W=w*S,H=h*S,k=scale*S,px=new Uint8Array(W*H*3),D=new Float32Array(W*H).fill(-1e9),d=mesh.data;
 for(let i=0;i<W*H;i++){px[i*3]=233;px[i*3+1]=237;px[i*3+2]=240}
 const a=Math.cos(angle),b=Math.sin(angle),u=Math.sin(pitch),v=Math.cos(pitch);
 const P=(x,y,z)=>{const f=z*a-x*b;return[W/2+(x*a+z*b)*k,H/2-((y-cy)*v+f*u)*k,y*u-f*v]};
 for(let j=0;j<d.length;j+=10){
  const A=P(d[j],d[j+1],d[j+2]),B=P(d[j+3],d[j+4],d[j+5]),C=P(d[j+6],d[j+7],d[j+8]);
  const dx=B[0]-A[0],dy=B[1]-A[1],ex=C[0]-A[0],ey=C[1]-A[1],q=dx*ey-dy*ex;if(Math.abs(q)<1e-6)continue;
  let c=d[j+9],r=c>>16&255,g=c>>8&255,bl=c&255;
  if(mode!=='game'){
   const m=(B[2]-A[2])*k,n=(C[2]-A[2])*k;let nx=dy*n-m*ey,ny=m*ex-dx*n,nz=q,l=Math.hypot(nx,ny,nz);if(nz<0){nx=-nx;ny=-ny;nz=-nz}
   r=g=bl=70+165*Math.max(0,(-.45*nx-.65*ny+.61*nz)/l);
  }
  const x0=Math.max(0,Math.ceil(Math.min(A[0],B[0],C[0])-.5)),x1=Math.min(W-1,Math.floor(Math.max(A[0],B[0],C[0])-.5));
  const y0=Math.max(0,Math.ceil(Math.min(A[1],B[1],C[1])-.5)),y1=Math.min(H-1,Math.floor(Math.max(A[1],B[1],C[1])-.5));
  const la=Math.hypot(C[0]-B[0],C[1]-B[1]),lb=Math.hypot(ex,ey),lc=Math.hypot(dx,dy),Q=Math.abs(q);
  for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
   const X=x+.5-A[0],Y=y+.5-A[1],s=(X*ey-Y*ex)/q,t=(dx*Y-dy*X)/q;if(s<-1e-6||t<-1e-6||s+t>1+1e-6)continue;
   const z=A[2]+s*(B[2]-A[2])+t*(C[2]-A[2]),i=y*W+x;if(z<D[i]-1e-5)continue;D[i]=z;
   const e=mode==='wire'&&Math.min((1-s-t)*Q/la,s*Q/lb,t*Q/lc)<1.1;
   px[i*3]=e?20:r;px[i*3+1]=e?70:g;px[i*3+2]=e?140:bl}
 }
 return sharp(Buffer.from(px.buffer),{raw:{width:W,height:H,channels:3}}).resize(w,h).png().toBuffer();
}
function bounds(m){const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9],d=m.data;for(let j=0;j<d.length;j+=10)for(let i=0;i<9;i++){const k=i%3;lo[k]=Math.min(lo[k],d[j+i]);hi[k]=Math.max(hi[k],d[j+i])}return{lo,hi}}
const esc=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
const VIEWS=[['斜め前',2.45,.28],['斜め後ろ',.7,.28],['真横',Math.PI/2,0],['正面',Math.PI,0],['真後ろ',0,0],['真上',Math.PI/2,Math.PI/2]];
// rows: [{label,mesh,mode}]  全コマ同一縮尺
async function sheet(rows,file,{views=VIEWS,w=330,h=230,title=''}={}){
 let R=0,top=0;for(const r of rows){const b=bounds(r.mesh);R=Math.max(R,Math.hypot(Math.max(-b.lo[0],b.hi[0]),Math.max(-b.lo[2],b.hi[2])));top=Math.max(top,b.hi[1])}
 const scale=Math.min((w-16)/(2*R),(h-34)/(top+R*.65)),comp=[],TH=title?34:0,LH=22,W=w*views.length,H=TH+rows.length*(h+LH);
 let svg='';if(title)svg+=`<text x="10" y="23" font-size="17" font-weight="bold">${esc(title)}</text>`;
 for(let r=0;r<rows.length;r++){const y=TH+r*(h+LH);svg+=`<text x="10" y="${y+16}" font-size="13">${esc(rows[r].label)}</text>`;
  for(let i=0;i<views.length;i++){const [n,angle,pitch]=views[i];
   comp.push({input:await raster(rows[r].mesh,{angle,pitch,w:w-4,h,scale,mode:rows[r].mode,cy:pitch>1?0:top/2}),left:i*w+2,top:y+LH});
   svg+=`<text x="${i*w+10}" y="${y+LH+16}" font-size="12" fill="#456">${n}</text>`}}
 comp.push({input:Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" font-family="Noto Sans CJK JP,IPAGothic,sans-serif" fill="#123">${svg}</svg>`),left:0,top:0});
 await sharp({create:{width:W,height:H,channels:3,background:'#fff'}}).composite(comp).png().toFile(file);
}
module.exports={sheet,bounds,raster,VIEWS};
