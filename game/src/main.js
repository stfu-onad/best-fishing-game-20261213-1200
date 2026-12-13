// TIDELINE — Dawn Ledger Fishing. An original static canvas game: cast, wait, hook, reel.
// Keyboard + mouse, no network, no libraries. Deterministic with ?seed=N; ?shot=cover|play|catch|shop
// stages real game states for the dossier screenshots.
import { W, H, WATER_Y, FLOOR_Y, DAY_SECONDS, SPECIES, BAITS, UPGRADES, FONT, SANS } from './config.js';
import { sfx, setMuted, isMuted } from './audio.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const SHOT = params.get('shot');
let seed = (parseInt(params.get('seed') || '7', 10) || 7) >>> 0;
function rng(){ seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }
const rr = (a,b)=>a+rng()*(b-a), clamp=(v,a,b)=>Math.max(a,Math.min(b,v)), lerp=(a,b,t)=>a+(b-a)*t;
function pickSpecies(rareBoost){
  let total=0; const ws=SPECIES.map(s=>{ const w=s.rarity*Math.pow(1.55, rareBoost*(SPECIES.indexOf(s)/2)); total+=w; return w; });
  let x=rng()*total; for(let i=0;i<SPECIES.length;i++){ x-=ws[i]; if(x<=0) return SPECIES[i]; } return SPECIES[0];
}

const S = {
  screen:'title', panel:null, paused:false, t:0, day:1, dayT:DAY_SECONDS, quota:180,
  coins:25, earnedToday:0, catches:[], totalCaught:0, best:null, combo:0,
  bait:0, baitStock:[99,3,2], upgrades:{rod:0,line:0,lure:0,cooler:0},
  aim:-0.72, power:0, charging:false, chargeDir:1,
  phase:'aim', // aim | flying | waiting | bite | reeling | card
  bobber:{x:0,y:0,vx:0,vy:0}, hookDepth:0, waitT:0, nibbleT:0, biteT:0, targetFish:null,
  hooked:null, tension:0.25, slackT:0, surgeT:0, card:null, cardT:0, msg:'', msgT:0,
  mouse:{x:900,y:200,down:false}, keys:{}, fish:[], particles:[], ripples:[], bubbles:[],
  wind:0, windT:0, perfect:false, casts:0, hookedCount:0, escaped:0, snapped:0,
};
const ROD_TIP = { x:368, y:176 };
function say(m){ S.msg=m; S.msgT=3.2; statusEl.textContent=m; } // also announced to screen readers
function newFish(anywhere){
  const sp = pickSpecies(0.4);
  return { sp, x: anywhere? rr(380,1240) : (rng()<0.5?360:1250), y: rr(sp.depth[0],sp.depth[1]),
    dir: rng()<0.5?-1:1, speed: rr(18,42)*(1+sp.fight*0.25), phase: rr(0,6.28), state:'swim', scared:0 };
}
for(let i=0;i<15;i++) S.fish.push(newFish(true));
for(let i=0;i<40;i++) S.bubbles.push({x:rr(340,1260),y:rr(WATER_Y+20,FLOOR_Y),r:rr(1,3.4),s:rr(8,26)});

function dayLength(){ return DAY_SECONDS + S.upgrades.cooler*15; }
function startDay(){
  S.screen='play'; S.panel=null; S.phase='aim'; S.dayT=dayLength(); S.earnedToday=0; S.catches=[];
  S.quota = 150 + S.day*60; S.hooked=null; S.targetFish=null; S.card=null; S.combo=0;
  say('Day '+S.day+' — earn '+S.quota+' coins before dusk. Hold SPACE or mouse to cast.');
  sfx.dawn();
}
function endDay(){
  S.screen='dayend'; S.phase='aim'; S.hooked=null;
  try{ const best=+(localStorage.getItem('tideline.best')||0); if(S.earnedToday>best) localStorage.setItem('tideline.best',String(S.earnedToday)); }catch(e){}
}
function cast(){
  const p = 0.25 + S.power*0.95 + S.upgrades.rod*0.06;
  const sp = 620*p;
  S.bobber = { x:ROD_TIP.x, y:ROD_TIP.y, vx:Math.cos(S.aim)*sp + S.wind*30, vy:Math.sin(S.aim)*sp };
  S.phase='flying'; S.casts++; sfx.cast();
}
function splash(x,big){
  for(let i=0;i<(big?34:18);i++) S.particles.push({x,y:WATER_Y,vx:rr(-90,90),vy:rr(-190,-40),g:520,life:rr(0.35,0.8),t:0,r:rr(1.5,3.6),c:'#dff6ff'});
  S.ripples.push({x,y:WATER_Y+4,r:6,t:0}); sfx.splash(big);
}
function landBobber(){
  S.phase='waiting'; S.waitT=0; S.nibbleT=rr(1.2,3.2); S.hookDepth=rr(46,120);
  splash(S.bobber.x,false);
  // the nearest willing fish notices the bait
  const boost = BAITS[S.bait].rare*0.35 + S.upgrades.lure*0.5;
  let best=null,bd=1e9;
  for(const f of S.fish){ const d=Math.abs(f.x-S.bobber.x)+Math.abs(f.y-(WATER_Y+S.hookDepth))*0.6; if(d<bd){bd=d;best=f;} }
  if(best && rng()<0.92){ best.state='curious'; S.targetFish=best; }
  if(S.bait>0) S.baitStock[S.bait]--;
  say('Bobber down. Watch it — hook the instant it plunges!');
}
function biteNow(){
  S.phase='bite'; S.biteT=1.15; sfx.bite(); splash(S.bobber.x,false);
  say('BITE! Press SPACE / click NOW!');
}
function tryHook(){
  if(S.phase==='bite' && S.targetFish){
    S.hooked=S.targetFish; S.hooked.state='hooked'; S.phase='reeling';
    S.tension=0.35; S.slackT=0; S.surgeT=rr(0.8,1.6); S.hookedCount++;
    S.perfect = S.biteT>0.8; if(S.perfect) S.combo++; else S.combo=0;
    sfx.hook(); splash(S.hooked.x,true);
    say((S.perfect?'PERFECT HOOK! ':'Hooked! ')+S.hooked.sp.name+' — hold to reel, keep tension in the green!');
  } else if(S.phase==='waiting'){
    say('Too soon — you yanked the bait away.'); sfx.escape(); resetCast();
  }
}
function resetCast(){
  if(S.targetFish && S.targetFish.state!=='hooked') S.targetFish.state='swim';
  S.targetFish=null; S.hooked=null; S.phase='aim'; S.power=0; S.tension=0.25;
}
function landCatch(){
  const f=S.hooked, sp=f.sp;
  const weight = +(rr(sp.weight[0],sp.weight[1])).toFixed(1);
  const sizeBonus = 0.7 + (weight-sp.weight[0])/Math.max(0.1,(sp.weight[1]-sp.weight[0]))*0.9;
  let value = Math.round(sp.value*sizeBonus*(1+S.upgrades.cooler*0.12)*(S.perfect?1.25:1));
  const rec={name:sp.name,weight,value,perfect:S.perfect,sp};
  S.catches.push(rec); S.totalCaught++; S.coins+=value; S.earnedToday+=value;
  if(!S.best || value>S.best.value) S.best=rec;
  S.card=rec; S.cardT=3.4; S.phase='card';
  S.fish.splice(S.fish.indexOf(f),1); S.fish.push(newFish(false));
  S.hooked=null; S.targetFish=null;
  splash(330,true); sfx.catchJingle(sp.rarity<=5); setTimeout(()=>sfx.coin(),350);
  say('Caught '+sp.name+' — '+weight+' kg, +'+value+' coins! ('+S.catches.length+' today)');
}
function loseFish(kind){
  if(S.hooked){ S.hooked.state='swim'; S.hooked.scared=2; S.hooked.dir=1; }
  if(kind==='snap'){ S.snapped++; sfx.snap(); say('Line snapped! Ease off when it surges.'); }
  else { S.escaped++; sfx.escape(); say('It slipped the hook — too much slack.'); }
  S.combo=0; resetCast();
}

