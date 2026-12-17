// A single native enemy with three damageable parts. The rig owns its V10 animation and AI.
class BrassWidow extends Enemy {
  constructor(x,y) {
    super(x,y,"BrassWidow");
    this.rig=createBrassWidowRig(this);
    this.lastHitFeedback=null;
  }

  initializeHealth(scale){this.rig.resizeHealth(scale);}
  getAirHeight(){return 0;}
  resetMoveState(){super.resetMoveState();if(this.rig)this.rig.cancel();}
  onRemoved(){this.rig.cancel();}

  update(player,room){
    if(this.isDead()){this.rig.cancel();return;}
    this.age++;
    const inactive=this.isSpawning()||this.isWaking()||this.isStunned();
    for(const key of ["spawnTimer","wakeTimer","stunTimer","damageCooldown","ramCooldown","hurtTimer","blockTimer","phaseFlashTimer"]){
      this[key]=Math.max(0,this[key]-1);
    }
    this.statuses.update();
    this.shockTick=this.statuses.shockDue; // arcs to others; the rig takes no damage over time
    const before=this.pos.copy();
    this.faceToward(player);
    if(inactive){this.walkFrames=0;this.rig.idleEffects(player,room);return;}
    this.rig.advance(player,room);
    this.walkFrames=this.pos.dist(before)>.01?this.walkFrames+1:0;
  }

  // V10 contact is driven by the committed attacks, not by a second generic hit.
  damagePlayer(){return false;}
  meleeHit(){return false;}
  tryAttack(){return [];}

  // Circle/capsule geometry follows the same pose used by the native-resolution renderer.
  hitShapes(){
    const s=this.rig.viewState(),v=s.bodyVisual(),shapes=[];
    const vulnerable=this.rig.vulnerable();
    const core=vulnerable==="core"?"core":null;
    const center={x:s.body.x+v.x,y:s.body.y+v.y},head=this.rig.headHitCenter();
    // Prioritize the vulnerable grapple arm over overlapping armor, then
    // prefer the head/body at their centers. Remaining visible limbs are
    // armored before meltdown and share the core pool afterward.
    for(const l of s.legs.filter(l=>!l.broken)){
      const {h,k,f}=s.visualLeg(l),lift=l===s.ai.leg?0:l.lift;
      const knee={x:k.x,y:k.y-lift*.65},foot={x:f.x,y:f.y-lift};
      const exposed=vulnerable==="leg"&&l===s.ai.leg;
      const part=exposed?l:core,visualPart=exposed?undefined:"limb";
      shapes.push({part,visualPart,a:h,b:knee,r:4},{part,visualPart,a:knee,b:foot,r:4},{part,visualPart,a:foot,b:foot,r:5});
    }
    const pipe=s.chimneyBase(),mouth=s.chimneyMouth();
    shapes.push({part:core,visualPart:"body",a:center,b:center,r:17},{part:core,visualPart:"head",a:head,b:head,r:8},
      {part:core,visualPart:"limb",a:pipe,b:mouth,r:4});
    return shapes;
  }

  // Find a hit of a swept point in chronological order. Radius includes the projectile width.
  shotHit(projectile){
    if(this.z>=8&&projectile.z+(projectile.height||8)<=this.z)return null;
    const b=projectile.getBounds(),end=this.rig.localPoint({x:b.x+b.w/2,y:b.y+b.h/2});
    const start=projectile.previousCenter?this.rig.localPoint(projectile.previousCenter):end;
    const radius=Math.max(b.w,b.h)/2, shapes=this.hitShapes();
    const n=Math.max(1,Math.ceil(Math.hypot(end.x-start.x,end.y-start.y)));
    for(let i=0;i<=n;i++){
      const p={x:start.x+(end.x-start.x)*i/n,y:start.y+(end.y-start.y)*i/n};
      const hits=shapes.filter(q=>widowPointSegmentDistance(p,q.a,q.b)<=q.r+radius);
      const shape=this.pickHitShape(hits,p);
      if(shape)return {part:shape.part,visualPart:shape.visualPart,point:p};
    }
    return null;
  }

  slashHit(box){
    if(this.z>=8)return null;
    const origin=this.rig.localPoint(box),r={x:origin.x,y:origin.y,w:box.w,h:box.h};
    const shapes=this.hitShapes();
    const hits=shapes.map(q=>({q,point:widowCapsuleRectHit(q,r)})).filter(h=>h.point);
    const shape=this.pickHitShape(hits.map(h=>h.q),{x:r.x+r.w/2,y:r.y+r.h/2});
    if(!shape)return null;
    return {part:shape.part,visualPart:shape.visualPart,point:hits.find(h=>h.q===shape).point};
  }

