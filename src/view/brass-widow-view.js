// Draws V10's original sprites and effects into a reusable 1:1 transparent pixel buffer.
let brassWidowSheet,brassWidowCore,brassWidowGear,brassWidowBuffer;
const WIDOW_HIT_TINTS = Object.freeze({ hurt: [255,110,110], block: [170,210,255], weak: [255,195,95], transition: [255,160,60] });
let brassWidowTinted = {};
let brassWidowStartupSheets=[],brassWidowStartupGears=[];
function widowTintImage(source, tint) {
 const canvas=document.createElement("canvas");
 canvas.width=source.width;canvas.height=source.height;
 const ctx=canvas.getContext("2d");
 ctx.drawImage(source,0,0);
 const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
 for(let i=0;i<pixels.data.length;i+=4){
   for(let channel=0;channel<3;channel++)pixels.data[i+channel]*=tint[channel]/255;
 }
 ctx.putImageData(pixels,0,0);
 return canvas;
}
async function loadBrassWidowArt(){
 brassWidowSheet=(await loadImageFile("assets/enemy/brass-widow.png")).canvas;
 brassWidowCore=(await loadImageFile("assets/enemy/brass-widow-core.png")).canvas;
 brassWidowGear=(await loadImageFile("assets/enemy/brass-widow-gear.png")).canvas;
 // Quantized brightness for a genuinely unpowered-looking chassis, without changing its art.
 brassWidowStartupSheets=Array.from({length:9},(_,i)=>{
   const t=i/8;
   return widowTintImage(brassWidowSheet,[Math.round(92+163*t),Math.round(101+154*t),Math.round(112+143*t)]);
 });
 brassWidowStartupGears=Array.from({length:9},(_,i)=>{
   const t=i/8;
   return widowTintImage(brassWidowGear,[Math.round(92+163*t),Math.round(101+154*t),Math.round(112+143*t)]);
 });
 for(const [kind,tint] of Object.entries(WIDOW_HIT_TINTS)){
   brassWidowTinted[kind]={sheet:widowTintImage(brassWidowSheet,tint),core:widowTintImage(brassWidowCore,tint),gear:widowTintImage(brassWidowGear,tint)};
 }
}
function paintBrassWidow(c,rig){
 const {META,ORIGIN,TAU,clamp,mix,dist,pt,world,body,legs,ai,particles,steam,simClock,pressureClock,headBob,headTurn,PIPE_PIVOT,PRESSURE_PERIOD,PRESSURE_START,PRESSURE_TRAVEL,FIRE_RAYS,FIRE_HALF_WIDTH,firePressure,fireWaveOpacity,fireWaveSpoke,startupProgress,startupIgnition,startupHeadLift,fireTrail,TRAIL_LIFE,TRAIL_RADIUS,overheated,phase,bodyVisual,chimneyBase,chimneyMouth,chargeDirection,chargeAnticipation,vulnerable,visualLeg,grapplePose}=rig.viewState();
 const awakeSheet=ai.state==='startup'?(brassWidowStartupSheets[Math.round(startupIgnition()*8)]||brassWidowSheet):brassWidowSheet;
 let sprite=awakeSheet,openCoreArt=brassWidowCore;
 const allHurt=ai.allFlash>0,transition=ai.armorBreakFlash>.85&&Math.floor(simClock*18)%2===0;
 const bodyTint=allHurt||ai.coreFlash>0?'hurt':transition?'transition':ai.coreBlockFlash>0?'block':null;
 const headTint=allHurt||ai.headFlash>0?'hurt':transition?'transition':ai.headBlockFlash>0?'block':null;
 const legTint=l=>allHurt||l.hurtFlash>0?'hurt':transition?'transition':l===ai.leg&&vulnerable()==='leg'?'weak':null;
 const setTint=kind=>{
   sprite=brassWidowTinted[kind]?.sheet||awakeSheet;
   openCoreArt=brassWidowTinted[kind]?.core||brassWidowCore;
 };
 // Apply the same tint to the procedural flames, not to their independent sparks.
 const fireColor=hex=>{
   if(!bodyTint)return hex;
   const n=parseInt(hex.slice(1),16),rgb=[n>>16&255,n>>8&255,n&255];
   return 'rgb('+rgb.map((v,i)=>Math.round(v*WIDOW_HIT_TINTS[bodyTint][i]/255)).join(',')+')';
 };
function drawBody(c){const v=bodyVisual();c.save();c.translate(Math.round(body.x+v.x),Math.round(body.y+v.y));c.rotate(body.a);drawPart(c,'body',-ORIGIN.x,-ORIGIN.y);c.restore();}
function drawOpenCore(c){if(phase()!==3&&!ai.won)return;const v=bodyVisual(),ang=body.a,center=world(pt(0,-1),{x:Math.round(body.x+v.x),y:Math.round(body.y+v.y),a:ang});const pulse=.04*Math.sin(simClock*7)+.02*Math.sin(simClock*15+.6),breath=.04*Math.sin(simClock*3.4),w=31*(1+pulse),h=30*(1+pulse+breath*.35);c.save();c.translate(Math.round(center.x),Math.round(center.y));c.rotate(ang);c.drawImage(openCoreArt,-w/2,-h/2,w,h);c.save();c.beginPath();c.ellipse(0,2,8.5,7.2,0,0,TAU);c.clip();const sway=Math.sin(simClock*5.2)*1.2;for(let i=0;i<5;i++){const lane=-6+i*3;const f1=Math.max(0,Math.sin(simClock*(8.5+i*.9)+i*1.3));const f2=Math.max(0,Math.sin(simClock*(13.5+i*.7)+i*.8));const base=8+i%2;const red=base+f1*7+f2*3;const orange=Math.max(3,red-3.5);const yellow=Math.max(2,orange-3);c.fillStyle=fireColor('#cf2f00');c.fillRect(Math.round(lane+sway*.15),Math.round(9-red),2,Math.round(red));c.fillStyle=fireColor('#ff7a00');c.fillRect(Math.round(lane+.5+sway*.35),Math.round(9-orange),2,Math.round(orange));c.fillStyle=fireColor('#ffb84a');c.fillRect(Math.round(lane+1+sway*.6),Math.round(9-yellow),1,Math.round(yellow));}for(let i=0;i<3;i++){const flick=(simClock*10+i*.9)%1;c.fillStyle=fireColor(i%2?'#fff1a4':'#ffd76b');c.fillRect(Math.round(-2+i*2+Math.sin(simClock*12+i)*1.5),Math.round(3-flick*8),1+((i+Math.floor(simClock*14))%2),2+Math.round((1-flick)*3));}c.restore();c.restore();}
function drawHead(c){const f=META.frames.head; // A small vertical nod, in screen space, at its rotating attachment point.
 c.save();const v=bodyVisual();c.translate(Math.round(body.x+v.x),Math.round(body.y+v.y)+headBob);c.rotate(body.a+headTurn);drawPart(c,'head',f.restOffsetOnBody[0]-ORIGIN.x,f.restOffsetOnBody[1]-ORIGIN.y-11*(1-startupHeadLift()));c.restore();}

// Decorative spinning gear on the mirrored chimney mounting point.
function drawGear(c){
 const f=META.frames.chimney,v=bodyVisual();
 const local=pt(-(f.restOffsetOnBody[0]-ORIGIN.x+PIPE_PIVOT.x),f.restOffsetOnBody[1]-ORIGIN.y+PIPE_PIVOT.y);
 const mount=world(local,{...body,x:Math.round(body.x+v.x),y:Math.round(body.y+v.y),a:body.a});
 const art=brassWidowTinted[bodyTint]?.gear||
   (ai.state==='startup'?brassWidowStartupGears[Math.round(startupIgnition()*8)]:brassWidowGear)||brassWidowGear;
 if(!art)return;
 c.save();c.imageSmoothingEnabled=false;
 // Like the chimney, the accessory stays upright as its attachment orbits
 // the rotating chassis. Only the cog turns around its own axle.
 c.translate(Math.round(mount.x)+.5,Math.round(mount.y)-5+.5);
 c.rotate((simClock*.70)%TAU);
 c.drawImage(art,-art.width/2,-art.height/2);
 c.restore();
}
function drawChimney(c){const f=META.frames.chimney,b=chimneyBase(),x=Math.round(b.x-PIPE_PIVOT.x),y=Math.round(b.y-PIPE_PIVOT.y),phase=pressureClock%PRESSURE_PERIOD;
 // Displace individual original pixel rows horizontally as the pressure wave rises.
 // The base orbits with the leg rig; the pipe remains upright in screen space.
 const u=clamp((phase-PRESSURE_START)/PRESSURE_TRAVEL,0,1),active=phase>=PRESSURE_START&&phase<PRESSURE_START+PRESSURE_TRAVEL;
 const wave=9.5-u*10;
 for(let row=0;row<f.h;row++){
  const center=row<5?3:row===5?4:5;
  const swell=active?Math.round((overheated()?2.8:2.2)*Math.exp(-((row-wave)**2)/3.6)*Math.min(1,u*9,(1-u)*9)):0;
  // Stretch around the occupied row's center, not the transparent margins.
  const left=row<5?0:row===5?1:2;
  c.drawImage(sprite,f.x+left,f.y+row,6,1,x+center-3-swell,y+row,6+swell*2,1);
 }
}
function drawSteam(c){for(const p of steam){const age=p.age-p.delay;if(age<0)continue;const t=age/p.life,sz=Math.round(p.size+t*4),x=Math.round(p.x),y=Math.round(p.y);c.globalAlpha=Math.max(0, .77*(1-t)**1.3)*Math.min(1,.35+age*14);c.fillStyle='#b4b4d7';c.fillRect(x-Math.floor(sz/2),y-Math.floor(sz/2)+1,sz,Math.max(1,sz-2));c.fillRect(x-Math.floor(sz/2)+1,y-Math.floor(sz/2),Math.max(1,sz-2),sz);c.fillStyle='#dcdcf0';c.fillRect(x-Math.floor(sz/2)+1,y-Math.floor(sz/2),Math.max(1,sz-2),Math.max(1,Math.floor(sz*.55)));}c.globalAlpha=1;}

// Native-pixel flame tongues cover the same annulus as the damaging wave.
function drawFireWave(c){
 if(ai.state!=='fireBurst'||!ai.fireOrigin)return;
 const origin=ai.fireOrigin,fade=fireWaveOpacity();
 if(fade<=0)return;
 c.save();
 c.beginPath();c.arc(origin.x,origin.y,ai.fireMax,0,TAU);c.clip();
 c.globalAlpha*=fade*fade;
 // Late in the wave, individual flame tongues collapse into small embers.
 // Reducing their density avoids overlapping translucent pixels looking opaque.
 const stride=fade>.65?1:fade>.25?2:4;
 for(let i=0;i<FIRE_RAYS;i+=stride){
   const p=fireWaveSpoke(i);
   if(!p)continue;
   const {ux,uy,rr}=p,x=Math.round(p.x),y=Math.round(p.y);
   const pulse=.5+.5*Math.sin(simClock*38+i*2.39);
   const scale=.25+.75*fade,size=Math.max(1,Math.round((4+pulse*4)*scale));
   const tail=Math.min(rr,Math.round((6+pulse*4)*scale)),w=Math.max(1,Math.round(7*scale));
   const base=Math.max(1,Math.round(5*scale));
   c.fillStyle='#a32c0c';c.fillRect(x-Math.round(ux*tail)-Math.floor(base/2),y-Math.round(uy*tail)-Math.floor(base/2),base,base);
   c.fillStyle='#f55a13';c.fillRect(x-Math.floor(w/2),y-Math.floor(w/2),w,Math.max(1,w-1));
   const hot=Math.max(1,Math.round(4*scale));
   c.fillStyle='#ffad32';c.fillRect(x-Math.floor(hot/2),y-size,hot,size+1);
   if(fade>.35){c.fillStyle='#ffe68b';c.fillRect(x-1,y-Math.round(size*.65),Math.max(1,Math.round(2*scale)),Math.max(1,Math.round(4*scale)));}
   if(fade>.7&&i%3===0){c.fillStyle='#fff4c5';c.fillRect(x+Math.round(ux*3),y-size-2,1,2);}
 }
 c.restore();
}
function drawFirePressure(c){
 if(!['fireWindup','fireRepeat'].includes(ai.state))return;
 const t=firePressure(),v=bodyVisual(),x=body.x+v.x,y=body.y+v.y;
 c.save();
 for(let i=0;i<10;i++){
   const a=i*TAU/10+simClock*3,rr=14+Math.sin(simClock*11+i)*4*(1-t);
   c.globalAlpha=t*(.5+.5*Math.sin(simClock*19+i)**2);
   c.fillStyle=i%2?'#ff8026':'#ffe68b';
   c.fillRect(Math.round(x+Math.cos(a)*rr),Math.round(y+Math.sin(a)*rr),2,2);
 }
 c.restore();
}
function drawMechanicalFx(c,poses){c.save();const v=vulnerable();for(const {l,h,k,f} of poses){if(l===ai.leg&&v==='leg'){// Illuminate only the actual metal segments, and make the stressed bearing spit sparks.
 // Continuous gold rails and joint lights make the extended arm readable in darkness.
 c.save();c.globalAlpha=.30+.22*(.5+.5*Math.sin(simClock*(ai.state==='stuck'?18:10)));
 c.strokeStyle='#ffac36';c.lineWidth=6;c.lineCap='round';c.beginPath();c.moveTo(h.x,h.y);c.lineTo(k.x,k.y);c.lineTo(f.x,f.y);c.stroke();c.restore();
 for(const q of [h,k,f]){c.fillStyle='#9c4a0e';c.fillRect(Math.round(q.x)-3,Math.round(q.y)-3,6,6);c.fillStyle='#ffb83f';c.fillRect(Math.round(q.x)-2,Math.round(q.y)-2,4,4);c.fillStyle='#fff0a0';c.fillRect(Math.round(q.x)-1,Math.round(q.y)-1,2,2);}
 const flash=l.flash>0,bright=flash||Math.floor(simClock*12)%2===0;c.fillStyle=bright?'#fff096':'#ff8c28';for(let i=0;i<3;i++){const t=.22+i*.27;c.fillRect(Math.round(mix(k.x,f.x,t)),Math.round(mix(k.y,f.y,t)),2,2);}c.fillStyle='#ffbe50';c.fillRect(Math.round(k.x)-1,Math.round(k.y)-1,2,2);if(ai.state==='stuck'||ai.state==='warning'){const t=(simClock*3.7)%1;c.fillStyle='#fff096';c.fillRect(Math.round(f.x+Math.sin(t*TAU)*5*t),Math.round(f.y-5*t),2,2);c.fillStyle='#ff8c28';c.fillRect(Math.round(h.x+Math.cos(t*TAU)*5*t),Math.round(h.y-6*t),1,2);}}
 if(l.row===2&&l.hp<l.maxHp&&l.hp>0){c.fillStyle='#f83800';c.fillRect(Math.round(h.x),Math.round(h.y),2,2);}}
 // Hot, physical exhaust flashes while charging or pulling the taut cable.
 if(['chargeWindup','warning','fireWindup','fireRepeat'].includes(ai.state)){const m=chimneyMouth(),t=(simClock*9)%1;c.fillStyle='#ffbe50';c.fillRect(Math.round(m.x)-1,Math.round(m.y)-2-Math.round(t*5),3,3);c.fillStyle='#dcdcf0';c.fillRect(Math.round(m.x+t*3)-2,Math.round(m.y-5-t*6),4,3);}
 if(ai.state==='chargeWindup'&&ai.time>.25){const u=chargeDirection(),v=bodyVisual(),m=chimneyMouth(),strength=chargeAnticipation();for(let i=0;i<5;i++){const t=(simClock*6+i*.21)%1;c.globalAlpha=(1-t)*strength;c.fillStyle=i%2?'#b4b4d7':'#e6e6e6';let x=m.x-u.x*t*9+Math.sin(i*3)*2,y=m.y-3-t*14-u.y*t*4;c.fillRect(Math.round(x),Math.round(y),2+Math.round(t*3),2+Math.round(t*2));}c.globalAlpha=1;}
 if(phase()===3){const p=world(pt(0,3),{...body,a:body.a}),b=bodyVisual();for(let i=0;i<4;i++){let t=(simClock*2.7+i*.23)%1;c.fillStyle=i%2?'#fff096':'#ff8c28';c.fillRect(Math.round(p.x+b.x+Math.sin(i*7+t*4)*5*t),Math.round(p.y+b.y-9*t),1,2);}}
 c.restore();}
function drawPart(c,name,x,y,w,h){const f=META.frames[name];c.drawImage(sprite,f.x,f.y,f.w,f.h,x,y,w??f.w,h??f.h);}
function segment(c,name,a,b,tile=false){const f=META.frames[name],len=dist(a,b);if(len<.01)return;c.save();c.translate(a.x,a.y);c.rotate(Math.atan2(b.y-a.y,b.x-a.x)-Math.PI/2);if(tile){for(let off=0;off<len;off+=f.h){let h=Math.min(f.h,len-off);c.drawImage(sprite,f.x,f.y,f.w,Math.max(1,Math.ceil(h)), -f.w/2,off,f.w,h)}}else drawPart(c,name,-f.w/2,0,f.w,len);c.restore()}

 // The dash trail is drawn below the boss, with independent simulation-owned lifetimes.
 for(const p of fireTrail){
   const t=clamp(p.age/TRAIL_LIFE,0,1),r=TRAIL_RADIUS*(1-.5*t);
   const flick=.5+.5*Math.sin(simClock*19+p.x*.73+p.y*.31);
   const x=Math.round(p.x),y=Math.round(p.y),w=Math.max(1,Math.round(r));
   c.save();c.globalAlpha=(1-t)*.88;
   c.fillStyle='#77230f';c.fillRect(x-w,y-Math.round(w*.5),2*w,Math.max(2,Math.round(w)));
   c.fillStyle='#d94b12';c.fillRect(x-Math.round(w*.65),y-Math.round(w*.7),Math.max(2,Math.round(w*1.3)),Math.max(2,Math.round(w*.9)));
   c.fillStyle='#ff9e29';c.fillRect(x-2,y-Math.round(w*(.6+.55*flick)),4,Math.max(2,Math.round(w*(.8+.55*flick))));
   c.fillStyle='#ffe68b';c.fillRect(x-1,y-Math.round(w*.55),2,Math.max(1,Math.round(w*.5)));
   if(t<.7&&flick>.6){c.fillStyle='#ffbe50';c.fillRect(x+Math.round(w*.35),y-Math.round(w*1.25),2,2);}
   c.restore();
 }
 drawFireWave(c);
 const air=0;c.save();c.fillStyle='#15141a88';c.beginPath();c.ellipse(body.x,body.y+4,22,17,0,0,TAU);c.fill();c.restore();
 const poses=legs.filter(l=>!l.broken).map(l=>({l,...visualLeg(l)}));
 // Legs behind the fixed body, hip sprites over the edge of the body.
 for(const {l,h,k,f} of poses){setTint(legTint(l));const lift=l===ai.leg?0:l.lift;const lifted=pt(f.x,f.y-lift), knee=pt(k.x,k.y-lift*.65);if(air<.05){c.fillStyle='#14121975';c.fillRect(Math.round(f.x)-2,Math.round(f.y)+1,4,2);}segment(c,'upperLeg',h,knee);segment(c,'lowerLegGrapple',knee,lifted,true);drawPart(c,'kneeJoint',Math.round(knee.x)-2,Math.round(knee.y)-2);c.save();c.translate(Math.round(lifted.x),Math.round(lifted.y));c.rotate(Math.atan2(lifted.y-knee.y,lifted.x-knee.x)-Math.PI/2);drawPart(c,'claw',-4,-3);c.restore();}
 if(ai.state==='startup'&&startupHeadLift()<.75){setTint(headTint);drawHead(c);}
 setTint(bodyTint);
 drawBody(c);
 drawOpenCore(c);
 for(const {l,h} of poses){setTint(legTint(l));const name=['hipRear','hipMiddle','hipFront'][l.row],f=META.frames[name];c.save();c.translate(Math.round(h.x),Math.round(h.y));c.rotate(body.a);drawPart(c,name,-f.w/2,-f.h/2);c.restore();}
 setTint(headTint);
 if(ai.state!=='startup'||startupHeadLift()>=.75)drawHead(c);
 setTint(bodyTint);
 drawGear(c);drawChimney(c);setTint(null);drawSteam(c);drawMechanicalFx(c,poses);drawFirePressure(c);
 if(ai.state==='startup'){
   const t=startupProgress(),v=bodyVisual();
   // Little ignition sparks appear before the pressure release.
   c.save();c.globalAlpha=clamp((t-.38)*3,0,1)*(1-t);
   for(let i=0;i<6;i++){
     const a=i*TAU/6+simClock*2.7;
     c.fillStyle=i%2?'#ff9a40':'#fff096';
     c.fillRect(Math.round(body.x+v.x+Math.cos(a)*13),Math.round(body.y+v.y+Math.sin(a)*11),2,2);
   }
   c.restore();
 }
 // V10 combat particles: same 2x2 dots, colors, lifetimes and opacity.
 c.save();for(const p of particles){c.globalAlpha=1-p.age/p.life;c.fillStyle=p.color;c.fillRect(Math.round(p.x),Math.round(p.y),2,2);}c.restore();
}
function drawBrassWidow(enemy,alpha=255){
 if(!brassWidowSheet||!brassWidowCore)return;
 const state=enemy.rig.viewState(),{body,ai,steam,particles,fireTrail,ox,oy}=state;
 // A single reusable buffer; include every long cable and detached effect, even off the body.
 const points=[body,...steam,...particles,...fireTrail];if(ai.tip)points.push(ai.tip);if(ai.anchor)points.push(ai.anchor);
 if(ai.state==="fireBurst"&&ai.fireOrigin){const {x,y}=ai.fireOrigin,r=ai.fireRadius+14;points.push({x:x-r,y:y-r},{x:x+r,y:y+r});}
 const left=Math.floor(Math.min(...points.map(p=>p.x))-72),top=Math.floor(Math.min(...points.map(p=>p.y))-72);
 const right=Math.ceil(Math.max(...points.map(p=>p.x))+72),bottom=Math.ceil(Math.max(...points.map(p=>p.y))+72);
 const w=right-left,h=bottom-top;
 if(!brassWidowBuffer)brassWidowBuffer=document.createElement("canvas");
 if(brassWidowBuffer.width<w)brassWidowBuffer.width=Math.ceil(w/32)*32;
 if(brassWidowBuffer.height<h)brassWidowBuffer.height=Math.ceil(h/32)*32;
 const ctx=brassWidowBuffer.getContext("2d");
 ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,brassWidowBuffer.width,brassWidowBuffer.height);
 ctx.save();ctx.imageSmoothingEnabled=false;ctx.translate(-left,-top);paintBrassWidow(ctx,enemy.rig);ctx.restore();
 const dst=drawingContext;dst.save();dst.imageSmoothingEnabled=false;dst.globalAlpha*=alpha/255;
 dst.drawImage(brassWidowBuffer,0,0,w,h,Math.round(ox+left),Math.round(oy+top),w,h);dst.restore();
}
