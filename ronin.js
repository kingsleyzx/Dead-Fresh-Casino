/* Last Ronin (Way of the Blade event): enemies walk up one at a time. When the blade flashes, block the same line
   (high, middle or low) before the timer ring closes and you cut them down. Every kill raises the multiplier; cash out
   whenever you like, one miss loses the bet. The Oni waits at kill 10 and the Shogun at kill 20, which ends the run.
   A few strikes come lightning fast on purpose: they are what keeps quick reflexes from beating the house.
   Against a friend it is a duel: same flash for both, the quicker clean strike takes the round, first to three.
   The challenger's browser picks the signals and scores the rounds; each player's reaction is timed on their own screen. */
(() => {
  const D = () => window.DFC, $ = id => document.getElementById(id);
  const cv = $('rnc'); if (!cv) return;
  const X = cv.getContext('2d'), W = 1280, H = 720, TAU = 6.2832, GY = 600, RM = matchMedia('(prefers-reduced-motion: reduce)').matches;
  // what each kill pays. Set so even very fast players get back less than they bet on average wherever they stop
  const PAY = [1, 1.03, 1.07, 1.12, 1.18, 1.25, 1.33, 1.42, 1.52, 1.63, 1.85, 1.97, 2.1, 2.25, 2.42, 2.6, 2.8, 3.05, 3.35, 3.7, 4.5], LAST = 20;
  const DIR = ['high', 'mid', 'low'], LINE = { high: 215, mid: 128, low: 62 }, ARROW = { high: -1.5708, mid: 0, low: 1.5708 }, WINS = 3;
  const kindOf = k => k === 9 ? 'oni' : k === 19 ? 'shogun' : k % 3 === 2 ? 'shade' : 'bandit';
  const boss = k => k === 9 || k === 19, hides = e => e !== 'bandit'; // ninjas and bosses hide which line is coming until the flash
  const winFor = (k, e) => hides(e) ? Math.max(.62, .95 - .022 * k) : Math.max(.43, .72 - .02 * k);
  const FAST = { p: .065, bp: .03, seen: .17, hid: .26 };

  const rr = (a, b) => a + Math.random() * (b - a), cl = (v, a, b) => Math.max(a, Math.min(b, v)), mix = (a, b, k) => a + (b - a) * k, ease = k => 1 - Math.pow(1 - cl(k, 0, 1), 3);
  let seed = 7, Q = 1.25, FS = 900; const R = () => (seed = seed * 16807 % 2147483647) / 2147483647, sr = (a, b) => a + R() * (b - a);
  const layer = (f, w = W, h = H, s = Q) => { const k = document.createElement('canvas'); k.width = w * s; k.height = h * s; const c = k.getContext('2d'); c.scale(s, s); f(c); return k; };
  const lg=(c,x0,y0,x1,y1,...s)=>{const g=c.createLinearGradient(x0,y0,x1,y1);s.forEach((k,i)=>g.addColorStop(Array.isArray(k)?k[0]:i/(s.length-1),Array.isArray(k)?k[1]:k));return g};
  const rg=(c,x,y,r0,r1,...s)=>{const g=c.createRadialGradient(x,y,r0,x,y,r1);s.forEach((k,i)=>g.addColorStop(Array.isArray(k)?k[0]:i/(s.length-1),Array.isArray(k)?k[1]:k));return g};
  const P=(c,d,f,st,lw=2)=>{const p=new Path2D(d);if(f){c.fillStyle=f;c.fill(p)}if(st){c.strokeStyle=st;c.lineWidth=lw;c.lineJoin='round';c.lineCap='round';c.stroke(p)}};

  /* ---------- scenery, drawn once per screen size ---------- */
  const A = {};
  function stalk(c,x,w,top,bot,a,b,d){c.fillStyle=lg(c,x-w/2,0,x+w/2,0,a,b,a);c.fillRect(x-w/2,top,w,bot-top);for(let y=top+sr(10,60);y<bot;y+=sr(62,92)){c.fillStyle=d;c.fillRect(x-w/2-1.5,y,w+3,3);c.fillStyle='rgba(225,255,210,.35)';c.fillRect(x-w/2-1,y+3,w+2,2)}}
  function leaf(c,x,y,a,l,f){c.save();c.translate(x,y);c.rotate(a);P(c,`M0 0Q${l*.45} ${-l*.13} ${l} 0Q${l*.45} ${l*.13} 0 0Z`,f);c.restore()}
  function build(q) {
    Q = q; FS = Math.round(720 * q); off.width = off.height = FS; seed = 7;
  A.sky=layer(c=>{c.fillStyle=lg(c,0,0,0,600,'#02120e','#07372a','#12694c','#3f9a72');c.fillRect(0,0,W,H);
   for(let i=0;i<110;i++){c.fillStyle=`rgba(255,246,214,${sr(.15,.8)})`;c.beginPath();c.arc(sr(0,W),sr(0,300),sr(.5,1.6),0,TAU);c.fill()}
   c.fillStyle=rg(c,640,250,90,520,'rgba(255,232,170,.5)','rgba(120,220,170,.16)','rgba(0,0,0,0)');c.fillRect(0,0,W,H);
   c.fillStyle=rg(c,600,205,20,190,'#fffdf0','#ffefbf','#f3cf7c');c.beginPath();c.arc(640,250,150,0,TAU);c.fill();
   for(const [x,y,r] of [[590,200,26],[690,230,34],[620,300,20],[705,310,15],[560,270,13],[655,175,11]]){c.fillStyle='rgba(205,160,80,.22)';c.beginPath();c.arc(x,y,r,0,TAU);c.fill();c.fillStyle='rgba(255,250,225,.35)';c.beginPath();c.arc(x+2,y+3,r*.86,0,TAU);c.fill()}
   for(const [x,y,w,a] of [[420,300,260,.3],[850,225,300,.26],[230,170,220,.16],[1080,330,300,.25]]){c.fillStyle=lg(c,0,y-20,0,y+22,`rgba(220,255,235,${a})`,'rgba(90,190,145,0)');for(let i=0;i<6;i++){c.beginPath();c.ellipse(x+(i-2.5)*w/6,y-Math.sin(i*1.3)*8,w/5,15+i%2*8,0,0,TAU);c.fill()}}
   const hill=(y,h,col,o)=>{c.fillStyle=lg(c,0,y-h,0,560,col,'#2f8562');c.beginPath();c.moveTo(0,600);for(let x=0;x<=W;x+=20)c.lineTo(x,y-h*(.5+.5*Math.sin(x/170+o))-h*.3*Math.sin(x/61+o*2));c.lineTo(W,600);c.fill()};hill(490,110,'#1b6d4f',1);hill(530,80,'#0e4e38',3.4);
   const pag=(x,y,s,col)=>{c.save();c.translate(x,y);c.scale(s,s);for(let i=0;i<5;i++){const w=92-i*13,yy=-i*52;c.fillStyle=col;c.fillRect(-w*.55,yy-40,w*1.1,42);c.fillStyle='#ffcf6b';c.globalAlpha=.85;for(let k=-1;k<=1;k++)c.fillRect(k*w*.3-6,yy-28,12,20);c.globalAlpha=1;P(c,`M${-w-20} ${yy-34}Q${-w*.6} ${yy-42} ${-w*.42} ${yy-60}H${w*.42}Q${w*.6} ${yy-42} ${w+20} ${yy-34}Q${w} ${yy-30} 0 ${yy-32}Q${-w} ${yy-30} ${-w-20} ${yy-34}Z`,'#06281d','rgba(150,235,190,.35)',2)}P(c,'M0 -262V-330','','#06281d',6);c.restore()};pag(268,548,.86,'#0a3a2a');pag(1090,556,.58,'#0c4231');
   c.fillStyle=lg(c,0,430,0,610,'rgba(150,235,190,0)','rgba(170,240,205,.34)');c.fillRect(0,430,W,180)});
  A.torii=layer(c=>{const red=lg(c,400,0,880,0,'#7d1420','#d8323c','#a81c2a'),dk='#3a0710';
   for(const x of [452,828]){const l=x<640?1:-1;P(c,`M${x-19+l*7} 262L${x-23} 598H${x+23}L${x+19+l*7} 262Z`,lg(c,x-24,0,x+24,0,'#6b0f1b','#e2414a','#8e1824'),dk,3);P(c,`M${x-30} 574H${x+30}V604H${x-30}Z`,lg(c,x-30,0,x+30,0,'#0c1512','#2f463d','#0c1512'),'#050b09',3)}
   P(c,'M400 318H880V346H400Z',red,dk,3);P(c,'M614 262H666V320H614Z','#14251e','#050b09',3);P(c,'M621 268H659V314H621Z',lg(c,0,268,0,314,'#ffe9a8','#c08a2c'));for(let i=0;i<4;i++){c.save();c.translate(640,291);c.rotate(i*1.5708+.785);P(c,'M0 0Q-9 -7 -5 -13Q-2 -16 0 -12Q2 -16 5 -13Q9 -7 0 0Z','#4a2c06');c.restore()}
   P(c,'M352 212Q640 256 928 212L914 252Q640 290 366 252Z',red,dk,3);P(c,'M338 186Q640 238 942 186L930 216Q640 262 350 216Z',lg(c,0,186,0,250,'#23382f','#0a1512'),'#040a08',3);P(c,'M342 188Q640 240 938 188','','rgba(255,233,170,.75)',3);
   P(c,'M446 346Q640 402 834 346','','#d9b566',9);for(let i=0;i<5;i++){const x=492+i*74,y=360+14*Math.sin((i+.5)/5*3.14);P(c,`M${x} ${y}l9 9l-9 9l9 9l-9 11`,'','#fff8e2',6)}});
  const bam=(n,w0,w1,a,b,d,lf,gap)=>layer(c=>{for(let i=0;i<n;i++){const left=i%2,u=Math.pow(R(),1.2),x=left?u*gap:W-u*gap,w=sr(w0,w1);stalk(c,x,w,-10,sr(570,606),a,b,d);for(let k=0;k<7;k++){const y=sr(10,360),s=R()<.5?1:-1;for(let j=0;j<4;j++)leaf(c,x+s*w/2,y,(s>0?0:3.14)+sr(-.5,.8),sr(34,74),lf[j%lf.length])}}});
  A.bamB=bam(30,8,14,'#0c4d38','#1f7a58','#08382a',['#17664a','#1f7a58'],420);A.bamF=bam(16,17,26,'#0a3f2c','#4fae72','#06281c',['#2c8a5a','#58b878','#1c6a46'],270);
  A.ground=layer(c=>{c.fillStyle=lg(c,0,560,0,H,'#1c5b45','#0d3527','#04150f');c.beginPath();c.moveTo(0,588);c.quadraticCurveTo(640,560,W,588);c.lineTo(W,H);c.lineTo(0,H);c.fill();
   c.save();c.clip();for(let r=0;r<7;r++){const y=580+r*r*3.2+r*7,h=9+r*6.2;for(let i=-9;i<=9;i++){const w=(62+r*17),x=640+i*w+(r%2?w/2:0),t=sr(-.06,.06);c.fillStyle=lg(c,0,y,0,y+h,`rgba(${150+t*400|0},215,185,.34)`,'rgba(30,90,68,.45)');c.beginPath();c.roundRect(x-w/2+2.5,y,w-5,h-1.5,5);c.fill()}}
   c.fillStyle=rg(c,640,610,20,420,'rgba(255,236,180,.36)','rgba(255,236,180,0)');c.fillRect(0,560,W,160);c.restore();
   for(let i=0;i<90;i++){const s=R()<.5,x=s?sr(0,300):sr(980,W),y=sr(586,612);P(c,`M${x} ${y}q${sr(-5,5)} -14 ${sr(-9,9)} ${sr(-24,-12)}`,'',R()<.5?'#2c8a5a':'#176244',2.4)}});
  A.lantern=layer(c=>{c.translate(80,250);const st=lg(c,-50,0,50,0,'#22332c','#8aa79a','#2a3f36'),o='#0a1511';P(c,'M-46 0H46L38 -22H-38Z',st,o,3);P(c,'M-15 -22L-12 -96H12L15 -22Z',st,o,3);P(c,'M-38 -96H38L30 -114H-30Z',st,o,3);P(c,'M-29 -114H29V-160H-29Z',st,o,3);P(c,'M-17 -119H17V-155H-17Z',lg(c,0,-155,0,-119,'#fff6cf','#ffb43c'),o,2.5);P(c,'M0 -155V-119M-17 -137H17','',o,2.5);P(c,'M-58 -158Q-30 -170 -22 -192H22Q30 -170 58 -158Q30 -154 0 -156Q-30 -154 -58 -158Z',st,o,3);P(c,'M0 -192q-12 -8 -6 -20q4 -5 6 -12q2 7 6 12q6 12 -6 20Z',st,o,3)},160,270);
  A.branch=layer(c=>{P(c,'M-20 40Q120 60 210 40T410 78M120 54Q170 96 250 112M210 42Q270 10 330 14','','#1d0f0c',17);P(c,'M-20 36Q120 55 210 35T408 74M210 37Q270 6 330 11','','#5a3228',5);for(let i=0;i<150;i++){const k=R(),q=R();let x=k*420,y=50+Math.sin(k*5)*14+sr(-34,42);if(q<.3){x=sr(130,270);y=60+(x-120)*.4+sr(-24,26)}const s=sr(6,12),a=sr(0,6);for(let j=0;j<5;j++){c.fillStyle=['#ffd7de','#f7a3b4','#ffeef0','#e87c93'][i%4];c.beginPath();c.ellipse(x+Math.cos(a+j*1.257)*s*.6,y+Math.sin(a+j*1.257)*s*.6,s*.58,s*.44,a+j*1.257,0,TAU);c.fill()}c.fillStyle='#c93a55';c.beginPath();c.arc(x,y,s*.2,0,TAU);c.fill()}},460,180);
    A.vig = layer(c => { c.fillStyle = rg(c, 640, 380, 380, 860, 'rgba(0,0,0,0)', 'rgba(0,10,7,.72)'); c.fillRect(0, 0, W, H); }, W, H, .5);
  }

  /* ---------- fighters: drawn facing right, feet at 0,0 ---------- */
  const LOOK={ronin:{k:'#17805a',k2:'#0a3d2b',h:'#1c2b33',h2:'#0b1317',sash:'#f0c65c',scarf:'#d62f3d',skin:'#f2c49c',head:'kasa',s:1.05},
   rival:{k:'#a3222e',k2:'#430a11',h:'#2b2329',h2:'#110c10',sash:'#f0c65c',scarf:'#2fc487',sc2:'#0f6a45',skin:'#e6b48c',head:'kasa',s:1.05},
   bandit:{k:'#8e2730',k2:'#450d14',h:'#3a2a26',h2:'#171010',sash:'#d9b87c',skin:'#e0a77c',head:'band',s:1},
   shade:{k:'#374a5c',k2:'#141f2a',h:'#1d2833',h2:'#0a1016',sash:'#b3202f',skin:'#e6b48c',head:'ninja',s:.98},
   oni:{k:'#5a1a22',k2:'#22070b',h:'#2a1f1a',h2:'#0e0a08',sash:'#ffcf5a',skin:'#cf3a34',head:'oni',s:1.34,club:1},
   shogun:{k:'#22282b',k2:'#0a0d0f',h:'#7d1822',h2:'#34080e',sash:'#ffd56b',skin:'#d9a077',head:'kabuto',s:1.24}};
  const POSE={idle:{hx:44,hy:-128,a:-.95,ln:.03,sp:34,dy:0},high:{hx:16,hy:-226,a:-2.35,ln:-.1,sp:44,dy:2},mid:{hx:-20,hy:-146,a:-.06,ln:.02,sp:50,dy:7},low:{hx:-22,hy:-104,a:2.45,ln:.18,sp:58,dy:15},
   ghigh:{hx:48,hy:-196,a:-.42,ln:-.03,sp:46,dy:5},gmid:{hx:52,hy:-128,a:-1.5,ln:.02,sp:48,dy:6},glow:{hx:44,hy:-104,a:.8,ln:.1,sp:52,dy:12},cut:{hx:70,hy:-128,a:.42,ln:.32,sp:78,dy:22},hit:{hx:6,hy:-128,a:-2.8,ln:-.42,sp:40,dy:8},walk:{hx:34,hy:-126,a:2.7,ln:.09,sp:36,dy:0}};
  const NUM=['hx','hy','a','ln','sp','dy'];const blend=(p,q,k)=>{for(const n of NUM)p[n]=mix(p[n],q[n],k)};
  function limb(c,x0,y0,x1,y1,b,w0,w1,f,o){const a=Math.atan2(y1-y0,x1-x0),n=a-1.57,mx=(x0+x1)/2+Math.cos(n)*b,my=(y0+y1)/2+Math.sin(n)*b,cx=Math.cos(n),cy=Math.sin(n);
   P(c,`M${x0+cx*w0} ${y0+cy*w0}Q${mx+cx*w0} ${my+cy*w0} ${x1+cx*w1} ${y1+cy*w1}L${x1-cx*w1} ${y1-cy*w1}Q${mx-cx*w0} ${my-cy*w0} ${x0-cx*w0} ${y0-cy*w0}Z`,f,o,2.6)}
  function sword(c,club){if(club){P(c,'M-16 -6H26L112 -19Q128 0 112 19L26 6H-16Z',lg(c,0,-19,0,19,'#8b98a0','#39444b','#11171b'),'#05080a',3);for(let i=0;i<5;i++)for(const s of [-1,1])P(c,`M${42+i*15} ${s*(8+i*1.7)}l6 ${s*11}l7 ${-s*10}Z`,'#e9d9a8','#1a1408',1.5);P(c,'M-16 -6H22V6H-16Z','#7d1822','#22060a',2);return}
   P(c,'M-24 -4.5H14V4.5H-24Z','#12181b','#040607',2);P(c,'M-20 -4L-13 4M-11 -4L-4 4M-2 -4L5 4','','#f0c65c',2);P(c,'M13 -11Q18 0 13 11H19Q24 0 19 -11Z',lg(c,0,-11,0,11,'#fff0b8','#a86c1e'),'#3a2406',2);
   P(c,'M20 -4.5Q90 -13 156 -30Q132 -7 88 0Q50 5 20 4.5Z',lg(c,0,-24,0,5,'#ffffff','#d6eee6','#7fa39a'),'#0c1c18',2);P(c,'M22 1Q90 -5 146 -24','','rgba(255,255,255,.95)',1.6)}
  function head(c,L,t){const o='#120a08',sk=lg(c,-14,-26,22,18,L.skin,L.skin,'rgba(90,30,20,.9)');
   if(L.head==='oni'){P(c,'M-26 -20Q-44 6 -34 38Q0 22 6 22L-6 -30Z','#efe6d4',o,2.5)}
   if(L.head==='kabuto')P(c,'M-30 -8Q-46 12 -44 34L-10 28L-6 -8Z',lg(c,-44,0,0,0,'#5a0f18','#c22c38'),o,2.6);
   if(L.head!=='ninja'&&L.head!=='oni')P(c,'M-24 -20Q-34 2 -24 20L-6 20L0 -22Z','#1b1210',o,2);
   P(c,'M-20 -12Q-20 -28 2 -28Q24 -28 24 -8Q25 6 18 16Q10 25 -2 24Q-20 20 -20 -12Z',sk,o,2.6);
   if(L.head==='kasa'){P(c,'M10 -1L20 1','',o,3);P(c,'M12 14L20 12','','#7a3a28',2.4);P(c,'M8 22Q14 25 20 17','','rgba(40,20,15,.5)',3);
    P(c,'M-62 -5Q-22 -44 4 -60Q32 -42 66 -3Q30 9 2 8Q-32 8 -62 -5Z',lg(c,-50,-50,60,10,'#fbe3a0','#d59f48','#8a5a1e'),'#3a2208',2.8);for(let i=-4;i<=4;i++)P(c,`M4 -58Q${i*9+2} -30 ${i*14} ${6-Math.abs(i)*2.4}`,'','rgba(90,52,12,.42)',1.8);P(c,'M-44 -11Q2 6 50 -9','','rgba(90,52,12,.5)',2);P(c,'M-40 -21Q-14 -42 3 -54','','rgba(255,250,220,.75)',3.5)}
   if(L.head==='band'){P(c,'M-21 -13Q0 -21 25 -13V-3Q0 -11 -21 -3Z','#f4ead2',o,2.2);P(c,'M-20 -9l-24 -8l6 11l-10 10l28 -5Z','#d8c9a4',o,2);P(c,'M-19 -14Q-22 -40 2 -40Q20 -40 23 -16Q0 -24 -19 -14Z','#1b1210',o,2);P(c,'M-4 -38q-6 -16 6 -20q8 6 2 20Z','#1b1210',o,2);P(c,'M8 0L22 -3','',o,3.6);P(c,'M14 4a2.4 2.4 0 1 0 .1 0','#fff',o,1);P(c,'M8 15Q14 11 20 14','',o,2.6);P(c,'M-4 10Q2 20 16 20','','rgba(30,18,14,.55)',5)}
   if(L.head==='ninja'){P(c,'M-23 -8Q-24 -34 3 -34Q28 -34 27 -8L27 8Q26 26 2 28Q-24 24 -23 -8Z',lg(c,-20,-30,26,26,'#4a6076','#141f2a'),o,2.6);P(c,'M-2 -10Q12 -14 26 -9V1Q12 4 -2 1Z',L.skin,o,2);P(c,'M12 -7L24 -5L22 -1L13 -2Z','#fff2c2',o,1.6);P(c,'M8 -10L25 -7','',o,3);P(c,'M-22 -16Q2 -24 27 -16V-10Q2 -17 -22 -10Z','#b3202f',o,2)}
   if(L.head==='oni'){P(c,'M-18 -20Q-30 -42 -16 -58Q-14 -40 -2 -28Z',lg(c,0,-58,0,-20,'#fff5d2','#c39a4e'),o,2.6);P(c,'M12 -26Q18 -42 34 -50Q32 -32 24 -16Z',lg(c,0,-50,0,-16,'#fff5d2','#c39a4e'),o,2.6);P(c,'M0 -12L13 -5L26 -13L24 -4Q14 2 2 -2Z','#22070b');P(c,'M5 -4a4.6 4 0 1 0 .1 0M20 -4a4 4 0 1 0 .1 0','#ffe25c',o,1.4);P(c,'M-6 9Q10 4 25 8Q24 21 10 22Q-4 21 -6 9Z','#22070b',o,2);P(c,'M-3 9l3 -11l5 10ZM17 8l3 -11l5 11ZM4 21l3 -7l3 7ZM12 21l3 -7l3 6Z','#fff8e6',o,1.2)}
   if(L.head==='kabuto'){P(c,'M-32 -6Q-34 -44 2 -46Q34 -44 34 -8Q2 -20 -32 -6Z',lg(c,-30,-46,34,0,'#59666c','#1b2226'),o,2.8);P(c,'M-14 -40Q-6 -20 -6 -14M4 -45V-15M20 -40Q16 -26 15 -15','','rgba(255,213,107,.6)',2);P(c,'M-35 -7Q2 -23 40 -7L38 1Q2 -13 -33 2Z','#c22c38',o,2.4);P(c,'M12 -24Q-6 -52 -24 -84Q14 -66 15 -36Q22 -66 58 -80Q34 -50 20 -24Z',lg(c,0,-84,0,-20,'#fff4c0','#e4ab3a','#9c661a'),'#3a2406',2.6);P(c,'M-2 4Q10 0 26 4L22 22Q10 30 -4 22Z',lg(c,0,0,0,28,'#8e1824','#3a0a10'),o,2.4);P(c,'M2 12H22M4 18l3 -5l3 5l3 -5l3 5l3 -5','','#ffe39a',2);P(c,'M6 -3L22 -4','','#fff2c2',3.4)}}
  function body(c,L,p,t,run){const o='#0a0e0d',by=p.dy+Math.sin(t*3)*1.6*(run?0:1),K=lg(c,-34,-180,40,-90,L.k,L.k,L.k2),HK=lg(c,-60,-95,60,0,L.h,L.h2),st=run?Math.sin(t*11)*26:0,fL=-p.sp+st,fR=p.sp-st;
   c.save();c.translate(0,by);const hipx=0,ls=p.ln*90;
   if(L.scarf){const w=i=>Math.sin(t*5-i*1.1)*(5+i*3);P(c,`M${ls-6} -184Q-40 ${-190+w(1)} -76 ${-176+w(2)}T-140 ${-166+w(3)}L-134 ${-146+w(3)}Q-96 ${-146+w(2)} -70 ${-156+w(2)}T${ls} -164Z`,lg(c,-140,0,0,0,L.sc2||'#8e1420',L.sc2?L.scarf:'#ef4450'),o,2.6);P(c,`M${ls-6} -180Q-34 ${-168+w(1.5)} -62 ${-150+w(2.6)}T-108 ${-128+w(3.4)}L-98 ${-114+w(3.4)}Q-60 ${-124+w(2.4)} -40 ${-142+w(2)}T${ls} -162Z`,L.sc2||'#a81c2a',o,2.4)}
   if(!L.club){c.save();c.translate(-6,-98);c.rotate(2.75+p.ln*.4);P(c,'M0 -5Q70 -9 118 4Q70 6 0 6Z',lg(c,0,-6,0,6,'#4a2228','#160809'),o,2.4);c.restore()}
   const foot=(x,l)=>{const fy=-by-(run&&l*Math.cos(t*11)>0?Math.abs(Math.cos(t*11))*12:0);P(c,`M${x-13} ${fy-9}Q${x} ${fy-17} ${x+20} ${fy-5}L${x+22} ${fy}H${x-15}Z`,'#ead9b8',o,2.4);P(c,`M${x-16} ${fy}H${x+24}V${fy+4}H${x-16}Z`,'#6b4420',o,1.6);return fy};
   const f1=foot(fL,1);P(c,`M-24 -100L10 -96Q4 -50 ${fL+26} ${f1-12}Q${fL} ${f1-5} ${fL-27} ${f1-13}Q-44 -58 -24 -100Z`,lg(c,-50,0,20,0,L.h2,L.h),o,2.8);
   const f2=foot(fR,-1);P(c,`M-20 -98H27Q42 -58 ${fR+28} ${f2-13}Q${fR+2} ${f2-4} ${fR-28} ${f2-12}Q-2 -48 -20 -98Z`,HK,o,2.8);for(const k of [-.55,0,.5])P(c,`M${6+k*20} -92Q${10+k*22+fR*.25} -52 ${fR+k*30} ${f2-14}`,'','rgba(0,0,0,.34)',2.4);P(c,`M22 -92Q36 -56 ${fR+20} ${f2-18}`,'','rgba(255,255,255,.16)',3);
   const sx=ls-6,sy=-168,hx=p.hx+ls*.6,hy=p.hy;limb(c,sx-16,sy,hx-13*Math.cos(p.a),hy-13*Math.sin(p.a),-13,16,19,lg(c,sx,sy,hx,hy,L.k2,L.k2),o);
   P(c,`M${ls-36} -170Q${ls-20} -188 ${ls+4} -186Q${ls+30} -184 ${ls+36} -164Q38 -128 28 -92H-26Q-34 -128 ${ls-36} -170Z`,K,o,2.8);P(c,`M${ls-10} -186L${ls*.4+14} -134L0 -96L-14 -98L${ls*.4+2} -136L${ls-22} -181Z`,'#efe4cc',o,2);P(c,`M${ls+20} -185L${ls*.4+12} -132`,'','#efe4cc',6);P(c,`M${ls-28} -160Q-28 -128 -22 -100`,'','rgba(0,0,0,.25)',4);
   if(L.head==='kabuto'||L.head==='oni')for(const s of [0,1,2])P(c,`M${ls-34} ${-152+s*18}Q${ls*.6} ${-142+s*18} ${ls*.6+33} ${-152+s*18}`,'','rgba(255,207,90,.75)',3);
   P(c,'M-29 -108Q0 -100 31 -108V-90Q0 -82 -29 -90Z',lg(c,0,-108,0,-86,'#fff0b8',L.sash,'rgba(120,70,20,.95)'),o,2.4);P(c,'M14 -100l12 10l-2 26l-8 -4l-6 5Z',L.sash,o,2);
   c.save();c.translate(ls+5,-208);c.rotate(p.ln*.35);P(c,'M-10 14H12V30H-10Z',L.skin,o,2);head(c,L,t);c.restore();
   if(L.scarf)P(c,`M${ls-22} -188Q${ls+4} -170 ${ls+26} -186L${ls+24} -170Q${ls+2} -156 ${ls-22} -172Z`,L.sc2?L.scarf:'#e63946',o,2.4);
   c.save();c.translate(hx,hy);c.rotate(p.a);sword(c,L.club);c.restore();
   limb(c,sx+22,sy+4,hx,hy,15,19,22,lg(c,sx+20,sy,hx,hy+10,L.k,L.k,L.k2),o);P(c,`M${hx-1} ${hy-9}a9.500 9.500 0 1 0 .1 0`,L.skin,o,2.4);c.restore()}
  const off=document.createElement('canvas'),O=off.getContext('2d');
  function fighter(c,kind,p,x,face,t,o={}){const L=LOOK[kind],s=L.s*1.12,y=GY+34;c.save();c.fillStyle=`rgba(0,8,5,${.5*(o.al??1)})`;c.beginPath();c.ellipse(x,y+3,92*s,15*s,0,0,TAU);c.fill();c.restore();
   O.setTransform(1,0,0,1,0,0);O.clearRect(0,0,FS,FS);O.setTransform(face*Q*s,0,0,Q*s,360*Q,576*Q);if(o.rot){O.rotate(o.rot)}body(O,L,p,t,o.run);O.setTransform(1,0,0,1,0,0);O.globalCompositeOperation='source-atop';
   if(o.sil){O.fillStyle=o.sil;for(let i=0;i<3;i++)O.fillRect(0,0,FS,FS)}else{const m=x<640?1:-1;O.fillStyle=lg(O,(360-m*136)*Q,0,(360+m*136)*Q,0,'rgba(2,30,24,.36)','rgba(0,0,0,0)','rgba(255,240,190,.2)');O.fillRect(0,0,FS,FS);O.fillStyle=lg(O,0,400*Q,0,576*Q,'rgba(0,20,14,0)','rgba(0,20,14,.32)');O.fillRect(0,0,FS,FS)}
   O.globalCompositeOperation='source-over';c.globalAlpha=o.al??1;c.drawImage(off,x-360,y-576,720,720);c.globalAlpha=1;
   const lx=p.hx+p.ln*54;return{x:x+face*s*(lx+Math.cos(p.a)*120),y:y+s*(p.hy+p.dy+Math.sin(p.a)*120-10),hx:x+face*s*lx,hy:y+s*(p.hy+p.dy)}}


  /* ---------- state ---------- */
  const G = { state: 'idle', vs: 'bot', host: true, opp: 'Friend', bet: 0, k: 0, t: 0, ph: 'idle', pt: 0, dir: 'mid', fake: '', wt: 1, win: .7, hp: 1, hpm: 1, en: 'bandit',
    m: { ...POSE.idle }, e: { ...POSE.walk }, mt: POSE.idle, et: POSE.walk, mx: 430, ex: 1430, run: 0, al: 1, rot: 0, mal: 1, mrot: 0, sl: 1, cut: 0, cy: 470, cw: 1, sh: 0, msg: '', msgT: 0, msgK: '', end: null,
    sc: [0, 0], rd: 0, sig: null, my: null, their: null, res: null, wait0: 0, best: 0 };
  try { G.best = cl(Number(localStorage.getItem('dfc-ronin-best')) || 0, 0, LAST); } catch (e) {}
  const parts = [], pet = Array.from({ length: 44 }, () => ({ x: rr(0, W), y: rr(-40, H), z: rr(.5, 1.5), a: rr(0, 6), v: rr(.5, 1.5) }));
  const okN = v => typeof v === 'number' && isFinite(v), mpOn = () => { const M = D() && D().MP; return !!(M && M.on && M.g === 'ronin'); };
  const say = (m, t, k) => { G.msg = m; G.msgT = t || 1; G.msgK = k || ''; };
  const pick = a => a[Math.floor(Math.random() * a.length)];

  /* ---------- sounds ---------- */
  let nb = null;
  function noise(d, f0, f1, q, v, type) { const a = D().AC; if (!a) return; try { if (!nb) { nb = a.createBuffer(1, a.sampleRate, a.sampleRate); const c = nb.getChannelData(0); for (let i = 0; i < c.length; i++) c[i] = Math.random() * 2 - 1; }
    const s = a.createBufferSource(), b = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime; s.buffer = nb; s.loop = true; b.type = type || 'bandpass'; b.frequency.setValueAtTime(f0, t); b.frequency.exponentialRampToValueAtTime(f1, t + d); b.Q.value = q; g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(.001, t + d); s.connect(b).connect(g).connect(a.destination); s.start(); s.stop(t + d + .02); } catch (e) {} }
  const tn = (f, d, w, v, dl) => dl ? setTimeout(() => D().tone(f, d, w, v), dl) : D().tone(f, d, w, v);
  const snd = {
    drum: () => { tn(74, .32, 'sine', .16); noise(.09, 240, 90, .7, .1); }, flash: () => { tn(1568, .16, 'triangle', .06); tn(2349, .1, 'sine', .03); },
    clang: () => { noise(.16, 5200, 2600, 2.5, .16); tn(2093, .3, 'triangle', .035); tn(2794, .22, 'sine', .03); tn(1318, .2, 'square', .012); },
    slash: () => { noise(.34, 6500, 500, 1.2, .24); tn(196, .5, 'triangle', .07, 70); tn(98, .6, 'sine', .11, 70); }, swish: () => noise(.18, 900, 3200, 1.3, .07),
    boss: () => { snd.drum(); setTimeout(snd.drum, 260); setTimeout(snd.drum, 430); tn(147, .9, 'sawtooth', .025, 430); }, hurt: () => { noise(.3, 1800, 200, .8, .22); tn(110, .45, 'sawtooth', .04); }
  };
  const sparks = (x, y, n) => { for (let i = 0; i < n; i++) parts.push({ k: 's', x, y, vx: rr(-440, 520), vy: rr(-460, 240), l: rr(.25, .6), t: 0 }); };

  /* ---------- the run ---------- */
  function next() {
    const k = G.k, b = boss(k); Object.assign(G, { en: kindOf(k), ph: 'walk', pt: 0, ex: 1430, run: 1, al: 1, rot: 0, et: POSE.walk, e: { ...POSE.walk }, mt: POSE.idle, hpm: b ? 3 : 1, hp: b ? 3 : 1 });
    if (b) { say(k === 9 ? 'The Oni · block 3 strikes' : 'The Shogun · block 3 strikes', 2.1, 'boss'); snd.boss(); }
  }
  function wind() {
    const h = hides(G.en), b = boss(G.k); G.ph = 'wind'; G.pt = 0; G.dir = pick(DIR); G.wt = .62 + Math.min(1.8, -Math.log(1 - Math.random()) * .45); // no rhythm to learn: the flash can come at any moment
    G.fake = !h && G.k > 2 && Math.random() < .4 ? pick(DIR.filter(d => d !== G.dir)) : ''; if (G.fake) G.wt = Math.max(G.wt, .95);
    G.et = h ? POSE.idle : POSE[G.fake || G.dir]; G.win = Math.random() < (b ? FAST.bp : FAST.p) ? (h ? FAST.hid : FAST.seen) : winFor(G.k, G.en); if (!h) snd.swish();
  }
  function flash() { G.ph = 'flash'; G.pt = 0; G.et = POSE[G.dir]; snd.flash(); }
  function block(d) {
    if (G.state !== 'play') return; if (G.vs === 'mp') return duelHit(d);
    if (G.ph === 'wind') { if (G.pt > .15) lose('Too early'); return; } if (G.ph !== 'flash') return; if (d !== G.dir) return lose('Wrong guard');
    clash(d);
  }
  function clash(d) { G.ph = 'clash'; G.pt = 0; G.m = { ...POSE['g' + d] }; G.mt = POSE['g' + d]; G.sl = .4; G.sh = 9; G.cy = GY - LINE[d]; G.hp--; sparks(G.mx + 140, G.cy, 34); snd.clang(); }
  function strike() { // the finishing cut
    Object.assign(G, { ph: 'cut', pt: 0, cut: .6, cw: 1, sl: .17, mt: POSE.cut, m: { ...POSE.cut }, mx: G.ex + 250, et: POSE.hit, sh: 16 }); snd.slash(); if (G.vs === 'mp') return;
    G.k++; if (G.k > G.best) { G.best = G.k; try { localStorage.setItem('dfc-ronin-best', G.best); } catch (e) {} } if (window.BLADE) BLADE.kill(G.k); ui();
  }
  function settle(m) { // cash out, or the Shogun is down
    const d = D(), k = G.k; G.state = 'done'; const w = d.pay(G.bet, m, 'ronin'); d.addRecent('ronin', m.toFixed(2) + '×', 'w'); d.winSound();
    G.end = { r: 1, t1: k >= LAST ? 'The Shogun has fallen!' : 'Cashed out', t2: `${k} ${k === 1 ? 'kill' : 'kills'} · ${m.toFixed(2)}× · won ${d.fmt(w)} chips` }; d.say(`${G.end.t1}${k >= LAST ? '' : '.'} ${m.toFixed(2)}× pays ${d.fmt(w)} chips.`, 'w'); ui();
  }
  const canCash = () => G.state === 'play' && G.vs === 'bot' && G.k > 0 && G.ph !== 'flash' && G.ph !== 'clash';
  function cash() { if (canCash()) settle(PAY[G.k]); }
  function lose(why) {
    const d = D(); G.state = 'done'; Object.assign(G, { ph: 'dead', pt: 0, et: POSE.cut, mt: POSE.hit, sl: .3, sh: 14 }); snd.hurt(); d.pay(G.bet, 0, 'ronin'); d.addRecent('ronin', '0×', 'l'); d.loseSound();
    G.end = { r: -1, t1: why, t2: `${G.k} ${G.k === 1 ? 'kill' : 'kills'} · lost ${d.fmt(G.bet)} chips` }; d.say(`${why}. Lost ${d.fmt(G.bet)} chips.`, 'l'); ui();
  }
  function reset() { Object.assign(G, { state: 'play', k: 0, mx: 430, cut: 0, rot: 0, mrot: 0, mal: 1, al: 1, sl: 1, end: null, m: { ...POSE.idle }, mt: POSE.idle, msgT: 0 }); parts.length = 0; }
  function go() {
    const d = D(); if (mpOn()) return; if (G.state === 'play') return G.vs === 'bot' ? cash() : 0; d.wake(); const b = d.readBet(); if (!b) return; d.take(b, 'ronin'); G.bet = b; G.vs = 'bot'; reset(); next(); say('Wait for the flash', 1.7);
    d.say('When the blade flashes, block the same line with ↑ → ↓. One miss loses the bet.', ''); try { document.activeElement && document.activeElement.blur(); } catch (e) {} kick(); ui();
  }

  /* ---------- friend duels ---------- */
  const EARLY = 9001, WRONG = 9002, SLOW = 9003, fmtMs = v => v === EARLY ? 'Too early' : v === WRONG ? 'Wrong line' : v === SLOW ? 'Too slow' : (v / 1000).toFixed(3) + 's';
  const okMs = v => Number.isInteger(v) && (v >= 60 && v <= 2500 || v >= EARLY && v <= SLOW);
  function mpBegin(host, nm) { const d = D(); G.host = !!host; G.opp = String(nm || 'Friend').slice(0, 16); G.bet = d.MP.bet; G.vs = 'mp'; reset(); Object.assign(G, { en: 'rival', sc: [0, 0], rd: 0, sig: null, my: null, their: null, res: null, ph: 'bow', pt: 0, ex: 850, run: 0, e: { ...POSE.idle }, et: POSE.idle, hp: 1, hpm: 1 });
    say('First to ' + WINS, 2); snd.boss(); d.say(`Duel on vs ${G.opp}! When the arrow flashes, press it first. First to ${WINS} takes ${d.fmt(G.bet * 2)} chips.`, 'w'); kick(); ui(); }
  function newSignal() { G.sig = [G.rd + 1, Math.floor(Math.random() * 3), Math.round((1 + Math.min(3, -Math.log(1 - Math.random()) * .9)) * 1000)]; }
  function startRound() { const s = G.sig; Object.assign(G, { rd: s[0], dir: DIR[s[1]], wt: s[2] / 1000, my: null, their: null, ph: 'stare', pt: 0, mx: 430, ex: 850, al: 1, rot: 0, mal: 1, mrot: 0, mt: POSE.idle, et: POSE.idle, win: 1.5 }); say('Round ' + s[0], .9); snd.drum(); }
  function duelHit(d) { if (G.ph === 'stare') { if (G.pt > .1) answer(EARLY); } else if (G.ph === 'flash') answer(d === G.dir ? cl(Math.round(G.pt * 1000), 60, 2500) : WRONG); }
  function answer(v) { G.my = v; G.ph = 'wait'; G.pt = 0; G.wait0 = performance.now(); if (v < EARLY) { G.mt = POSE['g' + G.dir]; snd.swish(); } say(fmtMs(v), 1.2, v < EARLY ? 'w' : 'l'); }
  function resolve(w, a, b) { // w: 0 host, 1 guest, 2 nobody. a, b: host and guest times
    const mine = G.host ? a : b, th = G.host ? b : a, i = w === 2 ? 0 : w === (G.host ? 0 : 1) ? 1 : -1; if (w < 2) G.sc[w]++; G.my = mine; G.their = th; G.cy = GY - 128;
    if (i > 0) strike(); else if (i < 0) { Object.assign(G, { ph: 'cut', pt: 0, cut: .6, cw: -1, sl: .17, et: POSE.cut, e: { ...POSE.cut }, ex: G.mx - 250, mt: POSE.hit, sh: 16 }); snd.slash(); } else { G.ph = 'draw'; G.pt = 0; snd.clang(); sparks(640, GY - 150, 30); }
    say(i ? (i > 0 ? 'Your round' : G.opp + ' takes the round') : 'Draw, go again', 2, i > 0 ? 'w' : i < 0 ? 'l' : ''); ui();
  }
  function pub() { const M = D().MP; if (!M.room) return; const o = { a: G.my === null ? null : [G.rd, G.my] }; if (G.host) { o.s = G.sig; o.r = G.res; } M.room.presence({ rn: o }).catch(() => {}); }
  function mpTick(o) {
    const M = D().MP; if (G.vs !== 'mp' || !M.room || M.st !== 'play') return; const p = o && o.rn && typeof o.rn === 'object' ? o.rn : null; pub();
    const theirs = p && Array.isArray(p.a) && p.a[0] === G.rd && okMs(p.a[1]) ? p.a[1] : null, free = G.ph === 'bow' && G.pt > 1.6 || G.ph === 'ready';
    if (G.host) {
      if (free && Math.max(...G.sc) < WINS) { newSignal(); startRound(); pub(); return; }
      if (G.ph === 'wait' && (theirs !== null || performance.now() - G.wait0 > 9000)) { const a = G.my, b = theirs === null ? SLOW : theirs, w = a >= EARLY && b >= EARLY || a === b ? 2 : a < b ? 0 : 1; G.res = [G.rd, w, a, b]; resolve(w, a, b); pub(); }
      return;
    }
    const s = p && p.s, r = p && p.r;
    if (G.rd && Array.isArray(r) && r[0] === G.rd && [0, 1, 2].includes(r[1]) && okMs(r[2]) && okMs(r[3]) && ['stare', 'flash', 'wait'].includes(G.ph)) { resolve(r[1], r[2], r[3]); return; }
    if (free && Array.isArray(s) && Number.isInteger(s[0]) && s[0] > G.rd && s[0] < 200 && DIR[s[1]] && okN(s[2]) && s[2] >= 500 && s[2] <= 6000) { G.sig = s.slice(0, 3); startRound(); }
  }
  function duelOver() { const i = G.host ? 0 : 1; if (Math.max(...G.sc) < WINS) return false; if (D().MP.on && D().MP.st === 'play') D().mpResult(G.sc[i] >= WINS ? 1 : -1, 'ronin'); return true; }
  function mpEnd(r, t1, t2) { if (G.vs !== 'mp') return; const i = G.host ? 0 : 1; G.state = 'done'; G.end = { r, t1, t2: `${G.sc[i]}–${G.sc[1 - i]} in rounds · ` + t2 }; G.msgT = 0; ui(); }
  function mpAbort() { if (G.vs === 'mp' && G.state === 'play') { G.state = 'idle'; G.vs = 'bot'; G.ph = 'idle'; reset(); G.state = 'idle'; ui(); } }

  /* ---------- one step ---------- */
  function step(rd) {
    const dt = rd * G.sl; G.t += dt; G.pt += dt; G.sl = Math.min(1, mix(G.sl, 1, rd * (G.cut > 0 ? 1.1 : 3.4))); G.sh = Math.max(0, G.sh - rd * 26); G.msgT -= rd; G.cut = Math.max(0, G.cut - rd);
    const at = 780 + (LOOK[G.en].s - 1) * 110, play = G.state === 'play', mp = G.vs === 'mp';
    if (G.ph === 'walk') { G.ex -= dt * 560; if (G.ex <= at) { G.ex = at; G.run = 0; if (play) wind(); else G.ph = 'idle'; } }
    else if (G.ph === 'wind' && play) { if (G.fake && G.pt > G.wt * .55) { G.et = POSE[G.dir]; G.fake = ''; snd.swish(); } if (G.pt >= G.wt) { flash(); G.sl = 1; } }
    else if (G.ph === 'flash' && play) { if (G.pt > G.win) mp ? answer(SLOW) : lose('Too slow'); }
    else if (G.ph === 'stare' && play) { if (G.pt >= G.wt) { G.ph = 'flash'; G.pt = 0; G.sl = 1; snd.flash(); } }
    else if (G.ph === 'clash') { G.et = POSE.cut; if (G.pt > .13) { if (G.hp > 0) { G.ph = 'reel'; G.pt = 0; G.et = POSE.hit; } else strike(); } }
    else if (G.ph === 'reel') { G.ex = at + 46 * Math.sin(Math.min(1, G.pt / .5) * 3.14); if (G.pt > .2) G.et = POSE.idle; if (G.pt > .5) { G.mt = POSE.idle; G.ex = at; if (play) wind(); else G.ph = 'idle'; } }
    else if (G.ph === 'cut') { const mine = G.cw > 0, x = mine ? G.ex : G.mx;
      if (G.pt > .16) { const k = cl(1 - (G.pt - .16) * 2.4, 0, 1), r = -(G.pt - .16) * .9; if (mine) { G.al = k; G.rot = r; } else { G.mal = k; G.mrot = r; } if (Math.random() < dt * 220) parts.push({ k: 'p', x: x + rr(-60, 60), y: GY - rr(20, 230), vx: rr(-60, 220), vy: rr(-190, 20), l: rr(.8, 1.7), t: 0, a: rr(0, 6) }); }
      if (G.pt > .6) { G.ph = 'back'; G.pt = 0; G.mt = G.et = POSE.idle; if (!mp && G.k >= LAST && play) settle(PAY[LAST]); } }
    else if (G.ph === 'back') { if (mp) { if (G.pt > (G.cw > 0 ? .9 : .9)) { if (duelOver()) G.ph = 'idle'; else { Object.assign(G, { ph: 'ready', mx: 430, ex: 850, al: 1, mal: 1, rot: 0, mrot: 0 }); } } } else { G.mx = mix(G.mx, 430, cl(dt * 9, 0, 1)); if (G.pt > .45) { G.mx = 430; if (play) next(); else G.ph = 'idle'; } } }
    else if (G.ph === 'draw') { if (G.pt > 1.4) G.ph = 'ready'; }
    else if (G.ph === 'dead' && G.pt < .3) G.ex = mix(G.ex, G.mx + 190, dt * 10);
    blend(G.m, G.mt, cl(dt * 13, 0, 1)); blend(G.e, G.et, cl(dt * (G.ph === 'wind' ? 9 : 22), 0, 1));
    for (const p of pet) { p.x -= (26 + 34 * p.z) * dt; p.y += (24 + 26 * p.z) * dt; p.a += dt * p.v * 2; if (p.y > H + 20 || p.x < -20) { p.x = rr(100, W + 260); p.y = -20; } }
    for (let i = parts.length; i--;) { const p = parts[i]; p.t += dt; p.x += p.vx * dt; p.y += p.vy * dt; p.vy += (p.k === 's' ? 900 : 130) * dt; if (p.t > p.l) parts.splice(i, 1); }
  }

  /* ---------- drawing ---------- */
  const L = { w: 0, h: 0, s: 1, ox: 0, oy: 0, x0: 0, y0: 0, vw: W, q: 0, bt: 0 };
  function size() {
    const dpr = Math.min(2, devicePixelRatio || 1), w = Math.round(cv.clientWidth * dpr), h = Math.round(cv.clientHeight * dpr); if (!w || !h) return false;
    if (w !== L.w || h !== L.h) { cv.width = L.w = w; cv.height = L.h = h; const s = L.s = Math.min(Math.max(w / W, h / H), w / 800); L.ox = w / 2 - 640 * s; L.oy = h - H * s; L.x0 = Math.max(0, -L.ox / s); L.y0 = Math.max(0, -L.oy / s); L.vw = w / s; L.bt = performance.now(); }
    const q = cl(Math.ceil(L.s * 4) / 4, .75, 2.25); if (!L.q || q !== L.q && performance.now() - L.bt > 350 && !(G.state === 'play' && (G.ph === 'wind' || G.ph === 'flash' || G.ph === 'stare'))) { L.q = q; build(q); } return true;
  }
  function petal(c, x, y, a, s, al) { c.save(); c.globalAlpha = al; c.translate(x, y); c.rotate(a); c.scale(1, .55 + .45 * Math.sin(a * 1.7)); c.fillStyle = '#f4a9ba'; c.beginPath(); c.moveTo(0, -s); c.quadraticCurveTo(s, -s * .4, 0, s); c.quadraticCurveTo(-s, -s * .4, 0, -s); c.fill(); c.fillStyle = 'rgba(255,240,242,.6)'; c.beginPath(); c.ellipse(-s * .12, -s * .3, s * .22, s * .4, .3, 0, TAU); c.fill(); c.restore(); }
  function draw(bare) {
    const c = X, t = G.t, cut = G.cut > .1 && !RM, mp = G.vs === 'mp', s = L.s; c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#02120e'; c.fillRect(0, 0, L.w, L.h); c.setTransform(s, 0, 0, s, L.ox, L.oy); c.save();
    if (G.sh && !RM) c.translate(rr(-1, 1) * G.sh * .6, rr(-1, 1) * G.sh * .6);
    if (cut) {
      c.fillStyle = lg(c, 0, 0, 0, H, '#2b040a', '#a3141f', '#e8472f'); c.fillRect(-400, L.oy > 0 ? -L.oy / s : -20, W + 800, H + 400); c.fillStyle = rg(c, 640, 300, 40, 420, '#fff3c4', '#ffcf6b', 'rgba(255,120,50,0)'); c.beginPath(); c.arc(640, 300, 420, 0, TAU); c.fill(); c.fillStyle = '#fff6d8'; c.beginPath(); c.arc(640, 290, 170, 0, TAU); c.fill(); c.fillStyle = '#17030a'; c.fillRect(-400, GY + 26, W + 800, 220);
      fighter(c, G.en, G.e, G.ex, -1, t, { sil: '#14020a', rot: G.cw > 0 ? -.1 : 0 }); fighter(c, 'ronin', G.m, G.mx, 1, t, { sil: '#14020a', rot: G.cw < 0 ? -.1 : 0 });
      const k = 1 - (G.cut - .1) / .5, w = 26 * (1 - k) + 2; c.save(); c.translate((G.ex + G.mx) / 2 - 40, G.cy); c.rotate(-.2 * G.cw); c.shadowColor = '#ffe39a'; c.shadowBlur = 30; P(c, `M-760 0Q0 ${-w} 760 0Q0 ${w} -760 0Z`, '#fff'); c.restore();
    } else {
      c.drawImage(A.sky, 0, 0, W, H); c.drawImage(A.bamB, Math.sin(t * .6) * 3, 0, W, H); c.drawImage(A.torii, 0, 0, W, H); c.drawImage(A.bamF, Math.sin(t * .8 + 1) * 5, 0, W, H); c.drawImage(A.ground, 0, 0, W, H);
      for (const x of [205, 925]) { c.drawImage(A.lantern, x - 8, 372, 160, 270); const f = .75 + .12 * Math.sin(t * 9 + x) + .08 * Math.sin(t * 23); c.globalCompositeOperation = 'lighter'; c.fillStyle = rg(c, x + 72, 485, 4, 170, `rgba(255,190,80,${.5 * f})`, 'rgba(255,150,40,0)'); c.fillRect(x - 100, 315, 345, 340); c.globalCompositeOperation = 'source-over'; }
      for (let i = 0; i < 4; i++) { const x = (t * (12 + i * 5) + i * 420) % 1900 - 300; c.save(); c.translate(x, 590 + i * 16); c.scale(1.5, .2); c.fillStyle = rg(c, 0, 0, 10, 260, 'rgba(190,245,215,.17)', 'rgba(190,245,215,0)'); c.fillRect(-260, -260, 520, 520); c.restore(); }
      const e = G.state === 'idle' ? null : G.al > 0 ? fighter(c, G.en, G.e, G.ex, -1, t + 1.3, { run: G.run, al: G.al, rot: G.rot }) : null; if (G.mal > 0) fighter(c, 'ronin', G.m, G.mx, 1, t, { al: G.mal, rot: G.mrot });
      if (G.ph === 'flash' && G.state === 'play') signal(c, mp ? null : e, t);
      if (e && G.hpm > 1 && G.state === 'play' && !mp && G.ph !== 'walk') for (let i = 0; i < 3; i++) { const x = G.ex - 34 + i * 34, y = GY - (G.en === 'oni' ? 408 : 402); c.save(); c.translate(x, y); c.rotate(.785); c.fillStyle = i < G.hp ? '#e23a45' : 'rgba(4,24,16,.75)'; c.strokeStyle = '#ffe3a6'; c.lineWidth = 2.4; c.beginPath(); c.rect(-8.5, -8.5, 17, 17); c.fill(); c.stroke(); c.restore(); }
      c.drawImage(A.branch, -10, -14, 460, 180); c.save(); c.translate(W + 10, -20); c.scale(-.8, .8); c.drawImage(A.branch, 0, 0, 460, 180); c.restore(); c.drawImage(A.vig, 0, 0, W, H);
    }
    for (const p of pet) petal(c, p.x, p.y, p.a, 6 * p.z, .92);
    for (const p of parts) { const a = 1 - p.t / p.l; if (p.k === 's') { if (cut) continue; c.strokeStyle = `rgba(255,${200 + a * 55 | 0},${120 * a | 0},${a})`; c.lineWidth = 3.5 * a + .5; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x - p.vx * .035, p.y - p.vy * .035); c.stroke(); } else petal(c, p.x, p.y, p.a + p.t * 4, 10, a); }
    c.restore(); if (!bare) hud(c);
  }
  function signal(c, e, t) { // the glint on their blade and the arrow with its closing ring
    const k = cl(G.pt * 14, 0, 1);
    if (e) { c.save(); c.globalCompositeOperation = 'lighter'; c.shadowColor = '#ff3b3b'; c.shadowBlur = 24; c.translate(e.x, e.y); for (const [r, l, w] of [[t * 2, 74 * k, 7], [t * 2 + .785, 40 * k, 5]]) { c.save(); c.rotate(r); for (let i = 0; i < 4; i++) { c.rotate(1.5708); P(c, `M0 ${-w}Q${l * .2} ${-w * .3} ${l} 0Q${l * .2} ${w * .3} 0 ${w}Z`, '#fff2cf'); } c.restore(); } c.restore(); }
    c.save(); c.translate(e ? G.mx + 165 : 640, GY - LINE[G.dir] - (e ? 0 : 60)); const z = (e ? 1 : 1.35) * (.7 + .3 * ease(k)); c.scale(z, z); c.fillStyle = rg(c, 0, 0, 6, 52, 'rgba(255,90,80,.97)', 'rgba(180,12,30,.95)'); c.strokeStyle = '#ffe9b0'; c.lineWidth = 4; c.shadowColor = '#ff3030'; c.shadowBlur = 28; c.beginPath(); c.arc(0, 0, 37, 0, TAU); c.fill(); c.shadowBlur = 0; c.stroke();
    c.strokeStyle = '#fff'; c.lineWidth = 6; c.beginPath(); c.arc(0, 0, 46, -1.5708, -1.5708 + TAU * cl(1 - G.pt / G.win, 0, 1)); c.stroke(); c.rotate(ARROW[G.dir]); P(c, 'M-18 0H15M3 -13L17 0L3 13', '', '#fff', 7); c.restore();
  }
  function hud(c) {
    const y0 = L.y0, maxW = L.vw - 60, mp = G.vs === 'mp', txt = (s, x, y, z, f, al) => { c.font = `800 ${z}px Rubik,sans-serif`; const w = c.measureText(s).width; if (w > maxW) { z *= maxW / w; c.font = `800 ${z}px Rubik,sans-serif`; } c.textAlign = al || 'center'; c.lineJoin = 'round'; c.strokeStyle = 'rgba(3,16,10,.88)'; c.lineWidth = z * .17; c.strokeText(s, x, y); c.fillStyle = f; c.fillText(s, x, y); };
    const gold = (a, b) => lg(c, 0, a, 0, b, '#fffbe8', '#f0bf52');
    if (G.state === 'idle') { txt('Last Ronin', 640, y0 + 128, 96, gold(y0 + 50, y0 + 138)); txt('Read the blade. Strike once.', 640, y0 + 174, 26, '#e6fff2'); return; }
    if (mp) { const i = G.host ? 0 : 1; txt(`${G.sc[i]} – ${G.sc[1 - i]}`, 640, y0 + 84, 62, gold(y0 + 34, y0 + 90)); txt('You', 520, y0 + 78, 28, '#8dffd0', 'right'); txt(G.opp, 760, y0 + 78, 28, '#ffb0a8', 'left');
      if (['cut', 'back', 'draw'].includes(G.ph) && G.my !== null && G.their !== null) { txt(fmtMs(G.my), 430, 330, 34, G.my < EARLY ? '#eafff5' : '#ffb0a8'); txt(fmtMs(G.their), 850, 330, 34, G.their < EARLY ? '#eafff5' : '#ffb0a8'); } if (G.ph === 'wait' && G.pt > 1.2) txt('Waiting for ' + G.opp, 640, y0 + 130, 26, '#fff'); }
    else { txt(PAY[G.k].toFixed(2) + '×', 640, y0 + 88, 64, gold(y0 + 36, y0 + 92)); const b0 = G.k >= 10 && G.k < 20 || G.k === 20 ? 10 : 0; for (let i = 0; i < 10; i++) { const on = i < G.k - b0, b = i === 9, z = b ? 11 : 7.5; c.save(); c.translate(640 + (i - 4.5) * 34, y0 + 118); c.rotate(.785); c.fillStyle = on ? '#ffd977' : b ? '#c22c38' : 'rgba(4,24,16,.8)'; c.strokeStyle = b ? '#ffd3a0' : 'rgba(255,233,170,.7)'; c.lineWidth = 2; c.beginPath(); c.rect(-z, -z, z * 2, z * 2); c.fill(); c.stroke(); c.restore(); }
      if (canCash()) { const z = Math.max(19, 15 * (devicePixelRatio || 1) / L.s); txt(`Space cashes out ${D().fmt(Math.floor(G.bet * PAY[G.k] * 100) / 100)}`, 640, H - 26, z, '#fff3cc'); } }
    if (G.end && G.state === 'done') { c.fillStyle = 'rgba(2,16,11,.62)'; c.fillRect(-600, 250, W + 1200, 150); txt(G.end.t1, 640, 322, 62, G.end.r > 0 ? gold(270, 330) : '#ff9a90'); txt(G.end.t2, 640, 368, 27, '#fff'); if (isFull() && !mpOn()) txt('Click to play again', 640, 440, 24, '#d8efe3'); }
    else if (G.msgT > 0) { c.globalAlpha = Math.min(1, G.msgT * 4); txt(G.msg, 640, y0 + (mp ? 172 : 188), G.msgK === 'boss' ? 46 : 38, G.msgK === 'l' ? '#ff9a90' : G.msgK === 'w' ? '#a6ffd6' : G.msgK === 'boss' ? '#ffd3a0' : '#fff'); c.globalAlpha = 1; }
  }

  /* ---------- panel ---------- */
  function forfeit() { if (G.state === 'play' && G.vs === 'mp' && D().MP.on && D().MP.st === 'play') D().mpResult(-1, 'quit'); }
  function ui() {
    const d = D(); if (!d) return; const mp = mpOn(), play = G.state === 'play', vm = G.vs === 'mp' && G.state !== 'idle', i = G.host ? 0 : 1, f = v => d.fmt(Math.floor(v * 100) / 100);
    $('rnA').textContent = vm ? G.sc[i] : G.k; $('rnAl').textContent = vm ? 'Your rounds' : 'Kills'; $('rnB').textContent = vm ? G.sc[1 - i] : G.best; $('rnBl').textContent = vm ? 'Their rounds' : 'Your best run';
    const from = cl(G.k - 1, 0, LAST - 4); $('rnPay').innerHTML = [1, 2, 3, 4].map(n => { const k = from + n; return `<li class="${G.k === k ? 'on' : G.k > k ? 'got' : ''}${boss(k - 1) ? ' bs' : ''}"><small>${k === 10 ? 'Oni' : k === 20 ? 'Shogun' : 'Kill ' + k}</small><b>${PAY[k].toFixed(2)}×</b></li>`; }).join('');
    $('rnQuit').hidden = !(vm && play); if (d.view !== 'ronin') return; const g = $('go'); g.className = 'go'; g.disabled = mp || play && !canCash() && G.k < 1; g.textContent = mp ? (d.MP.st === 'join' ? 'Connecting…' : d.MP.st === 'done' ? 'Duel over' : 'Duel vs ' + d.MP.oppName) : play ? (G.k ? `Cash out ${f(G.bet * PAY[G.k])}` : 'Block the first strike') : G.state === 'done' ? 'Fight again' : 'Draw your sword';
  }
  $('rnQuit').addEventListener('click', forfeit);

  /* ---------- input ---------- */
  let on = false; const KEY = { ArrowUp: 'high', w: 'high', W: 'high', ArrowRight: 'mid', ArrowLeft: 'mid', a: 'mid', A: 'mid', d: 'mid', D: 'mid', ArrowDown: 'low', s: 'low', S: 'low' };
  addEventListener('keydown', e => { if (!on || e.ctrlKey || e.metaKey || e.altKey) return; const t = document.activeElement; if (t && /INPUT|SELECT|TEXTAREA/.test(t.tagName) || G.state !== 'play') return; if (KEY[e.key]) { e.preventDefault(); if (!e.repeat) block(KEY[e.key]); } else if (e.key === ' ') { e.preventDefault(); e.stopImmediatePropagation(); if (!e.repeat) cash(); } }, true); // first in line, so the site's own Space key can't place a new bet right after a cash out
  cv.addEventListener('pointerdown', e => { if (G.state !== 'play') { if (isFull() && !mpOn()) go(); return; } if (e.pointerType === 'mouse') return; const r = cv.getBoundingClientRect(), k = (e.clientY - r.top) / r.height; block(k < .45 ? 'high' : k < .7 ? 'mid' : 'low'); });
  // hiding the page would freeze the ring and give free time to think, so it counts as a miss
  addEventListener('visibilitychange', () => { if (document.hidden) { if (G.state === 'play' && G.ph === 'flash') G.vs === 'mp' ? answer(SLOW) : lose('You looked away'); } else kick(); });

  /* ---------- screen size: drag the corner grip, or go full screen ---------- */
  const SZ = { w: 0, h: 0 }, box = $('rnWrap'); try { const z = JSON.parse(localStorage.getItem('dfc-ronin-size') || 'null'); if (z && z.w > 0 && z.h > 0) Object.assign(SZ, z); } catch (_) {}
  const isFull = () => box.classList.contains('gfull') || (document.fullscreenElement || document.webkitFullscreenElement) === box;
  function applySize(v) {
    const board = $('board'), hero = box.closest('.hero'); if (!board || !hero) return;
    if (!v || !SZ.w) { cv.style.height = cv.style.aspectRatio = cv.style.maxHeight = ''; if (board.dataset.sz === 'rn') { board.style.width = ''; hero.classList.remove('gwide'); delete board.dataset.sz; } return; }
    board.dataset.sz = 'rn'; hero.classList.remove('gwide'); const cs = getComputedStyle(hero), lim = cs.gridTemplateColumns.split(' ').length > 1 ? (hero.clientWidth - (parseFloat(cs.columnGap) || 0)) * 1.65 / 2.65 : hero.clientWidth, wide = SZ.w > lim + 4; hero.classList.toggle('gwide', wide);
    board.style.width = Math.max(Math.min(360, hero.clientWidth), Math.min(SZ.w, wide ? hero.clientWidth : lim)) + 'px'; cv.style.height = Math.max(260, Math.min(SZ.h, innerHeight * .92)) + 'px'; cv.style.aspectRatio = 'auto'; cv.style.maxHeight = 'none';
  }
  (() => {
    const g = $('rnGrip'), save = () => { try { localStorage.setItem('dfc-ronin-size', JSON.stringify(SZ)); } catch (_) {} }; let st = null;
    g.addEventListener('pointerdown', e => { e.preventDefault(); st = { x: e.clientX, y: e.clientY, w: $('board').offsetWidth, h: cv.offsetHeight }; try { g.setPointerCapture(e.pointerId); } catch (_) {} });
    g.addEventListener('pointermove', e => { if (!st) return; SZ.w = st.w + e.clientX - st.x; SZ.h = st.h + e.clientY - st.y; applySize(true); });
    for (const t of ['pointerup', 'pointercancel']) g.addEventListener(t, () => { if (st) { st = null; save(); } });
    g.addEventListener('dblclick', () => { SZ.w = SZ.h = 0; try { localStorage.removeItem('dfc-ronin-size'); } catch (_) {} applySize(true); });
    g.addEventListener('keydown', e => { const d = { ArrowRight: [40, 0], ArrowLeft: [-40, 0], ArrowDown: [0, 30], ArrowUp: [0, -30] }[e.key]; if (!d || G.state === 'play') return; e.preventDefault(); e.stopPropagation(); SZ.w = (SZ.w || $('board').offsetWidth) + d[0]; SZ.h = (SZ.h || cv.offsetHeight) + d[1]; applySize(true); save(); });
  })();
  $('rnFull').addEventListener('click', e => {
    e.stopPropagation(); $('rnFull').blur(); const fe = document.fullscreenElement || document.webkitFullscreenElement; if (fe || box.classList.contains('gfull')) { if (fe) (document.exitFullscreen || document.webkitExitFullscreen).call(document); box.classList.remove('gfull'); return; }
    const q = box.requestFullscreen || box.webkitRequestFullscreen; if (q) Promise.resolve(q.call(box)).catch(() => box.classList.add('gfull')); else box.classList.add('gfull');
  });
  addEventListener('resize', () => { if (on && SZ.w) applySize(true); });

  /* ---------- loop ---------- */
  let raf = 0, last = 0;
  function frame(tm) { raf = 0; const dt = Math.min(.05, Math.max(0, (tm - (last || tm)) / 1000)); last = tm; const c0 = canCash(); step(dt); if (canCash() !== c0) ui(); if (on && size()) draw(); if (on || G.state === 'play') raf = requestAnimationFrame(frame); }
  function kick() { if (!raf) { last = 0; raf = requestAnimationFrame(frame); } }
  function show(v) { on = v; applySize(v); if (v) { ui(); kick(); } else box.classList.remove('gfull'); }
  window.RN = { show, go, ui, mpBegin, mpTick, mpEnd, mpAbort, get busy() { return G.state === 'play'; }, _G: G, _block: block, _step: step, _draw: b => size() && draw(b), _PAY: PAY, _next: next };
})();
