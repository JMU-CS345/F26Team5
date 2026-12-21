// V10 procedural animation and state machine. All geometry is room-local.
// No rendering, input or DOM dependencies; each instance owns its own simulation.
const BRASS_WIDOW_META = Object.freeze({"image":"brass_widow_rotating_rig_sheet.png","width":96,"height":48,"frames":{"body":{"x":0,"y":0,"w":48,"h":48,"contentBounds":[7,3,40,35],"sourceOrigin":[5,0]},"head":{"x":48,"y":0,"w":15,"h":15,"cell":{"x":48,"y":0,"w":16,"h":16},"restOffsetOnBody":[16,26]},"chimney":{"x":68,"y":2,"w":8,"h":11,"cell":{"x":64,"y":0,"w":16,"h":16},"restOffsetOnBody":[13,0]},"upperLeg":{"x":53,"y":18,"w":5,"h":12,"cell":{"x":48,"y":16,"w":16,"h":16}},"lowerLegGrapple":{"x":70,"y":20,"w":4,"h":8,"cell":{"x":64,"y":16,"w":16,"h":16}},"claw":{"x":52,"y":36,"w":8,"h":8,"cell":{"x":48,"y":32,"w":16,"h":16}},"kneeJoint":{"x":70,"y":38,"w":4,"h":4,"cell":{"x":64,"y":32,"w":16,"h":16}},"hipRear":{"x":82,"y":2,"w":5,"h":5},"hipMiddle":{"x":82,"y":16,"w":6,"h":6},"hipFront":{"x":82,"y":30,"w":7,"h":7}},"hipCentersOnBody":{"leftRear":[9.5,10.5],"rightRear":[37.5,10.5],"leftMiddle":[7.0,18.0],"rightMiddle":[40.0,18.0],"leftFront":[7.5,26.5],"rightFront":[39.5,26.5]},"notes":"Original body without baked hip joints. Separate rear, middle and front hip sprites. Original orientation and pixel art preserved."});
function createBrassWidowRig(enemy) {
const META=BRASS_WIDOW_META;
const TAU=Math.PI*2, clamp=(n,a,b)=>Math.min(b,Math.max(a,n)), mix=(a,b,t)=>a+(b-a)*t, angleDiff=(a,b)=>Math.atan2(Math.sin(a-b),Math.cos(a-b)), dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y);
const wrapAngle=a=>Math.atan2(Math.sin(a),Math.cos(a));
const HEAD_LIMIT=Math.min(Math.abs(Math.atan2(-(META.hipCentersOnBody.leftFront[0]-23.5),META.hipCentersOnBody.leftFront[1]-19.5)),Math.abs(Math.atan2(-(META.hipCentersOnBody.rightFront[0]-23.5),META.hipCentersOnBody.rightFront[1]-19.5)))-Math.PI/6;
const ORIGIN={x:23.5,y:19.5}, UP=12, LOW=15, STEP_TIME=.115, STRIDE=4.4, MARGIN=48;
let W=384,H=240,room=null,ox=0,oy=0,nativePlayer=null;
let body,legs,target,group=0,step=null,simClock=0,metrics,player,ai;
let walkAxis=null,frameAxis=null;
 const soundEvents=[],lastSoundAt=new Map();
 // Emit from simulation transitions, never from rendering or every animation frame.
 function emitSound(name,cooldown=0){
   if(simClock-(lastSoundAt.get(name)??-Infinity)<cooldown)return;
   lastSoundAt.set(name,simClock);soundEvents.push('widow_'+name);
 }
 function drainSounds(){return soundEvents.splice(0,soundEvents.length);}
 const stateSounds={launch:'grapple_launch',warning:'wall_impact',sweep:'swing',grabbed:'grab',
   retract:'retract',chargeWindup:'dash_windup',charge:'dash',
   fireWindup:'fire_windup',fireRepeat:'fire_windup',fireBurst:'furnace_explosion',dead:'death'};
