// Rendering: marble hall, wet street, sunrise terrace, the two leads and the crowd.
import * as THREE from './lib/three.module.min.js';

export const LS = 6, LN = 48, POOLS = 9;                // lamp spacing, most lamps, most lights on the ground
const V2 = THREE.Vector2, V3 = THREE.Vector3, V4 = THREE.Vector4, f = v => v.toFixed(3);

// ------------------------------------------------------------ shared uniforms and light
export const U = {
  uT: { value: 0 }, uCam: { value: new V3() }, uPair: { value: new V3() }, uGlow: { value: .5 },
  uLamp: { value: new Float32Array(LN) }, uDawn: { value: 0 }, uRes: { value: new V2(1, 1) },
  uPool: { value: Array.from({ length: POOLS }, () => new V4(0, -99, 1, 0)) },
  uFeet: { value: [new V4(), new V4()] }, uAvg: { value: 0 }, uFill: { value: 1 },
  uHallEnd: { value: 50 }, uStreetEnd: { value: 1e4 }, uTint: { value: new V3(1, 1, 1) }, uTable: { value: new V3(0, 0, -1e4) },
  uDark: { value: 0 }, uRain: { value: 0 }, uSnow: { value: 0 }, uBridge: { value: 0 }, uCarpet: { value: 0 }, uWind: { value: 0 }, uBr: { value: new V2(1e6, 1e6) }, uLamps: { value: LN }
};
const LIT = `
#define H_END uHallEnd
#define S_END uStreetEnd
uniform float uT,uGlow,uDawn,uAvg,uFill,uHallEnd,uStreetEnd,uDark,uRain,uSnow,uBridge,uCarpet,uWind; uniform vec3 uCam,uPair,uTint,uTable; uniform vec2 uBr; uniform int uLamps; uniform float uLamp[${LN}]; uniform vec2 uRes;
const vec3 WARM=vec3(1.,.56,.24);
#ifndef LK
#define LK 1.
#endif
float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vn(vec2 p){vec2 i=floor(p),q=fract(p);q=q*q*(3.-2.*q);return mix(mix(h21(i),h21(i+vec2(1,0)),q.x),mix(h21(i+vec2(0,1)),h21(i+1.),q.x),q.y);}
float inHall(float s){return 1.-smoothstep(H_END-.3,H_END+.3,s);}
vec3 lit(vec3 P,vec3 N,vec3 V,vec3 alb,float gl,float wrap){
  float s=-P.z,h=inHall(s),o=uDawn*(1.-h);
  vec3 a=mix(vec3(.016,.029,.060),vec3(.040,.070,.130),h); a*=uTint*(1.-.80*uDark)*(1.+.9*uSnow); a=mix(a,vec3(.13,.10,.14),o);
  vec3 c=alb*a*(.6+.4*N.y);
  vec3 K=normalize(mix(vec3(-.45,.8,-.4),vec3(.05,.22,-1.),o)),kc=mix(vec3(.07,.13,.26),vec3(.17,.29,.50),h)*uTint*(1.-.80*uDark); kc=mix(kc,vec3(2.5,1.05,.36),o);
  c+=alb*kc*max(0.,(dot(N,K)+wrap)/(1.+wrap));
  c+=gl*kc*pow(max(0.,dot(N,normalize(K+V))),40.)*.8;
  float lx=mix(3.15,2.75,h),lh=mix(3.45,2.25,h); int i0=int(floor(s/${f(LS)}));
  for(int j=-1;j<=1;j++){ int i=i0+j; if(i<0||i>=uLamps)continue; float l=uLamp[i%${LN}]; if(l<.004)continue;
    for(int k=0;k<2;k++){ vec3 D=vec3(k==0?-lx:lx,lh,-(float(i)*${f(LS)}+3.))-P; float r=dot(D,D); vec3 L=D*inversesqrt(r);
      float at=l*mix(3.0,1.9,h)/(1.+r*.62)*LK;
      c+=alb*WARM*at*max(0.,(dot(N,L)+wrap)/(1.+wrap));
      c+=gl*WARM*at*pow(max(0.,dot(N,normalize(L+V))),36.)*1.4; } }
  vec3 D=uPair+vec3(0.,1.25,1.1)-P; float r=dot(D,D);
  c+=alb*WARM*uGlow*(.8+1.5*uDark)/(1.+r*mix(.9,.42,uDark))*LK*max(0.,(dot(N,D*inversesqrt(r))+wrap)/(1.+wrap));
  return c;
}
vec3 fogCol(float s){float h=inHall(s-2.);
  vec3 c=mix(vec3(.008,.016,.034),vec3(.026,.046,.082),h)*uTint*(1.-.75*uDark)*(1.+1.1*uSnow);
  c=mix(c,vec3(.60,.24,.11),uDawn*(1.-h)*.85); return c+WARM*uAvg*.011*(1.-uDawn);}
vec3 fogged(vec3 c,vec3 P){float d=length(P-uCam);float k=1.-exp(-pow(d*mix(.021,.008,uDawn),1.5));return mix(c,fogCol(-P.z),k);}
`;
const VS = `varying vec3 vP,vN; varying vec2 vU; attribute float idx; varying float vI;
void main(){vec4 w=modelMatrix*
#ifdef USE_INSTANCING
instanceMatrix*
#endif
vec4(position,1.); vP=w.xyz; vN=mat3(modelMatrix)*
#ifdef USE_INSTANCING
mat3(instanceMatrix)*
#endif
normal; vU=uv; vI=idx; gl_Position=projectionMatrix*viewMatrix*w;}`;
let memo = null;                                       // places are rebuilt per level, their materials are not
const mat = (fs, u, o) => { if (!memo) return fresh(fs, u, o); const k = fs + (o ? (o.vs || '') + (o.def || '') : ''); if (!memo.has(k)) memo.set(k, fresh(fs, u, o)); return memo.get(k); };
const fresh = (fs, u = {}, o = {}) => new THREE.ShaderMaterial({
  uniforms: { ...U, ...u }, vertexShader: o.vs || VS, side: THREE.DoubleSide, forceSinglePass: true, ...o.p,
  fragmentShader: (o.def || '') + LIT + 'varying vec3 vP,vN; varying vec2 vU; varying float vI;\n' + fs
});

// ------------------------------------------------------------ geometry helpers
// Preserve indexed source meshes and write each vertex only once. Avoid
// spreading large arrays into function arguments on mobile JavaScript engines.
function merge(list) {
  let vertices = 0, count = 0;
  for (const [g] of list) {
    vertices += g.attributes.position.count;
    count += g.index ? g.index.count : g.attributes.position.count;
  }
  const out = new THREE.BufferGeometry();
  const attr = (name, size) => {
    const a = new THREE.BufferAttribute(new Float32Array(vertices * size), size);
    out.setAttribute(name, a); return a.array;
  };
  const positions = attr('position', 3), normals = attr('normal', 3);
  const uv = attr('uv', 2), ids = attr('idx', 1);
  const indices = vertices >= 65535 ? new Uint32Array(count) : new Uint16Array(count);
  const matrix = new THREE.Matrix3(), v = new V3();
  let base = 0, cursor = 0;
  for (const [g, transform, id = 0] of list) {
    const a = g.attributes, n = a.position.count;
    if (transform) {
      matrix.getNormalMatrix(transform);
      for (let i = 0; i < n; i++) {
        v.fromBufferAttribute(a.position, i).applyMatrix4(transform).toArray(positions, (base + i) * 3);
        v.fromBufferAttribute(a.normal, i).applyNormalMatrix(matrix).toArray(normals, (base + i) * 3);
      }
    } else {
      positions.set(a.position.array, base * 3); normals.set(a.normal.array, base * 3);
    }
    if (a.uv) uv.set(a.uv.array, base * 2);
    ids.fill(id, base, base + n);
    if (g.index) {
      const src = g.index.array;
      for (let i = 0; i < src.length; i++) indices[cursor++] = base + src[i];
    } else {
      for (let i = 0; i < n; i++) indices[cursor++] = base + i;
    }
    base += n;
  }
  out.setIndex(new THREE.BufferAttribute(indices, 1));
  return out;
}
const at = (x, y, z, sx = 1, sy = sx, sz = sx, ry = 0, rx = 0, rz = 0) =>
  new THREE.Matrix4().compose(new V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), new V3(sx, sy, sz));
const lathe = (pts, n = 20) => new THREE.LatheGeometry(pts.map(p => new V2(...p)), n);
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d), cyl = (a, b, h, n = 12) => new THREE.CylinderGeometry(a, b, h, n);

async function fetchBlob(u, onBytes) {
  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  const timeout = setTimeout(() => controller?.abort(), 30000);
  try {
    const r = await fetch(u, controller ? { signal: controller.signal } : {});
    if (!r.ok) throw new Error(u);
    if (!r.body?.getReader) { const b = await r.blob(); onBytes(b.size); return b; }
    const parts = [], reader = r.body.getReader();
    for (;;) {
      const { done, value } = await reader.read();
      if (done) return new Blob(parts, { type: r.headers.get('content-type') || '' });
      parts.push(value); onBytes(value.length);
    }
  } finally { clearTimeout(timeout); }
}
export const loadSong = onBytes => fetchBlob('assets/cure-full.mp3', onBytes);
export async function load(onBytes) {
  const tex = {}, names = ['man', 'man_n', 'woman', 'woman_n', 'crowd', 'crowd_n', 'marble', 'cobble', 'cobble_h', 'facade', 'facade_e', 'hall', 'hall_e'];
  const get = u => fetchBlob(u, onBytes);
  const cutJob = get('assets/cut.json').then(b => b.text()).then(JSON.parse);
  const [cut] = await Promise.all([cutJob, ...names.map(async n => {
    const url = URL.createObjectURL(await get(`assets/${n}.webp`)), img = new Image();
    try { await new Promise((ok, no) => { img.onload = ok; img.onerror = no; img.src = url; }); }
    finally { URL.revokeObjectURL(url); }
    const t = tex[n] = new THREE.Texture(img); t.needsUpdate = true; t.anisotropy = 8;
    if (!/man|crowd/.test(n)) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  })]);
  return { tex, cut };
}

