describe("Brass Widow", function () {
  let room, boss, player;
  const zero = () => new p5.Vector(0, 0);
  beforeEach(function () {
    room = new TemplateRoom(112, 64, parseRoomTemplate(ROOM_TEMPLATES.find(t => t.name === "boss-brass-widow")));
    room.healthScale = 1.5;
    room.spawnEnemies();
    boss = room.enemies[0];
    player = noDefense(new Player(room.x + 190, room.y + 200));
    player.active.base = { ...player.active.base, def: 3 }; // takes 3 off each tick of a grab
    for(let i=0;i<200&&boss.rig.ai.state==="startup";i++)boss.update(player,room);
    boss.rig.ai.time=0;
    boss.rig.ai.elapsed=0;

  });

  function expose(leg) {
    const s = boss.rig.viewState(), h = s.world(leg.hip);
    s.ai.leg = leg; s.ai.tip = { x: h.x + leg.side * 80, y: h.y };
    s.ai.state = "stuck"; s.ai.time = 0;
    return boss.rig.worldPoint({ x: h.x + leg.side * 45, y: h.y });
  }
  function slashAt(point, damage, element = null) {
    return boss.damageFromSlash({ x: point.x - 3, y: point.y - 3, w: 6, h: 6 }, damage, zero(), element);
  }
  function breakBoth() {
    for (const leg of boss.rig.legs.filter(l => l.row === 2)) {
      expect(slashAt(expose(leg), 100)).toBeTrue();
    }
  }

  it("spawns as a single scaled enemy with combined health and a native rig", function () {
    expect(boss instanceof BrassWidow).toBeTrue();
    expect(room.enemies.length).toBe(1);
    expect(boss.maxHealth).toBe(96);
    expect(boss.health).toBe(96);
    expect(boss.rig.legs.filter(l => l.row === 2).map(l => l.hp)).toEqual([24,24]);
    expect(boss.rig.ai.core).toBe(48);
  });
  it("blocks damage, burn, and direct health loss before the claws break", function () {
    expect(slashAt(boss.getCenter(), 8, "Fire")).toBeTrue();
    expect(boss.lastHitFeedback.blocked).toBeTrue();
    expect(boss.health).toBe(96);
    boss.loseHealth(100);
    expect(boss.health).toBe(96);
    expect(boss.statuses.has("Fire")).toBeFalse();
  });
  it("routes damage to the struck claw, records impact position and prevents overflow", function () {
    const leg=boss.rig.legs.find(l=>l.row===2), p=expose(leg);
    expect(slashAt(p, 3)).toBeTrue();
    expect(leg.hp).toBe(21);
    expect(boss.health).toBe(93);
    expect(Math.abs(boss.lastHitFeedback.x - p.x)).toBeLessThanOrEqual(3);
    expect(slashAt(p, 100)).toBeTrue();
    expect(leg.broken).toBeTrue();
    expect(boss.health).toBe(72);
    expect(boss.rig.ai.core).toBe(48);
  });
  it("detects a fast projectile sweeping across an extended leg", function () {
    const leg=boss.rig.legs.find(l=>l.row===2),p=expose(leg);
    const shot=new Projectile(p.x,p.y+18,new p5.Vector(0,1),3);
    shot.previousCenter={x:p.x,y:p.y-18};
    expect(boss.damageFromProjectile(shot)).toBeTrue();
    expect(shot.alive).toBeFalse();
    expect(leg.hp).toBe(21);
  });
  it("unlocks the head and core only after both claws break; dies as one enemy", function () {
    breakBoth();
    expect(boss.health).toBe(48);
    expect(boss.rig.phase()).toBe(3);
    const head=boss.rig.worldPoint(boss.rig.headHitCenter());
    expect(slashAt(head, 6)).toBeTrue();
    expect(boss.health).toBe(42);
    boss.rig.ai.state="charge";
    expect(slashAt(boss.getCenter(), 6)).toBeTrue();
    expect(boss.health).toBe(36);
    expect(boss.lastHitFeedback.blocked).toBeFalse();
    expect(slashAt(boss.getCenter(), 100)).toBeTrue();
    expect(removeDeadEnemies(room)).toEqual([boss]);
    expect(room.enemies.length).toBe(0);
  });
  it("reacts on the exposed core, and leaves the aura alone on armor", function () {
    boss.statuses.apply("Ice");
    slashAt(boss.getCenter(), 10, "Fire");
    expect(boss.statuses.aura.element).toBe("Ice");
    breakBoth();
    const before = boss.health;
    expect(slashAt(boss.getCenter(), 10, "Fire")).toBeTrue();
    // resisted Fire (half) and Melt (double)
    expect(before - boss.health).toBe(10);
    expect(boss.lastReaction.reaction).toBe("melt");
    expect(boss.statuses.aura.element).toBeNull();
  });
  it("feeds 0 and actual part damage through the existing damage-number pipeline", function () {
    const run=new Run({start:room});
    boss.wakeTimer=0;
    const center=boss.getCenter();
    slashAt(center,5);
    run.recordHit(boss,0,true,1);
    expect(run.feel.numbers[0].amount).toBe(0);
    expect(run.feel.numbers[0].blocked).toBeTrue();
    const leg=boss.rig.legs.find(l=>l.row===2),p=expose(leg);
    slashAt(p,3);
    run.recordHit(boss,3,true);
    expect(run.feel.numbers[1].amount).toBe(3);
    expect(run.feel.numbers[1].blocked).toBe(undefined);
    expect(Math.abs(run.feel.numbers[1].x - p.x)).toBeLessThanOrEqual(3);
  });
  it("stuns only the caught player and clears its owned stun on interruption", function () {
    boss.update(player,room);
    player.applyStun(57,boss);
    const old=player.pos.copy();
    player.move(new p5.Vector(1,0),room);
    expect(player.pos.x).toBe(old.x);
    expect(player.fire(new p5.Vector(1,0))).toBeNull();
    expect(player.jump()).toBeFalse();
    boss.stun(10);
    expect(player.isStunned()).toBeFalse();
  });
  it("uses both seeded Ember Vault boss types and never chooses the spider earlier", function () {
    const types=new Set();
    for(let seed=1;seed<=16;seed++){
      const d=generateDungeonFor(2,{seed});
      const t=d.boss.template.spawns.filter(s=>ENEMY_TYPES[s.type].boss);
      expect(t.length).toBe(1);
      types.add(t[0].type);
      expect(generateDungeonFor(2,{seed}).boss.template.name).toBe(d.boss.template.name);
    }
    expect(types.has("BrassWidow")).toBeTrue();
    expect(types.has("DemonKnight")).toBeTrue();
    for(let i=0;i<2;i++)expect(templatesForDungeon(DUNGEON_DEFINITIONS[i]).some(t=>t.name==="boss-brass-widow")).toBeFalse();
  });
  it("runs the procedural rig and attack state machine for 600 native frames without leaving the room", function () {
    player.invulnFrames=10000;
    const states=new Set();
    for(let frame=0;frame<600;frame++){
      boss.update(player,room);
      states.add(boss.rig.ai.state);
      expect(Number.isFinite(boss.pos.x)&&Number.isFinite(boss.pos.y)).toBeTrue();
      expect(room.collidesWithWall(boss.getBounds())).toBeFalse();
    }
    expect(states.size).toBeGreaterThan(2);
  });
  it("holds a player hit by a real claw launch and applies two damage ticks before release", function () {
    boss.rig.ai.nonGrapples=1;
    boss.rig.ai.time=.8;
    const initialHp=player.health;
    let grabbed=false;
    for(let i=0;i<120;i++){
      boss.update(player,room);
      if(boss.rig.ai.state==="grabbed"){grabbed=true;break;}
      player.update(room);
    }
    expect(grabbed).toBeTrue();
    expect(player.isStunned()).toBeTrue();
    expect(player.health).toBe(initialHp-1);
    const hp=player.health, pos=player.pos.copy();
    for(let i=0;i<40;i++){boss.update(player,room);player.update(room);}
    expect(player.isStunned()).toBeTrue();
    expect(player.pos.dist(pos)).toBeLessThanOrEqual(.01);
    for(let i=0;i<25;i++){boss.update(player,room);player.update(room);}
    expect(player.isStunned()).toBeFalse();
    expect(player.health).toBe(hp-2);
    const cues=boss.rig.drainSounds();
    expect(cues.filter(n=>n==="widow_grapple_launch").length).toBe(1);
    expect(cues.filter(n=>n==="widow_grab").length).toBe(1);
    expect(cues.filter(n=>n==="widow_crush").length).toBe(2);
  });

  it("telegraphs a 360 fire burst, hits once, and leaves the boss grounded", function () {
    const c=boss.getCenter();
    player.pos.set(c.x-player.length/2,c.y+57-player.width/2);
    boss.rig.ai.time=.8;
    const hp=player.health, start=boss.getCenter();
    let active=false;
    for(let i=0;i<100;i++){
      boss.update(player,room);
      expect(boss.z).toBe(0);
      if(boss.rig.ai.state==="fireWindup")expect(player.health).toBe(hp);
      if(boss.rig.ai.state==="fireBurst")active=true;
      if(active&&boss.rig.ai.state==="recover")break;
    }
    expect(active).toBeTrue();
    expect(boss.getCenter().dist(start)).toBeLessThanOrEqual(.01);
    expect(player.health).toBe(hp-2);
  });

  it("meltdown emits two separate waves with the same range and damage", function () {
    breakBoth();
    const c=boss.getCenter(),hp=player.health;
    player.pos.set(c.x-36-player.length/2,c.y-player.width/2);
    boss.rig.ai.state="position";boss.rig.ai.time=.8;
    let first=false,second=false,gap=false;
    for(let i=0;i<180;i++){
      boss.update(player,room);
      const ai=boss.rig.ai;
      if(ai.state==="fireBurst"){
        expect(ai.fireMax).toBe(94);
        if(ai.fireWave===1)first=true;
        if(ai.fireWave===2)second=true;
      }
      if(ai.state==="fireRepeat")gap=true;
      // Allow the normal player invulnerability countdown to expire while keeping a fixed test target.
      player.update(room);
      player.pos.set(c.x-65-player.length/2,c.y-player.width/2);
      if(second&&ai.state==="recover")break;
    }
    expect(first&&gap&&second).toBeTrue();
    expect(player.health).toBe(hp-6);
    expect(boss.rig.drainSounds().filter(n=>n==="widow_furnace_explosion").length).toBe(2);
  });

  it("lets players jump over a fire wave without taking damage", function () {
    const c=boss.getCenter(),hp=player.health;
    player.pos.set(c.x-player.length/2,c.y-57-player.width/2);
    boss.rig.ai.time=.8;
    let active=false;
    for(let i=0;i<100;i++){
      player.z=12;
      boss.update(player,room);
      if(boss.rig.ai.state==="fireBurst")active=true;
      if(active&&boss.rig.ai.state==="recover")break;
    }
    expect(active).toBeTrue();
    expect(player.health).toBe(hp);
  });

  it("resolves a normal projectile against parts through Run.update, rewards one kill and clears the room", function () {
    const run=new Run({start:room});
    boss.wakeTimer=0;
    run.player.pos.set(room.x+100,room.y+80);
    run.player.invulnFrames=1000;
    function shootAt(point,damage) {
      const shot=new Projectile(point.x-5,point.y,new p5.Vector(1,0),damage);
      run.projectiles.push(shot);
      run.update({move:zero(),fire:zero()});
    }
    shootAt(boss.getCenter(),3);
    expect(run.feel.numbers.some(n=>n.amount===0)).toBeTrue();
    expect(boss.health).toBe(96);
    for(const leg of boss.rig.legs.filter(l=>l.row===2))shootAt(expose(leg),100);
    expect(boss.health).toBe(48);
    expect(run.stats.kills).toBe(0);
    expect(room.cleared).toBeFalse();
    shootAt(boss.getCenter(),100);
    expect(run.sounds.filter(name=>name==="widow_death").length).toBe(1);
    expect(run.stats.kills).toBe(1);
    expect(room.bossDefeated).toBeTrue();
    expect(room.cleared).toBeTrue();
    expect(room.items.length).toBeGreaterThan(0);
    run.update({move:zero(),fire:zero()});
    expect(run.sounds.filter(name=>name==="widow_death").length).toBe(0);
    expect(run.stats.kills).toBe(1);
  });

  it("flashes only the damaged claw and decays on the native hit-flash clock", function () {
    const claws=boss.rig.legs.filter(l=>l.row===2);
    slashAt(expose(claws[0]),3);
    expect(claws[0].hurtFlash).toBeCloseTo(ENEMY_HURT_FRAMES/60,6);
    expect(claws[1].hurtFlash||0).toBe(0);
    expect(boss.rig.ai.coreFlash||0).toBe(0);
    expect(boss.rig.ai.headFlash||0).toBe(0);
    for(let i=0;i<ENEMY_HURT_FRAMES+1;i++)boss.update(player,room);
    expect(claws[0].hurtFlash).toBe(0);
  });

  it("flashes the armored body blue and the vulnerable head red independently", function () {
    slashAt(boss.getCenter(),3);
    expect(boss.rig.ai.coreBlockFlash).toBeCloseTo(ENEMY_BLOCK_FRAMES/60,6);
    expect(boss.rig.ai.coreFlash||0).toBe(0);
    expect(boss.rig.ai.headBlockFlash||0).toBe(0);
    breakBoth();
    slashAt(boss.rig.worldPoint(boss.rig.headHitCenter()),3);
    expect(boss.rig.ai.headFlash).toBeCloseTo(ENEMY_HURT_FRAMES/60,6);
    expect(boss.rig.ai.coreFlash||0).toBe(0);
    slashAt(boss.getCenter(),3);
    expect(boss.rig.ai.coreFlash).toBeCloseTo(ENEMY_HURT_FRAMES/60,6);
    expect(boss.health).toBe(42);
  });

  it("moves the furnace light with the pose and makes the open furnace brighter", function () {
    const closed=boss.rig.furnaceLight(),c=boss.getCenter();
    expect(closed.x).toBeCloseTo(c.x,6);
    expect(closed.y).toBeCloseTo(c.y,6);
    breakBoth();
    const open=boss.rig.furnaceLight();
    expect(open.r).toBeGreaterThan(closed.r);
    expect(open.glowAlpha).toBeGreaterThan(closed.glowAlpha);
    const s=boss.rig.viewState();
    s.body.x+=15;s.body.y+=8;
    const moved=boss.rig.furnaceLight();
    expect(moved.x-open.x).toBeCloseTo(15,6);
    expect(moved.y-open.y).toBeCloseTo(8,6);
  });

  it("keeps the exposed core vulnerable throughout every grounded attack and pursuit state", function () {
    breakBoth();
    for (const state of ["position","chargeWindup","charge","fireWindup","fireBurst","recover"]) {
      boss.rig.ai.state=state;
      boss.rig.ai.time=0;
      const pose=boss.rig.viewState(),v=pose.bodyVisual();
      const point=boss.rig.worldPoint({x:pose.body.x+v.x,y:pose.body.y+v.y});
      const before=boss.health;
      expect(slashAt(point,1)).toBeTrue();
      expect(boss.health).toBe(before-1);
      expect(boss.lastHitFeedback.blocked).toBeFalse();
      const head=boss.rig.worldPoint(boss.rig.headHitCenter());
      const shot=new Projectile(head.x,head.y,new p5.Vector(1,0),1);
      expect(boss.damageFromProjectile(shot)).toBeTrue();
      expect(boss.health).toBe(before-2);
      expect(boss.lastHitFeedback.blocked).toBeFalse();
    }
  });

  it("resists direct Fire and is immune to lingering burn in both combat phases", function () {
    player.invulnFrames=100000;
    const leg=boss.rig.legs.find(l=>l.row===2);
    expect(slashAt(expose(leg),6,"Fire")).toBeTrue();
    expect(leg.hp).toBe(21);
    const armoredHp=boss.health;
    for(let i=0;i<240;i++)boss.update(player,room);
    expect(boss.health).toBe(armoredHp);
    expect(leg.hp).toBe(21);
    expect(boss.statuses.has("Fire")).toBeFalse();
    breakBoth();
    const s=boss.rig.viewState();
    s.ai.state="position";
    const before=boss.health;
    expect(slashAt(boss.getCenter(),4,"Fire")).toBeTrue();
    expect(boss.health).toBe(before-2);
    const shot=new Projectile(boss.getCenter().x,boss.getCenter().y,new p5.Vector(1,0),4);
    shot.element="Fire";shot.statusElement="Fire";shot.statusBonus=2;
    expect(boss.damageFromProjectile(shot)).toBeTrue();
    expect(boss.health).toBe(before-4);
    for(let i=0;i<480;i++)boss.update(player,room);
    expect(boss.health).toBe(before-4);
    expect(boss.statuses.has("Fire")).toBeFalse();
  });

  it("resists fire and remains weak to ice", function () {
    const leg=boss.rig.legs.find(l=>l.row===2),p=expose(leg);
    expect(slashAt(p,6,"Fire")).toBeTrue();
    expect(leg.hp).toBe(21);
    boss.statuses.aura.clear(); // so the Fire just dealt sets off no reaction
    expect(slashAt(p,6,"Ice")).toBeTrue();
    expect(leg.hp).toBe(9);
  });

  it("deals two damage through starter armor with a committed charge", function () {
    breakBoth();
    const c=boss.getCenter();
    player.pos.set(c.x+100-player.length/2,c.y-player.width/2);
    const s=boss.rig.viewState();
    s.body.a=-Math.PI/2;
    s.ai.state="position";s.ai.time=.8;
    const hp=player.health;
    let charged=false;
    for(let i=0;i<150;i++){
      boss.update(player,room);
      if(s.ai.state==="charge")charged=true;
      if(charged&&s.ai.state==="recover")break;
    }
    expect(charged).toBeTrue();
    expect(player.health).toBe(hp-2);
    expect(s.ai.openFor).toBeCloseTo(.40,6);
  });

  it("walks in cardinal steps across native frames while pursuing an offset player", function () {
    const c=boss.getCenter();
    player.pos.set(c.x+110-player.length/2,c.y+85-player.width/2);
    player.invulnFrames=10000;
    let moved=0;
    for(let i=0;i<160;i++){
      const before=boss.getCenter(),state=boss.rig.ai.state;
      boss.update(player,room);
      if(state!=="position"||boss.rig.ai.state!=="position")break;
      const after=boss.getCenter(),dx=Math.abs(after.x-before.x),dy=Math.abs(after.y-before.y);
      expect(Math.min(dx,dy)).toBeLessThanOrEqual(.000001);
      moved+=dx+dy;
    }
    expect(moved).toBeGreaterThan(5);
  });

  it("locks the dash to a cardinal lane even when the player is slightly offset", function () {
    breakBoth();
    const c=boss.getCenter(),s=boss.rig.viewState();
    player.pos.set(c.x+100-player.length/2,c.y+12-player.width/2);
    s.body.a=-Math.PI/2;s.ai.state="position";s.ai.time=.8;
    let charged=false;
    for(let i=0;i<150;i++){
      const before=boss.getCenter();
      boss.update(player,room);
      if(s.ai.state==="charge"){
        charged=true;
        expect(Math.min(Math.abs(s.ai.chargeEnd.x-s.ai.chargeStart.x),Math.abs(s.ai.chargeEnd.y-s.ai.chargeStart.y))).toBe(0);
        expect(Math.abs(boss.getCenter().y-before.y)).toBeLessThanOrEqual(.000001);
      }
      if(charged&&s.ai.state==="recover")break;
    }
    expect(charged).toBeTrue();
  });

  it("matches the fire radius to peak windup lighting and cannot damage beyond the lit boundary", function () {
    const c=boss.getCenter(),hp=player.health;
    player.pos.set(c.x-player.length/2,c.y+57-player.width/2);
    boss.rig.ai.time=.8;
    let active=false;
    for(let i=0;i<120;i++){
      boss.update(player,room);
      const ai=boss.rig.ai;
      if(ai.state==="fireWindup"){
        expect(boss.rig.furnaceLight().glowRadius).toBeLessThanOrEqual(ai.fireMax);
        // Leave the illuminated range, including the player's collision radius.
        player.pos.set(c.x-player.length/2,c.y+ai.fireMax+1-player.width/2);
      }
      if(ai.state==="fireBurst"){
        expect(boss.rig.furnaceLight().glowRadius).toBe(ai.fireMax);
        const origin=boss.rig.worldPoint(ai.fireOrigin),light=boss.rig.furnaceLight();
        expect(light.x).toBeCloseTo(origin.x,6);
        expect(light.y).toBeCloseTo(origin.y,6);
        active=true;
        expect(ai.fireRadius).toBeLessThanOrEqual(ai.fireMax);
      }
      if(active&&ai.state==="recover")break;
    }
    expect(active).toBeTrue();
    expect(player.health).toBe(hp);
  });

  it("restricts held damage to the active stun owner without altering i-frames", function () {
    const initial=player.health;
    expect(player.takeHeldDamage(4,boss)).toBeFalse();
    player.applyStun(57,boss);
    const protection=player.invulnFrames;
    expect(player.takeHeldDamage(4,{})).toBeFalse();
    expect(player.takeHeldDamage(4,boss)).toBeTrue();
    expect(player.health).toBe(initial-1);
    expect(player.invulnFrames).toBe(protection);
    expect(player.knockbackTimer).toBe(0);
    player.clearStun(boss);
    expect(player.takeHeldDamage(4,boss)).toBeFalse();
  });

  it("spawns folded and invulnerable, unfolds, and ignites before attacking", function () {
    const fresh=new TemplateRoom(112,64,parseRoomTemplate(ROOM_TEMPLATES.find(t=>t.name==="boss-brass-widow")));
    fresh.healthScale=1.5;fresh.spawnEnemies();
    const e=fresh.enemies[0],c=e.getCenter(),hp=player.health;
    expect(e.rig.ai.state).toBe("startup");
    const pose=e.rig.viewState(),l=e.rig.legs[0],initial=pose.visualLeg(l);
    expect(pose.dist(initial.h,initial.f)).toBeLessThan(8);
    const dim=e.rig.furnaceLight().r;
    const shot=new Projectile(c.x,c.y+15,new p5.Vector(1,0),100);
    expect(e.damageFromProjectile(shot)).toBeTrue();
    expect(e.lastHitFeedback.blocked).toBeTrue();
    expect(e.health).toBe(96);
    expect(e.rig.applyPartDamage(e.rig.legs.find(l=>l.row===2),pose.body,999)).toBe(0);
    for(let i=0;i<30;i++){e.update(player,fresh);expect(e.rig.ai.state).toBe("startup");}
    expect(e.rig.viewState().startupIgnition()).toBe(0);
    for(let i=0;i<125;i++){e.update(player,fresh);expect(e.rig.ai.state).toBe("startup");}
    expect(e.rig.furnaceLight().r).toBeGreaterThan(dim);
    expect(pose.dist(pose.visualLeg(l).h,pose.visualLeg(l).f)).toBeGreaterThan(5);
    for(let i=0;i<20&&e.rig.ai.state==="startup";i++)e.update(player,fresh);
    expect(e.rig.ai.state).toBe("position");
    expect(e.rig.ai.attacks).toBe(0);
    expect(e.health).toBe(96);
    expect(player.health).toBe(hp);
  });

  it("does not leave a fire trail during an armored charge", function () {
    const c=boss.getCenter(),s=boss.rig.viewState();
    player.pos.set(c.x+100-player.length/2,c.y-player.width/2);
    s.body.a=-Math.PI/2;s.ai.state="position";s.ai.time=.8;
    player.invulnFrames=10000;
    let charged=false;
    for(let i=0;i<150;i++){
      boss.update(player,room);
      if(s.ai.state==="charge")charged=true;
      expect(boss.rig.viewState().fireTrail.length).toBe(0);
      if(charged&&s.ai.state==="recover")break;
    }
    expect(charged).toBeTrue();
  });

  it("leaves a damaging trail only on meltdown charges, and fades it away", function () {
    breakBoth();
    const c=boss.getCenter(),s=boss.rig.viewState();
    player.pos.set(c.x+100-player.length/2,c.y-player.width/2);
    s.body.a=-Math.PI/2;s.ai.state="position";s.ai.time=.8;
    player.invulnFrames=10000;
    for(let i=0;i<150;i++){
      boss.update(player,room);
      if(s.ai.state==="recover"&&boss.rig.viewState().fireTrail.length>0)break;
    }
    const trail=boss.rig.viewState().fireTrail;
    expect(trail.length).toBeGreaterThan(5);
    expect(Math.abs(trail[0].y-trail[trail.length-1].y)).toBeLessThanOrEqual(.000001);
    const p=boss.rig.worldPoint(trail[0]),hp=player.health;
    player.pos.set(p.x-player.length/2,p.y-player.width/2);
    player.invulnFrames=0;
    s.ai.openFor=10;s.ai.state="recover";s.ai.time=0;
    player.z=12;
    boss.update(player,room);
    expect(player.health).toBe(hp);
    player.z=0;
    boss.update(player,room);
    expect(player.health).toBe(hp-1);
    player.invulnFrames=10000;
    const bossHp=boss.health;
    // Put the chassis directly over its own flames during recovery.
    s.body.x=trail[0].x;s.body.y=trail[0].y;
    boss.pos.set(p.x-boss.length/2,p.y-boss.width/2);
    boss.update(player,room);
    expect(boss.health).toBe(bossHp);
    expect(s.TRAIL_LIFE).toBe(8);
    for(let i=0;i<240;i++)boss.update(player,room);
    expect(boss.rig.viewState().fireTrail.length).toBeGreaterThan(0);
    for(let i=0;i<250;i++)boss.update(player,room);
    expect(boss.rig.viewState().fireTrail.length).toBe(0);
  });

  it("restores the original single-control-point grapple swing", function () {
    const c=boss.getCenter(),s=boss.rig.viewState();
    player.pos.set(c.x+45-player.length/2,c.y+52-player.width/2);
    player.invulnFrames=10000;
    s.ai.nonGrapples=1;s.ai.time=.8;
    let swept=false,length=0;
    for(let i=0;i<300;i++){
      const old=boss.getCenter();
      boss.update(player,room);
      if(s.ai.state==="sweep"){
        swept=true;length+=boss.getCenter().dist(old);
        expect(s.ai.curve.control2).toBe(undefined);
        expect(s.ai.sweepDuration).toBeLessThanOrEqual(1.05);
        expect(room.collidesWithWall(boss.getBounds())).toBeFalse();
      }
      if(swept&&s.ai.state==="stuck")break;
    }
    expect(swept).toBeTrue();
    expect(length).toBeGreaterThan(20);
    expect(s.ai.state).toBe("stuck");
  });

  it("keeps fire opaque through the first 75 percent then fades to zero", function () {
    const s=boss.rig.viewState();
    s.ai.fireMax=64;
    for(const r of [0,16,32,48]){s.ai.fireRadius=r;expect(s.fireWaveOpacity()).toBe(1);}
    s.ai.fireRadius=56;expect(s.fireWaveOpacity()).toBeCloseTo(.5,6);
    s.ai.fireRadius=64;expect(s.fireWaveOpacity()).toBe(0);
  });

  it("emits moving fire lights and dims both glow and illumination near the wave endpoint", function () {
    const s=boss.rig.viewState(),ai=s.ai;
    expect(boss.rig.hazardLights().length).toBe(0);
    ai.state="fireBurst";ai.fireOrigin={x:s.body.x,y:s.body.y};
    ai.fireMax=64;ai.fireRadius=48;ai.fireLimits=Array(120).fill(1000);
    const bright=boss.rig.hazardLights();
    expect(bright.length).toBeGreaterThan(1);
    expect(bright.length).toBeLessThanOrEqual(24);
    expect(Math.hypot(bright[0].x-s.body.x-s.ox,bright[0].y-s.body.y-s.oy)).toBeCloseTo(42,6);
    ai.fireRadius=56;
    const dim=boss.rig.hazardLights();
    expect(dim[0].strength).toBeLessThan(bright[0].strength);
    expect(dim[0].glowAlpha).toBeLessThan(bright[0].glowAlpha);
    ai.fireRadius=64;
    expect(boss.rig.hazardLights().length).toBe(0);
  });

  it("lights each fire trail patch and fades its glow and darkness cutout", function () {
    const s=boss.rig.viewState();
    s.fireTrail.push({x:s.body.x,y:s.body.y,age:0});
    const bright=boss.rig.hazardLights()[0];
    s.fireTrail[0].age=s.TRAIL_LIFE*.8;
    const dim=boss.rig.hazardLights()[0];
    expect(dim.r).toBeLessThan(bright.r);
    expect(dim.strength).toBeLessThan(bright.strength);
    expect(dim.glowAlpha).toBeLessThan(bright.glowAlpha);
    s.fireTrail[0].age=s.TRAIL_LIFE;
    expect(boss.rig.hazardLights().length).toBe(0);
  });

  it("holds the late fade for at least 16 native frames while the wave still expands", function () {
    const c=boss.getCenter();
    player.pos.set(c.x-player.length/2,c.y+57-player.width/2);
    player.invulnFrames=10000;boss.rig.ai.time=.8;
    let frames=0,last=0,active=false;
    for(let i=0;i<120;i++){
      boss.update(player,room);
      const ai=boss.rig.ai;
      if(ai.state==="fireBurst"){
        active=true;expect(ai.fireRadius).toBeGreaterThanOrEqual(last);last=ai.fireRadius;
        if(ai.fireRadius>ai.fireMax*.75)frames++;
      }
      if(active&&ai.state==="recover")break;
    }
    expect(active).toBeTrue();
    expect(frames).toBeGreaterThanOrEqual(16);
  });

  it("rotates the exposed furnace light with the chassis by default", function () {
    breakBoth();
    const s=boss.rig.viewState();
    s.ai.state="position";s.body.a=Math.PI/2;
    const light=boss.rig.furnaceLight(),v=s.bodyVisual();
    expect(light.x).toBeCloseTo(s.body.x+s.ox+v.x-1,6);
    expect(light.y).toBeCloseTo(s.body.y+s.oy+v.y,6);
  });

  it("ignores dungeon fire traps but still takes damage from spike traps", function () {
    breakBoth();
    const c=boss.getCenter(),hp=boss.health;
    const col=Math.floor((c.x-room.x)/room.tileSize),row=Math.floor((c.y-room.y)/room.tileSize);
    const run={room,player,feel:{numbers:[]}};
    room.area=room.area||{};
    room.traps=[makeTrap("fire",[{col,row}],TRAP_WARN)];
    room.hazardFrame=0;
    updateHazards(run);
    expect(boss.health).toBe(hp);
    expect(run.feel.numbers.length).toBe(0);
    room.traps=[makeTrap("spikes",[{col,row}],TRAP_WARN)];
    updateHazards(run);
    expect(boss.health).toBe(hp-TRAP_ENEMY_DAMAGE);
  });

  it("prefers a dash instead of fire at medium range during meltdown", function () {
    breakBoth();boss.rig.drainSounds();
    const c=boss.getCenter(),s=boss.rig.viewState();
    player.pos.set(c.x+80-player.length/2,c.y-player.width/2);
    s.body.a=-Math.PI/2;s.ai.state="position";s.ai.time=.8;
    boss.update(player,room);
    expect(s.ai.state).toBe("chargeWindup");
    expect(boss.rig.drainSounds()).toEqual(["widow_dash_windup"]);
    expect(boss.rig.drainSounds()).toEqual([]);
  });
  it("reserves meltdown fire for melee range", function () {
    breakBoth();boss.rig.drainSounds();
    const c=boss.getCenter(),s=boss.rig.viewState();
    player.pos.set(c.x-player.length/2,c.y+60-player.width/2);
    s.ai.state="position";s.ai.time=.8;
    boss.update(player,room);
    expect(s.ai.state).toBe("fireWindup");
    expect(boss.rig.drainSounds()).toEqual(["widow_fire_windup"]);
  });
  it("queues claw-break, meltdown and death cues once", function () {
    boss.rig.drainSounds();
    breakBoth();
    expect(boss.rig.drainSounds()).toEqual(["widow_claw_break","widow_meltdown"]);
    expect(slashAt(boss.getCenter(),100)).toBeTrue();
    expect(boss.rig.drainSounds()).toEqual(["widow_death"]);
    expect(boss.rig.drainSounds()).toEqual([]);
  });
  it("starts the wake-up sound once, not once per substep", function () {
    boss.rig.startStartup();boss.rig.drainSounds();
    for(let i=0;i<20;i++)boss.update(player,room);
    expect(boss.rig.drainSounds()).toEqual(["widow_startup"]);
  });

  it("switches from close fire defense to dash just outside the expanded trigger", function () {
    breakBoth();const c=boss.getCenter(),s=boss.rig.viewState();
    s.body.a=-Math.PI/2;s.ai.state="position";s.ai.time=.8;
    player.pos.set(c.x+65-player.length/2,c.y-player.width/2);
    boss.update(player,room);
    expect(s.ai.state).toBe("chargeWindup");
  });

  it("treats the unextended legs as armor, then damages the shared core through all surviving legs", function () {
    const s=boss.rig.viewState();
    const l=s.legs.find(l=>l.row===0);
    const footPoint=l=>{
      const {f}=s.visualLeg(l);
      return boss.rig.worldPoint({x:f.x,y:f.y-l.lift});
    };
    expect(slashAt(footPoint(l),3)).toBeTrue();
    expect(boss.health).toBe(96);
    expect(boss.lastHitFeedback.blocked).toBeTrue();
    breakBoth();
    expect(s.ai.armorBreakFlash).toBeCloseTo(1.2,6);
    for(const leg of s.legs.filter(l=>!l.broken)){
      const before=boss.health,p=footPoint(leg);
      expect(slashAt(p,1)).toBeTrue();
      expect(boss.health).toBe(before-1);
      expect(boss.lastHitFeedback.blocked).toBeFalse();
      expect(s.ai.allFlash).toBeCloseTo(ENEMY_HURT_FRAMES/60,6);
      const shot=new Projectile(p.x,p.y,new p5.Vector(1,0),1);
      expect(boss.damageFromProjectile(shot)).toBeTrue();
      expect(boss.health).toBe(before-2);
    }
    for(let i=0;i<80;i++)boss.update(player,room);
    expect(s.ai.armorBreakFlash).toBe(0);
  });

  it("lights only the currently exposed arm and not armored or broken parts", function () {
    expect(boss.rig.weakPointLights()).toEqual([]);
    const leg=boss.rig.legs.find(l=>l.row===2),p=expose(leg);
    expect(boss.rig.weakPointLights().length).toBeGreaterThan(2);
    expect(boss.rig.weakPointLights().every(l=>l.color[0]===255)).toBeTrue();
    slashAt(p,100);
    expect(boss.rig.weakPointLights()).toEqual([]);
    const other=boss.rig.legs.find(l=>l.row===2&&!l.broken);
    slashAt(expose(other),100);
    expect(boss.rig.weakPointLights()).toEqual([]);
    const mouth=boss.rig.worldPoint(boss.rig.viewState().chimneyMouth()),hp=boss.health;
    expect(slashAt(mouth,1)).toBeTrue();
    expect(boss.health).toBe(hp-1);
  });

  it("rejects self-owned hits and environmental fire at the multipart damage boundary", function () {
    breakBoth();
    const s=boss.rig.viewState(),hp=boss.health;
    boss.lastHitFeedback=null;s.ai.allFlash=0;
    expect(boss.takeDamage(10,null,"Fire",{source:boss})).toBeFalse();
    expect(boss.takeDamage(10,null,null,{hazard:"fire"})).toBeFalse();
    expect(boss.rig.applyPartDamage("core",s.body,10,"Fire",{source:boss})).toBe(0);
    expect(boss.health).toBe(hp);
    expect(boss.statuses.has("Fire")).toBeFalse();
    expect(s.ai.allFlash).toBe(0);
    expect(boss.lastHitFeedback).toBeNull();
    expect(slashAt(boss.getCenter(),4,"Fire")).toBeTrue();
    expect(boss.health).toBe(hp-2);
    expect(boss.statuses.has("Fire")).toBeFalse();
  });

  it("takes no damage over a full run with repeated dashes, trails and fire bursts and no player attacks", function () {
    breakBoth();
    const run=new Run({start:room}),s=boss.rig.viewState();
    boss.wakeTimer=0;run.player.invulnFrames=100000;
    const hp=boss.health;
    let trailFrames=0,overlapFrames=0,fireFrames=0;
    for(let i=0;i<1500;i++){
      const c=boss.getCenter();
      const offset=i%450<300?100:35;
      const x=c.x+offset<room.x+room.width-48?c.x+offset:c.x-offset;
      run.player.pos.set(x-run.player.length/2,c.y-run.player.width/2);
      run.update({move:zero(),fire:zero()});
      const live=boss.rig.viewState();
      if(live.fireTrail.length){trailFrames++;
        if(live.fireTrail.some(p=>Math.hypot(p.x-live.body.x,p.y-live.body.y)<=live.TRAIL_RADIUS))overlapFrames++;
      }
      if(live.ai.state==="fireBurst")fireFrames++;
      expect(boss.health).toBe(hp);
      expect(boss.statuses.has("Fire")).toBeFalse();
    }
    expect(s.ai.charges).toBeGreaterThan(1);
    expect(trailFrames).toBeGreaterThan(100);
    expect(overlapFrames).toBeGreaterThan(10);
    expect(fireFrames).toBeGreaterThan(10);
  });

});