const LEG_HP=16,CORE_HP=32;
const ATTACK_ELEMENT=Object.freeze({fire:'Fire',meltdownFire:'Fire',trail:'Fire'});
const ATTACK_DAMAGE=Object.freeze({grapple:4,grappleImpact:1,sweep:2,charge:2,fire:2,meltdownFire:3,trail:1});
let particles=[],pressureClock=0,steam=[],lastVent=-1,fireTrail=[];
const PRESSURE_PERIOD=1.38,PRESSURE_TRAVEL=.56,PRESSURE_START=.12;
const overheated=()=>phase()===3;
const walkBoost=()=>overheated()?1.48:1;
let headPhase=0,headSpeed=0,headBob=0,headFrequency=.9,headTurn=0;
function pt(x,y){return{x,y}}
function world(v,pose=body){const c=Math.cos(pose.a),s=Math.sin(pose.a);return pt(pose.x+v.x*c-v.y*s,pose.y+v.x*s+v.y*c)}
function restFoot(l,pose=body){return world(l.rest,pose)}
function hip(l){return world(l.hip)}
function initialize(center){body={x:center.x,y:center.y,a:0,vx:0,vy:0,omega:0};target=pt(body.x,body.y);group=0;step=null;simClock=0;pressureClock=0;steam=[];lastVent=-1;headPhase=0;headSpeed=0;headBob=0;headFrequency=.85;headTurn=0;metrics={steps:0,forced:0,reach:0};legs=[];for(let i=0;i<3;i++){for(let side of [-1,1]){const row=['Rear','Middle','Front'][i],key=(side<0?'left':'right')+row, [x,y]=META.hipCentersOnBody[key];let l={name:key,side,row:i,group:(i+(side===1?1:0))%2,hip:pt(x-ORIGIN.x,y-ORIGIN.y),rest:pt(side*[25,29,26][i],[-20,-1,21][i]),lift:0,hp:i===2?LEG_HP:null,broken:false};l.foot=restFoot(l);legs.push(l)}} player={x:center.x,y:center.y+60,vx:0,vy:0};ai={state:"position",time:0,elapsed:0,leg:null,tip:null,anchor:null,curve:null,side:0,attempts:0,wallGrabs:0,sweeps:0,aimPoint:null,sweepHit:false,retreat:false,core:CORE_HP,won:false,fireBursts:0,charges:0,nonGrapples:0,lastLeg:null,hit:false,attacks:0,openFor:0};particles=[];for(const l of legs)if(l.row===2){l.maxHp=LEG_HP;}ai.coreMax=CORE_HP;}
initialize(enemy.getCenter());
function bind(nextRoom){
 if(room===nextRoom)return;
 room=nextRoom;W=room.width;H=room.height;ox=room.x;oy=room.y;
 const c=enemy.getCenter();
 // Initial binding is before combat; preserve scaled health.
 body.x=c.x-ox;body.y=c.y-oy;target=pt(body.x,body.y);walkAxis=frameAxis=null;
 for(const l of legs)l.foot=restFoot(l);
}
function resizeHealth(scale){
 for(const l of legs)if(l.row===2){l.maxHp=Math.max(1,Math.round(LEG_HP*scale));l.hp=l.maxHp;l.broken=false;}
 ai.coreMax=Math.max(1,Math.round(CORE_HP*scale));ai.core=ai.coreMax;
 enemy.maxHealth=ai.coreMax+legs.filter(l=>l.row===2).reduce((n,l)=>n+l.maxHp,0);
 syncHealth();
}
function syncHealth(){enemy.health=ai.core+legs.filter(l=>l.row===2).reduce((n,l)=>n+l.hp,0);}
function canPlace(p){
 if(!room)return true;
 const b={x:p.x+ox-enemy.length/2,y:p.y+oy-enemy.width/2,w:enemy.length,h:enemy.width};
 // Test all tiles, not only the four corners, to catch an interior pillar.
 for(let y=b.y;y<b.y+b.h;y+=8)for(let x=b.x;x<b.x+b.w;x+=8)if(room.isWallAt(x,y))return false;
 if(room.collidesWithWall(b)||room.overlapsPit(b))return false;
 return p.x>=Math.min(MARGIN,body.x)&&p.x<=Math.max(W-MARGIN,body.x) && p.y>=Math.min(MARGIN,body.y)&&p.y<=Math.max(H-MARGIN,body.y);
}
function moveBody(p){const start=pt(body.x,body.y),n=Math.max(1,Math.ceil(dist(start,p)/2));for(let i=1;i<=n;i++){const q=pt(mix(start.x,p.x,i/n),mix(start.y,p.y,i/n));if(!canPlace(q))break;body.x=q.x;body.y=q.y;}}
function syncPlayer(p){nativePlayer=p;const c=p.getCenter();player={x:c.x-ox,y:c.y-oy,vx:p.vel.x*60,vy:p.vel.y*60};}
function releasePlayer(){if(nativePlayer)nativePlayer.clearStun(enemy);}
function cancel(){releasePlayer();enemy.z=0;if(ai.leg){ai.leg.foot=restFoot(ai.leg);ai.leg.lift=0;}ai.leg=null;ai.tip=null;ai.anchor=null;ai.curve=null;step=null;target=pt(body.x,body.y);body.vx=body.vy=body.omega=0;for(const l of legs){l.foot=restFoot(l);l.lift=0;}fireTrail=[];if(!ai.won&&ai.state!=='startup')setState('position');}
function updateHead(dt){
 // Smooth changes in actual walking speed, including the stop/start of the gait.
 const speed=Math.hypot(body.vx,body.vy);headSpeed=mix(headSpeed,speed,1-Math.exp(-dt*8));
 const t=clamp(headSpeed/60,0,1);headFrequency=(.85+2.65*t)*(overheated()?1.35:1);headPhase=(headPhase+TAU*headFrequency*dt)%TAU;
 const desired=clamp(angleDiff(Math.atan2(-(player.x-body.x),player.y-body.y),body.a),-HEAD_LIMIT,HEAD_LIMIT);
 headTurn=mix(headTurn,desired*startupHeadLift(),1-Math.exp(-dt*13));
 headBob=Math.round(Math.sin(headPhase)*(.65+1.55*t)*(overheated()?1.25:1)*startupHeadLift());
}
const PIPE_PIVOT=pt(5,10.5), PIPE_MOUTH=pt(3,.5);
function chimneyBase(){const f=META.frames.chimney;return world(pt(f.restOffsetOnBody[0]-ORIGIN.x+PIPE_PIVOT.x,f.restOffsetOnBody[1]-ORIGIN.y+PIPE_PIVOT.y),{...body,x:Math.round(body.x+bodyVisual().x),y:Math.round(body.y+bodyVisual().y),a:body.a});}
function chimneyMouth(){const b=chimneyBase();return pt(b.x+PIPE_MOUTH.x-PIPE_PIVOT.x,b.y+PIPE_MOUTH.y-PIPE_PIVOT.y);}
function updateSteam(dt){
 if(ai.state==="startup"&&startupProgress()<.45)return;
 pressureClock+=dt*(overheated()?2.35:1)*(1+firePressure()*1.4);

 const cycle=Math.floor(pressureClock/PRESSURE_PERIOD),phase=pressureClock-cycle*PRESSURE_PERIOD;
 if(phase>=PRESSURE_START+PRESSURE_TRAVEL && lastVent!==cycle){lastVent=cycle;if(ai.state!=="startup")emitSound("steam",.55);const m=chimneyMouth();for(let i=0;i<(overheated()?12:7);i++){const hot=overheated();steam.push({x:m.x+(Math.random()-.5)*2,y:m.y-1,vx:(Math.random()-.5)*(hot?18:12)+body.vx*.07,vy:-(hot?15:9)-Math.random()*(hot?19:12),age:0,life:.65+Math.random()*.7,size:2+Math.random()*(hot?3:2),seed:Math.random()*6.28,delay:i*(hot?.012:.025)});}}
 for(const p of steam){p.age+=dt;if(p.age<p.delay)continue;p.x+=(p.vx+Math.sin(p.age*5+p.seed)*2)*dt;p.y+=p.vy*dt;p.vy+=3*dt;}
 steam=steam.filter(p=>p.age-p.delay<p.life);
}
function lower(l){return l.row===1?10:LOW;}
function reachLimit(l){return UP+lower(l);}
function solve(l){const LOW=lower(l),h=hip(l),dx=l.foot.x-h.x,dy=l.foot.y-h.y,d0=Math.hypot(dx,dy),d=clamp(d0,Math.abs(UP-LOW)+.001,UP+LOW-.001),ux=d0>1e-6?dx/d0:l.side,uy=d0>1e-6?dy/d0:0;const along=(UP*UP-LOW*LOW+d*d)/(2*d),height=Math.sqrt(Math.max(0,UP*UP-along*along)); // mirrored knees bend away from the centerline
 const sign=l.side*(l.row===0?1:-1);return {h,k:pt(h.x+ux*along-uy*height*sign,h.y+uy*along+ux*height*sign),f:pt(h.x+ux*d,h.y+uy*d),raw:d0};}
