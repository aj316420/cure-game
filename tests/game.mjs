// Run with Node 24+. Exercise the actual game with a small event target and
// renderer spy. This measures JS state and scene workload, not GPU frame rate.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { registerHooks } from 'node:module';
import { setTimeout as sleep } from 'node:timers/promises';
import { LEVELS } from '../track.js';

const legacy = process.argv.includes('--legacy');
const coarse = !process.argv.includes('--desktop');
const hdr = !process.argv.includes('--ldr');
const shaders = new Set();
let passes = 0;
class Renderer {
  extensions = {has: () => hdr};
  getContext() { return { getInternalformatParameter: () => [4] }; }
  setSize(w,h) { this.w = w; this.h = h; }
  setPixelRatio() {}
  clear() {}
  setRenderTarget(rt) { if (rt?.depthTexture) this.main = rt; }
  render(scene) {
    passes++;
    scene.traverseVisible(o => {
      const m = o.material;
      if (m?.vertexShader) shaders.add(JSON.stringify([m.vertexShader,m.fragmentShader]));
    });
  }
}
class Element extends EventTarget {
  style = {setProperty(k,v){this[k]=v;}};
  classList = {add(){}, remove(){}, toggle(k,v){this[k]=v;}};
  clientWidth = 414; clientHeight = 896;
  getBoundingClientRect(){return {width:this.clientWidth,height:this.clientHeight,left:0};}
  focus() { document.activeElement=this; }
  setPointerCapture() { throw Error('Capture unavailable'); }
  querySelector() { return this; }
  closest(){return null;}
  setAttribute(){}
  scrollIntoView(){}
}
const elements = new Map();
function el(id) {
  if (!elements.has(id)) elements.set(id,new Element());
  return elements.get(id);
}
const win = new Element(), doc = new Element();
doc.getElementById=el; doc.body=el('body');
Object.assign(globalThis,{
  window:win, document:doc, requestAnimationFrame:()=>0, location:{hash:'#check'}, devicePixelRatio:3,
  addEventListener:win.addEventListener.bind(win), matchMedia:q=>({matches:coarse && q.includes('pointer')}),
  __renderer:Renderer, __cut:JSON.parse(fs.readFileSync(new URL('../assets/cut.json',import.meta.url)))
});
if (!legacy) win.PointerEvent=Event;
const param = {setValueAtTime(){},cancelScheduledValues(){},exponentialRampToValueAtTime(){},linearRampToValueAtTime(){},setTargetAtTime(){}};
const node = () => ({connect(){},gain:param,Q:{},frequency:param,playbackRate:param,start(){},stop(){}});
win.AudioContext=win.OfflineAudioContext=class {
  state='running';currentTime=0;createGain=node;createBiquadFilter=node;createBufferSource=node;createOscillator=node;
  decodeAudioData(bytes,ok){ok({duration:233});}
};
registerHooks({load(url,ctx,next) {
  const data=next(url,ctx);
  if(!url.includes('/world.js'))return data;
  return {...data,source:String(data.source).replace('new THREE.WebGLRenderer(', 'new globalThis.__renderer(')
    .replace(/export const loadSong[\s\S]*?export function build/, 'export const loadSong=async()=>new Blob(),load=async()=>({tex:{},cut:globalThis.__cut});export function build')};
}});
await import('../game.js');
await sleep(10);
const app=win.cure, game=el('game');
assert.ok(app,'boot'); assert.equal(app.s.mode,'title');
function emit(target,name,fields={}){target.dispatchEvent(Object.assign(new Event(name,{cancelable:true}),fields));}
function touch(type,id,x=207) {
  const target = type==='down' || (legacy && type==='move') ? game : win;
  if(legacy) emit(target,'touch'+({down:'start',up:'end'}[type]||type),{changedTouches:[{identifier:id,clientX:x}]});
  else emit(target,'pointer'+type,{pointerType:'touch',button:0,pointerId:id,clientX:x});
}
const steps=n=>{for(let i=0;i<n;i++)app.step(1/60);};
const titlePasses=passes;app.frame(50);app.frame(100);assert.equal(passes,titlePasses);
touch('down',1);steps(55);touch('cancel',1);
assert.equal(app.s.mode,'title');
touch('down',2); steps(55); touch('up',2);
assert.equal(app.s.mode,'cue'); await sleep(100); assert.equal(app.s.mode,'play');
assert.equal(app.s.live,true);
app.set({T:app.V.a+1});
for(let j=0;j<10;j++){
  touch('down',3,30); touch('move',3,380); touch('down',4,10); touch('move',4,15); touch('up',4);
  assert.ok(app.s.held); steps(18); assert.ok(app.s.c>.72);
  touch('move',3,-20); steps(18); assert.ok(app.s.c<-.65);
  touch('up',3); assert.ok(!app.s.held); steps(20); assert.ok(app.s.sep>.75);
  touch('down',5);steps(20);assert.ok(app.s.sep<.46);touch('cancel',5);
  assert.ok(!app.s.held);app.set({T:app.V.a+1,L:.8});
}
if(!legacy){
  touch('down',20);emit(game,'touchend',{touches:[{}]});assert.ok(app.s.held);
  emit(game,'touchcancel',{touches:[]});assert.ok(!app.s.held);
  touch('down',22); emit(game,'lostpointercapture',{pointerId:22}); assert.ok(!app.s.held);
  emit(game,'pointerdown',{pointerId:1,button:0,pointerType:'mouse',clientX:200});
  emit(win,'pointermove',{pointerId:1,pointerType:'mouse',buttons:0}); assert.ok(!app.s.held);
}
touch('down',6);emit(win,'keydown',{code:'Space'});touch('up',6);assert.ok(app.s.held);
emit(win,'keyup',{code:'Space'});assert.ok(!app.s.held);
touch('down',7);const t=app.s.T;emit(win,'blur');assert.equal(app.s.mode,'pause');assert.ok(!app.s.held);
emit(win,'focus');el('resume').onclick();assert.equal(app.s.T,t);assert.equal(app.s.mode,'play');
emit(el('c'),'webglcontextlost'); assert.equal(app.s.mode,'pause');
el('resume').onclick();assert.equal(app.s.mode,'pause');
emit(el('c'),'webglcontextrestored');el('resume').onclick();assert.equal(app.s.T,t);
doc.hidden=true;emit(doc,'visibilitychange');assert.equal(app.s.mode,'pause');doc.hidden=false;
el('retry').onclick(); await sleep(90); assert.equal(app.s.T,app.V.a);
app.set({T:app.V.a+4,L:0});steps(30);assert.equal(app.s.mode,'faint');
const faintT=app.s.T;touch('down',10);steps(79);assert.equal(app.s.mode,'play');assert.ok(app.s.T>=faintT);
touch('up',10);app.set({T:app.V.stop+.5});steps(1);assert.equal(app.s.mode,'end');
assert.ok(el('again').disabled);assert.equal(el('endUi').hidden,false);
await sleep(470);assert.ok(!el('again').disabled);
el('again').onclick();await sleep(100);
assert.equal(app.s.mode,'play');
assert.equal(el('endUi').hidden,true);
el('again').onclick();el('go').onclick();el('endMenu').onclick();el('retry').onclick();
assert.equal(app.s.mode,'play');assert.equal(app.s.n,0);
app.set({T:app.V.a+1});const now=performance.now();
app.frame(now);const start=app.s.T;touch('down',8,370);app.frame(now+200);
assert.ok(Math.abs(app.s.T-start-.2)<.001);assert.ok(app.s.c>.5);touch('up',8);
console.log('PASS input cycles, keyboard, interrupted drags, pause, resume, recovery and replay guards');
for(let n=0;n<LEVELS.length;n++){
  app.set({mode:'cue'});app.enter(n);
  app.set({T:app.V.a});
  const level=app.V;
  let frames=0,held=false;
  const dt=1/(n%2?30:60);
  while(app.s.mode==='play' && frames++ < 15000){
    const r=app.rows.find(r=>r.t>app.s.T-.38);
    const shouldHold=!r?.apart || (r.t-app.s.T>.65 && !app.rows[r.i-1]?.apart);
    const aim=(r?.x||0)-level.wind(app.s.T);
    const x=207+aim*207/1.75;
    if(shouldHold!==held)touch(shouldHold?'down':'up',11,x);
    else if(held)touch('move',11,x);
    held=shouldHold;
    const before=app.s.T;app.step(dt);
    assert.ok(app.s.T>=before); assert.ok(Number.isFinite(app.s.c));
    if(frames%45===0)app.W.render();
  }
  assert.equal(app.s.mode,'end');assert.ok(app.s.found>=level.rows.length/2);
  if(held)touch('up',11);
  console.log('PASS',n+1,level.name,app.s.found+'/'+level.rows.length);
}
passes=0;app.W.render();assert.equal(passes,coarse||!hdr?8:12);
assert.equal(app.W.gl.main.samples,coarse||!hdr?0:4);
assert.equal(app.W.gl.main.texture.type,hdr?1016:1009);
console.log('PASS',passes,'render passes at',app.W.gl.w,app.W.gl.h,shaders.size,'shader pairs');
if(process.env.SHADER_LOG)fs.writeFileSync(process.env.SHADER_LOG,JSON.stringify([...shaders].map(s=>JSON.parse(s))));
