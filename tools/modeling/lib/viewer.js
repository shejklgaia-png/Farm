// スマホで指で回せる単体HTML。通信・外部ライブラリなし。
module.exports=(items)=>{const enc=items.map(({name,mesh})=>{const d=mesh.data,n=d.length/10,p=new Float32Array(n*9),c=new Uint8Array(n*3);for(let t=0;t<n;t++){p.set(d.subarray(t*10,t*10+9),t*9);const v=d[t*10+9];c.set([v>>16&255,v>>8&255,v&255],t*3)}return{name,n,p:Buffer.from(p.buffer).toString('base64'),c:Buffer.from(c.buffer).toString('base64')}});
return `<!DOCTYPE html><html lang="ja"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>モデル確認</title>
<style>html,body{margin:0;height:100%;overflow:hidden;background:#e9edf0;color:#123;font:16px system-ui,sans-serif}canvas{position:fixed;inset:0;width:100%;height:100%;touch-action:none}
#t{position:fixed;top:max(12px,env(safe-area-inset-top));left:12px;right:12px;pointer-events:none}#t small{display:block;color:#456}
#b{position:fixed;bottom:max(14px,env(safe-area-inset-bottom));left:12px;right:12px;display:flex;gap:8px}button{flex:1;min-height:48px;border:1px solid #9ab;border-radius:10px;background:#fff;color:#123;font:inherit}button[aria-pressed=true]{background:#17456b;color:#fff}</style>
<canvas id="c"></canvas><div id="t"><b id="n"></b><small id="i"></small></div><div id="b"><button id="prev">前の車</button><button id="next">次の車</button><button id="clay" aria-pressed="false">陰影</button><button id="wire" aria-pressed="false">面</button></div>
<script>const M=${JSON.stringify(enc).replace(/</g,'\\u003c')};
const $=i=>document.getElementById(i),cv=$('c'),gl=cv.getContext('webgl',{antialias:true});let at=0,A=2.45,P=.28,Z=1,clay=0,wire=0,cnt=0,R=1,cy=0;
if(!gl)$('i').textContent='この端末ではWebGLを使えません';else{
gl.getExtension('OES_standard_derivatives');
const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(o));return o},pr=gl.createProgram();
gl.attachShader(pr,sh(gl.VERTEX_SHADER,'attribute vec3 p,n,c,b;uniform vec4 r;uniform vec4 s;varying vec3 C,N,B;vec3 T(vec3 v){float f=v.z*r.x-v.x*r.y;return vec3(v.x*r.x+v.z*r.y,v.y*r.w+f*r.z,v.y*r.z-f*r.w);}void main(){vec3 q=T(p-vec3(0.,s.z,0.));C=c;B=b;N=T(n);gl_Position=vec4(q.x*s.x,q.y*s.y,-q.z*.05,1.);}'));
gl.attachShader(pr,sh(gl.FRAGMENT_SHADER,'#extension GL_OES_standard_derivatives:enable\\nprecision highp float;varying vec3 C,N,B;uniform vec2 m;void main(){vec3 n=normalize(N);if(n.z<0.)n=-n;vec3 k=mix(C,vec3(.27+.65*max(0.,dot(n,vec3(-.45,.65,.61)))),m.x);vec3 w=fwidth(B);vec3 e=smoothstep(vec3(0.),w*1.2,B);k=mix(k,vec3(.08,.27,.55),m.y*(1.-min(e.x,min(e.y,e.z))));gl_FragColor=vec4(k,1.);}'));
gl.linkProgram(pr);if(!gl.getProgramParameter(pr,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(pr));gl.useProgram(pr);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);
const bytes=s=>Uint8Array.from(atob(s),c=>c.charCodeAt(0)),buf={};for(const k of 'pncb')buf[k]=gl.createBuffer();const U=k=>gl.getUniformLocation(pr,k),ur=U('r'),us=U('s'),um=U('m');
const put=(k,a)=>{gl.bindBuffer(gl.ARRAY_BUFFER,buf[k]);gl.bufferData(gl.ARRAY_BUFFER,a,gl.STATIC_DRAW);const l=gl.getAttribLocation(pr,k);gl.enableVertexAttribArray(l);gl.vertexAttribPointer(l,3,gl.FLOAT,false,0,0)};
function show(){const o=M[at],p=new Float32Array(bytes(o.p).buffer),c=bytes(o.c),N=new Float32Array(p.length),C=new Float32Array(p.length),B=new Float32Array(p.length);let top=0;R=0;
for(let i=0;i<p.length;i+=9){const x=p[i+3]-p[i],y=p[i+4]-p[i+1],z=p[i+5]-p[i+2],X=p[i+6]-p[i],Y=p[i+7]-p[i+1],Q=p[i+8]-p[i+2],g=[y*Q-z*Y,z*X-x*Q,x*Y-y*X],l=Math.hypot(...g)||1;
for(let v=0;v<3;v++)for(let k=0;k<3;k++){N[i+v*3+k]=g[k]/l;C[i+v*3+k]=c[i/3+k]/255;B[i+v*3+k]=+(v===k)}for(let v=0;v<9;v+=3){R=Math.max(R,Math.hypot(p[i+v],p[i+v+2]));top=Math.max(top,p[i+v+1])}}
cy=top/2;cnt=p.length/3;put('p',p);put('n',N);put('c',C);put('b',B);$('n').textContent=o.name;$('i').textContent=o.n.toLocaleString()+' ポリゴン　指1本で回転・2本で拡大';draw()}
function draw(){const q=Math.min(2,devicePixelRatio||1),w=innerWidth,h=innerHeight;if(cv.width!==Math.round(w*q)||cv.height!==Math.round(h*q)){cv.width=Math.round(w*q);cv.height=Math.round(h*q)}gl.viewport(0,0,cv.width,cv.height);gl.clearColor(.914,.929,.941,1);gl.clear(16640);const s=Z*.92*Math.min(w,h*.8)/(2*R);gl.uniform4f(ur,Math.cos(A),Math.sin(A),Math.sin(P),Math.cos(P));gl.uniform4f(us,2*s/w,2*s/h,cy,0);gl.uniform2f(um,clay,wire);gl.drawArrays(gl.TRIANGLES,0,cnt)}
const pt=new Map();let gap=0;cv.onpointerdown=e=>{pt.set(e.pointerId,[e.clientX,e.clientY]);gap=0;try{cv.setPointerCapture(e.pointerId)}catch{}};cv.onpointerup=cv.onpointercancel=e=>{pt.delete(e.pointerId);gap=0};
cv.onpointermove=e=>{const o=pt.get(e.pointerId);if(!o)return;const n=[e.clientX,e.clientY];pt.set(e.pointerId,n);if(pt.size===1){A+=(n[0]-o[0])*.009;P=Math.max(-.2,Math.min(1.57,P+(n[1]-o[1])*.007))}else{const [a,b]=[...pt.values()],g=Math.hypot(a[0]-b[0],a[1]-b[1]);if(gap)Z=Math.max(.5,Math.min(8,Z*g/gap));gap=g}draw()};
cv.onwheel=e=>{Z=Math.max(.5,Math.min(8,Z*Math.exp(-e.deltaY*.001)));draw()};
$('prev').onclick=()=>{at=(at+M.length-1)%M.length;show()};$('next').onclick=()=>{at=(at+1)%M.length;show()};$('prev').hidden=$('next').hidden=M.length<2;
$('clay').onclick=e=>{clay^=1;e.target.setAttribute('aria-pressed',!!clay);draw()};$('wire').onclick=e=>{wire^=1;e.target.setAttribute('aria-pressed',!!wire);draw()};addEventListener('resize',draw);show()}
</script></html>`};