function startStep(g){const predict={x:clamp(body.x+body.vx*.12,MARGIN,W-MARGIN),y:clamp(body.y+body.vy*.12,MARGIN,H-MARGIN),a:wrapAngle(body.a+body.omega*.10)};step={g,t:0,legs:legs.filter(l=>l.group===g&&!l.broken&&l!==ai.leg).map(l=>({l,from:pt(l.foot.x,l.foot.y),to:restFoot(l,predict)}))};metrics.steps++;}
// Choose one axis for the entire native frame, including both IK substeps.
function walkUpdate(dt){let dx=target.x-body.x,dy=target.y-body.y,d=Math.hypot(dx,dy);let desired=facePlayer();let turn=clamp(angleDiff(desired,body.a),-4.7*dt*walkBoost(),4.7*dt*walkBoost());let v=enemy.getSpeed()*60*walkBoost()*(1-.45*Math.min(1,Math.abs(angleDiff(desired,body.a))/1.5));if(frameAxis===null){
   const ax=Math.abs(dx),ay=Math.abs(dy);
   if(!walkAxis||Math.abs(walkAxis==='x'?dx:dy)<.01||
      (walkAxis==='x'?ay>ax+12:ax>ay+12))walkAxis=ax>=ay?'x':'y';
   const other=walkAxis==='x'?'y':'x';
   const probe=axis=>pt(body.x+(axis==='x'?Math.sign(dx)*Math.min(ax,v*dt):0),body.y+(axis==='y'?Math.sign(dy)*Math.min(ay,v*dt):0));
   if(!canPlace(probe(walkAxis))&&canPlace(probe(other)))walkAxis=other;
   frameAxis=walkAxis;
 }
 let vx=frameAxis==='x'?Math.sign(dx)*Math.min(Math.abs(dx),v*dt):0;
 let vy=frameAxis==='y'?Math.sign(dy)*Math.min(Math.abs(dy),v*dt):0;
 // Constrain body movement while planted feet are at the limit; feet never slide to satisfy IK.
 let factor=1;for(let tries=0;tries<10;tries++){let proposed={x:body.x+vx*factor,y:body.y+vy*factor,a:body.a+turn*factor};let okay=canPlace(proposed)&&legs.every(l=>l.broken||l===ai.leg||step?.g===l.group||dist(world(l.hip,proposed),l.foot)<=reachLimit(l)-.3);if(okay)break;factor*=.5;if(tries===9)factor=0;}
 body.x+=vx*factor;body.y+=vy*factor;body.a=wrapAngle(body.a+turn*factor);body.vx=vx*factor/dt;body.vy=vy*factor/dt;body.omega=turn*factor/dt;
 if(step){step.t=Math.min(1,step.t+dt/(overheated()?.085:STEP_TIME));let u=step.t*step.t*(3-2*step.t);for(const s of step.legs){const predicted={x:clamp(body.x+body.vx*.12,MARGIN,W-MARGIN),y:clamp(body.y+body.vy*.12,MARGIN,H-MARGIN),a:wrapAngle(body.a+body.omega*.10)};s.to=restFoot(s.l,predicted);let foot=pt(mix(s.from.x,s.to.x,u),mix(s.from.y,s.to.y,u));let h=hip(s.l),r=dist(h,foot),max=reachLimit(s.l)-.3;if(r>max)foot=pt(h.x+(foot.x-h.x)*max/r,h.y+(foot.y-h.y)*max/r);s.l.foot=foot;s.l.lift=Math.sin(Math.PI*step.t)*3.2;}if(step.t>=1){for(const s of step.legs)s.l.lift=0;if(step.legs.length)emitSound("mechanical_footstep",.14);group=1-step.g;step=null;}}
 if(!step){let drift=[0,0],reach=[-100,-100];for(const l of legs){if(l.broken||l===ai.leg)continue;drift[l.group]=Math.max(drift[l.group],dist(l.foot,restFoot(l)));reach[l.group]=Math.max(reach[l.group],dist(l.foot,hip(l))-reachLimit(l));}let moving=d>.5||Math.abs(turn)>.002;let chosen=group; // prefer alternating groups, unless the other group is near the reach limit
 if(reach[1-group]>-2.5&&reach[1-group]>reach[group]+1){chosen=1-group;metrics.forced++;}
 if((moving&&Math.max(...drift)>STRIDE)||(!moving&&Math.max(...drift)>2.2)||Math.max(...reach)>-2.5){if(drift[chosen]<1.5&&drift[1-chosen]>2.2)chosen=1-chosen;startStep(chosen);}}
 for(const l of legs)metrics.reach=Math.max(metrics.reach,dist(l.foot,hip(l)));
 }