// ------------------------------------------------------------ world
export function build(canvas, { tex, cut }) {
  const gl = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', alpha: false });
  const gpu = gl.getContext();
  const hdr = gl.extensions.has('EXT_color_buffer_float') || gl.extensions.has('EXT_color_buffer_half_float');
  const mobile = matchMedia('(any-pointer: coarse)').matches || navigator.maxTouchPoints > 0;
  const light = mobile || !hdr || (navigator.deviceMemory || 8) <= 4;
  const samples = !light && gpu.getInternalformatParameter(gpu.RENDERBUFFER, gpu.RGBA16F, gpu.SAMPLES)?.includes(4) &&
    gpu.getInternalformatParameter(gpu.RENDERBUFFER, gpu.DEPTH_COMPONENT24, gpu.SAMPLES)?.includes(4) ? 4 : 0;
  if (light) for (const t of Object.values(tex)) t.anisotropy = 2;
  gl.autoClear = false; gl.outputColorSpace = THREE.LinearSRGBColorSpace;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(50, 1, .1, 400), above = new THREE.Group(), below = new THREE.Group();
  scene.add(above, below);
  let up_ = above, dn_ = below, rain, snow; const drift = { value: 0 };
  const add = (g, m, o = 0, grp = up_) => { const x = new THREE.Mesh(g, m); x.frustumCulled = false; x.renderOrder = o; grp.add(x); return x; };
  const T = n => ({ value: tex[n] });

  const addp = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor };
  // sky: night with out-of-focus city lights, turning into sunrise
  const sky = add(new THREE.PlaneGeometry(2, 2), mat(`varying vec3 vD;
  void main(){ vec3 d=normalize(vD); float e=d.y,a=atan(d.x,-d.z);
    vec3 n=mix(vec3(.012,.022,.044),vec3(.003,.006,.016),smoothstep(0.,.5,e))*uTint*(1.-.6*uDark); n+=uTint*vec3(.030,.042,.064)*uSnow*(1.-smoothstep(-.05,.5,e))+uTint*vec3(.012,.018,.026)*uRain*(.6+.8*vn(vec2(a*3.+uT*.03,e*7.)));
    n+=vec3(.35,.4,.5)*step(.9975,h21(floor(vec2(a,e)*260.)))*smoothstep(.12,.4,e)*.35*(1.-uRain)*(1.-uSnow);
    float md=length(vec2(a+.16,(e-.30))); n+=uBridge*(vec3(1.5,1.7,2.)*smoothstep(.050,.046,md)*(.75+.3*vn(vec2(a,e)*70.))+vec3(.10,.13,.18)*exp(-md*7.));
    vec3 lo=vec3(1.30,.42,.11),mi=vec3(.52,.20,.17),hi=vec3(.035,.070,.17);
    vec3 m=mix(lo,mi,smoothstep(0.,.17,e)); m=mix(m,hi,smoothstep(.10,.50,e));
    float cl=vn(vec2(a*5.+uT*.01,e*34.))*.6+vn(vec2(a*13.,e*80.))*.4; cl=smoothstep(.48,.8,cl)*smoothstep(.02,.1,e)*smoothstep(.55,.2,e);
    m=mix(m,mix(vec3(1.5,.46,.18),vec3(.55,.20,.20),smoothstep(.1,.4,e)),cl*.75);
    float se=mix(-.12,.105,smoothstep(.25,1.,uDawn)); float sd=length(vec2(a,e-se));
    m+=vec3(1.4,.52,.14)*exp(-sd*6.5)*1.1; m=mix(m,vec3(16.,8.2,3.2),smoothstep(.072,.068,sd));
    vec3 c=mix(n,m,uDawn);
    // skyline in haze
    for(int i=0;i<3;i++){ float q=float(i),w=mix(30.,70.,q/2.),id=floor(a*w+q*7.); float ht=(.030-.006*q)*(.25+pow(h21(vec2(id,q*3.+1.)),1.6)*(1.+.6*step(.9,h21(vec2(id,9.)))))+.004;
      float k=smoothstep(ht+.0015,ht-.0015,e); vec3 b=mix(vec3(.006,.011,.022),mix(vec3(.13,.055,.060),vec3(.75,.27,.12),q*.38),uDawn); if(i==0||true) c=mix(c,b,k*(1.-q*.22)); }
    if(e<0.) c=mix(c,vec3(.24,.085,.055)+vec3(1.5,.52,.14)*exp(-abs(a)*11.)*(.35+.65*vn(vec2(a*30.,e*300.+uT*.6))),uDawn*smoothstep(0.,-.006,e));
    // bokeh
    float nb=(1.-smoothstep(.0,.55,uDawn))*(1.-.75*uDark); if(nb>0.&&e<.09&&e>-.06) for(int i=0;i<3;i++){ float q=float(i),g=mix(26.,15.,q/2.); vec2 p=vec2(a,e)*g+q*11.3,id=floor(p); p=fract(p)-.5;
      float r=h21(id+q),r2=h21(id*1.7+3.); if(r>.62){ vec2 o=(vec2(r2,fract(r2*17.))-.5)*.35; float R=.10+.10*fract(r*31.); float D=length(p-o); float disc=smoothstep(R,R*.86,D)*(.65+.5*smoothstep(R*.5,R,D));
        vec3 k=r2<.72?vec3(1.,.62,.3):r2<.88?vec3(1.,.16,.13):vec3(.35,.6,1.); c+=k*disc*.34*nb*smoothstep(.09,.03,abs(e-.012)); } }
    gl_FragColor=vec4(c,1.); }`, {}, { vs: `varying vec3 vP,vN,vD; varying vec2 vU; varying float vI; void main(){ gl_Position=vec4(position.xy,.99999,1.);
      vec4 v=inverse(projectionMatrix)*vec4(position.xy,1.,1.); vD=(inverse(viewMatrix)*vec4(v.xyz/v.w,0.)).xyz; vP=vec3(0);vN=vec3(0);vU=uv;vI=0.;}`, p: { depthWrite: false } }), -10);

  // ---- ground with real reflections
  const ground = new THREE.PlaneGeometry(90, 320, 1, 1); ground.rotateX(-Math.PI / 2); ground.translate(0, 0, -120);
  const refl = { value: null };
  const floor = add(ground, mat(`uniform sampler2D mar,cob,cobh,uRefl; uniform vec4 uPool[${POOLS}],uFeet[2];
  vec3 rf(vec2 u,float sp){ vec3 c=vec3(0); float w=0.; for(int i=0;i<${light ? 4 : 6};i++){ float q=(float(i)+h21(gl_FragCoord.xy+fract(uT)*37.))/${light ? 4 : 6}.-.40; float k=exp(-q*q*4.); c+=min(texture2D(uRefl,u+vec2(sin(float(i)*2.4)*sp*.18,q*sp)).rgb,vec3(5.))*k; w+=k; } return c/w; }
  void main(){ float s=-vP.z,x=vP.x,h=inHall(s),d=length(uCam-vP); vec3 V=(uCam-vP)/d; vec2 uv=gl_FragCoord.xy/uRes; vec3 N=vec3(0,1,0),al; float wet,sp; float ter=smoothstep(S_END-.1,S_END+.1,s);
    if(h>.5||ter>.5){ vec2 q=ter>.5?vec2(x,s)/1.1:vec2(x+s,x-s)/1.7; vec2 id=floor(q),g=abs(fract(q)-.5); float ck=mod(id.x+id.y,2.); vec3 m=texture2D(mar,vec2(x,s)*.19+h21(id)*3.).rgb; al=m*m*(ter>.5?vec3(.24,.21,.20):mix(vec3(.30,.33,.38),vec3(.060,.075,.10),ck)); float jn=smoothstep(.488,.497,max(g.x,g.y)); al*=1.-.6*jn;
      N=normalize(vec3((vn(vec2(x,s)*1.7)-.5)*.012,1.,(vn(vec2(x,s)*1.9+7.)-.5)*.012)); wet=ter>.5?.62:.75*(1.-jn*.7); sp=ter>.5?.16:.045;
      if(uCarpet>.5&&ter<.5){ float ax=abs(x),cp=smoothstep(1.92,1.90,ax); float w=vn(vec2(x,s)*90.)*.35+.8; vec3 k=vec3(.105,.010,.018)*w; k=mix(k,vec3(.42,.25,.08)*w,smoothstep(.012,.0,abs(ax-1.74)-.03)+.6*smoothstep(.012,.0,abs(ax-1.60)-.008)); float mo=abs(fract(s*.8)-.5)+abs(fract(x*.8+.5)-.5); k=mix(k,k*1.7,smoothstep(.02,.0,abs(mo-.32)-.012)*step(ax,1.5)); al=mix(al,k,cp); wet*=1.-cp; N=normalize(mix(N,vec3((w-1.)*.3,1.,0.),cp)); }
    } else { vec2 q=vec2(x,s)/2.7; vec3 t=texture2D(cob,q).rgb; float hh=texture2D(cobh,q).r; float walk=smoothstep(2.72,2.78,abs(x)); float pud=smoothstep(.50,.66,vn(vec2(x*.55,s*.33))*.7+vn(vec2(x*1.7,s*1.1)+4.)*.3); pud*=1.-walk; float fill=pud*smoothstep(.75,.45,hh);
      vec2 n=(t.rg*2.-1.)*mix(1.,.10,max(fill,pud*.75)); al=vec3(t.b*t.b)*vec3(.30,.29,.29)*mix(1.,.45,pud); 
      if(walk>0.){ vec2 w=vec2(x,s)/vec2(.8,1.2); vec2 g=abs(fract(w)-.5); float jn=smoothstep(.47,.495,max(g.x,g.y)); al=mix(al,vec3(.13,.125,.12)*(1.-.6*jn)*(.7+.5*vn(vec2(x,s)*6.)),walk); n=mix(n,vec2(vn(vec2(x,s)*8.)-.5,vn(vec2(x,s)*8.+9.)-.5)*.12,walk); }
      float curb=smoothstep(.05,.0,abs(abs(x)-2.75)); al=mix(al,vec3(.2),curb*.5);
      if(uRain>0.){ for(int i=0;i<2;i++){ vec2 g=vec2(x,s)*(2.6+float(i)*1.7)+float(i)*3.7,id=floor(g); vec2 q=fract(g)-.5; float r0=h21(id),t=fract(uT*(1.3+r0)+r0*9.); q-=(vec2(r0,fract(r0*13.))-.5)*.5; float l=length(q); n+=q/(l+.01)*sin((l-t*.45)*46.)*smoothstep(.09,.0,abs(l-t*.45))*(1.-t)*.55*uRain; } }
      N=normalize(vec3(n.x,1.,-n.y)); wet=mix(mix(.62,.9,uRain),1.,pud); sp=mix(.13,.05,pud);
      if(uSnow>0.){ float sn=smoothstep(.38,.62,vn(vec2(x,s)*1.1)*.6+vn(vec2(x,s)*4.3)*.4+smoothstep(1.2,3.6,abs(x))*.45); al=mix(al,vec3(.42,.46,.52)*(.85+.2*vn(vec2(x,s)*30.)),sn*uSnow); wet=mix(wet*.8,.05,sn); N=normalize(mix(N,vec3((vn(vec2(x,s)*7.)-.5)*.35,1.,(vn(vec2(x,s)*7.+4.)-.5)*.35),sn)); }
      if(s>uBr.x&&s<uBr.y&&abs(x)>4.05){ vec2 w=vec2(x*.7,s*1.6); N=normalize(vec3((vn(w+uT*.5)-.5)*.30+(vn(w*3.-uT*.8)-.5)*.16,1.,(vn(w*1.3+9.+uT*.4)-.5)*.30)); al=vec3(.006,.012,.020); wet=1.25; sp=.20; } }
    float nv=max(0.,dot(normalize(mix(vec3(0,1,0),N,.5)),V)),fr=.05+.95*pow(1.-nv,4.);
    vec2 o=N.xz*vec2(.09,.05)*smoothstep(.0,6.,d)*min(1.,9./d); vec3 R=rf(uv+vec2(o.x,o.y*1.4),sp);
    vec3 c=lit(vP,N,V,al,ter>.5?.06:wet*.9,.05);
    float ao=1.; for(int i=0;i<2;i++){ vec2 q=(vec2(x,s)-uFeet[i].xy)/vec2(.30,.24); ao*=1.-.72*exp(-dot(q,q)*1.1); }
    c*=ao; c+=R*fr*wet*mix(1.55,.95,ter)*mix(1.,ao,.35);
    for(int i=0;i<${POOLS};i++){ vec4 p=uPool[i]; if(p.w<.004)continue; vec2 q=(vec2(x,s)-p.xy)/vec2(p.z,p.z*.8); float r=length(q); if(r>1.6)continue; float k=smoothstep(1.,.72,r)*.8+smoothstep(1.6,.4,r)*.25; c+=(al*3.2+.05*wet*(.4+N.x*N.x*4.))*WARM*k*p.w*ao; }
    gl_FragColor=vec4(fogged(c,vP),1.); }`, { mar: T('marble'), cob: T('cobble'), cobh: T('cobble_h'), uRefl: refl }), 0, below);

  // light standing where they should be
  const beamG = new THREE.InstancedBufferGeometry(); { const p = new THREE.PlaneGeometry(2, 1, 1, 1); p.translate(0, .5, 0); beamG.index = p.index; beamG.attributes.position = p.attributes.position; beamG.attributes.uv = p.attributes.uv; beamG.instanceCount = POOLS; beamG.setAttribute('ix', new THREE.InstancedBufferAttribute(new Float32Array(POOLS).map((_, i) => i), 1)); }
  add(beamG, mat(`varying float vW; void main(){ float x=abs(vU.x-.5)*2.; float w=mix(.9,.62,vU.y); float k=pow(max(0.,1.-x/w),1.6)*pow(1.-vU.y,2.4)*smoothstep(0.,.03,vU.y); k*=.75+.35*vn(vec2(vU.x*7.,vU.y*3.-uT*.25)); float d=length(vP-uCam); gl_FragColor=vec4(WARM*k*vW*.80*smoothstep(3.,8.,d),0.); }`, {},
    { vs: `attribute float ix; uniform vec4 uPool[${POOLS}]; varying vec2 vU; varying vec3 vP,vN; varying float vI,vW; void main(){ vec4 p=uPool[int(ix+.5)]; vU=uv; vI=0.; vN=vec3(0); vW=p.w; vP=vec3(p.x+position.x*p.z*1.02,position.y*4.2,-p.y); gl_Position=p.w<.004?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vP,1.); }`, p: addp }), 8);

  // ------------------------------------------------------------ one level's place
  let updateCrowd = null;
  let place = null, list = [], cg = null, chunks = []; const cache = new Map();
  function stage(L) {
  if (place) for (const g of place) { g.parent.remove(g); g.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); }
  place = [new THREE.Group(), new THREE.Group()]; above.add(up_ = place[0]); below.add(dn_ = place[1]); memo = cache;
  const u = U, FARV = 1e4, city = L.place, fin = L.fin; u.uHallEnd.value = L.hall; u.uStreetEnd.value = L.street; u.uTint.value.set(...(L.tint || [1, 1, 1])); u.uDark.value = L.dark || 0; u.uRain.value = L.rain || 0; u.uSnow.value = L.snow || 0; u.uBridge.value = city === 'bridge' ? 1 : 0; u.uBr.value.set(...(L.bridge || [1e6, 1e6])); u.uCarpet.value = L.carpet || 0; u.uTable.value.set(.82, 0, fin ? -L.table - .5 : -FARV);
  const HL = L.hall, HS = -12, STREET_END = fin ? L.street : L.total + 70, TABLE = L.table, lamps = Math.floor((Math.min(L.street, L.total + 40) - 3) / LS) + 1; u.uLamps.value = lamps;
  chunks = []; // long rows of things are cut into 48 m pieces and drawn only when near
  const long = (l, m) => { const q = new Map(); for (const e of l) { const k = Math.floor(-e[1].elements[14] / 48); if (!q.has(k)) q.set(k, []); q.get(k).push(e); } for (const [k, v] of q) chunks.push([add(merge(v), m), k * 48]); };
  const hallMat = mat(`uniform sampler2D map,emi,mar; void main(){ float s=-vP.z; vec2 u=vec2((s-0.)/6.,vP.y/9.); vec3 t=texture2D(map,u).rgb; vec3 n=vec3(t.r*2.-1.,t.g*2.-1.,0.); n.z=sqrt(max(.05,1.-dot(n.xy,n.xy)));
    float sd=sign(vP.x); vec3 N=normalize(vec3(-sd*n.z,n.y,-n.x)); vec3 V=normalize(uCam-vP);
    vec3 alb=texture2D(mar,vec2(s,vP.y)*.22).rgb; alb=alb*alb*t.b*vec3(.72,.76,.82); float e=texture2D(emi,u).r;
    vec3 c=lit(vP,N,V,alb,.5,.25); float g=.35+.65*vn(vec2(s*.8,vP.y*.7)); c=mix(c,vec3(.34,.62,1.05)*g*(.6+vP.y*.13),e); c*=.55+.45*smoothstep(0.,1.2,vP.y); gl_FragColor=vec4(fogged(c,vP),1.); }`,
    { map: T('hall'), emi: T('hall_e'), mar: T('marble') });
  const marble = mat(`uniform sampler2D mar; void main(){ vec3 N=normalize(vN),V=normalize(uCam-vP); if(dot(N,V)<0.)N=-N; vec3 b=abs(N); vec2 u=b.x>b.y&&b.x>b.z?vP.zy:b.y>b.z?vP.xz:vP.xy;
    vec3 a=texture2D(mar,u*.23+vI*.17).rgb; a=a*a*vec3(.78,.81,.86); vec3 c=lit(vP,N,V,a,.8,.2); gl_FragColor=vec4(fogged(c,vP),1.); }`, { mar: T('marble') });
  if (HL > 0) {
  const wall = (x) => { const g = new THREE.PlaneGeometry(HL - HS, 9); g.rotateY(Math.PI / 2); g.translate(x, 4.5, -(HL + HS) / 2); return g; };
  add(merge([[wall(-4.9)], [wall(4.9)]]), hallMat);
  const col = lathe([[.44,0],[.44,.16],[.40,.18],[.43,.27],[.40,.36],[.33,.40],[.315,.46],[.31,2.6],[.29,5.0],[.265,7.2],[.30,7.24],[.30,7.32],[.27,7.36],[.30,7.5],[.42,7.86],[.44,7.88],[.44,8.05]], 28);
  { const p = col.attributes.position, n = col.attributes.normal; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y > .46 && y < 7.2) { const a = Math.atan2(p.getZ(i), p.getX(i)); const t = -.5 * Math.sin(a * 14); n.setXYZ(i, Math.cos(a) - t * Math.sin(a), 0, Math.sin(a) + t * Math.cos(a)); } } }
  const cols = []; for (let s = 0; s < HL - 1; s += 6) for (const m of [-1, 1]) cols.push([col, at(m * 3.75, 0, -s), s]);
  long(cols, marble);
  add(merge([[box(.9, 1.0, HL - HS), at(-3.75, 8.5, -(HL + HS) / 2)], [box(.9, 1.0, HL - HS), at(3.75, 8.5, -(HL + HS) / 2)]]), marble);
  const vault = new THREE.CylinderGeometry(4.1, 4.1, HL - HS, 40, 1, true, -Math.PI / 2, Math.PI); vault.rotateX(-Math.PI / 2); vault.translate(0, 9, -(HL + HS) / 2);
  add(vault, mat(`uniform sampler2D mar; void main(){ vec3 Q=vec3(vP.x,vP.y-9.,0.); float a=atan(Q.y,Q.x); vec3 N=-normalize(Q),V=normalize(uCam-vP); vec2 g=vec2(a*3.18,-vP.z)/1.5; vec2 q=abs(fract(g)-.5); float m=max(q.x,q.y);
    float in1=smoothstep(.40,.37,m),in2=smoothstep(.29,.26,m); vec2 dir=(fract(g)-.5); float ed=(smoothstep(.42,.39,m)-smoothstep(.37,.34,m))+(smoothstep(.31,.28,m)-smoothstep(.26,.23,m));
    vec3 tn=normalize(vec3(-sin(a),cos(a),0.)); N=normalize(N+ed*.9*(q.x>q.y?tn*sign(dir.x):vec3(0,0,-1)*sign(dir.y))); vec3 al=vec3(.62,.66,.72)*(1.-.28*in1-.3*in2);
    al+=vec3(.5,.36,.16)*smoothstep(.10,.06,length(dir)); vec3 c=lit(vP,N,V,al*.7,.2,.4); gl_FragColor=vec4(fogged(c,vP),1.); }`, { mar: T('marble') }));
  { // end wall with the way out
    const sh = new THREE.Shape(); sh.moveTo(-5, 0); sh.lineTo(-5, 13.2); sh.lineTo(5, 13.2); sh.lineTo(5, 0); sh.lineTo(2.1, 0); sh.lineTo(2.1, 4.2); sh.absarc(0, 4.2, 2.1, 0, Math.PI, false); sh.lineTo(-2.1, 0); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: .7, bevelEnabled: true, bevelSize: .12, bevelThickness: .12, bevelSegments: 2, curveSegments: 24 }); g.translate(0, 0, -HL);
    const fr = []; for (const m of [-1, 1]) fr.push([box(.34, 4.3, .3), at(m * 2.42, 2.15, -HL + .9)], [box(.5, .4, .4), at(m * 2.42, .2, -HL + .92)], [box(.46, .2, .4), at(m * 2.42, 4.35, -HL + .92)]);
    add(merge([[g], ...fr, [new THREE.TorusGeometry(2.42, .16, 8, 40, Math.PI), at(0, 4.35, -HL + .9)]]), marble);
  }
  // cold light falling from the tall windows
  const shaft = mat(`void main(){ float k=pow(vU.y,1.5)*smoothstep(0.,.35,vU.x)*smoothstep(1.,.65,vU.x)*smoothstep(0.,.1,1.-vU.y); k*=.6+.5*vn(vec2(vU.x*5.,vU.y*2.-uT*.05)); float d=length(vP-uCam); gl_FragColor=vec4(vec3(.24,.42,.75)*k*.085*smoothstep(2.,7.,d)*exp(-d*.03),0.); }`, {},
    { p: { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } });
  { const l = []; for (let s = 3; s < HL - 2; s += 6) { const g = new THREE.PlaneGeometry(2.1, 8.4); g.translate(0, -4.2, 0); g.rotateY(Math.PI / 2); g.rotateZ(.72); g.translate(-4.8, 6.3, -s); l.push([g]); } add(merge(l), shaft, 6); }

  }
  // ---- street
  const bmat = mat(`uniform sampler2D map,emi; void main(){ vec3 N=normalize(vN),V=normalize(uCam-vP); float s=-vP.z; vec3 al; float e=0.;
    if(abs(N.x)>.5){ float y=vP.y; float yy=y<4.?y:4.+mod(y-4.,6.); vec2 u=vec2(s/10.+vI*.25,yy/10.); vec2 dx=dFdx(vec2(s,y))/10.,dy=dFdy(vec2(s,y))/10.; vec3 t=textureGrad(map,u,dx,dy).rgb; vec3 n=vec3(t.rg*2.-1.,0.); n.z=sqrt(max(.05,1.-dot(n.xy,n.xy)));
      float sd=sign(N.x); N=normalize(vec3(sd*n.z,n.y,-n.x)); al=vec3(t.b*t.b)*vec3(.62,.56,.49); e=textureGrad(emi,u,dx,dy).r; vec2 id=vec2(floor(s/2.5+vI),y<4.?-1.:floor((y-4.)/3.)); float r=h21(id+vI*3.1); e*=y<4.?step(.86,r)*.5:step(.90,r); e*=.6+.4*vn(vec2(s*3.,y*2.));
    } else { al=vec3(.16,.15,.14); }
    vec3 c=lit(vP,N,V,al,.25,.12); c+=vec3(1.,.55,.24)*e*.8*(1.-uDawn*.6); c*=.5+.5*smoothstep(0.,2.5,vP.y); gl_FragColor=vec4(fogged(c,vP),1.); }`, { map: T('facade'), emi: T('facade_e') });
  { const l = [], [b0, b1] = L.bridge || [1e6, 1e6]; let k = L.n * 3; for (let s = HL > 0 ? HL + .9 : -14; s < (city === 'hall' ? HL + 40 : STREET_END); s += 10) for (const m of [-1, 1]) { k++; if (s + 10 > b0 && s < b1) continue; const h = [13, 16, 19, 16][(k * 7) % 4], off = ((k * 37) % 5) * .13, w = Math.min(10, STREET_END - s + 2);
      l.push([box(6, h, w), at(m * (4.75 + 3 + off), h / 2, -(s + w / 2)), k], [box(6.5, .5, w + .2), at(m * (4.75 + 3 + off), h + .2, -(s + w / 2)), k], [box(6.3, .22, w + .1), at(m * (4.75 + 3 + off), 3.95, -(s + w / 2)), k]); }
    if (l.length) long(l, bmat); }

  // ---- lamps
  const iron = mat(`void main(){ vec3 N=normalize(vN),V=normalize(uCam-vP); if(dot(N,V)<0.)N=-N; vec3 c=lit(vP,N,V,mix(vec3(.022,.024,.028),vec3(.20,.13,.06),vI),1.6,.1); gl_FragColor=vec4(fogged(c,vP),1.); }`);
  const post = lathe([[.17,0],[.17,.10],[.12,.14],[.13,.5],[.07,.62],[.085,.7],[.05,.78],[.042,1.8],[.06,1.84],[.042,1.9],[.036,2.95],[.08,3.0],[.05,3.05],[.10,3.12]], 14);
  const cage = [[lathe([[.27,3.80],[.30,3.83],[.16,4.0],[.05,4.08],[.03,4.2],[0,4.22]], 4), at(0, 0, 0, 1, 1, 1, Math.PI / 4)]];
  for (const a of [.785, 2.356, 3.927, 5.498]) { const g = cyl(.012, .012, .74, 5); cage.push([g, at(Math.cos(a) * .175, 3.47, Math.sin(a) * .175, 1, 1, 1, -a, 0, -.16)]); }
  const glass = lathe([[.11,3.13],[.235,3.80],[.0,3.80]], 4);
  const hpost = lathe([[.2,0],[.2,.06],[.08,.12],[.05,.2],[.07,.5],[.035,.62],[.03,1.5],[.055,1.55],[.03,1.6],[.03,1.95],[.2,2.0],[.2,2.03],[.03,2.05]], 14), globe = [];
  for (const [x, z, r] of [[0, 0, .1], [.17, 0, .075], [-.17, 0, .075], [0, .17, .075], [0, -.17, .075]]) globe.push([x, 2.14 + (r > .08 ? .1 : 0), z, r]);
  const pl = [], gl_ = [], halo = [], ball = [new THREE.SphereGeometry(.1, 10, 8), new THREE.SphereGeometry(.075, 10, 8)];
  for (let i = 0; i < lamps; i++) { const s = i * LS + 3, h = s < HL; for (const m of [-1, 1]) {
    const x = m * (h ? 2.75 : 3.15);
    if (h) { pl.push([hpost, at(x, 0, -s), 1]); for (const [a, b, c, r] of globe) gl_.push([ball[r > .08 ? 0 : 1], at(x + a, b, -s + c), i]); }
    else { pl.push([post, at(x, 0, -s), 0]); for (const [g, q] of cage) pl.push([g, at(x, 0, -s).multiply(q), 0]); gl_.push([glass, at(x, 0, -s, 1, 1, 1, Math.PI / 4), i]); }
    halo.push([x, h ? 2.25 : 3.48, -s, h ? 1.5 : 1.9, i]);
  } }
  long(pl, iron);
  long(gl_, mat(`void main(){ float l=uLamp[int(vI+.5)%${LN}]; vec3 c=mix(vec3(.05,.07,.10),vec3(7.,3.8,1.6),l*l); gl_FragColor=vec4(mix(fogged(c,vP),c,l),1.); }`));
  const glowVS = `attribute vec4 iA; attribute vec2 iB; varying vec2 vU; varying vec3 vP,vN; varying float vI,vK; void main(){ vU=uv; vI=iB.x; vK=iB.y; vN=vec3(0); vP=iA.xyz; vec4 q=viewMatrix*vec4(iA.xyz,1.); q.xy+=position.xy*iA.w; gl_Position=projectionMatrix*q; }`;
  const sprites = (arr, m, o) => { const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(2, 2); g.index = p.index; g.attributes.position = p.attributes.position; g.attributes.uv = p.attributes.uv; g.instanceCount = arr.length;
    g.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(arr.flatMap(a => a.slice(0, 4))), 4)); g.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(arr.flatMap(a => [a[4], a[5] || 0])), 2)); return add(g, m, o); };
  sprites(halo, mat(`void main(){ float l=uLamp[int(vI+.5)%${LN}]; float r=length(vU-.5)*2.; float k=pow(max(0.,1.-r),2.6); gl_FragColor=vec4(WARM*k*l*.55*(1.-uDawn*.5),0.); }`, {}, { vs: glowVS, p: addp }), 7);

  // chandeliers: cold crystal that warms with the lamps below
  if (HL > 0) { const pts = [], ring = []; for (let s = 9; s < HL - 4; s += 12) { for (const [R, y, n] of [[.95, 6.0, 26], [.62, 6.35, 18], [.3, 5.75, 10]]) { ring.push([new THREE.TorusGeometry(R, .018, 5, 40), at(0, y, -s, 1, 1, 1, 0, Math.PI / 2), 1]); for (let i = 0; i < n; i++) { const a = i / n * 6.283; pts.push([Math.cos(a) * R, y + .05, -s + Math.sin(a) * R, .075, Math.floor((s - 3) / LS), 1]); for (let q = 1; q < 4; q++) pts.push([Math.cos(a) * R * (1 - q * .05), y - q * .1, -s + Math.sin(a) * R * (1 - q * .05), .034, Math.floor((s - 3) / LS), .3]); } } ring.push([cyl(.012, .012, 6, 5), at(0, 9.3, -s), 1]); }
    if (ring.length) add(merge(ring), iron);
    sprites(pts, mat(`varying float vK; void main(){ float l=uLamp[int(vI+.5)%${LN}]; float r=length(vU-.5)*2.; float k=exp(-r*r*7.)-.001; float tw=.6+.4*sin(uT*2.3+vP.x*31.+vP.y*47.+vP.z*13.); vec3 c=mix(vec3(.45,.75,1.3)*.9,WARM*5.,l)*vK*tw; gl_FragColor=vec4(max(vec3(0),c*k)*exp(-length(vP-uCam)*.025),0.); }`, {}, { vs: glowVS, p: addp }), 7); }

  // ---- terrace: a table for two
  if (fin) {
  const stone = marble, tz = -TABLE - .5, tx = .82, tg = [];
  const bal = lathe([[.09,0],[.09,.08],[.05,.12],[.085,.34],[.045,.6],[.07,.68],[.09,.72],[.09,.8]], 10);
  const run = (x0, z0, x1, z1) => { const L = Math.hypot(x1 - x0, z1 - z0), a = Math.atan2(x1 - x0, z1 - z0), n = Math.round(L / .34); for (let i = 0; i <= n; i++) tg.push([bal, at(x0 + (x1 - x0) * i / n, .12, z0 + (z1 - z0) * i / n)]); tg.push([box(.26, .12, L), at((x0 + x1) / 2, .06, (z0 + z1) / 2, 1, 1, 1, a)], [box(.3, .13, L), at((x0 + x1) / 2, .98, (z0 + z1) / 2, 1, 1, 1, a)]); };
  const far = tz - 6; run(-8, far, 8, far); for (const m of [-1, 1]) { run(m * 8, far, m * 8, -STREET_END - 2); for (const z of [far, (far - STREET_END) / 2]) tg.push([box(.5, 1.2, .5), at(m * 8, .6, z)], [box(.6, .12, .6), at(m * 8, 1.25, z)]); }
  add(merge(tg), stone);
  const iro = [], seat = x => { const s = Math.sign(tx - x), o = at(x, 0, tz, 1, 1, 1, s > 0 ? Math.PI / 2 : -Math.PI / 2); const p = (g, m) => iro.push([g, o.clone().multiply(m), 0]); p(cyl(.21, .21, .035, 24), at(0, .46, 0));
    for (const a of [-1, 1]) for (const b of [-1, 1]) p(cyl(.012, .012, .47, 6), at(a * .17, .23, b * .17, 1, 1, 1, 0, -b * .1, a * .1));
    const c = new THREE.CatmullRomCurve3([[-.19, .46, -.17], [-.2, .72, -.22], [-.13, .93, -.25], [0, .98, -.26], [.13, .93, -.25], [.2, .72, -.22], [.19, .46, -.17]].map(q => new V3(...q))); p(new THREE.TubeGeometry(c, 30, .013, 6), at(0, 0, 0));
    const c2 = new THREE.CatmullRomCurve3([[-.1, .48, -.19], [-.11, .68, -.22], [0, .82, -.25], [.11, .68, -.22], [.1, .48, -.19]].map(q => new V3(...q))); p(new THREE.TubeGeometry(c2, 24, .009, 6), at(0, 0, 0)); };
  seat(tx - .72); seat(tx + .72); add(merge(iro), iron);
  const cloth = lathe([[0,.76],[.42,.76],[.435,.75],[.45,.6],[.47,.42]], 48); { const p = cloth.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i); if (y < .74) { const a = Math.atan2(p.getZ(i), p.getX(i)), k = 1 + (.75 - y) * .28 * Math.sin(a * 9); p.setX(i, p.getX(i) * k); p.setZ(i, p.getZ(i) * k); } } cloth.computeVertexNormals(); }
  const linen = mat(`void main(){ vec3 N=normalize(vN),V=normalize(uCam-vP); if(dot(N,V)<0.)N=-N; vec3 c=lit(vP,N,V,vec3(.78,.74,.70),.05,.6); vec3 D=uTable+vec3(0.,1.02,0.)-vP; c+=vec3(.78,.7,.6)*WARM*.5/(1.+dot(D,D)*12.); gl_FragColor=vec4(fogged(c,vP),1.); }`);
  add(merge([[cloth, at(tx, 0, tz)], [cyl(.018, .02, .15, 12), at(tx, .855, tz)]]), linen);
  add(merge([[cyl(.05, .06, .76, 10), at(tx, .38, tz)], [cyl(.05, .055, .02, 16), at(tx, .772, tz)]]), iron);
  const glint = mat(`varying float vK; void main(){ float r=length((vU-.5)*2.); float k=pow(max(0.,1.-r),3.)+exp(-r*r*60.)*2.5; gl_FragColor=vec4(WARM*k*vK*(.9+.1*sin(uT*(9.+vP.x)+vP.x*7.)),0.); }`, {}, { vs: glowVS, p: addp });
  const bulbs = [[tx, .985, tz, .34, 0, 1.8]], wire = [];
  for (const m of [-1, 1]) for (const z of [far + .1, tz + 6]) wire.push([cyl(.03, .04, 3.6, 8), at(m * 4.2, 1.8, z)]);
  const cat = (a, b, sag, n) => { const p = []; for (let i = 0; i <= 24; i++) { const k = i / 24; p.push(new V3().lerpVectors(a, b, k).add(new V3(0, -sag * 4 * k * (1 - k), 0))); } wire.push([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 40, .008, 4)]); for (let i = 1; i < n; i++) { const k = i / n, q = new V3().lerpVectors(a, b, k); bulbs.push([q.x, q.y - sag * 4 * k * (1 - k) - .07, q.z, .2, 0, 1.1]); } };
  const A = (m, z) => new V3(m * 4.2, 3.55, z); cat(A(-1, far + .1), A(1, far + .1), .5, 13); cat(A(-1, tz + 6), A(1, tz + 6), .5, 13); cat(A(-1, far + .1), A(-1, tz + 6), .7, 14); cat(A(1, far + .1), A(1, tz + 6), .7, 14); cat(A(-1, far + .1), A(1, tz + 6), .7, 16); cat(A(1, far + .1), A(-1, tz + 6), .7, 16);
  add(merge(wire), iron); sprites(bulbs, glint, 7);
  }

  const flame = mat(`varying float vK; void main(){ float r=length((vU-.5)*2.); float k=pow(max(0.,1.-r),3.)+exp(-r*r*60.)*2.5; gl_FragColor=vec4(WARM*k*vK*(.88+.12*sin(uT*(9.+vP.x)+vP.z*7.)),0.); }`, {}, { vs: glowVS, p: addp });
  // ---- a dinner table down the middle
  if (L.tables.length) { const cl = [], dish = [], gold = [], fl = [], W2 = .43;
    for (const t of L.tables) { const n = t.s1 - t.s, zc = -(t.s + t.s1) / 2; cl.push([box(W2 * 2, .03, n), at(0, .765, zc)]);
      for (const m of [-1, 1]) { const g = new THREE.PlaneGeometry(n, .5, Math.ceil(n * 14), 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, (.25 - p.getY(i)) * (.10 + .10 * Math.sin(p.getX(i) * 13 + m) + .05 * Math.sin(p.getX(i) * 29))); g.computeVertexNormals(); cl.push([g, at(m * W2, .53, zc, 1, 1, 1, m * Math.PI / 2)]); }
      for (const e of [t.s, t.s1]) { const g = new THREE.PlaneGeometry(W2 * 2, .5, 12, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, (.25 - p.getY(i)) * (.08 + .08 * Math.sin(p.getX(i) * 17))); g.computeVertexNormals(); cl.push([g, at(0, .53, -e, 1, 1, 1, e === t.s ? 0 : Math.PI)]); }
      for (let s = t.s + .55; s < t.s1 - .3; s += 1.1) { for (const m of [-1, 1]) { dish.push([lathe([[0,.785],[.075,.785],[.125,.80],[.128,.803]], 20), at(m * .27, 0, -s)], [lathe([[0,.785],[.032,.787],[.005,.795],[.005,.87],[.03,.90],[.036,.945],[.03,.97]], 12), at(m * .12, 0, -s - .16)]); }
        gold.push([lathe([[.055,.78],[.05,.795],[.012,.81],[.010,1.0],[.024,1.01],[.02,1.03]], 12), at(0, 0, -s - .5), 1]); dish.push([cyl(.011, .012, .16, 8), at(0, 1.10, -s - .5)]); fl.push([0, 1.22, -s - .5, .30, 0, 1.5]); } }
    const cloth = mat(`void main(){ vec3 N=normalize(vN),V=normalize(uCam-vP); if(dot(N,V)<0.)N=-N; vec3 a=vec3(.60,.60,.62); vec3 c=lit(vP,N,V,a,.05,.4); float z=abs(fract((vP.z)/1.1)-.5); c+=a*WARM*.20*smoothstep(.45,.95,vP.y)*(.7+.3*cos(vP.z*5.7)); c*=.35+.65*smoothstep(.2,.7,vP.y); gl_FragColor=vec4(fogged(c,vP),1.); }`);
    const china = mat(`void main(){ vec3 N=normalize(vN),V=normalize(uCam-vP); if(dot(N,V)<0.)N=-N; vec3 a=vec3(.8); vec3 c=lit(vP,N,V,a,1.2,.4)+a*WARM*.22+WARM*pow(max(0.,N.y),30.)*.3; gl_FragColor=vec4(fogged(c,vP),1.); }`);
    add(merge(cl), cloth); add(merge(dish), china); add(merge(gold), iron); sprites(fl, flame, 7); }

  // ---- the bridge: parapets, arches and open water
  if (L.bridge) { const g = [], B0 = Math.max(-12, L.bridge[0]), bal = lathe([[.10,0],[.10,.08],[.055,.12],[.095,.34],[.05,.6],[.075,.68],[.10,.72],[.10,.8]], 9), E1 = L.bridge[1], span = E1 - B0, mid = -(E1 + B0) / 2, rail = [];
    for (const m of [-1, 1]) { for (let s = B0; s < E1; s += .42) if (Math.abs(((s + 1200) % 6) - 3) > .3 ) g.push([bal, at(m * 3.95, .14, -s)]); rail.push([box(.34, .14, span), at(m * 3.95, .07, mid)], [box(.38, .15, span), at(m * 3.95, 1.01, mid)]);
      for (let s = Math.ceil((B0 - 3) / 6) * 6 + 3; s < E1; s += 6) g.push([box(.5, 1.24, .5), at(m * 3.95, .62, -s)], [box(.6, .12, .6), at(m * 3.95, 1.28, -s)]); }
    const sh = new THREE.Shape(); sh.moveTo(-4.7, 0); sh.lineTo(-4.7, 8.6); sh.lineTo(4.7, 8.6); sh.lineTo(4.7, 0); sh.lineTo(3.0, 0); sh.lineTo(3.0, 3.9); sh.absarc(0, 3.9, 3.0, 0, Math.PI, false); sh.lineTo(-3.0, 0); sh.closePath();
    const arch = new THREE.ExtrudeGeometry(sh, { depth: 1.5, bevelEnabled: true, bevelSize: .1, bevelThickness: .1, bevelSegments: 2, curveSegments: 24 });
    for (let s = L.whole ? B0 : 30; s < E1 + 1; s += L.whole ? span / 3 : 42) { g.push([arch, at(0, 0, -s)], [box(10.2, .4, 2.3), at(0, 8.75, -s + .75)], [box(9.6, .7, 1.9), at(0, 9.25, -s + .75)], [box(.6, .9, .4), at(0, 7.2, -s + 1.7)]); for (const m of [-1, 1]) g.push([box(.5, 7.2, .4), at(m * 3.85, 3.6, -s + 1.7)], [box(.7, .4, .5), at(m * 3.85, 7.3, -s + 1.72)]); }
    long(g, marble); add(merge(rail), marble); }

  // ---- lights strung across the street
  if (L.festoon) { const w = [], b = []; for (let s = L.festoon[0], i = 0; s < L.festoon[1]; s += 8, i++) { const y = 5.9 + (i % 3) * .5, sag = .9, z1 = -s - (i % 2 ? 2 : -2), z0 = -s, p = []; for (let q = 0; q <= 20; q++) { const k = q / 20; p.push(new V3(-4.7 + 9.4 * k, y - sag * 4 * k * (1 - k), z0 + (z1 - z0) * k)); } w.push([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 30, .012, 4)]); for (let q = 1; q < 14; q++) { const k = q / 14; b.push([-4.7 + 9.4 * k, y - sag * 4 * k * (1 - k) - .09, z0 + (z1 - z0) * k, .26, 0, 1.25]); } }
    add(merge(w), iron); sprites(b, flame, 7); }

  // ------------------------------------------------------------ the crowd
  const crowdUniform = { map: T('crowd'), nmap: T('crowd_n') };
  updateCrowd = null; list = L.people.slice().sort((a, b) => b.s - a.s); cg = null;
  if (list.length) { cg = new THREE.InstancedBufferGeometry(); { const p = new THREE.PlaneGeometry(1, 1, light ? 5 : 8, light ? 14 : 20); cg.index = p.index; cg.attributes.uv = p.attributes.uv; cg.attributes.position = p.attributes.position; cg.instanceCount = list.length;
    const A = [], Bv = [], Mv = []; list.forEach((q, i) => { const h = ((i * 7919) % 997) / 997, v = i % 7 < 2 ? 0 : i % 7 < 4 ? 1 : i % 7 < 5 ? 2 : 3; A.push(q.x, q.s, .94 + h * .1, v); Bv.push(h, 0); Mv.push(q.off || 0, q.slope || 0); });
    cg.setAttribute('iM', new THREE.InstancedBufferAttribute(new Float32Array(Mv), 2));
    cg.setAttribute('iA', new THREE.InstancedBufferAttribute(new Float32Array(A), 4)); cg.setAttribute('iB', new THREE.InstancedBufferAttribute(new Float32Array(Bv), 2)); }
  const cv = cut.crowd, vv = cv.v.map(v => `vec4(${f(v.cx)},${f(v.ppm)},${f(v.sole)},0.)`).join(',');
  const crowd = add(cg, mat(`uniform sampler2D map,nmap; varying float vF; void main(){ vec4 t=texture2D(map,vU); float dis=smoothstep(vF-.25,vF+.05,vn(vP.xy*vec2(9.,6.))*.8+.1); float a=t.a*(1.-dis); if(a<.03)discard;
    vec3 al=t.rgb*t.rgb; vec3 n=texture2D(nmap,vU).rgb*2.-1.; n.xy*=.7; vec3 N=normalize(n); vec3 V=normalize(uCam-vP); vec3 c=lit(vP,N,V,al*.8,.03,.12);
    float e=pow(1.-clamp(N.z,0.,1.),1.6); float h=inHall(-vP.z); c+=mix(vec3(.05,.10,.20),vec3(.10,.18,.33),h)*e*(.55+.45*N.y)*.8; c=fogged(c,vP); gl_FragColor=vec4(c+vec3(.12,.2,.34)*smoothstep(.0,.5,dis)*(1.-dis)*.6*step(vF,.9),a); }`, crowdUniform,
    { vs: `attribute vec4 iA; attribute vec2 iB,iM; uniform vec3 uPair; uniform float uT; varying vec3 vP,vN; varying vec2 vU; varying float vI,vF; const vec4 VV[4]=vec4[4](${vv});
      void main(){ int v=int(iA.w+.5); vec4 q=VV[v]; float W=${cv.tw}.,HH=${cv.th}.; vec2 px=vec2(uv.x*W,(1.-uv.y)*HH); vec3 p=vec3((px.x-q.x*W)/q.y,(q.z-px.y)/q.y,0.)*iA.z; if(iB.x>.5)p.x=-p.x;
        float t=uT*(.5+iB.x*.4)+iB.x*40.; p.x+=sin(t)*.022*smoothstep(.1,1.5,p.y); p.x+=sin(t*1.7)*.008*smoothstep(1.2,1.7,p.y); p.y+=sin(t*2.1)*.004*smoothstep(.8,1.4,p.y);
        float dd=max(0.,iA.y+uPair.z),st=smoothstep(4.5,15.,dd),mv=min(1.,abs(iM.y)*6.+abs(iM.x)*step(.02,st)*step(st,.98)); float lg=smoothstep(.95,.3,p.y)*mv,ps=uT*7.+iB.x*9.; p.x+=sin(ps)*.07*lg*sign(p.x); p.y+=max(0.,sin(ps+(p.x>0.?0.:3.14)))*.05*lg*smoothstep(.5,.0,p.y)+abs(sin(ps))*.02*mv; float ox=iM.x*st+iM.y*dd;
        vF=1.25-smoothstep(-.15,1.5,-uPair.z-iA.y)*1.5-iB.y*1.5; vU=vec2((float(v)+uv.x)/4.,uv.y); vI=0.; vN=vec3(0,0,1); vP=vec3(iA.x+ox,0.,-iA.y)+p; gl_Position=vF<-.1?vec4(2.,2.,2.,1.):projectionMatrix*viewMatrix*vec4(vP,1.); }`, p: { transparent: true }, def: '#define LK .32\n' }), 10);
  { const g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(2, 2); p.rotateX(-Math.PI / 2); g.index = p.index; g.attributes.position = p.attributes.position; g.attributes.uv = p.attributes.uv; g.instanceCount = list.length; g.setAttribute('iA', cg.attributes.iA); g.setAttribute('iM', cg.attributes.iM); add(g, mat(`void main(){ float r=length(vU-.5)*2.; float k=smoothstep(1.,.0,r)*.75*(1.-smoothstep(.2,1.2,vP.z-uPair.z)); gl_FragColor=vec4(0.,0.,0.,k); }`, {}, { vs: `attribute vec4 iA; attribute vec2 iM; uniform vec3 uPair; varying vec3 vP,vN; varying vec2 vU; varying float vI; void main(){ float dd=max(0.,iA.y+uPair.z); vU=uv; vI=0.; vN=vec3(0); vP=vec3(iA.x+iM.x*smoothstep(4.5,15.,dd)+iM.y*dd+position.x*.46,.012,-iA.y+position.z*.34); gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); }`, p: { transparent: true, depthWrite: false } }), 5, dn_);
    const shadow = g;
    const source = ['iA', 'iB', 'iM'].map(key => {
      const attr = cg.attributes[key];
      return { attr, data: attr.array.slice() };
    });
    let previousStart = -1, previousEnd = -1;
    updateCrowd = (s, from, to) => {
      const visibility = source[1].data;
      if (from !== undefined) {
        for (let i = 0; i < list.length; i++) {
          const p = list[i];
          visibility[i * 2 + 1] = p.r && p.s > from && p.s < to ? 1 : 0;
        }
        previousStart = -1;
      }
      // Descending distances. Fog hides the far edge of this window.
      const firstAtMost = d => {
        let lo = 0, hi = list.length;
        while (lo < hi) { const mid = (lo + hi) >> 1; if (list[mid].s > d) lo = mid + 1; else hi = mid; }
        return lo;
      };
      const start = firstAtMost(s + 125), end = firstAtMost(s - 2);
      if (start === previousStart && end === previousEnd) return;
      previousStart = start; previousEnd = end;
      cg.instanceCount = shadow.instanceCount = end - start;
      for (const { attr, data } of source) {
        attr.array.set(data.subarray(start * attr.itemSize, end * attr.itemSize));
        attr.needsUpdate = true;
      }
    };
  }
  }
  memo = null; up_ = above; dn_ = below;
  }



  // ------------------------------------------------------------ the two of them
  const puppetVS = `uniform vec4 uRect; uniform vec4 uTex; uniform vec3 uBase; uniform vec2 uPiv; uniform float uPart,uPhase,uAmp,uRun,uArm,uSwing,uLean,uStretch,uHip,uCx,uHair,uT; varying vec3 vP,vN; varying vec2 vU,vL; varying float vI;
  void main(){ vec3 p=vec3(mix(uRect.x,uRect.y,uv.x),mix(uRect.z,uRect.w,uv.y),0.); vL=p.xy; vU=vec2(mix(uTex.x,uTex.y,uv.x),mix(uTex.z,uTex.w,uv.y)); float kn=uHip*.52;
    float bob=abs(sin(uPhase))*uAmp; 
    if(uPart<.5){ float w=smoothstep(uHip+.10,uHip-.16,p.y); float sd=p.x>uCx?1.:-1.; float ph=uPhase+(sd>0.?0.:3.14159); float a=uAmp*sin(ph)*w; float L=max(0.,uHip-p.y);
      p.z-=L*sin(a); p.y+=L*(1.-cos(a)); float b=max(0.,-cos(ph+.35))*(uAmp*1.25+uRun*.75); float l=max(0.,kn-p.y); b*=smoothstep(kn+.02,kn-.12,p.y); p.z+=l*sin(b); p.y+=l*(1.-cos(b)); p.x+=-sd*.018*w*uAmp*2.*step(.01,L);
      float hr=smoothstep(1.02,1.45,p.y)*0.+smoothstep(1.55,1.05,p.y)*smoothstep(.95,1.12,p.y); p.x+=uHair*hr*(sin(uPhase+1.2)*.022*uAmp*2.2+sin(uT*1.3+p.y*5.)*.004)*smoothstep(.17,.05,abs(p.x)); 
    } else { p.xy-=uPiv; p.y*=uStretch; float l=-p.y; float a=uSwing*smoothstep(0.,.12,l); p.z-=l*sin(a); p.y+=l*(1.-cos(a)); float fo=max(0.,l-.30); p.z-=fo*uRun*.55; p.y+=fo*uRun*.42; float c=cos(uArm),s=sin(uArm); float k=smoothstep(-.06,.10,l); vec2 q=vec2(p.x*c-p.y*s,p.x*s+p.y*c); p.xy=mix(p.xy,q,k)+uPiv; p.z+=.02; }
    p.x+=sin(uPhase)*.016*uAmp*2.*smoothstep(.3,1.,p.y); p.y+=bob*(.05+.05*uRun)-uAmp*.028; float cl=cos(uLean),sl=sin(uLean); p.xy=vec2(p.x*cl+p.y*sl,-p.x*sl+p.y*cl);
    p.z-=p.y*uRun*.05; vN=vec3(0,0,1); vI=0.; vP=uBase+p; gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.); gl_Position.z-=.0022*uPart*gl_Position.w; }`;
  const puppetFS = `uniform sampler2D map,nmap; uniform float uCold,uSide,uArm; varying vec2 vL; void main(){ vec4 t=texture2D(map,vU); if(t.a<.06)discard; vec3 al=t.rgb*t.rgb; vec3 n=texture2D(nmap,vU).rgb*2.-1.; float ca=cos(uArm),sa=sin(uArm); n.xy*=.62; vec3 N=normalize(vec3(n.x*ca-n.y*sa,n.x*sa+n.y*ca,n.z)); vec3 V=normalize(uCam-vP);
    al=pow(al,vec3(.92))*1.12; vec3 c=lit(vP,N,V,al,.035,.35);
    float lm=dot(al,vec3(.3,.6,.1)); vec3 F=normalize(vec3(-uSide*.35,.55,.8)); c+=al*mix(vec3(.20,.29,.46),vec3(.86,.64,.46),uGlow)*max(0.,dot(N,F))*mix(.6,.85,uGlow)*uFill*(1.-.25*uDark);
    float e=pow(1.-clamp(N.z,0.,1.),1.7); float h=inHall(-vP.z); c+=mix(mix(vec3(.10,.17,.32),vec3(.15,.26,.46),h),vec3(2.2,1.,.4),uDawn*(1.-h))*e*(.6+.4*N.y)*.55; c+=WARM*e*uGlow*max(0.,-N.x*uSide)*.8;
    // cold spreads from outside in; the cure runs back out from the joined hand
    float q=length(vL-vec2(-uSide*.2,.82)); float fr=(1.-uCold)*1.5; float k=smoothstep(fr-.12,fr+.12,q)*step(.001,uCold); float fz=smoothstep(.55,.9,vn(vL*26.)*.6+vn(vL*70.)*.4);
    c=mix(c,vec3(.10,.20,.36)*(lm*3.+.10)+vec3(.5,.75,1.1)*(e*.5+fz*.16),k*.88); c+=WARM*(.10+al*1.6)*exp(-pow(abs(q-fr)/.05,2.))*step(.001,uCold)*step(uCold,.985);
    gl_FragColor=vec4(fogged(c,vP),t.a); }`;
  function lead(key, side, hip, cx) {
    const d = cut[key], [W, H] = d.size, g = new THREE.PlaneGeometry(1, 1, 16, 44), sh = { uPhase: { value: 0 }, uAmp: { value: 0 }, uRun: { value: 0 }, uLean: { value: 0 }, uCold: { value: 0 }, uBase: { value: new V3() }, uSide: { value: side }, uHip: { value: hip }, uCx: { value: cx }, uHair: { value: key === 'woman' ? 1 : 0 }, map: T(key), nmap: T(key + '_n') };
    const o = { u: sh, d, arm: {} };
    d.parts.forEach((p, i) => { const [x, y, w, h] = p.px, L = p.n === 'armL', u = { ...sh, uRect: { value: new V4(p.x0, p.x1, p.y0, p.y1) }, uTex: { value: new V4(x / W, (x + w) / W, 1 - (y + h) / H, 1 - y / H) }, uPart: { value: i ? 1 : 0 }, uPiv: { value: new V2(...(L ? d.pL : d.pR)) }, uArm: { value: 0 }, uSwing: { value: 0 }, uStretch: { value: 1 } };
      add(g, mat(puppetFS, u, { vs: puppetVS, p: { transparent: true } }), 20 + i + (side > 0 ? 4 : 0)); if (i) o.arm[L ? 'L' : 'R'] = { ang: u.uArm, swing: u.uSwing, st: u.uStretch, piv: L ? d.pL : d.pR }; });
    return o;
  }
  const man = lead('man', -1, .90, 0), woman = lead('woman', 1, .88, .003);

  // the thread between them, and the glow where their hands meet
  const threadU = { uA: { value: new V3() }, uB: { value: new V3() }, uTh: { value: 0 }, uJoin: { value: 0 } };
  add(new THREE.PlaneGeometry(1, 1, 40, 1), mat(`uniform float uTh; varying vec2 vQ; void main(){ float y=abs(vQ.y); float k=exp(-y*y*90.)*1.7+exp(-y*y*7.)*.12; float p=.55+.45*sin(vQ.x*22.-uT*7.); k*=mix(1.,p,.5)*smoothstep(0.,.04,vQ.x)*smoothstep(1.,.96,vQ.x); gl_FragColor=vec4(vec3(1.,.66,.30)*k*uTh*1.6,0.); }`, threadU,
    { vs: `uniform vec3 uA,uB; uniform float uT; varying vec3 vP,vN; varying vec2 vU,vQ; varying float vI; void main(){ float k=uv.x; vec3 p=mix(uA,uB,k); float L=length(uA-uB); p.y-=.10*L*4.*k*(1.-k)*.5; p.y+=sin(k*14.-uT*5.)*.012*L; p.y+=(uv.y-.5)*.20; vQ=vec2(k,(uv.y-.5)*2.); vP=p; vN=vec3(0); vU=uv; vI=0.; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); }`, p: { ...addp, depthTest: false } }), 60);
  add(new THREE.PlaneGeometry(1, 1), mat(`uniform float uJoin; void main(){ float r=length(vU-.5)*2.; float k=pow(max(0.,1.-r),3.); gl_FragColor=vec4(WARM*k*uJoin,0.); }`, threadU, { vs: `uniform vec3 uA,uB; varying vec3 vP,vN; varying vec2 vU; varying float vI; void main(){ vU=uv; vP=(uA+uB)*.5; vN=vec3(0); vI=0.; vec4 q=viewMatrix*vec4(vP,1.); q.xy+=position.xy*1.1; gl_Position=projectionMatrix*q; }`, p: { ...addp, depthTest: false } }), 59);

  // dust in the light
  { const n = 420, g = new THREE.BufferGeometry(), a = new Float32Array(n * 3); let z = 9; for (let i = 0; i < n * 3; i++) { z = (z * 48271) % 2147483647; a[i] = z / 2147483647; } g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    const p = new THREE.Points(g, mat(`varying float vB,vW; void main(){ float r=length(gl_PointCoord-.5)*2.; float k=smoothstep(1.,.6,r); vec3 c=mix(vec3(.22,.34,.55),WARM*1.6,vW); gl_FragColor=vec4(c*k*vB,0.); }`, {}, { vs: `uniform vec3 uCam,uPair; uniform float uT,uGlow,uDawn; uniform vec2 uRes; varying vec3 vP,vN; varying vec2 vU; varying float vI,vB,vW;
      void main(){ vec3 b=vec3(7.,4.2,16.); vec3 q=position*b+vec3(sin(uT*.3+position.y*40.)*.4,uT*(.05+position.x*.08),cos(uT*.23+position.x*50.)*.4); vec3 o=vec3(uCam.x-3.5,0.,uCam.z-15.); vP=o+mod(q-o,b); vN=vec3(0);vU=vec2(0);vI=0.; vec4 v=viewMatrix*vec4(vP,1.); float d=-v.z; gl_Position=projectionMatrix*v; float co=abs(1./d-1./5.2)*5.; gl_PointSize=clamp((.012/d+co*.010)*uRes.y*1.0,1.2,uRes.y*.03);
        float n=length(vP-uPair-vec3(0,1.,0)); vW=clamp(uGlow*1.4-n*.22,0.,1.)+uDawn*.6; vW=min(vW,1.); vB=.16*(.4+position.z)*smoothstep(.4,1.5,d)/(1.+co*2.5); }`, p: addp })); p.frustumCulled = false; p.renderOrder = 55; above.add(p); }

  // rain and snow
  { const n = 520, g = new THREE.InstancedBufferGeometry(), p = new THREE.PlaneGeometry(1, 1), a = new Float32Array(n * 4); p.translate(0, .5, 0); let z = 77; for (let i = 0; i < n * 4; i++) { z = (z * 48271) % 2147483647; a[i] = z / 2147483647; } g.index = p.index; g.attributes.position = p.attributes.position; g.attributes.uv = p.attributes.uv; g.instanceCount = n; g.setAttribute('iA', new THREE.InstancedBufferAttribute(a, 4));
    rain = add(g, mat(`varying float vB; void main(){ float k=smoothstep(.5,.1,abs(vU.x-.5))*smoothstep(0.,.3,vU.y)*smoothstep(1.,.7,vU.y); vec3 c=mix(vec3(.40,.52,.68)*uTint,WARM*1.5,clamp(uAvg*.55,0.,.7)); gl_FragColor=vec4(c*k*vB,0.); }`, {}, { vs: `attribute vec4 iA; uniform vec3 uCam; uniform float uT; varying vec3 vP,vN; varying vec2 vU; varying float vI,vB; void main(){ vec3 b=vec3(9.,7.5,17.); vec3 o=vec3(uCam.x-4.5,0.,uCam.z-16.4); vec3 q=iA.xyz*b; q.y-=uT*(9.+iA.w*3.); q.x-=uT*.7; vec3 c=o+mod(q-o,b); vec4 v=viewMatrix*vec4(c,1.); float d=-v.z; v.xy+=vec2(position.x*(.006+.0011*d)+position.y*.03,position.y*(.34+iA.w*.2)); vU=uv; vI=0.; vN=vec3(0); vP=c; vB=.20*smoothstep(.6,2.2,d)*(.5+iA.w*.7)*smoothstep(0.,.5,c.y); gl_Position=projectionMatrix*v; }`, p: addp }), 54); }
  { const n = 900, g = new THREE.BufferGeometry(), a = new Float32Array(n * 3); let z = 31; for (let i = 0; i < n * 3; i++) { z = (z * 48271) % 2147483647; a[i] = z / 2147483647; } g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    snow = new THREE.Points(g, mat(`varying float vB; void main(){ float r=length(gl_PointCoord-.5)*2.; float k=smoothstep(1.,.35,r); gl_FragColor=vec4(mix(vec3(.62,.72,.86),WARM*2.,clamp(uAvg*.3,0.,.45))*k*vB,0.); }`, {}, { vs: `uniform vec3 uCam; uniform float uT,uDrift; uniform vec2 uRes; varying vec3 vP,vN; varying vec2 vU; varying float vI,vB; void main(){ vec3 b=vec3(10.,6.5,19.); vec3 q=position*b; q.y-=uT*(.75+position.x*.6); q.x+=uDrift*(1.+position.z*.6)+sin(uT*1.1+position.y*30.)*.25; vec3 o=vec3(uCam.x-5.,0.,uCam.z-18.5); vP=o+mod(q-o,b); vN=vec3(0);vU=vec2(0);vI=0.; vec4 v=viewMatrix*vec4(vP,1.); float d=-v.z; gl_Position=projectionMatrix*v; float co=abs(1./d-1./6.)*5.; gl_PointSize=clamp((.030*(.5+position.z)/d+co*.012)*uRes.y,1.4,uRes.y*.035); vB=.50*smoothstep(.5,1.6,d)/(1.+co*3.); }`, p: addp })); snow.material.uniforms.uDrift = drift; snow.frustumCulled = false; snow.renderOrder = 54; above.add(snow); }

  // ------------------------------------------------------------ film pipeline
  const rt = (o = {}) => new THREE.WebGLRenderTarget(4, 4, { type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, ...o });
  const main = rt({ depthBuffer: true, samples }); main.depthTexture = new THREE.DepthTexture(4, 4); main.depthTexture.type = THREE.UnsignedIntType;
  const levels = light ? 3 : 5;
  const mir = rt({ depthBuffer: true }), dn = Array.from({ length: levels }, () => rt()), up = dn.slice(1).map(() => rt()); refl.value = mir.texture;
  const fsq = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)), fscene = new THREE.Scene(), fcam = new THREE.Camera(); fsq.frustumCulled = false; fscene.add(fsq);
  const pm = (fs, u) => new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, vertexShader: 'varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'varying vec2 v;\n' + fs });
  const D = pm('uniform sampler2D a;uniform vec2 p;void main(){vec3 c=vec3(0);c+=min(texture2D(a,v).rgb,vec3(30.))*4.;for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,i%2==0?-1.:1.);c+=min(texture2D(a,v+o*p).rgb,vec3(30.));c+=min(texture2D(a,v+vec2(i<2?o.x*2.:0.,i<2?0.:o.x*2.*(i==2?1.:-1.))*p).rgb,vec3(30.))*.5;}gl_FragColor=vec4(c/10.,1.);}', { a: { value: null }, p: { value: new V2() } });
  const Up = pm('uniform sampler2D a,b;uniform vec2 p;uniform float k;void main(){vec3 c=vec3(0);for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++){float w=(x==0?2.:1.)*(y==0?2.:1.);c+=texture2D(a,v+vec2(x,y)*p).rgb*w;}gl_FragColor=vec4(c/16.*k+texture2D(b,v).rgb,1.);}', { a: { value: null }, b: { value: null }, p: { value: new V2() }, k: { value: 1 } });
  const film = { uExp: { value: 1.35 }, uHurt: { value: 0 }, uFade: { value: 1 }, uFlash: { value: 0 }, uWarm: { value: .5 }, uDof: { value: 1 }, t: U.uT, a: { value: main.texture }, d: { value: main.depthTexture }, b1: { value: dn[0].texture }, b2: { value: dn[1].texture }, bl: { value: up[0].texture }, nf: { value: new V2(.1, 400) }, asp: { value: 1 } };
  const C = pm(`uniform sampler2D a,d,b1,b2,bl;uniform float uExp,uHurt,uFade,uFlash,uWarm,uDof,t,asp;uniform vec2 nf;
    vec3 aces(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);} float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){ vec2 q=v-.5; float r=dot(q*vec2(min(1.,asp*1.2),1.),q*vec2(min(1.,asp*1.2),1.)); vec2 ca=q*r*.006*(1.+uHurt*5.);
      vec3 c=vec3(texture2D(a,v+ca).r,texture2D(a,v).g,texture2D(a,v-ca).b); float z=texture2D(d,v).r; z=2.*nf.x*nf.y/(nf.y+nf.x-(2.*z-1.)*(nf.y-nf.x)); float co=clamp((z-13.)/26.,0.,1.)*uDof;
      vec3 b=mix(texture2D(b1,v).rgb,texture2D(b2,v).rgb,smoothstep(.4,1.,co)); c=mix(c,b,smoothstep(0.,.35,co)); vec3 g=texture2D(bl,v).rgb; c+=g*.013; c*=uExp*(1.+uFlash*3.); c+=vec3(1.,.72,.42)*uFlash*.5;
      c=aces(c); float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,mix(.82,1.12,uWarm)*(1.-uHurt*.55)); c=mix(c,c*vec3(.86,.97,1.12)+vec3(0.,.006,.016),(1.-l)*mix(.9,.35,uWarm)); c=mix(c,c*vec3(1.05,1.,.92),l*uWarm);
      c+=uHurt*vec3(.10,.22,.42)*smoothstep(.08,.42,r)*.9; c*=1.-smoothstep(.10,.62,r)*.62; c=pow(max(c,vec3(0.)),vec3(1./2.2)); c+=(h(v*vec2(913.,717.)+fract(t)*7.)-.5)*.030*(1.-l*.6); gl_FragColor=vec4(c*uFade,1.); }`, film);
  const pass = (m, t) => { fsq.material = m; gl.setRenderTarget(t); gl.render(fscene, fcam); };
  let W = 1, H = 1, scale = 1;
  function size(w, h, q = scale) { scale = q; const dpr = Math.min(devicePixelRatio || 1, light ? 1.5 : 2), k = Math.min(1, Math.sqrt((light ? 8e5 : 1.7e6) / (w * h * dpr * dpr))) * q; W = Math.max(2, Math.round(w * dpr * k)); H = Math.max(2, Math.round(h * dpr * k));
    if (canvas.width !== W || canvas.height !== H) gl.setSize(W, H, false); main.setSize(W, H); mir.setSize(W >> 1, H >> 1); dn.forEach((x, i) => x.setSize(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1)))); up.forEach((x, i) => x.setSize(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1)))); cam.aspect = w / h; film.asp.value = w / h; }
  const mcam = new THREE.PerspectiveCamera(); mcam.matrixAutoUpdate = false; mcam.matrixWorldAutoUpdate = false; const flip = new THREE.Matrix4().makeScale(1, -1, 1);
  function render() {
    const S = -U.uPair.value.z; floor.position.z = -S; if (updateCrowd) updateCrowd(S); for (const [x, s] of chunks) x.visible = s < S + 165 && s + 48 > S - 14;
    rain.visible = U.uRain.value > .01; snow.visible = U.uSnow.value > .01; rain.geometry.instanceCount = Math.round(520 * U.uRain.value);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld(); U.uCam.value.copy(cam.position);
    mcam.projectionMatrix.copy(cam.projectionMatrix); mcam.projectionMatrixInverse.copy(cam.projectionMatrixInverse); mcam.matrixWorldInverse.copy(cam.matrixWorldInverse).multiply(flip); mcam.matrixWorld.copy(mcam.matrixWorldInverse).invert();
    below.visible = false; U.uRes.value.set(W >> 1, H >> 1); gl.setRenderTarget(mir); gl.clear(); gl.render(scene, mcam); below.visible = true;
    U.uRes.value.set(W, H); gl.setRenderTarget(main); gl.clear(); gl.render(scene, cam);
    let s = main.texture; for (const x of dn) { D.uniforms.a.value = s; D.uniforms.p.value.set(1 / (x.width * 2), 1 / (x.height * 2)); pass(D, x); s = x.texture; }
    for (let i = up.length - 1; i >= 0; i--) { const a = i === up.length - 1 ? dn[levels - 1] : up[i + 1]; Up.uniforms.a.value = a.texture; Up.uniforms.b.value = dn[i].texture; Up.uniforms.p.value.set(1 / a.width, 1 / a.height); pass(Up, up[i]); }
    pass(C, null);
  }
  const skip = (from, to) => { if (updateCrowd) updateCrowd(-U.uPair.value.z, from, to); };
  return { drift, stage, gl, scene, cam, man, woman, thread: threadU, film, size, render, skip, get scale() { return scale; } };
}