function update(dt){
  S.t+=dt;
  if(S.msgT>0) S.msgT-=dt;
  // ambient life always swims, even behind title/shop (screenshots stay alive)
  for(const f of S.fish){
    f.phase+=dt*6;
    if(f.state==='swim'){
      f.x+=f.dir*f.speed*dt; f.y+=Math.sin(S.t*0.9+f.phase)*7*dt;
      if(f.x<350){f.dir=1;} if(f.x>1252){f.dir=-1;}
      f.y=clamp(f.y,f.sp.depth[0]-24,f.sp.depth[1]+24);
    } else if(f.state==='curious' && S.phase!=='reeling'){
      const tx=S.bobber.x, ty=WATER_Y+S.hookDepth;
      const dx=tx-f.x, dy=ty-f.y, d=Math.hypot(dx,dy)||1;
      const sp=d>60?95:38;
      f.x+=dx/d*sp*dt; f.y+=dy/d*sp*dt; f.dir=dx>=0?1:-1;
    }
    if(f.scared>0){ f.scared-=dt; f.x+=150*dt; }
  }
  for(const b of S.bubbles){ b.y-=b.s*dt; if(b.y<WATER_Y+8){ b.y=FLOOR_Y-rr(0,40); b.x=rr(340,1260);} }
  S.particles=S.particles.filter(p=>{ p.t+=dt; p.x+=p.vx*dt; p.y+=p.vy*dt; p.vy+=p.g*dt; return p.t<p.life; });
  S.ripples=S.ripples.filter(r=>{ r.t+=dt; r.r+=46*dt; return r.t<1.6; });
  S.windT-=dt; if(S.windT<=0){ S.windT=rr(6,13); S.wind=rr(-1,1); }
  if(S.screen!=='play' || S.paused || S.panel) return;

  S.dayT-=dt; if(S.dayT<=0){ S.dayT=0; endDay(); return; }
  const holding = S.keys[' ']||S.mouse.down;

  if(S.phase==='aim'){
    if(S.keys['arrowleft']||S.keys['a']) S.aim=clamp(S.aim-0.9*dt,-1.25,-0.18);
    if(S.keys['arrowright']||S.keys['d']) S.aim=clamp(S.aim+0.9*dt,-1.25,-0.18);
    if(holding && !S.charging){ S.charging=true; S.power=0; S.chargeDir=1; }
    if(S.charging){
      S.power+=S.chargeDir*dt*1.15;
      if(S.power>=1){S.power=1;S.chargeDir=-1;} if(S.power<=0){S.power=0;S.chargeDir=1;}
      if(!holding){ S.charging=false; cast(); }
    }
  } else if(S.phase==='flying'){
    const b=S.bobber; b.vy+=640*dt; b.x+=b.vx*dt; b.y+=b.vy*dt;
    if(b.y>=WATER_Y && b.vy>0){ b.y=WATER_Y; if(b.x<360) b.x=360; if(b.x>1240)b.x=1240; landBobber(); }
  } else if(S.phase==='waiting'){
    S.waitT+=dt;
    S.bobber.y=WATER_Y+Math.sin(S.t*2.6)*2.5;
    if(S.targetFish){
      const d=Math.hypot(S.targetFish.x-S.bobber.x,S.targetFish.y-(WATER_Y+S.hookDepth));
      if(d<52){ S.nibbleT-=dt; if(S.nibbleT<0.55 && Math.random()<dt*3) sfx.nibble();
        if(S.nibbleT<=0) biteNow(); }
    } else if(S.waitT>7){ say('Nothing biting there. Reel in (R) and cast deeper.'); }
    if(S.keys['r']) resetCast();
  } else if(S.phase==='bite'){
    S.biteT-=dt; S.bobber.y=WATER_Y+16+Math.sin(S.t*30)*3;
    if(S.biteT<=0){ say('Missed it — the bobber pops back up.'); sfx.escape(); resetCast(); }
  } else if(S.phase==='reeling' && S.hooked){
    const f=S.hooked;
    S.surgeT-=dt;
    const surging = S.surgeT<0.55 && S.surgeT>0;
    if(S.surgeT<=-rr(0.4,1.4)) S.surgeT=rr(1.4,2.6)/ (0.7+f.sp.fight*0.4);
    const safeHi = 0.78 + S.upgrades.line*0.05;
    if(holding){ S.tension+=dt*(0.34+f.sp.fight*0.16+(surging?0.55:0)); if(Math.random()<dt*9) sfx.reel(); }
    else S.tension-=dt*0.55;
    if(surging && !holding) S.tension+=dt*0.12;
    S.tension=clamp(S.tension,0,1.15);
    const inGreen = S.tension>0.22 && S.tension<safeHi;
    if(holding && inGreen){
      const pull=(58+S.upgrades.rod*14)*(1.15-f.sp.fight*0.28);
      f.x-=pull*dt; f.y+=(WATER_Y+70-f.y)*dt*0.7;
      if(Math.random()<dt*6) S.ripples.push({x:f.x,y:WATER_Y+4,r:5,t:0});
    } else {
      f.x+= (surging?120:34)*f.sp.fight*dt; f.y+=(f.sp.depth[1]-f.y)*dt*0.35;
    }
    f.dir=-1; f.phase+=dt*10;
    if(S.tension>=1){ loseFish('snap'); return; }
    if(S.tension<0.1){ S.slackT+=dt; if(S.slackT>1.6){ loseFish('escape'); return; } } else S.slackT=0;
    if(f.x<=338){ landCatch(); return; }
    if(f.x>1255) f.x=1255;
  } else if(S.phase==='card'){
    S.cardT-=dt; if(S.cardT<=0){ S.card=null; resetCast(); }
  }
}