const GRAB_HOLD=.95, GRAB_TICKS=[.30,.60], CHARGE_WINDUP=.72, CHARGE_DURATION=.42;
const STARTUP_DURATION=2.8, FIRE_REPEAT_GAP=.82, TRAIL_LIFE=8, TRAIL_RADIUS=10;
const startupProgress=()=>ai.state==='startup'?clamp(ai.time/STARTUP_DURATION,0,1):1;
function startStartup(){cancel();ai.startupVent=false;ai.startupIgnited=false;ai.startupSound=false;headTurn=headBob=headSpeed=0;pressureClock=0;steam=[];setState('startup');}
// Wake in distinct readable beats: dormant, ignition, unfolding, head lift, vent.
const startupIgnition=()=>ai.state==='startup'?smooth((startupProgress()-.19)/.53):1;
const startupHeadLift=()=>ai.state==='startup'?smooth((startupProgress()-.48)/.25):1;
function updateStartup(){
 if(!ai.startupSound){ai.startupSound=true;emitSound("startup");}
 if(!ai.startupIgnited&&ai.time>=.66){
   ai.startupIgnited=true;burst(pt(body.x,body.y+14),'#ff9a40',14);
 }
 if(!ai.startupVent&&ai.time>=2.02){
   ai.startupVent=true;burst(chimneyMouth(),'#dcdcf0',28);burst(pt(body.x,body.y),'#ffb450',18);
   pressureClock=PRESSURE_START+PRESSURE_TRAVEL-.01;
 }
 if(ai.time>=STARTUP_DURATION){setState('position');ai.elapsed=.18;}
}
const FIRE_RAYS=120, FIRE_HALF_WIDTH=6;
// The darkness mask is larger than the visible orange glow. Match fire to the glow.
const fireLightReach=()=>overheated()?135:92;
const glowRadius=r=>Math.floor(r*.7);
const fireReach=()=>glowRadius(fireLightReach());
// Keep the initial blast solid; give the last quarter enough screen time to dissipate.
const FIRE_FADE_START=.75, FIRE_FADE_SECONDS=.32;
const fireWaveOpacity=()=>1-smooth((ai.fireRadius/Math.max(1,ai.fireMax)-FIRE_FADE_START)/(1-FIRE_FADE_START));
function fireWaveSpoke(i){
 if(ai.state!=='fireBurst'||!ai.fireOrigin)return null;
 const r=Math.max(0,ai.fireRadius-FIRE_HALF_WIDTH),a=i*TAU/FIRE_RAYS;
 const ux=Math.cos(a),uy=Math.sin(a),limit=ai.fireLimits[i];
 if(r-FIRE_HALF_WIDTH>limit)return null;
 const rr=Math.min(r,Math.max(0,limit-3));
 return {x:ai.fireOrigin.x+ux*rr,y:ai.fireOrigin.y+uy*rr,ux,uy,rr};
}
// The gold weak-point markers stay readable even at the far end of a cable.
function weakPointLights(){
 if(enemy.isDead()||vulnerable()!=="leg")return [];
 const {h,k,f}=visualLeg(ai.leg),lights=[];
 const pulse=.75+.25*Math.sin(simClock*(ai.state==='stuck'?18:10));
 for(const [a,b] of [[h,k],[k,f]]){
   const count=Math.max(1,Math.ceil(dist(a,b)/20));
   for(let i=0;i<=count;i++){
     if(a===k&&i===0)continue;
     const t=i/count;
     lights.push({x:mix(a.x,b.x,t)+ox,y:mix(a.y,b.y,t)+oy,r:12+3*pulse,
       glowRadius:9+2*pulse,color:[255,170,45],glowAlpha:10+7*pulse,strength:.42});
   }
 }
 return lights;
}
function hazardLights(){
 if(enemy.isDead())return [];
 const lights=[],boost=overheated()?1.15:1;
 if(ai.state==='fireBurst'&&ai.fireOrigin){
   const fade=fireWaveOpacity(),r=Math.max(0,ai.fireRadius-FIRE_HALF_WIDTH);
   // Adjacent tongues share a small light; space samples by arc length to avoid
   // painting 120 overlapping circles at the centre of a newly emitted wave.
   const count=Math.max(1,Math.min(24,Math.ceil(TAU*r/15)));
   for(let j=0;j<count;j++){
     const i=Math.floor(j*FIRE_RAYS/count),p=fireWaveSpoke(i);
     if(!p||fade<=0)continue;
     const flick=.88+.12*Math.sin(simClock*21+i*2.39);
     const reach=(7+10*fade)*boost*flick;
     lights.push({x:p.x+ox,y:p.y+oy,r:reach,glowRadius:reach*.7,
       color:[255,145,45],glowAlpha:16*fade*boost*flick,strength:.48*fade});
   }
 }
 for(const p of fireTrail){
   const life=clamp(1-p.age/TRAIL_LIFE,0,1);
   if(life<=0)continue;
   const flick=.9+.1*Math.sin(simClock*19+p.x*.73+p.y*.31);
   const reach=(5+15*life)*flick;
   lights.push({x:p.x+ox,y:p.y+oy,r:reach,glowRadius:reach*.7,
     color:[255,112,30],glowAlpha:9*life*flick,strength:.28*life});
 }
 return lights;
}
const fireWindup=()=>overheated()?.62:.76;
const firePressure=()=>ai.state==='fireWindup'?smooth(ai.time/fireWindup()):ai.state==='fireRepeat'?smooth(ai.time/FIRE_REPEAT_GAP):ai.state==='fireBurst'?1-smooth(ai.time/.18):0;
const smooth=t=>{t=clamp(t,0,1);return t*t*(3-2*t);};
function chargeAnticipation(){if(ai.state==='chargeWindup')return smooth(ai.time/.36);if(ai.state==='charge')return 1-smooth(ai.time/.09);return 0;}
function chargeDirection(){return ai.chargeStart&&ai.chargeEnd?unit(ai.chargeStart,ai.chargeEnd):pt(-Math.sin(body.a),Math.cos(body.a));}

function facePlayer(){if(['startup','aim','launch','warning','sweep','stuck','grabbed','retract','chargeWindup','charge','fireWindup','fireRepeat','fireBurst'].includes(ai.state))return ai.lockedAngle??body.a;const dx=player.x-body.x,dy=player.y-body.y;return Math.atan2(-dx,dy)}
function unit(a,b){let dx=b.x-a.x,dy=b.y-a.y,d=Math.hypot(dx,dy)||1;return pt(dx/d,dy/d)}
function segmentDistance(p,a,b){const dx=b.x-a.x,dy=b.y-a.y,t=clamp(((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1),0,1);return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy)}
const PLAYER_R=6;
function hurt(attack){
 if(!nativePlayer||nativePlayer.isDead()||nativePlayer.isFalling()||nativePlayer.z>=8)return false;
 const before=nativePlayer.health;
 const dir=unit(body,player);
 nativePlayer.takeDamage(ATTACK_DAMAGE[attack],new p5.Vector(dir.x,dir.y),{bypassArmor:true,element:ATTACK_ELEMENT[attack]});
 return nativePlayer.health<before;
}
function setState(state){ai.state=state;ai.time=0;if(stateSounds[state])emitSound(stateSounds[state]);}
function intact(){return legs.filter(l=>l.row===2&&!l.broken)}
function phase(){return 3-intact().length}
function burst(p,color,n=12){for(let i=0;i<n;i++){let a=Math.random()*TAU,v=18+Math.random()*60;particles.push({x:p.x,y:p.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v,life:.25+Math.random()*.35,age:0,color})}}
function updateFx(dt){for(const l of legs){l.flash=Math.max(0,(l.flash||0)-dt);l.hurtFlash=Math.max(0,(l.hurtFlash||0)-dt);}
 for(const key of ['coreFlash','headFlash','coreBlockFlash','headBlockFlash','allFlash','armorBreakFlash'])ai[key]=Math.max(0,(ai[key]||0)-dt);for(const p of particles){p.x+=p.vx*dt;p.y+=p.vy*dt;p.age+=dt;}particles=particles.filter(p=>p.age<p.life);}
