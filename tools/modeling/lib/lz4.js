// LZ4ブロックの圧縮(最短になる切り方を後ろから計算する)。展開はゲームの prPackedAtob。
function compress(src){
 const n=src.length,best=new Int32Array(n),off=new Int32Array(n),head=new Map(),prev=new Int32Array(n).fill(-1);
 for(let i=0;i+4<=n;i++){const k=src[i]|src[i+1]<<8|src[i+2]<<16|src[i+3]<<24;const p=head.get(k);if(p!==undefined)prev[i]=p;head.set(k,i)
  if(i>n-12)continue;let c=0;for(let p=prev[i];p>=0&&i-p<65536&&c++<256;p=prev[p]){let m=4;while(i+m<n-5&&src[p+m]===src[i+m])m++;if(m>best[i]&&i+m<=n-5){best[i]=m;off[i]=i-p}}}
 const cost=new Float64Array(n+1),pick=new Int32Array(n+1);
 for(let i=n-1;i>=0;i--){cost[i]=cost[i+1]+1.004;for(let m=best[i];m>=4;m=m>40?m>>1:m-1){const c=cost[i+m]+3+(m>18?1+(m-19)/255:0);if(c<cost[i]){cost[i]=c;pick[i]=m}}}
 const out=[];let i=0,lit=0;
 const put=(from,len,m,o)=>{const ml=m?m-4:0;out.push(Math.min(15,len)<<4|Math.min(15,ml));if(len>=15){let r=len-15;while(r>=255){out.push(255);r-=255}out.push(r)}for(let k=0;k<len;k++)out.push(src[from+k]);
  if(m){out.push(o&255,o>>8);if(ml>=15){let r=ml-15;while(r>=255){out.push(255);r-=255}out.push(r)}}};
 while(i<n){if(pick[i]){put(lit,i-lit,pick[i],off[i]);i+=pick[i];lit=i}else i++}
 put(lit,n-lit,0,0);
 return Uint8Array.from(out)
}
module.exports={compress};
