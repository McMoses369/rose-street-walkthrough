/* Retro PC screensavers - original code (MIT). Starfield, Mystify-style lines, 3D Pipes-style. */
(function(){
var NAMES={stars:'Starfield',mystify:'Mystify Lines',pipes:'3D Pipes'};
var cv,cx,W,H,raf=0,cur=null,state=null,startedAt=0,lastMove=null;
function R(a,b){return a+Math.random()*(b-a)}
function RI(a,b){return Math.floor(R(a,b+1))}

/* ---------- 1. Starfield ---------- */
function Stars(){var n=Math.min(500,Math.round(W*H/2500)),s=[];function mk(z){return{x:R(-1,1),y:R(-1,1),z:z===undefined?R(.05,1):z,px:null,py:null}}for(var i=0;i<n;i++)s.push(mk());
 return{frame:function(dt){cx.fillStyle='rgba(0,0,8,.35)';cx.fillRect(0,0,W,H);var f=Math.min(W,H)*.9,sp=dt*.00045*(1+Math.sin(performance.now()/6000)*.4);
  for(var i=0;i<s.length;i++){var p=s[i];p.z-=sp;if(p.z<=.02){s[i]=p=mk(1)}var sx=W/2+p.x/p.z*f*.5,sy=H/2+p.y/p.z*f*.5;
   if(sx<0||sx>W||sy<0||sy>H){s[i]=mk(1);continue}var b=Math.min(1,(1-p.z)*1.4+.15),r=Math.max(.6,(1-p.z)*2.6);
   cx.strokeStyle='rgba('+(190+60*b|0)+','+(200+55*b|0)+',255,'+b+')';cx.lineWidth=r;if(p.px!==null){cx.beginPath();cx.moveTo(p.px,p.py);cx.lineTo(sx,sy);cx.stroke()}p.px=sx;p.py=sy}}}}

/* ---------- 2. Mystify-style bouncing polygons ---------- */
function Mystify(){var polys=[],TR=14;function mkp(h){var v=[];for(var i=0;i<4;i++)v.push({x:R(0,W),y:R(0,H),dx:R(1.5,3.6)*(Math.random()<.5?-1:1),dy:R(1.5,3.6)*(Math.random()<.5?-1:1)});return{v:v,hist:[],hue:h,hd:R(.15,.4)}}
 polys.push(mkp(R(0,360)),mkp(R(0,360)));var tick=0,sc=Math.max(.6,Math.min(W,H)/600);
 return{frame:function(dt){cx.fillStyle='#000';cx.fillRect(0,0,W,H);tick++;polys.forEach(function(p){p.hue=(p.hue+p.hd)%360;
  if(tick%2===0){p.v.forEach(function(q){q.x+=q.dx*sc*2;q.y+=q.dy*sc*2;if(q.x<0){q.x=0;q.dx=Math.abs(q.dx)}if(q.x>W){q.x=W;q.dx=-Math.abs(q.dx)}if(q.y<0){q.y=0;q.dy=Math.abs(q.dy)}if(q.y>H){q.y=H;q.dy=-Math.abs(q.dy)}});
   p.hist.unshift(p.v.map(function(q){return[q.x,q.y]}));if(p.hist.length>TR)p.hist.pop()}
  cx.lineWidth=2;cx.lineJoin='round';p.hist.forEach(function(h,i){var a=1-i/TR;cx.strokeStyle='hsla('+((p.hue+i*4)%360)+',100%,'+(55+15*a)+'%,'+(a*.9)+')';cx.beginPath();cx.moveTo(h[0][0],h[0][1]);for(var k=1;k<4;k++)cx.lineTo(h[k][0],h[k][1]);cx.closePath();cx.stroke()})})}}}

/* ---------- 3. 3D Pipes (canvas, perspective, depth-sorted) ---------- */
function Pipes(){
 var cfg,cells,pipes,segs,joints,started,full,pause,yaw=R(0,6.28),clock=0;
 var DIRS=[[1,0,0],[-1,0,0],[0,1,0],[0,-1,0],[0,0,1],[0,0,-1]];
 function newRun(){var n=RI(6,10);cfg={n:n,r:R(.13,.22),turn:R(.22,.5),maxPipes:RI(4,9),sps:R(.08,.16),cam:R(.0012,.0035)*(Math.random()<.5?-1:1),pitch:R(.35,.6),jb:R(1.35,1.6),fill:R(.4,.6),hue0:R(0,360),sat:RI(60,100)};
  cells={};pipes=[];segs=[];joints=[];started=0;full=false;pause=0;spawn()}
 function key(p){return p[0]+','+p[1]+','+p[2]}
 function spawn(){var n=cfg.n,tries=0,p;do{p=[RI(0,n-1),RI(0,n-1),RI(0,n-1)];tries++}while(cells[key(p)]&&tries<60);if(cells[key(p)])return false;
  cells[key(p)]=1;var d=DIRS[RI(0,5)];var hue=(cfg.hue0+started*RI(37,97)+R(0,40))%360;started++;
  var pi={col:hue,pos:p.slice(),dir:d.slice(),t:1,alive:true,from:p.slice(),to:p.slice()};pipes.push(pi);joints.push({p:p.slice(),hue:hue,big:true});return true}
 function stepPipe(pi){ // choose next cell
  var opts=[],d=pi.dir,turn=Math.random()<cfg.turn;var order=DIRS.slice().sort(function(){return Math.random()-.5});
  function ok(dd){var q=[pi.pos[0]+dd[0],pi.pos[1]+dd[1],pi.pos[2]+dd[2]];return q.every(function(v){return v>=0&&v<cfg.n})&&!cells[key(q)]}
  var chosen=null;if(!turn&&ok(d))chosen=d;else{for(var i=0;i<order.length;i++){var o=order[i];if(o[0]===-d[0]&&o[1]===-d[1]&&o[2]===-d[2])continue;if(ok(o)){chosen=o;break}}}
  if(!chosen){pi.alive=false;joints.push({p:pi.pos.slice(),hue:pi.col,big:true});return}
  if(chosen!==d&&!(chosen[0]===d[0]&&chosen[1]===d[1]&&chosen[2]===d[2]))joints.push({p:pi.pos.slice(),hue:pi.col,big:true});
  pi.from=pi.pos.slice();pi.to=[pi.pos[0]+chosen[0],pi.pos[1]+chosen[1],pi.pos[2]+chosen[2]];pi.dir=chosen.slice();cells[key(pi.to)]=1;pi.t=0;
  segs.push({a:pi.from,b:pi.to,hue:pi.col,pi:pi})}
 function proj(p,f,cd){var c=(cfg.n-1)/2,x=p[0]-c,y=p[1]-c,z=p[2]-c;var cy=Math.cos(yaw),sy=Math.sin(yaw);var x1=x*cy-z*sy,z1=x*sy+z*cy;var cp=Math.cos(cfg.pitch),sp=Math.sin(cfg.pitch);var y2=y*cp-z1*sp,z2=y*sp+z1*cp;var k=f/(cd+z2);return{x:W/2+x1*k,y:H/2+y2*k,z:z2,k:k}}
 function col(h,l,a){return 'hsla('+h+','+cfg.sat+'%,'+l+'%,'+(a===undefined?1:a)+')'}
 newRun();
 return{frame:function(dt){
  clock+=dt;yaw+=cfg.cam*dt;
  if(pause>0){pause-=dt;if(pause<=0)newRun()}
  else{pipes.forEach(function(pi){if(!pi.alive)return;pi.t+=cfg.sps*dt/16*1;if(pi.t>=1){pi.pos=pi.to.slice();pi.t=1;stepPipe(pi)}});
   var alive=pipes.filter(function(p){return p.alive}).length,occ=Object.keys(cells).length,tot=cfg.n*cfg.n*cfg.n;
   if(alive<Math.min(3,cfg.maxPipes)&&started<cfg.maxPipes+30&&occ<tot*cfg.fill)spawn();
   if(occ>=tot*cfg.fill&&alive===0||(alive===0&&started>=cfg.maxPipes+30)||(occ>=tot*(cfg.fill+.1))){if(!full){full=true;pause=2500}}}
  cx.fillStyle='#000';cx.fillRect(0,0,W,H);
  var cd=cfg.n*1.7,f=Math.min(W,H)*cd*.62/ (cfg.n*.62+2) ,items=[];
  f=Math.min(W,H)*.95*cd/ (cfg.n*1.1);
  segs.forEach(function(s){var b=s.b;if(s.pi&&s.pi.alive&&s.pi.to===s.b&&s.pi.t<1){var t=s.pi.t;b=[s.a[0]+(s.b[0]-s.a[0])*t,s.a[1]+(s.b[1]-s.a[1])*t,s.a[2]+(s.b[2]-s.a[2])*t]}
   var A=proj(s.a,f,cd),B=proj(b,f,cd);items.push({z:(A.z+B.z)/2,seg:1,A:A,B:B,h:s.hue})});
  joints.forEach(function(j){var P=proj(j.p,f,cd);items.push({z:P.z,P:P,h:j.hue})});
  pipes.forEach(function(pi){if(pi.alive&&pi.t<1){var t=pi.t,b=[pi.from[0]+(pi.to[0]-pi.from[0])*t,pi.from[1]+(pi.to[1]-pi.from[1])*t,pi.from[2]+(pi.to[2]-pi.from[2])*t];var P=proj(b,f,cd);items.push({z:P.z+.001,P:P,h:pi.col,head:1})}});
  items.sort(function(a,b){return b.z-a.z});cx.lineCap='butt';
  var fade=pause>0?Math.max(0,Math.min(1,pause/900)):1;cx.globalAlpha=fade;
  items.forEach(function(it){
   if(it.seg){var w=cfg.r*2*(it.A.k+it.B.k)/2;cx.lineWidth=w;cx.strokeStyle=col(it.h,22);cx.beginPath();cx.moveTo(it.A.x,it.A.y);cx.lineTo(it.B.x,it.B.y);cx.stroke();
    cx.lineWidth=w*.72;cx.strokeStyle=col(it.h,45);cx.stroke();cx.lineWidth=w*.3;cx.strokeStyle=col(it.h,78);
    var ox=-w*.12,oy=-w*.14;cx.beginPath();cx.moveTo(it.A.x+ox,it.A.y+oy);cx.lineTo(it.B.x+ox,it.B.y+oy);cx.stroke()}
   else{var r=cfg.r*cfg.jb*it.P.k;var g=cx.createRadialGradient(it.P.x-r*.35,it.P.y-r*.4,r*.1,it.P.x,it.P.y,r);g.addColorStop(0,col(it.h,85));g.addColorStop(.4,col(it.h,50));g.addColorStop(1,col(it.h,16));cx.fillStyle=g;cx.beginPath();cx.arc(it.P.x,it.P.y,r,0,6.2832);cx.fill()}});
  cx.globalAlpha=1}}}

var MAKE={stars:Stars,mystify:Mystify,pipes:Pipes};
function size(){var d=Math.min(window.devicePixelRatio||1,2);W=window.innerWidth;H=window.innerHeight;cv.width=W*d;cv.height=H*d;cx.setTransform(d,0,0,d,0,0)}
var prev=0;function loop(t){if(!cur)return;var dt=Math.min(50,t-prev||16);prev=t;state.frame(dt);raf=requestAnimationFrame(loop)}
function start(name){if(cur)return;if(!MAKE[name])name='stars';if(!cv){cv=document.createElement('canvas');cv.id='ss-canvas';cv.style.cssText='position:fixed;inset:0;width:100vw;height:100vh;background:#000;z-index:99999;cursor:none;touch-action:none';cx=cv.getContext('2d');window.addEventListener('resize',function(){if(cur)size()})}
 document.body.appendChild(cv);size();cx.fillStyle='#000';cx.fillRect(0,0,W,H);cur=name;state=MAKE[name]();startedAt=performance.now();lastMove=null;prev=performance.now();raf=requestAnimationFrame(loop);document.documentElement.dataset.ss=name}
function stop(){if(!cur)return;cancelAnimationFrame(raf);cur=null;state=null;if(cv.parentNode)cv.parentNode.removeChild(cv);delete document.documentElement.dataset.ss;resetIdle()}
function exitEvt(e){if(!cur)return;if(performance.now()-startedAt<700)return;if(e.type==='mousemove'||e.type==='pointermove'){if(e.pointerType==='touch')return;if(!lastMove){lastMove=[e.clientX,e.clientY];return}if(Math.abs(e.clientX-lastMove[0])+Math.abs(e.clientY-lastMove[1])<25)return}e.preventDefault&&e.preventDefault();stop()}
['pointerdown','keydown','touchstart','mousemove','wheel','click'].forEach(function(n){window.addEventListener(n,exitEvt,{capture:true,passive:false})});
var idleMs=120000,tmr=0;var qs=new URLSearchParams(location.search).get('idle');if(qs&&+qs>0)idleMs=+qs*1000;
var QS=new URLSearchParams(location.search);var NOIDLE=QS.has('noidle');
function mode(){if(NOIDLE)return'off';var m=localStorage.getItem('rp_ss');return m===null?'stars':m}
function resetIdle(){clearTimeout(tmr);if(cur)return;if(mode()==='off')return;tmr=setTimeout(function(){if(mode()!=='off'&&!document.hidden)start(mode());else resetIdle()},idleMs)}
['pointerdown','pointermove','keydown','touchstart','scroll','wheel'].forEach(function(n){window.addEventListener(n,function(){if(!cur)resetIdle()},{passive:true})});
window.RP_SS={start:start,stop:stop,names:NAMES,get mode(){return mode()},set mode(v){localStorage.setItem('rp_ss',v);resetIdle()},get running(){return cur},resetIdle:resetIdle,idleMs:function(){return idleMs}};
resetIdle();
})();