function vulnerable(){if(ai.state==="startup")return null;const extended=ai.leg&&ai.tip&&!ai.leg.broken&&dist(hip(ai.leg),ai.tip)>=22;return extended&&(['launch','warning','stuck','grabbed'].includes(ai.state)||(ai.state==='aim'&&ai.time>=.20))?'leg':phase()===3&&!ai.won?'core':null;}
function bodyVisual(){let x=0,y=0;if(ai.state==='startup'){
 const t=startupProgress(),rise=smooth((t-.34)/.39);
 y=15*(1-rise);
 // The chassis coughs twice on ignition, then rises with the legs.
 const cough=t>.20&&t<.44?Math.sin(ai.time*43)*2.5*Math.sin(Math.PI*(t-.20)/.24):0;
 x=cough;y+=Math.abs(cough)*.65;
 }else if(ai.state==='fireWindup'||ai.state==='fireRepeat'){
 const t=firePressure();y=5*t;x=Math.sin(ai.time*61)*t*1.5;
 }else if(ai.state==='fireBurst'){y=-4*(1-smooth(ai.time/.16));x=Math.sin(ai.time*74)*firePressure();}
 else if(ai.state==='chargeWindup'||ai.state==='charge'){const u=chargeDirection(),t=chargeAnticipation(),shake=ai.state==='chargeWindup'&&ai.time>.36?Math.sin(ai.time*75)*1.35*t:0;x=-u.x*12*t-u.y*shake;y=-u.y*12*t+5*t+u.x*shake;}
 else if(ai.state==='warning'&&ai.curve){const u=unit(ai.curve.start,ai.curve.control),t=clamp(ai.time/.38,0,1);x=u.x*5*t;y=u.y*5*t;}
 else if(ai.state==='grabbed'){const u=unit(body,player),t=Math.sin(ai.time*36)*1.1;x=-u.x*t;y=-u.y*t;}else if(ai.state==='stuck'){x=Math.round(Math.sin(ai.time*39)*1.3);y=Math.round(Math.cos(ai.time*32));}else if(ai.state==='sweep'){y=-3;}else if(ai.state==='recover'&&phase()===3){y=3;}return pt(x,y);}
function visualLeg(l){let pose=l===ai.leg&&ai.tip?grapplePose(l):solve(l);const v=bodyVisual(),z=0,h=pt(pose.h.x+v.x,pose.h.y+v.y);let k=pt(pose.k.x+v.x*.5,pose.k.y+(v.y+z)*.5-z),f=pt(pose.f.x,pose.f.y-z);if(l!==ai.leg){let spread=0;if(ai.state==='fireWindup'||ai.state==='fireRepeat'||ai.state==='fireBurst')spread=6*firePressure();else if(ai.state==='chargeWindup'||ai.state==='charge')spread=5*chargeAnticipation();else if(ai.state==='warning')spread=4*clamp(ai.time/.38,0,1);else if(ai.state==='recover'&&phase()===3)spread=2;if(spread){const u=unit(body,pose.f);f.x+=u.x*spread;f.y+=u.y*spread;k.x+=u.x*spread*.5;k.y+=u.y*spread*.5;}if(ai.state==='chargeWindup'){// feet brace against the recoil; rear knees compress, front feet plant wide.
 const u=chargeDirection(),t=chargeAnticipation();k.x-=u.x*3*t;k.y-=u.y*3*t;}}
 if(ai.state==='startup'){
   const t=smooth((startupProgress()-.27-l.row*.085)/.36);
   const tuckedK=world(pt(l.hip.x+l.side*4,l.hip.y-5),{...body,x:body.x+v.x,y:body.y+v.y});
   const tuckedF=world(pt(l.hip.x-l.side*5,l.hip.y+4),{...body,x:body.x+v.x,y:body.y+v.y});
   k.x=mix(tuckedK.x,k.x,t);k.y=mix(tuckedK.y,k.y,t);
   f.x=mix(tuckedF.x,f.x,t);f.y=mix(tuckedF.y,f.y,t)-Math.sin(t*Math.PI)*5;
 }
 return {...pose,h,k,f};}