// ---------- drawing ----------
function rr2(x,y,w,h,r){ ctx.beginPath(); ctx.moveTo(x+r,y); ctx.arcTo(x+w,y,x+w,y+h,r); ctx.arcTo(x+w,y+h,x,y+h,r); ctx.arcTo(x,y+h,x,y,r); ctx.arcTo(x,y,x+w,y,r); ctx.closePath(); }
function panel(x,y,w,h,fill='rgba(10,32,48,0.82)'){ ctx.fillStyle=fill; rr2(x,y,w,h,14); ctx.fill(); ctx.strokeStyle='rgba(255,220,160,0.35)'; ctx.lineWidth=1.5; ctx.stroke(); }
function text(str,x,y,size=18,color='#fff',align='left',font=SANS,weight='600'){
  ctx.fillStyle=color; ctx.font=weight+' '+size+'px '+font; ctx.textAlign=align; ctx.textBaseline='alphabetic'; ctx.fillText(str,x,y);
}
function dayProgress(){ return 1 - S.dayT/dayLength(); }
function drawScene(){
  const p=SHOT? (SHOT==='shop'?0.62:SHOT==='catch'?0.38:0.18) : (S.screen==='title'?0.14:dayProgress());
  const sky=ctx.createLinearGradient(0,0,0,WATER_Y);
  const stops = p<0.5? ['#2e5f8a','#7fb2d9','#ffd9a0'] : ['#3a4a7d','#c97b63','#ffb37a'];
  sky.addColorStop(0,stops[0]); sky.addColorStop(0.62,stops[1]); sky.addColorStop(1,stops[2]);
  ctx.fillStyle=sky; ctx.fillRect(0,0,W,WATER_Y+2);
  // sun arc
  const sx=lerp(220,1120,p), sy=250-Math.sin(p*Math.PI)*165;
  const glow=ctx.createRadialGradient(sx,sy,8,sx,sy,150);
  glow.addColorStop(0,'rgba(255,236,180,0.95)'); glow.addColorStop(0.25,'rgba(255,205,120,0.45)'); glow.addColorStop(1,'rgba(255,205,120,0)');
  ctx.fillStyle=glow; ctx.fillRect(sx-160,sy-160,320,320);
  ctx.fillStyle='#fff3cf'; ctx.beginPath(); ctx.arc(sx,sy,30,0,7); ctx.fill();
  // clouds + birds
  ctx.fillStyle='rgba(255,255,255,0.75)';
  for(let i=0;i<6;i++){ const cx=((i*263+S.t*7*(1+i*0.13))%1420)-70, cy=44+(i%3)*42;
    for(const [ox,oy,r] of [[0,0,30],[30,4,22],[-30,6,20],[8,-12,22]]){ ctx.beginPath(); ctx.ellipse(cx+ox,cy+oy,r*1.5,r*0.55,0,0,7); ctx.fill(); } }
  ctx.strokeStyle='rgba(30,45,70,0.8)'; ctx.lineWidth=2.4;
  for(let i=0;i<5;i++){ const bx=560+i*95+Math.sin(S.t*0.7+i)*16, by=78+((i*37)%70)+Math.sin(S.t*2+i*2)*4, f=Math.sin(S.t*7+i*2)*6;
    ctx.beginPath(); ctx.moveTo(bx-13,by+f); ctx.quadraticCurveTo(bx,by-7,bx,by); ctx.quadraticCurveTo(bx,by-7,bx+13,by+f); ctx.stroke(); }
  // mountains + pines
  const ridge=(base,amp,col,off)=>{ ctx.fillStyle=col; ctx.beginPath(); ctx.moveTo(0,WATER_Y);
    for(let x=0;x<=W;x+=40) ctx.lineTo(x, base-Math.abs(Math.sin(x*0.004+off))*amp-Math.sin(x*0.013+off*2)*18);
    ctx.lineTo(W,WATER_Y); ctx.closePath(); ctx.fill(); };
  ridge(300,120,'rgba(70,105,140,0.75)',1.7); ridge(316,74,'rgba(43,79,96,0.9)',4.2);
  ctx.fillStyle='#1d4536';
  for(let i=0;i<46;i++){ const x=330+i*21+((i*53)%13), h=26+((i*37)%30);
    ctx.beginPath(); ctx.moveTo(x,WATER_Y+2); ctx.lineTo(x+8,WATER_Y-h); ctx.lineTo(x+16,WATER_Y+2); ctx.fill(); }
  // water
  const wat=ctx.createLinearGradient(0,WATER_Y,0,H);
  wat.addColorStop(0,'#3d94b8'); wat.addColorStop(0.25,'#1f6f96'); wat.addColorStop(0.7,'#123f63'); wat.addColorStop(1,'#0a2a47');
  ctx.fillStyle=wat; ctx.fillRect(0,WATER_Y,W,H-WATER_Y);
  // sun glitter + light rays
  ctx.fillStyle='rgba(255,225,160,0.20)';
  for(let i=0;i<70;i++){ const gx=sx+Math.sin(i*12.9898)*150, gy=WATER_Y+8+((i*47)%170), gw=14+((i*31)%38);
    ctx.fillRect(gx-gw/2+Math.sin(S.t*2+i)*5,gy,gw,2.4); }
  ctx.save(); ctx.globalAlpha=0.10; ctx.fillStyle='#bfeaff';
  for(let i=0;i<5;i++){ ctx.beginPath(); const rx=430+i*180+Math.sin(S.t*0.4+i)*22;
    ctx.moveTo(rx,WATER_Y); ctx.lineTo(rx+52,WATER_Y); ctx.lineTo(rx+150,H); ctx.lineTo(rx+40,H); ctx.fill(); }
  ctx.restore();
  // lake floor, rocks, plants
  ctx.fillStyle='#0d3049'; ctx.beginPath(); ctx.moveTo(0,H); ctx.lineTo(0,FLOOR_Y+16);
  for(let x=0;x<=W;x+=64) ctx.lineTo(x,FLOOR_Y+Math.sin(x*0.01)*9); ctx.lineTo(W,H); ctx.fill();
  for(let i=0;i<26;i++){ const x=350+((i*173)%900), y=FLOOR_Y+6+((i*29)%18);
    ctx.fillStyle=i%3?'#17445e':'#1e5875'; ctx.beginPath(); ctx.ellipse(x,y,18+((i*41)%26),9+((i*17)%8),0,0,7); ctx.fill(); }
  ctx.strokeStyle='rgba(64,180,140,0.75)'; ctx.lineWidth=3;
  for(let i=0;i<34;i++){ const x=355+((i*127)%905), h=42+((i*61)%86), sway=Math.sin(S.t*1.3+i)*9;
    ctx.beginPath(); ctx.moveTo(x,FLOOR_Y+14); ctx.quadraticCurveTo(x+sway,FLOOR_Y-h*0.6,x+sway*1.7,FLOOR_Y-h); ctx.stroke(); }
  // bubbles
  ctx.strokeStyle='rgba(220,245,255,0.55)'; ctx.lineWidth=1.2;
  for(const b of S.bubbles){ ctx.beginPath(); ctx.arc(b.x+Math.sin(S.t*3+b.y*0.05)*3,b.y,b.r,0,7); ctx.stroke(); }
  // fish under water
  for(const f of S.fish) if(f!==S.hooked) drawFish(f,0.92);
  // lily pads + reeds right
  for(let i=0;i<7;i++){ const x=1010+((i*83)%230), y=WATER_Y+16+((i*37)%54);
    ctx.fillStyle='#2e8b57'; ctx.beginPath(); ctx.ellipse(x,y,26,8,0,0.4,6.1); ctx.fill();
    if(i%3===0){ ctx.fillStyle='#ffb7d5'; ctx.beginPath(); ctx.arc(x+8,y-6,6,0,7); ctx.fill(); } }
  ctx.strokeStyle='#276749'; ctx.lineWidth=4;
  for(let i=0;i<12;i++){ const x=1218+i*6, h=88+((i*43)%60);
    ctx.beginPath(); ctx.moveTo(x,WATER_Y+26); ctx.quadraticCurveTo(x+Math.sin(S.t+i)*6,WATER_Y-h*0.6,x+Math.sin(S.t*1.2+i)*11,WATER_Y-h); ctx.stroke(); }
  // surface line + ripples
  ctx.strokeStyle='rgba(255,255,255,0.65)'; ctx.lineWidth=2;
  ctx.beginPath(); for(let x=0;x<=W;x+=16) ctx.lineTo(x,WATER_Y+Math.sin(x*0.03+S.t*2.4)*2.2); ctx.stroke();
  ctx.strokeStyle='rgba(230,250,255,0.7)';
  for(const r of S.ripples){ ctx.globalAlpha=1-r.t/1.6; ctx.beginPath(); ctx.ellipse(r.x,r.y,r.r,r.r*0.26,0,0,7); ctx.stroke(); }
  ctx.globalAlpha=1;
  drawDockAndAngler();
  drawLineAndBobber();
  if(S.hooked) drawFish(S.hooked,1);
  for(const p of S.particles){ ctx.globalAlpha=1-p.t/p.life; ctx.fillStyle=p.c; ctx.beginPath(); ctx.arc(p.x,p.y,p.r,0,7); ctx.fill(); }
  ctx.globalAlpha=1;
}
function drawFish(f,alpha){
  const sp=f.sp, stretch=(sp.id==='pike'||sp.id==='moon')?1.45:(sp.id==='cat'?1.15:1), L=sp.size*1.9*stretch, wag=Math.sin(f.phase)*0.32;
  ctx.save(); ctx.translate(f.x,f.y); ctx.scale(f.dir,1); ctx.globalAlpha=alpha;
  ctx.rotate(Math.sin(f.phase*0.5)*0.06);
  // tail
  ctx.fillStyle=sp.fin; ctx.beginPath();
  ctx.moveTo(-L*0.42,0); ctx.lineTo(-L*0.72,-sp.size*0.42+wag*16); ctx.lineTo(-L*0.64,wag*10); ctx.lineTo(-L*0.72,sp.size*0.42+wag*16); ctx.closePath(); ctx.fill();
  // body
  const g=ctx.createLinearGradient(0,-sp.size/2,0,sp.size/2);
  g.addColorStop(0,sp.color); g.addColorStop(0.62,sp.color); g.addColorStop(1,sp.belly);
  ctx.fillStyle=g; ctx.beginPath(); ctx.ellipse(0,0,L/2,sp.size/2*(stretch>1.3?0.72:1),0,0,7); ctx.fill();
  // dorsal + pectoral fins
  ctx.fillStyle=sp.fin; ctx.beginPath(); ctx.moveTo(-L*0.12,-sp.size*0.42); ctx.quadraticCurveTo(L*0.08,-sp.size*0.85,L*0.24,-sp.size*0.4); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.ellipse(L*0.08,sp.size*0.24,sp.size*0.3,sp.size*0.15,0.7+wag*0.4,0,7); ctx.fill();
  // species marks
  if(sp.id==='perch'){ ctx.strokeStyle='rgba(24,70,40,0.65)'; ctx.lineWidth=5;
    for(let i=-1;i<3;i++){ ctx.beginPath(); ctx.moveTo(i*L*0.16,-sp.size*0.4); ctx.lineTo(i*L*0.16-6,sp.size*0.4); ctx.stroke(); } }
  if(sp.id==='koi'){ ctx.fillStyle='#e2543e';
    for(const [x,y,r] of [[-14,-6,11],[16,4,8],[2,-13,6]]){ ctx.beginPath(); ctx.ellipse(x,y,r,r*0.62,0.4,0,7); ctx.fill(); } }
  if(sp.id==='trout'||sp.id==='pike'){ ctx.fillStyle='rgba(20,50,70,0.5)';
    for(let i=0;i<9;i++){ ctx.beginPath(); ctx.arc(-L*0.3+((i*37)%(L*0.62)),-sp.size*0.26+((i*23)%(sp.size*0.5)),2.6,0,7); ctx.fill(); } }
  if(sp.id==='cat'){ ctx.strokeStyle='#e8dcff'; ctx.lineWidth=2.4;
    for(const s of [-1,1]){ ctx.beginPath(); ctx.moveTo(L*0.46,s*4); ctx.quadraticCurveTo(L*0.66,s*14,L*0.78,s*8); ctx.stroke(); }
    ctx.fillStyle='#ffe9a8'; ctx.beginPath(); ctx.arc(L*0.3,-sp.size*0.3,4,0,7); ctx.fill(); }
  if(sp.id==='moon'){ ctx.strokeStyle='rgba(230,238,255,0.9)'; ctx.lineWidth=3;
    ctx.beginPath(); ctx.arc(-4,0,sp.size*0.34,0.7,5.5); ctx.stroke(); }
  // gill + eye + mouth
  ctx.strokeStyle='rgba(0,0,0,0.28)'; ctx.lineWidth=2.4;
  ctx.beginPath(); ctx.arc(L*0.26,0,sp.size*0.36,-1.1,1.1); ctx.stroke();
  ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(L*0.36,-sp.size*0.14,5.4,0,7); ctx.fill();
  ctx.fillStyle='#10202e'; ctx.beginPath(); ctx.arc(L*0.38,-sp.size*0.14,2.9,0,7); ctx.fill();
  ctx.strokeStyle='rgba(16,32,46,0.75)'; ctx.lineWidth=2.2;
  ctx.beginPath(); ctx.arc(L*0.47,sp.size*0.08,4.5,0.4,2.4); ctx.stroke();
  ctx.restore();
}
function drawDockAndAngler(){
  // shore + dock
  ctx.fillStyle='#4a6b45'; ctx.beginPath(); ctx.moveTo(0,H); ctx.lineTo(0,286); ctx.quadraticCurveTo(190,300,330,WATER_Y+26); ctx.lineTo(330,H); ctx.fill();
  ctx.fillStyle='#2f5233'; for(let i=0;i<9;i++){ const x=14+i*26,h=54+((i*47)%58);
    ctx.beginPath(); ctx.moveTo(x,302); ctx.lineTo(x+13,302-h); ctx.lineTo(x+26,302); ctx.fill(); }
  ctx.fillStyle='#7a5230'; ctx.fillRect(96,330,252,16);
  ctx.fillStyle='#96683c'; for(let i=0;i<7;i++) ctx.fillRect(100+i*36,330,30,16);
  ctx.fillStyle='#5d3d22'; ctx.fillRect(126,346,16,120); ctx.fillRect(300,346,16,150);
  ctx.strokeStyle='rgba(255,255,255,0.35)'; ctx.lineWidth=2;
  ctx.beginPath(); ctx.ellipse(308,492,42,8,0,0,7); ctx.stroke();
  // bucket + lantern + tackle box
  ctx.fillStyle='#c94f42'; ctx.beginPath(); ctx.moveTo(128,330); ctx.lineTo(136,300); ctx.lineTo(168,300); ctx.lineTo(176,330); ctx.fill();
  ctx.strokeStyle='#7d2d24'; ctx.beginPath(); ctx.arc(152,300,16,Math.PI,0); ctx.stroke();
  ctx.fillStyle='#31556e'; rr2(186,306,52,24,4); ctx.fill(); ctx.fillStyle='#f2c94c'; ctx.fillRect(206,314,12,7);
  const lg=ctx.createRadialGradient(92,306,2,92,306,44); lg.addColorStop(0,'rgba(255,214,130,0.95)'); lg.addColorStop(1,'rgba(255,214,130,0)');
  ctx.fillStyle=lg; ctx.fillRect(44,258,96,96);
  ctx.fillStyle='#3a2c1c'; rr2(84,292,16,26,3); ctx.fill(); ctx.fillStyle='#ffd682'; ctx.fillRect(88,298,8,13);
  // angler (seated silhouette with hat + vest)
  const ax=238, ay=330, lean = S.phase==='reeling'? -0.14 : S.charging? -S.power*0.22 : 0.03;
  ctx.save(); ctx.translate(ax,ay); ctx.rotate(lean);
  ctx.strokeStyle='#26394d'; ctx.lineWidth=15; ctx.lineCap='round';
  ctx.beginPath(); ctx.moveTo(0,-58); ctx.lineTo(26,-14); ctx.lineTo(58,-12); ctx.stroke(); // leg
  ctx.beginPath(); ctx.moveTo(-4,-56); ctx.lineTo(14,-20); ctx.lineTo(44,-6); ctx.stroke();
  ctx.fillStyle='#31556e'; rr2(-22,-128,46,78,16); ctx.fill();          // torso/vest
  ctx.fillStyle='#e8a13c'; rr2(-22,-104,46,16,6); ctx.fill();           // vest stripe
  ctx.fillStyle='#f2c094'; ctx.beginPath(); ctx.arc(2,-146,19,0,7); ctx.fill(); // head
  ctx.fillStyle='#7a4a21'; ctx.beginPath(); ctx.ellipse(2,-158,34,8,0,0,7); ctx.fill();
  ctx.beginPath(); ctx.ellipse(2,-166,20,13,0,Math.PI,0); ctx.fill();   // hat
  ctx.strokeStyle='#f2c094'; ctx.lineWidth=11;
  ctx.beginPath(); ctx.moveTo(12,-112); ctx.lineTo(44,-88); ctx.stroke(); // arm to rod
  ctx.beginPath(); ctx.moveTo(8,-98); ctx.lineTo(34,-72); ctx.stroke();
  ctx.restore();
  // rod, bent by charge / tension
  const bend = S.phase==='reeling'? S.tension*46 : S.charging? S.power*30 : 4;
  const tipX=S.phase==='aim'? 272+Math.cos(S.aim)*138 : 392, tipY=(S.phase==='aim'? 252+Math.sin(S.aim)*138 : 168)+bend*0.35;
  ctx.strokeStyle='#4a3220'; ctx.lineWidth=5; ctx.lineCap='round';
  ctx.beginPath(); ctx.moveTo(272,252); ctx.quadraticCurveTo(322,196-bend*0.4,tipX,tipY); ctx.stroke();
  ctx.strokeStyle='#8a6238'; ctx.lineWidth=2.4;
  ctx.beginPath(); ctx.moveTo(272,252); ctx.quadraticCurveTo(322,196-bend*0.4,tipX,tipY); ctx.stroke();
  ctx.fillStyle='#c0c8d0'; ctx.beginPath(); ctx.arc(282,240,8,0,7); ctx.fill();
  ctx.fillStyle='#5a6672'; ctx.beginPath(); ctx.arc(282,240,3.4,0,7); ctx.fill();
  ROD_TIP._x=tipX; ROD_TIP._y=tipY;
}
function lineEnd(){
  if(S.phase==='reeling'&&S.hooked) return {x:S.hooked.x+S.hooked.sp.size*0.9,y:S.hooked.y};
  if(S.phase==='flying'||S.phase==='waiting'||S.phase==='bite') return {x:S.bobber.x,y:S.bobber.y+(S.phase==='waiting'?S.hookDepth*0.55:0)};
  return {x:ROD_TIP._x||ROD_TIP.x,y:(ROD_TIP._y||ROD_TIP.y)+34};
}
function drawLineAndBobber(){
  const tip={x:ROD_TIP._x||ROD_TIP.x,y:ROD_TIP._y||ROD_TIP.y}, end=lineEnd();
  const sag = S.phase==='reeling'? 8+S.tension*10 : 46;
  ctx.strokeStyle= S.phase==='reeling'&&S.tension>0.8? 'rgba(255,120,110,0.95)':'rgba(245,250,255,0.92)';
  ctx.lineWidth=2;
  ctx.beginPath(); ctx.moveTo(tip.x,tip.y);
  ctx.quadraticCurveTo((tip.x+end.x)/2,(tip.y+end.y)/2+sag,end.x,end.y); ctx.stroke();
  if(S.phase==='aim'){
    // aim arc preview
    ctx.strokeStyle='rgba(255,240,200,0.55)'; ctx.setLineDash([5,9]); ctx.lineWidth=2.4;
    ctx.beginPath();
    let x=tip.x,y=tip.y,vx=Math.cos(S.aim)*620*(0.25+(S.charging?S.power:0.45)*0.95),vy=Math.sin(S.aim)*620*(0.25+(S.charging?S.power:0.45)*0.95);
    ctx.moveTo(x,y);
    for(let i=0;i<46;i++){ vy+=640*0.045; x+=vx*0.045; y+=vy*0.045; if(y>WATER_Y)break; ctx.lineTo(x,y); }
    ctx.stroke(); ctx.setLineDash([]);
    ctx.fillStyle='#ffe9a8'; ctx.beginPath(); ctx.arc(x,WATER_Y,6,0,7); ctx.fill();
  }
  if(S.phase==='flying'||S.phase==='waiting'||S.phase==='bite'){
    const b=S.bobber;
    ctx.fillStyle='#e2543e'; ctx.beginPath(); ctx.arc(b.x,b.y,9,Math.PI,0); ctx.fill();
    ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(b.x,b.y,9,0,Math.PI); ctx.fill();
    ctx.strokeStyle='#26394d'; ctx.lineWidth=2; ctx.beginPath(); ctx.moveTo(b.x,b.y-16); ctx.lineTo(b.x,b.y+10); ctx.stroke();
    if(S.phase==='waiting'){ // hook + bait under water
      ctx.strokeStyle='rgba(245,250,255,0.8)'; ctx.beginPath(); ctx.moveTo(b.x,b.y+8); ctx.lineTo(b.x,b.y+S.hookDepth); ctx.stroke();
      ctx.fillStyle= S.bait===1?'#b6ff7a':S.bait===2?'#e8eef2':'#f2c94c';
      ctx.beginPath(); ctx.arc(b.x,b.y+S.hookDepth,6,0,7); ctx.fill();
    }
    if(S.phase==='bite'){
      ctx.fillStyle='#ffdf4d'; ctx.beginPath(); ctx.arc(b.x,b.y-52,24+Math.sin(S.t*16)*3,0,7); ctx.fill();
      text('!',b.x,b.y-42,34,'#7a2d12','center',SANS,'900');
    }
  }
}
function clockLabel(){
  const p=dayProgress(), mins=360+p*780, hh=Math.floor(mins/60), mm=Math.floor(mins%60);
  return String(hh).padStart(2,'0')+':'+String(mm).padStart(2,'0');
}
function drawHUD(){
  panel(18,16,760,62);
  text('TIDELINE',38,58,30,'#ffe9a8','left',FONT,'700');
  text('Day '+S.day+' · '+clockLabel()+(S.wind>0.35?' · wind →':S.wind<-0.35?' · ← wind':''),190,44,19,'#dff2ff');
  // day bar
  ctx.fillStyle='rgba(255,255,255,0.18)'; rr2(190,54,250,9,5); ctx.fill();
  ctx.fillStyle='#ffd682'; rr2(190,54,250*clamp(S.dayT/dayLength(),0,1),9,5); ctx.fill();
  text('◉ '+S.coins+' coins',468,44,21,'#ffd682');
  text('🐟 '+S.catches.length+' caught · '+S.earnedToday+' / '+S.quota+' today',468,68,17,'#cfeeff');
  if(S.combo>1) text('PERFECT ×'+S.combo,700,44,18,'#ffb7d5','right',SANS,'800');
  // bait + controls strip
  panel(18,H-58,760,42,'rgba(10,32,48,0.72)');
  text('Bait [1/2/3]: '+BAITS.map((b,i)=>(i===S.bait?'▸':'')+b.name+(i>0?' ×'+S.baitStock[i]:'')).join('  '),36,H-31,15,'#dff2ff');
  text('[B] Shop   [L] Ledger   [P] Pause   [M] '+(isMuted()?'Unmute':'Mute'),756,H-31,15,'#9fc6da','right');
  if(S.msgT>0 && !S.panel){ panel(300,92,680,40,'rgba(10,32,48,0.78)'); text(S.msg,640,119,19,'#fff3cf','center',SANS,'700'); }
  if(S.phase==='aim'&&S.screen==='play'){
    panel(430,150,420,74,'rgba(10,32,48,0.66)');
    text(S.charging?'Release to cast!':'Aim with mouse / ← →, hold to charge',640,180,19,'#fff','center',SANS,'700');
    ctx.fillStyle='rgba(255,255,255,0.18)'; rr2(470,194,340,16,8); ctx.fill();
    const g=ctx.createLinearGradient(470,0,810,0); g.addColorStop(0,'#7fc96b'); g.addColorStop(0.7,'#ffd682'); g.addColorStop(1,'#e2543e');
    ctx.fillStyle=g; if(S.power>0.01){ rr2(470,194,340*S.power,16,8); ctx.fill(); }
  }
  if(S.phase==='reeling'&&S.hooked){
    panel(390,142,500,92,'rgba(10,32,48,0.8)');
    text(S.hooked.sp.name+' on the line! HOLD to reel',640,170,19,'#fff','center',SANS,'800');
    const safeHi=0.78+S.upgrades.line*0.05;
    ctx.fillStyle='#e2543e'; rr2(440,186,400,20,10); ctx.fill();
    ctx.fillStyle='#ffd682'; rr2(440,186,400*safeHi,20,10); ctx.fill();
    ctx.fillStyle='#58c96b'; rr2(440+400*0.22,186,400*(safeHi-0.22),20,6); ctx.fill();
    ctx.fillStyle='#fff'; const tx=440+400*clamp(S.tension,0,1);
    ctx.beginPath(); ctx.moveTo(tx,180); ctx.lineTo(tx-9,166); ctx.lineTo(tx+9,166); ctx.fill();
    ctx.fillRect(tx-2,184,4,24);
    text('slack',440,226,13,'#ffb3ab'); text('GREEN = reel',640,226,13,'#b8ffc4','center',SANS,'800'); text('SNAP!',840,226,13,'#ffb3ab','right',SANS,'800');
  }
  drawLedgerMini();
}
function drawLedgerMini(){
  const x=992,y=16,w=270;
  panel(x,y,w,222,'rgba(24,36,28,0.86)');
  text('📖 DAY LEDGER',x+18,y+34,20,'#ffe9a8','left',FONT,'700');
  text(S.catches.length+' fish · worth '+S.earnedToday+' coins',x+18,y+60,16,'#dff2d8');
  const rows=S.catches.slice(-5);
  if(!rows.length) text('No catch yet — the lake is listening…',x+18,y+92,14,'#a9c6ae');
  rows.forEach((c,i)=>{ text('🐟 '+c.name.replace('Mud Lantern ','Mud '),x+16,y+90+i*24,13.5,'#fff');
    text(c.weight+'kg +'+c.value,x+w-14,y+90+i*24,13.5,'#ffd682','right'); });
  text('[B] Shop · [L] full ledger',x+18,y+208,13.5,'#9fc6a8');
}
function drawCatchCard(){
  if(!S.card) return;
  const c=S.card, x=390,y=210,w=500,h=250;
  panel(x,y,w,h,'rgba(16,42,58,0.94)');
  text(c.perfect?'★ PERFECT CATCH ★':'CAUGHT!',640,y+48,30,c.perfect?'#ffb7d5':'#ffe9a8','center',FONT,'700');
  const f={sp:c.sp,x:640,y:y+118,dir:1,phase:S.t*7};
  ctx.save(); ctx.translate(640,y+118); ctx.scale(1.7,1.7); ctx.translate(-640,-(y+118)); drawFish(f,1); ctx.restore();
  text(c.name,640,y+182,28,'#fff','center',FONT,'700');
  text(c.weight+' kg · +'+c.value+' coins · catch #'+S.catches.length+' today',640,y+212,19,'#ffd682','center');
  text('“'+c.sp.note+'”',640,y+238,15,'#bcd9e8','center',FONT,'italic');
}
function drawShop(){
  panel(250,96,780,520,'rgba(14,34,46,0.96)');
  text('🛒 LAKESIDE SHOP',640,150,36,'#ffe9a8','center',FONT,'700');
  text('Coins: '+S.coins+'   ·   Day '+S.day+' ledger: '+S.catches.length+' fish worth '+S.earnedToday+' coins',640,184,19,'#dff2ff','center');
  UPGRADES.forEach((u,i)=>{
    const y=214+i*78, lvl=S.upgrades[u.id], cost=Math.round(u.base*Math.pow(1.8,lvl));
    ctx.fillStyle='rgba(255,255,255,0.07)'; rr2(290,y,700,64,12); ctx.fill();
    text((i+1)+'. '+u.name+'  '+'●'.repeat(lvl)+'○'.repeat(Math.max(0,4-lvl)),316,y+30,21,'#fff');
    text(u.desc,316,y+54,15,'#a9c6da');
    text(lvl>=4?'MAX':cost+' coins',964,y+40,20,S.coins>=cost?'#ffd682':'#e08a7a','right',SANS,'800');
  });
  text('Press 1–4 to buy · B / Esc to close · bait: Glow Worm ×'+S.baitStock[1]+', Silver Spoon ×'+S.baitStock[2]+' (restocked each dawn)',640,572,15,'#9fc6da','center');
  text('Buy bait: [5] Glow Worm 12c   [6] Silver Spoon 20c',640,598,16,'#ffe9a8','center');
}
function drawLedger(){
  panel(300,84,680,548,'rgba(22,38,30,0.96)');
  text('📖 THE DAWN LEDGER — Day '+S.day,640,136,32,'#ffe9a8','center',FONT,'700');
  text(S.catches.length+' fish caught · worth '+S.earnedToday+' coins · quota '+S.quota+(S.earnedToday>=S.quota?' ✓ MET':''),640,168,19,'#dff2d8','center');
  if(!S.catches.length) text('An empty page. Cast something into it.',640,240,19,'#a9c6ae','center',FONT,'italic');
  S.catches.slice(-11).forEach((c,i)=>{
    const y=206+i*34;
    text((i+1)+'. '+c.name+(c.perfect?' ★':''),356,y,18,'#fff');
    text(c.weight+' kg',760,y,17,'#bcd9c8','right');
    text('+'+c.value+' coins',924,y,17,'#ffd682','right');
  });
  if(S.best) text('Best today: '+S.best.name+' ('+S.best.weight+' kg, '+S.best.value+' coins) · casts '+S.casts+' · escaped '+S.escaped+' · snapped '+S.snapped,640,590,15,'#9fc6a8','center');
  text('L / Esc to close',640,616,14,'#7fa38a','center');
}
function drawTitle(){
  ctx.fillStyle='rgba(6,24,38,0.42)'; ctx.fillRect(0,0,W,H);
  panel(300,120,680,430,'rgba(10,32,48,0.88)');
  text('TIDELINE',640,216,76,'#ffe9a8','center',FONT,'700');
  text('— dawn ledger fishing —',640,256,24,'#bfe6ff','center',FONT,'italic');
  const lines=[
    'One lake. One day, dawn to dusk. A ledger to fill.',
    'Aim with the mouse or ← →. Hold SPACE / mouse to charge, release to cast.',
    'When the bobber plunges — BITE! — hook it instantly for a perfect bonus.',
    'Hold to reel, but keep the tension needle in the GREEN:',
    'too tight snaps the line, too slack lets it slip away.',
    'Sell every catch on the spot, then spend coins in the lakeside shop [B]',
    'on a longer rod, braided line, a lucky lure and a dawn cooler.',
    'Seven species haunt these depths — the Moon Eel is worth 180.',
  ];
  lines.forEach((l,i)=>text(l,640,302+i*27,17.5,'#e8f4fb','center'));
  const pulse=1+Math.sin(S.t*4)*0.03;
  ctx.save(); ctx.translate(640,522); ctx.scale(pulse,pulse);
  text('▶  CLICK or press ENTER to fish Day 1',0,0,25,'#ffd682','center',SANS,'900'); ctx.restore();
}
function drawDayEnd(){
  ctx.fillStyle='rgba(8,20,40,0.55)'; ctx.fillRect(0,0,W,H);
  panel(320,110,640,470,'rgba(14,34,46,0.95)');
  const met=S.earnedToday>=S.quota;
  text('🌅 DUSK — Day '+S.day+' ledger',640,176,38,'#ffe9a8','center',FONT,'700');
  text(met?'Quota met. The lake pays its debts.':'Quota missed — the lake keeps the change.',640,214,19,met?'#b8ffc4':'#ffb3ab','center',FONT,'italic');
  text(S.catches.length+' fish caught · worth '+S.earnedToday+' coins (quota '+S.quota+')',640,258,22,'#fff','center');
  S.catches.slice(-7).forEach((c,i)=>{ text('🐟 '+c.name,420,300+i*30,17,'#e8f4fb');
    text(c.weight+'kg  +'+c.value,860,300+i*30,17,'#ffd682','right'); });
  if(S.best) text('Best catch: '+S.best.name+' — '+S.best.value+' coins',640,524,17,'#bfe6ff','center');
  text('Coins in purse: '+S.coins+'   ·   ENTER / click for Day '+(S.day+1)+' (quota '+(150+(S.day+1)*60)+')',640,556,18,'#ffd682','center',SANS,'800');
}
function draw(){
  ctx.setTransform(canvas.width/W,0,0,canvas.height/H,0,0);
  drawScene();
  if(S.screen==='title') drawTitle();
  else { drawHUD(); drawCatchCard(); if(S.panel==='shop')drawShop(); if(S.panel==='log')drawLedger();
    if(S.screen==='dayend') drawDayEnd();
    if(S.paused){ ctx.fillStyle='rgba(6,24,38,0.55)'; ctx.fillRect(0,0,W,H);
      text('⏸ PAUSED — P to resume',640,370,40,'#fff','center',FONT,'700'); } }
}
function resize(){ canvas.width=innerWidth; canvas.height=innerHeight; }
addEventListener('resize',resize); resize();