  // Preserve grapple priority. Where the head and body overlap, flash the nearer sprite.
  pickHitShape(hits,point){
    if(!hits.length)return null;
    const exposed=hits.find(q=>q.part&&typeof q.part==="object");
    if(exposed)return exposed;
    const central=hits.filter(q=>q.visualPart==="body"||q.visualPart==="head");
    const choices=central.length?central:hits;
    return choices.reduce((best,q)=>widowPointSegmentDistance(point,q.a,q.b)<widowPointSegmentDistance(point,best.a,best.b)?q:best);
  }

  applyLocatedHit(hit,amount,element,options={}){
    // A self-owned attack or environmental fire is not a blocked hit either.
    if(options.source===this||options.hazard==="fire")return false;
    const dealt=this.rig.applyPartDamage(hit.part,hit.point,amount,element,{...options,visualPart:hit.visualPart});
    const point=this.rig.worldPoint(hit.point);
    this.lastHitFeedback={...point,blocked:dealt<=0};
    if(dealt<=0)this.blockTimer=ENEMY_BLOCK_FRAMES;
    return dealt>0;
  }

  // Unlocated damage (e.g. environmental hazards) cannot damage a protected component.
  takeDamage(amount,fromDir,element=null,options={}){
    if(this.isDead()||this.isSpawning()||this.isWaking())return false;
    const s=this.rig.viewState();
    return this.applyLocatedHit({part:this.rig.vulnerable()==="core"?"core":null,point:s.body},amount,element,options);
  }
  loseHealth(amount){this.takeDamage(amount);}

  damageFromSlash(hitbox,amount,dir,element=null,options={}){
    if(this.isDead()||this.isSpawning()||this.isWaking())return false;
    const hit=this.slashHit(hitbox);if(!hit)return false;
    this.applyLocatedHit(hit,amount,element,options);return true;
  }
  damageFromRam(hitbox,amount,dir,element,cooldown,duration=1,statusElement=element){
    if(this.ramCooldown>0||!this.damageFromSlash(hitbox,amount,dir,element,{duration,statusElement}))return false;
    this.ramCooldown=cooldown;return true;
  }
  isTouchingProjectile(projectile){return this.shotHit(projectile)!==null;}
  damageFromProjectile(projectile){
    if(this.isDead()||this.isSpawning()||this.isWaking()||!projectile.alive||projectile.fallingIntoPit||projectile.hitEnemies.includes(this))return false;
    const hit=this.shotHit(projectile);if(!hit)return false;
    const hurt=this.applyLocatedHit(hit,projectile.damage,projectile.element,{duration:projectile.statusBonus,statusElement:projectile.statusElement===undefined?projectile.element:projectile.statusElement});
    if(hurt&&projectile.pierce>0){projectile.pierce--;projectile.hitEnemies.push(this);}
    else projectile.alive=false;
    return true;
  }
  getHomingTarget(){
    const s=this.rig.viewState(),a=s.ai;
    if(this.rig.vulnerable()==="leg")return this.rig.worldPoint({x:(a.tip.x+s.body.x)/2,y:(a.tip.y+s.body.y)/2});
    return this.getCenter();
  }
}

// Capsule versus rectangle: sample the short segments at <= 1 game pixel; exact circle/rect
// distance at each sample. The extended leg may be hundreds of pixels long.
function widowPointSegmentDistance(p,a,b){
  const dx=b.x-a.x,dy=b.y-a.y,t=Math.max(0,Math.min(1,((p.x-a.x)*dx+(p.y-a.y)*dy)/(dx*dx+dy*dy||1)));
  return Math.hypot(p.x-a.x-t*dx,p.y-a.y-t*dy);
}
function widowCapsuleRectHit(q,r){
  const n=Math.max(1,Math.ceil(Math.hypot(q.b.x-q.a.x,q.b.y-q.a.y)));
  for(let i=0;i<=n;i++){
    const p={x:q.a.x+(q.b.x-q.a.x)*i/n,y:q.a.y+(q.b.y-q.a.y)*i/n};
    const x=Math.max(r.x,Math.min(r.x+r.w,p.x)),y=Math.max(r.y,Math.min(r.y+r.h,p.y));
    if(Math.hypot(x-p.x,y-p.y)<=q.r)return {x,y};
  }
  return null;
}
