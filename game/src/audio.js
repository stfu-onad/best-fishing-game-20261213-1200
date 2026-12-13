// Tiny WebAudio synth: no files, no network. All sounds are made on the spot.
let ctx = null, muted = false;
export function setMuted(m){ muted = m; }
export function isMuted(){ return muted; }
function ac(){ if(!ctx) ctx = new (window.AudioContext||window.webkitAudioContext)(); if(ctx.state==='suspended') ctx.resume(); return ctx; }
function tone(f0,f1,dur,type='sine',gain=0.12,when=0){
  if(muted) return;
  try{
    const a=ac(), t=a.currentTime+when, o=a.createOscillator(), g=a.createGain();
    o.type=type; o.frequency.setValueAtTime(f0,t); o.frequency.exponentialRampToValueAtTime(Math.max(30,f1),t+dur);
    g.gain.setValueAtTime(0,t); g.gain.linearRampToValueAtTime(gain,t+0.015); g.gain.exponentialRampToValueAtTime(0.0001,t+dur);
    o.connect(g).connect(a.destination); o.start(t); o.stop(t+dur+0.05);
  }catch(e){}
}
function noise(dur,gain=0.1,fc=900,when=0){
  if(muted) return;
  try{
    const a=ac(), t=a.currentTime+when, n=Math.floor(a.sampleRate*dur), buf=a.createBuffer(1,n,a.sampleRate), d=buf.getChannelData(0);
    for(let i=0;i<n;i++) d[i]=(Math.random()*2-1)*(1-i/n);
    const s=a.createBufferSource(); s.buffer=buf;
    const f=a.createBiquadFilter(); f.type='lowpass'; f.frequency.value=fc;
    const g=a.createGain(); g.gain.value=gain;
    s.connect(f).connect(g).connect(a.destination); s.start(t);
  }catch(e){}
}
export const sfx = {
  cast(){ noise(0.35,0.06,1800); tone(700,180,0.3,'sine',0.03); },
  splash(big){ noise(big?0.5:0.25,big?0.16:0.09,700); tone(320,90,0.25,'sine',0.06); },
  nibble(){ tone(900,700,0.07,'triangle',0.05); },
  bite(){ tone(1200,1200,0.09,'square',0.06); tone(1600,1600,0.12,'square',0.06,0.1); },
  hook(){ tone(500,950,0.16,'triangle',0.12); noise(0.2,0.08,1200); },
  reel(){ tone(180+Math.random()*60,140,0.05,'triangle',0.025); },
  snap(){ noise(0.18,0.18,2600); tone(900,120,0.25,'sawtooth',0.05); },
  escape(){ tone(600,220,0.4,'sine',0.07); },
  catchJingle(rare){ [523,659,784,1046].forEach((f,i)=>tone(f,f,0.22,'triangle',0.1,i*0.09)); if(rare) [1318,1568].forEach((f,i)=>tone(f,f,0.3,'sine',0.09,0.4+i*0.12)); },
  coin(){ tone(1320,1760,0.12,'square',0.05); },
  buy(){ tone(784,784,0.1,'triangle',0.09); tone(1175,1175,0.16,'triangle',0.09,0.09); },
  deny(){ tone(220,180,0.18,'square',0.05); },
  dawn(){ [392,523,659].forEach((f,i)=>tone(f,f,0.5,'sine',0.06,i*0.16)); },
};