// ---------- input ----------
function toGame(e){ const r=canvas.getBoundingClientRect(); return {x:(e.clientX-r.left)/r.width*W, y:(e.clientY-r.top)/r.height*H}; }
canvas.addEventListener('mousemove',e=>{ S.mouse=Object.assign(S.mouse,toGame(e));
  if(S.phase==='aim'&&S.screen==='play'&&!S.panel){
    const a=Math.atan2(S.mouse.y-ROD_TIP.y,S.mouse.x-ROD_TIP.x);
    if(S.mouse.x>ROD_TIP.x+30) S.aim=clamp(a,-1.25,-0.18);
  }});
canvas.addEventListener('mousedown',e=>{ S.mouse.down=true;
  if(S.screen==='title'){ startDay(); return; }
  if(S.screen==='dayend'){ S.day++; S.baitStock[1]+=3; S.baitStock[2]+=2; startDay(); return; }
  if(S.panel) return;
  if(S.phase==='bite') tryHook();
  else if(S.phase==='waiting') tryHook();
  else if(S.phase==='card'){ S.card=null; resetCast(); }
});
addEventListener('mouseup',()=>{ S.mouse.down=false; });
addEventListener('keydown',e=>{
  const k=e.key.toLowerCase(); S.keys[k]=true; if(e.key===' ') S.keys[' ']=true;
  if([' ','arrowleft','arrowright','arrowup','arrowdown'].includes(k)) e.preventDefault();
  if(S.screen==='title'&&(k==='enter'||k===' ')){ startDay(); return; }
  if(S.screen==='dayend'&&k==='enter'){ S.day++; S.baitStock[1]+=3; S.baitStock[2]+=2; startDay(); return; }
  if(k==='m'){ setMuted(!isMuted()); say(isMuted()?'Muted.':'Sound on.'); }
  if(k==='p'&&S.screen==='play') S.paused=!S.paused;
  if(k==='escape'){ S.panel=null; return; }
  if(S.panel==='shop'){
    const idx=['1','2','3','4'].indexOf(k);
    if(idx>=0){ const u=UPGRADES[idx], lvl=S.upgrades[u.id], cost=Math.round(u.base*Math.pow(1.8,lvl));
      if(lvl>=4){ say(u.name+' is maxed.'); sfx.deny(); }
      else if(S.coins>=cost){ S.coins-=cost; S.upgrades[u.id]++; sfx.buy(); say(u.name+' upgraded to level '+(lvl+1)+'.'); }
      else { say('Not enough coins for '+u.name+'.'); sfx.deny(); } }
    if(k==='5'&&S.coins>=12){ S.coins-=12; S.baitStock[1]++; sfx.buy(); say('Glow Worm bought.'); }
    if(k==='6'&&S.coins>=20){ S.coins-=20; S.baitStock[2]++; sfx.buy(); say('Silver Spoon bought.'); }
    if(k==='b') S.panel=null;
    return;
  }
  if(S.panel==='log'){ if(k==='l') S.panel=null; return; }
  if(k==='b'&&S.screen==='play'&&S.phase!=='reeling'&&S.phase!=='flying') S.panel='shop';
  if(k==='l'&&S.screen==='play') S.panel='log';
  if(['1','2','3'].includes(k)&&S.screen==='play'){
    const i=+k-1;
    if(i===0||S.baitStock[i]>0){ S.bait=i; say('Bait: '+BAITS[i].name+' — '+BAITS[i].desc+'.'); }
    else { say('No '+BAITS[i].name+' left — buy more in the shop [B].'); sfx.deny(); }
  }
  if(e.key===' '&&!e.repeat){
    if(S.phase==='bite'||S.phase==='waiting') tryHook();
    else if(S.phase==='card'){ S.card=null; resetCast(); }
  }
});
addEventListener('keyup',e=>{ S.keys[e.key.toLowerCase()]=false; if(e.key===' ') S.keys[' ']=false; });

