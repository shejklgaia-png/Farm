// ゲーム座標は左手系(+x右,+y上,+z前)。glTFは右手系なのでxを反転し、鏡写しを防ぐ。
const lin=v=>{v/=255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4};
function toGLB(mesh,name){
 const d=mesh.data,n=d.length/10,pos=new Float32Array(n*9),nor=new Float32Array(n*9),col=new Float32Array(n*9);let m=0;
 const lo=[1e9,1e9,1e9],hi=[-1e9,-1e9,-1e9];
 for(let t=0;t<n;t++){const j=t*10,V=[0,2,1].map(i=>[-d[j+i*3],d[j+i*3+1],d[j+i*3+2]]);
  const [a,b,c]=V,p=b.map((x,i)=>x-a[i]),q=c.map((x,i)=>x-a[i]);let N=[p[1]*q[2]-p[2]*q[1],p[2]*q[0]-p[0]*q[2],p[0]*q[1]-p[1]*q[0]];const l=Math.hypot(...N);
  if(l<1e-10)continue;N=N.map(x=>x/l);const C=d[j+9],rgb=[C>>16&255,C>>8&255,C&255].map(lin);
  for(let i=0;i<3;i++){let s=N;if(mesh.normals){const k=t*9+[0,2,1][i]*3;const q=[-mesh.normals[k],mesh.normals[k+1],mesh.normals[k+2]],l=Math.hypot(...q);if(l>.5)s=q.map(v=>v/l)}
   pos.set(V[i],m);nor.set(s,m);col.set(rgb,m);for(let k=0;k<3;k++){const f=pos[m+k];lo[k]=Math.min(lo[k],f);hi[k]=Math.max(hi[k],f)}m+=3}}
 const L=m*4,bin=Buffer.concat([pos,nor,col].map(a=>Buffer.from(a.buffer,0,L)));
 const J={asset:{version:'2.0',generator:'farm-modeling'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0,name}],
  meshes:[{name,primitives:[{attributes:{POSITION:0,NORMAL:1,COLOR_0:2},material:0}]}],
  materials:[{name:'body',doubleSided:true,pbrMetallicRoughness:{metallicFactor:0,roughnessFactor:.7}}],
  accessors:[0,1,2].map(i=>({bufferView:i,componentType:5126,count:m/3,type:'VEC3',...(i?{}:{min:lo,max:hi})})),
  bufferViews:[0,1,2].map(i=>({buffer:0,byteOffset:i*L,byteLength:L,target:34962})),buffers:[{byteLength:bin.length}]};
 let js=Buffer.from(JSON.stringify(J));js=Buffer.concat([js,Buffer.alloc((4-js.length%4)%4,32)]);
 const h=Buffer.alloc(20),g=Buffer.alloc(8);h.writeUInt32LE(0x46546C67,0);h.writeUInt32LE(2,4);h.writeUInt32LE(28+js.length+bin.length,8);h.writeUInt32LE(js.length,12);h.writeUInt32LE(0x4E4F534A,16);g.writeUInt32LE(bin.length,0);g.writeUInt32LE(0x004E4942,4);
 return Buffer.concat([h,js,g,bin]);
}
module.exports={toGLB};