function closestOn(p,a,b){const x=b.x-a.x,y=b.y-a.y,t=clamp(((p.x-a.x)*x+(p.y-a.y)*y)/(x*x+y*y||1),0,1);return pt(a.x+x*t,a.y+y*t);}
// A positive hit is applied to exactly one part. Health is a sum, never an independent pool.
function applyPartDamage(part,point,amount,element=null,options={}){
 // Reject any self-originating damage before HP, burn stacks or hit flashes change.
 if(options.source===enemy||options.hazard==="fire")return 0;
 const oldPhase=phase(), oldHealth=enemy.health;
 const isCore=part==='core', leg=typeof part==='object'&&part;
 const struckHead=options.visualPart==='head';
 if(ai.state==='startup'){emitSound('armor_block',.12);ai[struckHead?'headBlockFlash':'coreBlockFlash']=ENEMY_BLOCK_FRAMES/60;burst(point,'#dcdcf0',7);return 0;}
 if(!isCore&&!leg){
   emitSound('armor_block',.12);
   ai[struckHead?'headBlockFlash':'coreBlockFlash']=ENEMY_BLOCK_FRAMES/60;
   burst(point,'#dcdcf0',9);return 0;
 }
 if((isCore&&(phase()!==3||ai.won))||(leg&&leg.broken))return 0;
 amount=Math.max(0,amount*getElementMultiplier(enemy.type,element));
 if(amount<=0)return 0;
 const status=options.statusElement===undefined?element:options.statusElement,duration=options.duration??1;
 // The furnace chassis resists direct Fire damage and cannot acquire burning.
 const reaction=enemy.statuses.apply(status==='Ice'?status:null,duration,element);
 if(reaction){amount*=reaction.multiplier;enemy.lastReaction=reaction;}
 if(reaction&&reaction.reaction==='freeze'){enemy.freezeSolid();}
 if(leg){
   leg.hp=Math.max(0,leg.hp-amount);leg.flash=.16;leg.hurtFlash=ENEMY_HURT_FRAMES/60;
   burst(point,'#fff096',14);burst(point,'#ff8c28',8);
   if(leg.hp<=0){
     leg.broken=true;emitSound(phase()===3?'meltdown':'claw_break');burst(hip(leg),'#ffad45',25);
     if(ai.leg===leg||phase()===3){releasePlayer();ai.leg=null;ai.tip=null;ai.anchor=null;ai.curve=null;ai.openFor=phase()===3?.85:.4;setState('recover');}
   }
 }else{
   ai.core=Math.max(0,ai.core-amount);ai[struckHead?'headFlash':'coreFlash']=ENEMY_HURT_FRAMES/60;ai.allFlash=ENEMY_HURT_FRAMES/60;burst(point,'#ff9a40',16);
   if(ai.core<=0){ai.won=true;fireTrail=[];releasePlayer();setState('dead');burst(point,'#ffb450',60);}
 }
 syncHealth();const dealt=oldHealth-enemy.health;
 if(dealt>0){
   enemy.hurtTimer=ENEMY_HURT_FRAMES;
   if(status==='Electric'&&!reaction){enemy.stun(Math.max(1,Math.round(STATUS_EFFECTS.Electric.frames*duration)));}
 }
 if(phase()!==oldPhase){
   enemy.phaseFlashTimer=ENEMY_PHASE_FLASH_FRAMES;
   if(phase()===3){
     ai.armorBreakFlash=1.2;
     burst(pt(body.x,body.y),'#ff8c28',32);burst(pt(body.x,body.y),'#fff096',18);
   }
 }
 return dealt;
}
function headHitCenter(){const f=META.frames.head,v=bodyVisual();return world(pt(f.restOffsetOnBody[0]-ORIGIN.x+f.w/2,f.restOffsetOnBody[1]-ORIGIN.y+f.h/2-11*(1-startupHeadLift())),{x:Math.round(body.x+v.x),y:Math.round(body.y+v.y)+headBob,a:body.a+headTurn});}
function coreHitCenters(){return [pt(body.x,body.y),headHitCenter()];}
// A grounded radial pressure release. The wave is a single moving annulus.
function beginFire(){
 ai.attacks++;ai.fireBursts++;ai.nonGrapples++;ai.lastAttack='fire';
 ai.lockedAngle=body.a;ai.hit=false;ai.fireOrigin=null;
 ai.fireRadius=0;ai.fireMax=fireReach();ai.fireSpeed=overheated()?244:210;
 ai.fireLimits=[];ai.fireWave=1;target=pt(body.x,body.y);setState('fireWindup');
}
function releaseFire(){
 ai.fireOrigin=pt(body.x,body.y);
 ai.fireLimits=Array.from({length:FIRE_RAYS},(_,i)=>{
   const a=i*TAU/FIRE_RAYS;
   return dist(ai.fireOrigin,wallRay(ai.fireOrigin,pt(Math.cos(a),Math.sin(a))));
 });
 burst(ai.fireOrigin,'#ffae42',42);burst(ai.fireOrigin,'#fff096',20);
 setState('fireBurst');
}
function advanceFire(dt){
 const previous=ai.fireRadius;
 const fadeAt=ai.fireMax*FIRE_FADE_START;
 // Advance at the original speed until the fade begins. Then slow the front,
 // letting it shrink and darken for ~19 rendered frames instead of ~5.
 const fastTime=fadeAt/ai.fireSpeed;
 ai.fireRadius=Math.min(ai.fireMax,ai.time<=fastTime
   ?ai.time*ai.fireSpeed
   :fadeAt+(ai.fireMax-fadeAt)*(ai.time-fastTime)/FIRE_FADE_SECONDS);
 const d=dist(player,ai.fireOrigin);
 if(!ai.hit&&d+PLAYER_R>=Math.max(0,previous-2*FIRE_HALF_WIDTH)&&d-PLAYER_R<=ai.fireRadius&&d<=ai.fireMax){
   const wall=wallRay(ai.fireOrigin,unit(ai.fireOrigin,player));
   if(d<=dist(ai.fireOrigin,wall)+.01&&hurt(overheated()?'meltdownFire':'fire'))ai.hit=true;
 }
 if(ai.fireRadius>=ai.fireMax){
   if(overheated()&&ai.fireWave===1){ai.fireWave=2;setState('fireRepeat');}
   else recover(overheated()?.40:.35);
 }
}
function beginCharge(){
 ai.attacks++;ai.charges++;ai.nonGrapples++;ai.lastAttack='charge';ai.hit=false;
 ai.chargeStart=pt(body.x,body.y);
 const dx=player.x+player.vx*.12-body.x,dy=player.y+player.vy*.12-body.y;
 const u=Math.abs(dx)>=Math.abs(dy)?pt(Math.sign(dx),0):pt(0,Math.sign(dy));
 ai.lockedAngle=Math.atan2(-u.x,u.y);
 const length=clamp(Math.abs(u.x?dx:dy)+24,82,165);
 ai.chargeEnd=pt(u.x?clamp(body.x+u.x*length,MARGIN,W-MARGIN):body.x,u.y?clamp(body.y+u.y*length,MARGIN,H-MARGIN):body.y);
 setState('chargeWindup');
}
function recover(seconds){ai.openFor=seconds;ai.curve=null;ai.anchor=null;setState('recover');}
function layFireTrail(from,to){
 if(!overheated()||dist(from,to)<.01)return;
 const n=Math.max(1,Math.ceil(dist(from,to)/4));
 for(let i=1;i<=n;i++){
   const q=pt(mix(from.x,to.x,i/n),mix(from.y,to.y,i/n));
   const last=fireTrail[fireTrail.length-1];
   if(!last||dist(last,q)>=5)fireTrail.push({...q,age:0});
 }
}
function updateFireTrail(dt){
 for(const p of fireTrail)p.age+=dt;
 fireTrail=fireTrail.filter(p=>p.age<TRAIL_LIFE);
 if(fireTrail.some(p=>p.age<TRAIL_LIFE-.25&&dist(p,player)<=TRAIL_RADIUS*(1-.5*p.age/TRAIL_LIFE)+PLAYER_R)){
   // Player-only hazard: never enumerate room enemies or damage the owner.
    // Native i-frames limit repeated hits; a jump over the flames is safe.
   hurt('trail');
 }
}
function chargeMove(dt){let prev=pt(body.x,body.y),t=clamp(ai.time/(overheated()?.34:CHARGE_DURATION),0,1),u=1-(1-t)**2;moveBody(pt(mix(ai.chargeStart.x,ai.chargeEnd.x,u),mix(ai.chargeStart.y,ai.chargeEnd.y,u)));layFireTrail(prev,body);body.vx=(body.x-prev.x)/dt;body.vy=(body.y-prev.y)/dt;step=null;for(const l of legs){l.foot=restFoot(l);l.lift=Math.sin(t*Math.PI)*3;}if(!ai.hit&&segmentDistance(player,prev,body)<26+PLAYER_R){if(hurt("charge"))ai.hit=true;}if(t>=1){for(const l of legs)l.lift=0;recover(phase()===3?.40:.32);}}

