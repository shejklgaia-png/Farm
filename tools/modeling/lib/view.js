// 面の番号と色を同時に描く小さなラスタライザ。形の比較と「どこからも見えない面」の判定に使う。
class View{
 constructor(w,h){this.w=w;this.h=h;this.id=new Int32Array(w*h);this.z=new Float32Array(w*h)}
 // tris: Float32Array(9要素/面)。order順に重ね、同じ奥行きは後の面を優先(ゲームと同じ)。
 draw(pos,n,{angle,pitch,scale,cy},live=null){
  const {w,h,id,z}=this;id.fill(-1);z.fill(-1e9);
  const a=Math.cos(angle),b=Math.sin(angle),u=Math.sin(pitch),v=Math.cos(pitch);
  for(let t=0;t<n;t++){if(live&&!live[t])continue;const j=t*9;
   const f0=pos[j+2]*a-pos[j]*b,f1=pos[j+5]*a-pos[j+3]*b,f2=pos[j+8]*a-pos[j+6]*b;
   const ax=w/2+(pos[j]*a+pos[j+2]*b)*scale,ay=h/2-((pos[j+1]-cy)*v+f0*u)*scale,az=pos[j+1]*u-f0*v;
   const bx=w/2+(pos[j+3]*a+pos[j+5]*b)*scale,by=h/2-((pos[j+4]-cy)*v+f1*u)*scale,bz=pos[j+4]*u-f1*v;
   const cx=w/2+(pos[j+6]*a+pos[j+8]*b)*scale,cyy=h/2-((pos[j+7]-cy)*v+f2*u)*scale,cz=pos[j+7]*u-f2*v;
   const dx=bx-ax,dy=by-ay,ex=cx-ax,ey=cyy-ay,q=dx*ey-dy*ex;if(Math.abs(q)<1e-7)continue;
   const x0=Math.max(0,Math.ceil(Math.min(ax,bx,cx)-.5)),x1=Math.min(w-1,Math.floor(Math.max(ax,bx,cx)-.5));
   const y0=Math.max(0,Math.ceil(Math.min(ay,by,cyy)-.5)),y1=Math.min(h-1,Math.floor(Math.max(ay,by,cyy)-.5));
   const iq=1/q;
   for(let y=y0;y<=y1;y++){const Y=y+.5-ay;for(let x=x0;x<=x1;x++){const X=x+.5-ax,s=(X*ey-Y*ex)*iq,r=(dx*Y-dy*X)*iq;
    if(s<-1e-6||r<-1e-6||s+r>1.000001)continue;const d=az+s*(bz-az)+r*(cz-az),i=y*w+x;if(d<z[i]-1e-5)continue;z[i]=d;id[i]=t}}
  }
  return id
 }
}
module.exports={View};
