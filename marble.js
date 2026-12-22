/* Emerald marble: flowing casino background. Flows in the lobby, holds a dim still inside games. */
(function(){'use strict';
const c=document.createElement('canvas');c.id='marble';c.setAttribute('aria-hidden','true');
let gl=null;try{gl=c.getContext('webgl',{alpha:false,antialias:false,depth:false,powerPreference:'low-power'});}catch(e){}
if(!gl)return;
const VS='attribute vec2 a;varying vec2 u;void main(){u=a*.5+.5;gl_Position=vec4(a,0.,1.);}';
const DV=!!gl.getExtension('OES_standard_derivatives');
const FS=(DV?'#extension GL_OES_standard_derivatives : enable\n':'')+`precision highp float;varying vec2 u;uniform float t,ar;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s;}
float fs(vec2 p){float s=0.,a=.5;for(int i=0;i<3;i++){s+=a*n(p);p=mat2(1.6,1.2,-1.2,1.6)*p;a*=.5;}return s+.06;}
void main(){vec2 p=vec2(u.x*ar,u.y);vec3 c;
vec2 d1=vec2(t*.034,-t*.021),d2=vec2(-t*.026,t*.03);
vec2 q=vec2(fs(p*1.5+d1),fs(p*1.5+vec2(5.2,1.3)+d2));
vec2 w=vec2(fb(p*1.5+2.6*q+vec2(1.7,9.2)+d2*.8),fs(p*1.5+2.6*q+vec2(8.3,2.8)-d1*.8));
float f=fb(p*1.3+2.9*w+vec2(t*.012,0.));
c=mix(vec3(.004,.10,.075),vec3(.02,.46,.29),smoothstep(.2,.62,f));
c=mix(c,vec3(.14,.95,.55),smoothstep(.5,.78,f)*.8);
c=mix(c,vec3(.02,.42,.52),smoothstep(.45,.75,w.y)*.5);
c=mix(c,vec3(.8,1.,.2),smoothstep(.6,.8,w.x*f*1.75)*.65);
float ph=f*24.+w.x*6.,lw=${DV?'clamp(1.25*(abs(dFdx(ph))+abs(dFdy(ph))),.09,.5)':'.16'},b=abs(sin(ph)),g=smoothstep(.36,.6,f+q.x*.25);
float run=.6+.6*sin(p.x*3.+p.y*4.+w.y*9.-t*.9);
c+=vec3(1.,.68,.26)*smoothstep(lw,lw*.25,b)*g*(.6+.5*run)+vec3(.9,.7,.25)*smoothstep(.4,.0,b)*g*.1*run;
c+=vec3(.55,1.,.75)*pow(abs(sin(f*11.+q.y*5.)),14.)*.13;
vec2 k=p*26.+vec2(t*.12,-t*.2),ci=floor(k);float r=h(ci);
if(r>.86){vec2 o=fract(k)-.5-.6*(vec2(h(ci+3.1),h(ci+7.7))-.5);c+=vec3(1.,.9,.6)*smoothstep(.07,.0,length(o))*(.5+.5*sin(t*1.6+r*90.));}
gl_FragColor=vec4(c*.92,1.);}`;
let ut,ua,ok=false;
function init(){const sh=(k,s)=>{const o=gl.createShader(k);gl.shaderSource(o,s);gl.compileShader(o);return o;};
 const p=gl.createProgram();gl.attachShader(p,sh(gl.VERTEX_SHADER,VS));gl.attachShader(p,sh(gl.FRAGMENT_SHADER,FS));gl.bindAttribLocation(p,0,'a');gl.linkProgram(p);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS))return false;
 gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,gl.createBuffer());gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);gl.enableVertexAttribArray(0);gl.vertexAttribPointer(0,2,gl.FLOAT,false,0,0);
 ut=gl.getUniformLocation(p,'t');ua=gl.getUniformLocation(p,'ar');return true;}
if(!init())return;ok=true;
const SC=[.65,.45,.32];let q=0,T=0,last=0,raf=0,slow=0,seen=0,still=matchMedia('(prefers-reduced-motion: reduce)').matches;
const body=document.body,lobby=document.getElementById('gamesV');
function size(){const s=SC[q]*Math.min(1,1920/Math.max(innerWidth,1));c.width=Math.max(2,Math.round(innerWidth*s));c.height=Math.max(2,Math.round(innerHeight*s));gl.viewport(0,0,c.width,c.height);}
function draw(t){if(!ok)return;gl.uniform1f(ut,t);gl.uniform1f(ua,innerWidth/Math.max(innerHeight,1));gl.drawArrays(gl.TRIANGLES,0,3);}
const inCasino=()=>!body.classList.contains('shopmode'),flowing=()=>ok&&!still&&!document.hidden&&inCasino()&&lobby&&!lobby.hidden;
function tick(now){raf=0;if(!flowing())return;raf=requestAnimationFrame(tick);
 const dt=now-last;if(dt<31)return;last=now;T+=Math.min(dt,60)/1000;draw(T);
 /* step the quality down, then stop, on computers that can't keep up */
 if(++seen>20){slow=slow*.95+(dt>58?.05:0);if(slow>.55){slow=0;seen=0;if(q<SC.length-1){q++;size();draw(T);}else still=true;}}}
let was='';
function sync(){const dim=!!lobby&&lobby.hidden,k=[dim,inCasino(),document.hidden,ok].join();if(body.classList.contains('mdim')!==dim)body.classList.toggle('mdim',dim);
 if(k===was&&!flowing())return;was=k; // body classes change all the time; the still picture only needs drawing once
 if(flowing()){if(!raf){last=performance.now();seen=0;raf=requestAnimationFrame(tick);}}else if(inCasino()&&!document.hidden)draw(T);}
c.addEventListener('webglcontextlost',e=>{e.preventDefault();ok=false;body.classList.remove('marble');});
c.addEventListener('webglcontextrestored',()=>{gl.getExtension('OES_standard_derivatives');ok=init();if(ok){was='';body.classList.add('marble');size();sync();}});
body.prepend(c);body.classList.add('marble');size();draw(0);
addEventListener('resize',()=>{size();draw(T);});document.addEventListener('visibilitychange',sync);
const mo=new MutationObserver(sync);mo.observe(body,{attributes:true,attributeFilter:['class']});if(lobby)mo.observe(lobby,{attributes:true,attributeFilter:['hidden']});sync();
window.DFMarble={hold(t){still=true;T=t;draw(t);},info:()=>({q,still,T,on:!!raf,w:c.width})};
})();