const APPROACH_TIME=.70, GRAPPLE_RANGE=86, CHARGE_MIN=84, CHARGE_RANGE=124;
 const MELTDOWN_MELEE_RANGE=64,MELTDOWN_CHARGE_RANGE=165;
function preferred(){
 // Prefer cardinal firing lanes, and choose a nearer reachable lane using Manhattan cost.
 const candidates=[],distance=dist(body,player);
 const ranges=overheated()?[80,100,120]:(distance>=CHARGE_MIN&&ai.nonGrapples===0)?[92,104,112]:[52,60,68];
 for(const r of ranges)for(const u of [pt(0,-1),pt(1,0),pt(0,1),pt(-1,0)]){
   const p=pt(clamp(player.x+u.x*r,MARGIN,W-MARGIN),clamp(player.y+u.y*r,MARGIN,H-MARGIN));
   if(canPlace(p)&&dist(p,player)>=43)candidates.push(p);
 }
 if(!candidates.length)return pt(body.x,body.y);
 const score=p=>Math.abs(body.x-p.x)+Math.abs(body.y-p.y)
   +Math.min(Math.abs(p.x-player.x),Math.abs(p.y-player.y))*3
   +Math.abs(dist(p,player)-ranges[1])*.35;
 return candidates.sort((a,b)=>score(a)-score(b))[0];
}
function wallRay(origin,dir){
 // First actual solid tile (including locked doors), not the prototype canvas edge.
 for(let t=1;t<=Math.hypot(W,H)+32;t++){const p=pt(origin.x+dir.x*t,origin.y+dir.y*t);if(room.isWallAt(p.x+ox,p.y+oy)||p.x<0||p.x>=W||p.y<0||p.y>=H)return p;}
 return origin;
}
function beginAim(){ai.attempts++;ai.attacks++;ai.nonGrapples=0;ai.lastAttack='grapple';ai.lockedAngle=body.a;const pool=intact();ai.leg=pool.find(l=>l!==ai.lastLeg)||pool[0];ai.lastLeg=ai.leg;ai.aimPoint=pt(clamp(player.x+player.vx*.11,15,W-15),clamp(player.y+player.vy*.11,15,H-15));ai.origin=hip(ai.leg);ai.dir=unit(ai.origin,ai.aimPoint);ai.anchor=wallRay(ai.origin,ai.dir);ai.tip=pt(ai.leg.foot.x,ai.leg.foot.y);ai.startTip={...ai.tip};ai.curve=null;ai.sweepHit=false;target=pt(body.x,body.y);setState('aim');}
function release(){if(ai.state==='grabbed')releasePlayer();ai.retractFrom={...ai.tip};setState('retract')}
function makeCurve(){
 const start=pt(body.x,body.y),end=pt(clamp(ai.anchor.x,78,W-78),clamp(ai.anchor.y,78,H-78));
 const d=unit(start,end),perp=pt(-d.y,d.x),mid=pt((start.x+end.x)/2,(start.y+end.y)/2);
 const side=(player.x-mid.x)*perp.x+(player.y-mid.y)*perp.y>=0?1:-1;
 const bend=Math.min(112,dist(start,end)*.75);
 const control=pt(clamp(mid.x+perp.x*side*bend,MARGIN,W-MARGIN),clamp(mid.y+perp.y*side*bend,MARGIN,H-MARGIN));
 ai.curve={start,control,end};ai.wallGrabs++;setState('warning');
}
function curveAt(t){const {start:a,control:b,end:c}=ai.curve,u=1-t;return pt(u*u*a.x+2*u*t*b.x+t*t*c.x,u*u*a.y+2*u*t*b.y+t*t*c.y);}
function sweepMove(dt){let prev=pt(body.x,body.y),t=clamp(ai.time/ai.sweepDuration,0,1),p=curveAt(t*t*(3-2*t));moveBody(p);body.vx=(body.x-prev.x)/dt;body.vy=(body.y-prev.y)/dt;body.omega=0;step=null; // airborne legs follow the chassis while the anchor drags it.
 for(const l of legs){let spread=l===ai.leg?0:4*Math.sin(t*Math.PI);let r=world(pt(l.rest.x+l.side*spread,l.rest.y));l.foot=pt(r.x,r.y);l.lift=l===ai.leg?0:2+Math.sin(t*Math.PI)*3;}
 if(!ai.sweepHit&&segmentDistance(player,prev,p)<=28+PLAYER_R){if(hurt("sweep"))ai.sweepHit=true;}
 if(t>=1){ai.sweeps++;for(const l of legs)l.lift=0;burst(ai.anchor,"#ffae50",18);setState("stuck");}}