// ---------- staged screenshot states (real game state, deterministic) ----------
function seedLedger(){
  const mk=(i,w,v,perfect)=>({name:SPECIES[i].name,weight:w,value:v,perfect:!!perfect,sp:SPECIES[i]});
  S.catches=[mk(1,0.9,16),mk(2,1.7,31,true),mk(0,0.3,7),mk(3,3.4,52)];
  S.earnedToday=106; S.coins=131; S.best=S.catches[3]; S.totalCaught=4; S.casts=6;
}
if(SHOT){
  S.screen='play'; S.dayT=dayLength()*(SHOT==='shop'?0.38:SHOT==='catch'?0.62:0.82); seedLedger();
  if(SHOT==='cover'){
    const koi=S.fish.find(f=>f.sp.id==='koi')||S.fish[0];
    koi.sp=SPECIES[5]; koi.x=760; koi.y=WATER_Y+96; koi.state='hooked'; koi.dir=-1;
    S.hooked=koi; S.phase='reeling'; S.tension=0.55; S.combo=2;
    say('PERFECT HOOK! Paper Koi — hold to reel, keep tension in the green!');
    splash(760,true);
  } else if(SHOT==='play'){
    S.phase='waiting'; S.bobber.x=880; S.bobber.y=WATER_Y; S.hookDepth=92;
    const t=S.fish[1]; t.sp=SPECIES[2]; t.x=806; t.y=WATER_Y+108; t.dir=1; t.state='curious'; S.targetFish=t;
    say('A Glass Trout is circling the Glow Worm… watch the bobber!');
    S.bait=1; S.ripples.push({x:880,y:WATER_Y+4,r:26,t:0.4});
  } else if(SHOT==='catch'){
    S.phase='card'; S.card={name:'Copper Pike',weight:4.8,value:74,perfect:true,sp:SPECIES[4]}; S.cardT=99;
    S.catches.push({name:'Copper Pike',weight:4.8,value:74,perfect:true,sp:SPECIES[4]});
    S.earnedToday=180; S.coins=205;
    say('Caught Copper Pike — 4.8 kg, +74 coins! (5 today)');
  } else if(SHOT==='shop'){
    S.panel='shop'; S.upgrades={rod:1,line:1,lure:0,cooler:0}; S.coins=131;
    say('Spend the day’s earnings before dusk.');
  }
}
window.__tideline=()=>({screen:S.screen,phase:S.phase,panel:S.panel,coins:S.coins,caught:S.catches.length,
  earned:S.earnedToday,hooked:S.hooked?S.hooked.sp.name:null,tension:+S.tension.toFixed(2),day:S.day});

let last=performance.now();
function frame(now){
  const dt=Math.min(0.05,(now-last)/1000); last=now;
  if(!SHOT) update(dt); else { S.t+=dt; for(const f of S.fish) f.phase+=dt*6; }
  draw();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
