// 元の車体コードから車軸の値を取り出し、共通の車輪(ゲームの prWheelSet)と同じ形かを確かめる。
// 同じなら車軸の値だけを残せばよい。
const {source}=require('./game'),html=source('world'),from=html.indexOf('function prWheelSet('),to=html.indexOf('\n}\n',from)+3;
if(from<0)throw Error('prWheelSetが見つかりません');
const wheelSet=new Function('const {sin,cos,min,max,abs,round}=Math,TAU=Math.PI*2,L=0xe3edf1;const tint=(c,f)=>min(255,round((c>>16)*f))*65536+min(255,round((c>>8&255)*f))*256+min(255,round((c&255)*f));'+html.slice(from,to)+';return prWheelSet')();
const AT=' const contacts=[];\n if(!prNB388) for(const a of axles){';
function tap(source){
 if(source.split(AT).length!==2)throw Error('車輪の組み立て部分が見つかりません');
 return source.replace(AT,' globalThis.prAxleTap?.({axles:axles.map(a=>({...a})),openAxle,heavy,kart,lip:typeof twin411R!=="undefined"&&twin411R?0x435a65:trail?0x253047:undefined});\n'+AT)
}
function axles(make){
 let got=null;
 for(const wheels of [0,1,2])for(const paint of ['#3f7fbf','#c81e28']){
  let v=null;globalThis.prAxleTap=t=>v=t;const o={paint,wheels},m=make(wheels,paint);globalThis.prAxleTap=null;if(!v)return null;
  const t=[],lip=v.lip??parseInt(paint.slice(1),16);wheelSet((c,...p)=>{for(let i=2;i<p.length;i++)t.push([...p[0],...p[i-1],...p[i],c])},v.axles,o,{...v,lip});
  if(t.length!==m.n-m.chassis)return null;
  for(let i=0;i<t.length;i++){const at=(m.chassis+i)*10;if(t[i][9]!==m.data[at+9])return null;for(let j=0;j<9;j++)if(Math.abs(t[i][j]-m.data[at+j])>1e-4)return null}
  got={axles:v.axles.map(({x,center,radius,outer,style,rim})=>({x,center,radius,outer,style,rim})),openAxle:!!v.openAxle,heavy:!!v.heavy,kart:!!v.kart,lip:v.lip}
 }
 return got
}
module.exports={tap,axles,wheelSet};