function updateAI(dt){ai.time+=dt;ai.elapsed+=dt;switch(ai.state){
 case 'startup': updateStartup();break;
 case 'position': {const dx=player.x-body.x,dy=player.y-body.y,d=Math.hypot(dx,dy),aligned=Math.abs(angleDiff(Math.atan2(-dx,dy),body.a))<.48;const core=phase()===3;
 // Distinct ranges: fire burst at close targets, charge at distant targets, grapple in between.
 // Before the core opens, at most one non-grapple attack between claw opportunities.
 if(ai.time>=(core?.32:APPROACH_TIME)){
   if(core){
     // Melee-range defense only; otherwise actively line up a cardinal dash.
     if(d<=MELTDOWN_MELEE_RANGE){beginFire();break;}
     if(d<=MELTDOWN_CHARGE_RANGE&&Math.min(Math.abs(dx),Math.abs(dy))<=18&&(aligned||ai.time>1.3)){beginCharge();break;}
   }else{
     if(d<=66&&ai.nonGrapples===0){beginFire();break;}
     if(aligned||ai.time>1.3){
       if(d>=CHARGE_MIN&&d<=CHARGE_RANGE&&Math.min(Math.abs(dx),Math.abs(dy))<=18&&ai.nonGrapples===0){beginCharge();break;}
       if(d>=40&&d<=GRAPPLE_RANGE){beginAim();break;}
     }
   }
 }
 if(ai.time<.04||ai.elapsed>=.12){target=preferred();ai.elapsed=0;}break;}
 case 'aim': {target=pt(body.x,body.y);const h=hip(ai.leg),ready=pt(h.x+ai.dir.x*30,h.y+ai.dir.y*30),t=clamp(ai.time/.15,0,1);ai.tip=pt(mix(ai.startTip.x,ready.x,t),mix(ai.startTip.y,ready.y,t));if(ai.time>=(phase()===2?.30:.38)){setState('launch');}break;}
 case 'launch': {const prev={...ai.tip},d=dist(ai.tip,ai.anchor),v=unit(ai.tip,ai.anchor),advance=Math.min(d,500*dt);ai.tip=pt(ai.tip.x+v.x*advance,ai.tip.y+v.y*advance);if(segmentDistance(player,prev,ai.tip)<PLAYER_R+5&&hurt("grappleImpact")){ai.tip=pt(player.x,player.y);if(!nativePlayer.isDead())nativePlayer.applyStun(Math.round(GRAB_HOLD*60)+1,enemy);player.vx=player.vy=0;ai.grabTick=0;burst(ai.tip,'#fff096',14);setState('grabbed');break;}if(d<=advance+.01){ai.tip={...ai.anchor};burst(ai.anchor,'#ffbe50',22);makeCurve();}break;}
 case 'warning': if(ai.time>=.38){ai.sweepDuration=clamp(dist(ai.curve.start,ai.curve.end)/(phase()===2?320:270),.32,1.05);setState('sweep')}break;
 case 'sweep': break;
 case 'grabbed': {
   if(nativePlayer.isDead()||!nativePlayer.isStunned()||nativePlayer.stunSource!==enemy){release();break;}
   ai.tip=pt(player.x,player.y);
   while(ai.grabTick<GRAB_TICKS.length&&ai.time>=GRAB_TICKS[ai.grabTick]){
     ai.grabTick++;
     if(nativePlayer.takeHeldDamage(ATTACK_DAMAGE.grapple,enemy)){
       emitSound("crush");
       burst(ai.tip,'#ff9a40',12);burst(ai.tip,'#fff096',6);
     }
     if(nativePlayer.isDead()){release();break;}
   }
   if(ai.state==='grabbed'&&ai.time>=GRAB_HOLD)release();
   break;
 }
 case 'stuck': if(ai.time>=1.50)release();break;
 case 'retract': {let r=restFoot(ai.leg),t=clamp(ai.time/.23,0,1);ai.tip=pt(mix(ai.retractFrom.x,r.x,t),mix(ai.retractFrom.y,r.y,t));if(t>=1){ai.leg.foot=r;ai.leg=null;ai.tip=null;recover(.24);}break;}
 case 'chargeWindup': if(ai.time>=CHARGE_WINDUP){const u=chargeDirection();burst(pt(body.x-u.x*18,body.y-u.y*18),'#c8beb4',22);setState('charge');}break;
 case 'charge': break;
 case 'fireWindup': if(ai.time>=fireWindup())releaseFire();break;
 case 'fireBurst': advanceFire(dt);break;
 case 'fireRepeat': if(ai.time>=FIRE_REPEAT_GAP){ai.fireRadius=0;ai.hit=false;releaseFire();}break;
 case 'recover': if(ai.time>=ai.openFor){ai.elapsed=.18;setState('position')}break;
 }}
function grapplePose(l){const h=hip(l),u=unit(h,ai.tip),d=dist(h,ai.tip);return {h,k:pt(h.x+u.x*Math.min(UP,d*.65),h.y+u.y*Math.min(UP,d*.65)),f:ai.tip,raw:d}}

function advance(p,nextRoom){
 bind(nextRoom);syncPlayer(p);
 if(enemy.isDead())return;
 const dt=1/120;frameAxis=null;
 for(let i=0;i<2;i++){
   if(p.isDead()){cancel();break;}
   simClock+=dt;updateAI(dt);
   if(ai.state==='sweep')sweepMove(dt);
   else if(ai.state==='charge')chargeMove(dt);
   else if(['startup','fireWindup','fireRepeat','fireBurst'].includes(ai.state)){body.vx=body.vy=body.omega=0;}
   else{if(ai.state!=='position')target=pt(body.x,body.y);walkUpdate(dt);}
   updateHead(dt);updateSteam(dt);updateFx(dt);updateFireTrail(dt);
 }
 enemy.pos.set(body.x+ox-enemy.length/2,body.y+oy-enemy.width/2);
 enemy.z=0;
 enemy.state=ai.state;
}
function idleEffects(p,nextRoom){bind(nextRoom);syncPlayer(p);for(let i=0;i<2;i++){simClock+=1/120;updateHead(1/120);updateSteam(1/120);updateFx(1/120);}}
// A moving light at the actual drawn furnace, including recoil and fire pressure.
function furnaceLight(){
 const v=bodyVisual(),open=phase()===3,angle=body.a;
 // Keep the illuminated boundary fixed until the flame front has passed.
 const pressure=['fireBurst','fireRepeat'].includes(ai.state)?1:firePressure();
 const actual=world(pt(0,open?1:0),{x:body.x+v.x,y:body.y+v.y,a:angle});
 const p=pt(mix(actual.x,body.x,pressure),mix(actual.y,body.y,pressure));
 const flicker=.65*Math.sin(simClock*9)+.35*Math.sin(simClock*17+.6);
 const ignition=.035+.965*startupIgnition();
 const r=mix(open?100+flicker*9:57+flicker*4,fireLightReach(),pressure)*ignition;
 return {x:p.x+ox,y:p.y+oy,r,glowRadius:glowRadius(r),
   color:open?[255,161,65]:[255,118,42],glowAlpha:((open?35+flicker*5:19+flicker*3)+firePressure()*23)*ignition};
}
function viewState(){return {META,ORIGIN,TAU,clamp,mix,dist,pt,world,body,legs,ai,particles,steam,simClock,pressureClock,headBob,headTurn,PIPE_PIVOT,PRESSURE_PERIOD,PRESSURE_START,PRESSURE_TRAVEL,FIRE_RAYS,FIRE_HALF_WIDTH,firePressure,fireWaveOpacity,fireWaveSpoke,startupProgress,startupIgnition,startupHeadLift,fireTrail,TRAIL_LIFE,TRAIL_RADIUS,overheated,phase,bodyVisual,chimneyBase,chimneyMouth,chargeDirection,chargeAnticipation,vulnerable,visualLeg,grapplePose,ox,oy};}
return {bind,advance,idleEffects,cancel,startStartup,drainSounds,resizeHealth,syncHealth,phase,vulnerable,applyPartDamage,headHitCenter,viewState,furnaceLight,hazardLights,weakPointLights,worldPoint:p=>pt(p.x+ox,p.y+oy),localPoint:p=>pt(p.x-ox,p.y-oy),get ai(){return ai;},get legs(){return legs;}};
}
