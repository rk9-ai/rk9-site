// Uudenvuodentervehdys: rk9.fi/uusivuosi. Rakennus: npm run build (ks. README.md).
import * as THREE from "three";
import { YHTEINEN, RATA, N_PURSKE, N_VALO, N_LYHTY } from "./glsl.js";
import { arpa, laske, ENNUSTEET, G, LAATIKKO } from "./tina.js";
import { kohinatekstuuri, maisema, jaa, LYHDYT, AVANTO } from "./maisema.js";
import { teeAanet } from "./aani.js";

const $ = s => document.querySelector(s), par = new URLSearchParams(location.search);
const VIDEO = par.has("video"), RAUHA = !VIDEO && matchMedia("(prefers-reduced-motion: reduce)").matches;
const KOSKETUS = matchMedia("(pointer: coarse)").matches;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z), rajaa = (x, a, b) => Math.max(a, Math.min(b, x));
const pehmea = (a, b, x) => { x = rajaa((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
const satu = arpa(VIDEO ? 2027 : (Date.now() & 0x7fffffff)), v = (a, b) => a + (b - a) * satu();
const kangas = $("#nayttamo");

let R;
try { R = new THREE.WebGLRenderer({ canvas: kangas, antialias: false, alpha: false, depth: false, stencil: false, powerPreference: "high-performance" }); }
catch (e) { document.documentElement.classList.add("eituettu"); throw e; }
R.outputColorSpace = THREE.LinearSRGBColorSpace; R.autoClear = true; R.setClearColor(0, 1); R.setPixelRatio(1);
const gl = R.getContext(), HDR = gl.getExtension("EXT_color_buffer_float") || gl.getExtension("EXT_color_buffer_half_float") ? THREE.HalfFloatType : THREE.UnsignedByteType;
const TASO = VIDEO || !KOSKETUS ? 1 : 0;

// ---------- Jaetut uniformit ----------
const taulu = (n, f) => Array.from({ length: n }, f);
const U = {
  uT: { value: 0 }, uVp: { value: taulu(N_VALO, () => V3(0, 90, -170)) }, uVc: { value: taulu(N_VALO, () => V3(0, 0, 0)) },
  uLy: { value: LYHDYT.map(([x, z]) => V3(x, .1, z)) }, uLk: { value: taulu(N_LYHTY, () => 1) }, uKohina: { value: kohinatekstuuri() },
  uRuutu: { value: new THREE.Vector2(1, 1) }, uSkaala: { value: 1 },
};
const UB = {
  uBo: { value: taulu(N_PURSKE, () => new THREE.Vector4(0, 0, 0, 1e5)) }, uBs: { value: taulu(N_PURSKE, () => new THREE.Vector4(0, 0, 0, 1)) },
  uBa: { value: taulu(N_PURSKE, () => new THREE.Vector4(1, 1, 1, 0)) }, uBb: { value: taulu(N_PURSKE, () => new THREE.Vector4()) },
  uBc: { value: taulu(N_PURSKE, () => V3(1, 1, 1)) }, uBd: { value: taulu(N_PURSKE, () => V3(1, 1, 1)) },
};
const maailma = new THREE.Scene(); maailma.matrixWorldAutoUpdate = true;
const LISAAVA = { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, side: THREE.DoubleSide };
// Kartat ladataan taustalla; kunnes ne ovat perillä, käytössä on yhden pikselin tilapäinen pinta.
const kartta = (nimi, vari, toisto) => { const t = new THREE.Texture(); t.wrapS = t.wrapT = toisto ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = TASO ? 8 : 4; t.premultiplyAlpha = false; const c = document.createElement("canvas"); c.width = c.height = 1; const x = c.getContext("2d"); x.fillStyle = vari; x.fillRect(0, 0, 1, 1); t.image = c; t.needsUpdate = true;
  t.valmis = new Promise(o => { const k = new Image(); k.onload = () => { t.dispose(); t.image = k; t.needsUpdate = true; o(); }; k.onerror = o; k.src = "/uusivuosi/" + nimi; }); return t; };
const kartat = { kuusi: kartta("kuusi.webp", "rgba(0,0,0,0)"), kuusiN: kartta("kuusi-n.webp", "#8080ff"), jaa: kartta("jaa.jpg", "rgb(128,128,40)", true), lumi: kartta("lumi.jpg", "rgb(128,128,128)", true) }, KARTAT = Promise.all(Object.values(kartat).map(t => t.valmis));
maailma.add(maisema(U, TASO, kartat));

// ---------- Taivas ----------
const taivas = new THREE.Mesh(new THREE.SphereGeometry(900, 40, 24), new THREE.ShaderMaterial({
  uniforms: U, side: THREE.DoubleSide, depthWrite: false,
  vertexShader: `varying vec3 vD; void main(){ vD=position; vec4 p=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.); gl_Position=p; }`,
  fragmentShader: YHTEINEN + /* glsl */`varying vec3 vD;
float tahdet(vec3 d, float n, float raja){
  vec2 q=vec2(atan(d.x,-d.z)*n, asin(clamp(d.y,-1.,1.))*n); q.x*=cos(floor(q.y)/n); vec2 i=floor(q), f=fract(q);
  vec3 h=fract(sin(vec3(dot(i,vec2(127.1,311.7)),dot(i,vec2(269.5,183.3)),dot(i,vec2(419.2,371.9))))*43758.5453);
  float s=step(raja,h.z); vec2 o=.25+.5*h.xy; float r=length(f-o); float k=.6+.4*sin(uT*(1.+3.*h.x)+h.y*40.);
  float m=max((h.z-raja)/(1.-raja),0.); return s*(1.-smoothstep(0.,.10,r))*k*m*m*m*2.2;
}
void main(){ vec3 d=normalize(vD); vec3 c=taivas(d); float h=smoothstep(.02,.35,d.y);
  c+=(vec3(.75,.88,1.)*tahdet(d,58.,.70)+vec3(1.,.9,.78)*tahdet(d.zyx*vec3(1.,1.,-1.),120.,.66)*.45)*h*.42;
  // Ohut yläpilvi, joka värjäytyy purskeista
  vec2 q=d.xz/(d.y+.16); float p=texture2D(uKohina,q*.055+uT*.0006).r*.65+texture2D(uKohina,q*.16-uT*.0009).r*.45; p=smoothstep(.52,.86,p)*smoothstep(.03,.28,d.y);
  vec3 lv=vec3(0.); for(int i=0;i<${N_VALO};i++){ vec3 l=normalize(uVp[i]-cameraPosition); lv+=uVc[i]*(.03+.35*pow(max(dot(l,d),0.),14.)); }
  c=c*(1.-.45*p)+p*(vec3(.007,.011,.016)+lv*.24);
  c+=sironta(cameraPosition,d,600.);
  gl_FragColor=vec4(c,1.); }` }));
taivas.frustumCulled = false; taivas.renderOrder = 1; maailma.add(taivas);

// ---------- Ilotulitus ----------
const TAHTIA = TASO ? 230 : 150, KIPINOITA = TASO ? 620 : 300, LOHKOJA = 7;
function nauha(n) { const g = new THREE.InstancedBufferGeometry(), p = [], ix = []; for (let i = 0; i <= LOHKOJA; i++) { p.push(-1, i / LOHKOJA, 0, 1, i / LOHKOJA, 0); if (i < LOHKOJA) ix.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2); } g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.instanceCount = n; return g; }
const pallo = r => { const y = r() * 2 - 1, a = r() * 6.28318, q = Math.sqrt(1 - y * y); return [Math.cos(a) * q, y, Math.sin(a) * q]; };
const NAUHA_VS = /* glsl */`
varying vec2 vS; varying vec3 vC;
void piirra(vec3 a, vec3 b, float lev, float s){
  vec4 c0=projectionMatrix*viewMatrix*vec4(a,1.), c1=projectionMatrix*viewMatrix*vec4(b,1.);
  if(c0.w<.1||c1.w<.1){ gl_Position=vec4(2.,2.,2.,1.); return; }
  vec2 d=(c1.xy/c1.w-c0.xy/c0.w)*uRuutu; float l=length(d); d=l>1e-3?d/l:vec2(0.,1.);
  float w=lev*projectionMatrix[1][1]*uRuutu.y*.5/c0.w; float m=.85*uSkaala; float ww=max(w,m); vC*=w/ww;
  gl_Position=c0; gl_Position.xy+=vec2(-d.y,d.x)*position.x*ww*2./uRuutu*c0.w; vS=vec2(position.x,s);
}`;
const NAUHA_FS = `precision highp float; varying vec2 vS; varying vec3 vC; void main(){ float x=clamp(1.-abs(vS.x),0.,1.); gl_FragColor=vec4(clamp(vC,0.,30.)*x*x*(3.-2.*x),0.); }`;
{
  const n = N_PURSKE * TAHTIA, g = nauha(n), d = new Float32Array(n * 4), q = new Float32Array(n * 4), r = arpa(9);
  for (let i = 0; i < n; i++) { const u = pallo(r); d.set([...u, Math.floor(i / TAHTIA)], i * 4); q.set([r(), r(), r(), (i % TAHTIA) / TAHTIA], i * 4); }
  g.setAttribute("aD", new THREE.InstancedBufferAttribute(d, 4)); g.setAttribute("aR", new THREE.InstancedBufferAttribute(q, 4));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, ...UB }, ...LISAAVA, fragmentShader: NAUHA_FS, vertexShader: YHTEINEN + RATA + /* glsl */`attribute vec4 aD, aR;` + NAUHA_VS + /* glsl */`
void main(){ int b=int(aD.w+.5); float s=position.y; float ika=uBo[b].w, tr=uBs[b].w; float t=ika-tr;
  if(t<0.){ if(aR.w>.012||ika<0.){ gl_Position=vec4(2.,2.,2.,1.); return; }
    float u=ika/tr; float x=max(u-s*.10,0.); vC=mix(vec3(1.,.78,.45),vec3(1.,.5,.16),s)*4.*(1.-s)*(1.-.6*u); piirra(nousu(b,x),nousu(b,x+.006),.34,s); return; }
  float L=uBa[b].z*(.78+.3*aR.y); if(t>L||ika>1e4){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float ty=uBb[b].z; vec4 dm=lahto(aD.xyz,aR,ty,uBo[b].x); float h=uBb[b].x*min(1.,t*1.6+.1); float a=max(t-s*h,0.);
  float u=t/L; float e=pow(1.-u,1.25)*(.35+.65*exp(-t*1.1))*1.35;
  if(uBb[b].w>.5) e*=mix(1.,step(.45,fract(t*(6.+4.*aR.x)+aR.y*7.))*1.7,smoothstep(.35,.6,u));
  vec3 c=mix(uBc[b],uBd[b],smoothstep(.28,.5,u+.08*(aR.x-.5))); c=mix(c,vec3(1.,.95,.88),.75*exp(-t*7.)+.42*(1.-smoothstep(0.,.12,s)));
  if(ty>2.5&&ty<3.5) e*=.5; float hanta=pow(1.-s,1.7); vC=c*e*hanta*5.6; piirra(rata(b,dm,a),rata(b,dm,a+.03),uBb[b].y*(1.-.55*s),s); }` }));
  m.frustumCulled = false; m.renderOrder = 5; maailma.add(m);
}
{ // Kipinät: syntyvät tähtien radoille ja raketin vanaan
  const n = N_PURSKE * KIPINOITA, g = new THREE.BufferGeometry(), d = new Float32Array(n * 4), q = new Float32Array(n * 4), p = new Float32Array(n * 3), r = arpa(10);
  for (let i = 0; i < n; i++) { const u = pallo(r); d.set([...u, Math.floor(i / KIPINOITA)], i * 4); q.set([r(), r(), r(), r()], i * 4); }
  g.setAttribute("position", new THREE.BufferAttribute(p, 3)); g.setAttribute("aD", new THREE.BufferAttribute(d, 4)); g.setAttribute("aR", new THREE.BufferAttribute(q, 4));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: { ...U, ...UB }, ...LISAAVA,
    vertexShader: YHTEINEN + RATA + /* glsl */`attribute vec4 aD,aR; varying vec3 vC;
void main(){ int b=int(aD.w+.5); float ika=uBo[b].w, tr=uBs[b].w, t=ika-tr; vec3 p; float a, el; gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.;
  if(ika<0.||ika>1e4) return;
  if(aR.z<.22){ float s=aR.x*tr; a=ika-s; el=.5+.9*aR.y; if(a<0.||a>el) return; p=nousu(b,s/tr)+aD.xyz*a*1.3; p.y-=3.2*a*a*.6; vC=vec3(1.,.56,.2)*1.6*(1.-a/el); }
  else { float L=uBa[b].z, ty=uBb[b].z; float s=L*(ty>1.5&&ty<2.5?.08+.85*aR.x:.35+.6*aR.x); a=t-s; el=.35+1.1*aR.y; if(a<0.||a>el) return;
    vec4 dm=lahto(aD.xyz,aR.yxzw,ty,uBo[b].x); p=rata(b,dm,s)+(aR.yzw-.5)*2.4*(a+.2); p.y-=2.6*a;
    float k=pow(fract(sin(floor((uT+aR.w)*17.)*12.9+aR.x*781.)*4375.),3.); vC=mix(uBd[b],vec3(1.,.93,.82),.55)*(1.-a/el)*k*(uBb[b].w>.5?5.:2.6); }
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); float w=.62*projectionMatrix[1][1]*uRuutu.y*.5/gl_Position.w; float m=1.7*uSkaala; gl_PointSize=max(w,m); vC*=min(1.,w/m*1.4+.25); }`,
    fragmentShader: `precision highp float; varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; float a=max(0.,1.-r); gl_FragColor=vec4(vC*a*a*2.,0.); }` }));
  m.frustumCulled = false; m.renderOrder = 5; maailma.add(m);
}
{ // Savu: jokainen pilvi saa valonsa purskeista
  const kpl = TASO ? 9 : 5, n = N_PURSKE * kpl, g = new THREE.InstancedBufferGeometry(), d = new Float32Array(n * 4), q = new Float32Array(n * 4), r = arpa(11);
  g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n;
  for (let i = 0; i < n; i++) { d.set([...pallo(r), Math.floor(i / kpl)], i * 4); q.set([r(), r(), r(), r()], i * 4); }
  g.setAttribute("aD", new THREE.InstancedBufferAttribute(d, 4)); g.setAttribute("aR", new THREE.InstancedBufferAttribute(q, 4));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, ...UB }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: YHTEINEN + RATA + /* glsl */`attribute vec4 aD,aR; varying vec2 vU; varying vec3 vP; varying vec4 vR; varying float vA;
void main(){ int b=int(aD.w+.5); float t=uBo[b].w-uBs[b].w; gl_Position=vec4(2.,2.,2.,1.); if(t<.05||t>13.||uBo[b].w>1e4) return;
  vec3 p=rata(b,vec4(aD.xyz,.3+.55*aR.x),min(t,3.)); p.y+=.5*t; p.x+=2.2*max(t-1.,0.); float k=(2.+uBa[b].x/uBa[b].y*.62)*(.5+.6*(1.-exp(-t*.7)))*(.8+.5*aR.y);
  vec4 c=viewMatrix*vec4(p,1.); float an=aR.z*6.28+t*.05*(aR.w-.5); vec2 q=mat2(cos(an),sin(an),-sin(an),cos(an))*position.xy; c.xy+=q*k; vU=position.xy; vP=p; vR=aR; vA=smoothstep(.05,.9,t)*pow(1.-t/13.,1.6); gl_Position=projectionMatrix*c; }`,
    fragmentShader: YHTEINEN + /* glsl */`varying vec2 vU; varying vec3 vP; varying vec4 vR; varying float vA;
void main(){ float r=length(vU); if(r>1.) discard; float k=texture2D(uKohina,vU*.17+vR.xy).r*.7+texture2D(uKohina,vU*.42+vR.zw+uT*.004).r*.45; float a=smoothstep(.30+r*.42,.95,k+.12)*(1.-r*r)*vA*.34; if(a<.003) discard;
  vec3 l=vec3(.010,.015,.021); for(int i=0;i<${N_VALO};i++){ vec3 q=uVp[i]-vP; l+=uVc[i]/(1.+dot(q,q)/1500.)*.42; } gl_FragColor=vec4(l*a,a); }` }));
  m.frustumCulled = false; m.renderOrder = 3; maailma.add(m);
}
// Luku 2027: tähdet lentävät numeroiden viivoille
const LUKU = { ika: { value: 1e5 }, keski: { value: V3(0, 80, -170) }, koko: { value: 26 } };
{
  const pts = [], viiva = (f, l) => { const n = Math.round(l / .0165); for (let i = 0; i <= n; i++) pts.push(f(i / n)); }, L = (a, b, c, d) => viiva(u => [a + (c - a) * u, b + (d - b) * u], Math.hypot(c - a, d - b));
  const kaksi = x => { const f = u => { const a = Math.PI * (1.02 - 1.2 * u); return [x + .5 + .48 * Math.cos(a), 1.12 + .48 * Math.sin(a)]; }; viiva(f, 1.85); const e = f(1); L(...e, x + .02, 0); L(x + .02, 0, x + 1, 0); };
  kaksi(0); viiva(u => [1.85 + .47 * Math.cos(u * 6.2832), .8 + .8 * Math.sin(u * 6.2832)], 4.05); kaksi(2.7); L(4.05, 1.6, 5.05, 1.6); L(5.05, 1.6, 4.4, 0);
  const r = arpa(12), kerta = TASO ? 2 : 1, n = pts.length * kerta, g = nauha(n), a = new Float32Array(n * 4), b = new Float32Array(n * 4);
  for (let i = 0; i < n; i++) { const p = pts[i % pts.length]; a.set([p[0] - 2.525 + (r() - .5) * .05, p[1] - .8 + (r() - .5) * .05, (r() - .5) * .16, r()], i * 4); b.set([...pallo(r), r()], i * 4); }
  g.setAttribute("aD", new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute("aR", new THREE.InstancedBufferAttribute(b, 4));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, uIka: LUKU.ika, uKeski: LUKU.keski, uKoko: LUKU.koko }, ...LISAAVA, fragmentShader: NAUHA_FS, vertexShader: YHTEINEN + `uniform vec2 uRuutu; uniform float uSkaala; uniform float uIka,uKoko; uniform vec3 uKeski; attribute vec4 aD,aR;` + NAUHA_VS + /* glsl */`
vec3 paikka(float t){ float e=1.-exp(-t*2.7); vec3 k=aD.xyz*uKoko; vec3 p=uKeski+k*e + aR.xyz*uKoko*.30*exp(-t*2.2)*(1.-exp(-t*9.)); float h=max(t-(4.3+1.5*aR.w),0.); p.y-=.9*h*h+.10*t; p+=aR.xyz*vec3(1.,.5,1.)*h*.9; return p; }
void main(){ float s=position.y, t=uIka; float L=6.1+1.8*aD.w; if(t<0.||t>L){ gl_Position=vec4(2.,2.,2.,1.); return; }
  float h=mix(.34,.10,smoothstep(.4,2.2,t))+.35*smoothstep(4.6,6.,t); float a=max(t-s*h,0.); float k=.86+.3*sin(uT*(7.+9.*aR.w)+aD.w*40.);
  float e=(1.-smoothstep(L-1.7,L,t))*mix(.16,1.15,smoothstep(.05,1.5,t))*k; vec3 c=mix(vec3(1.,.66,.28),vec3(.95,.97,1.),smoothstep(.35,.75,aR.w)); c=mix(c,vec3(1.,.42,.12),smoothstep(4.8,7.,t));
  vC=c*e*8.5*pow(1.-s,1.3); piirra(paikka(a),paikka(a+.03),1.05*(1.-.6*s),s); }` }));
  m.frustumCulled = false; m.renderOrder = 5; maailma.add(m);
}
{ // Lumihiutaleet
  const n = TASO ? 800 : 380, p = new Float32Array(n * 3), r = arpa(13); for (let i = 0; i < n * 3; i++) p[i] = r();
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(p, 3));
  const m = new THREE.Points(g, new THREE.ShaderMaterial({ uniforms: U, ...LISAAVA, vertexShader: YHTEINEN + /* glsl */`uniform vec2 uRuutu; uniform float uSkaala; varying vec3 vC;
void main(){ vec3 q=position; vec3 p=vec3(fract(q.x+uT*.012+.02*sin(uT*.6+q.z*20.)),fract(q.y-uT*(.035+.03*q.z)),fract(q.z+.01*sin(uT*.4+q.x*30.)))*vec3(26.,9.,22.)+vec3(-13.,0.,-22.);
  gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); float w=.019*projectionMatrix[1][1]*uRuutu.y*.5/gl_Position.w; gl_PointSize=clamp(w,1.3*uSkaala,14.*uSkaala);
  vC=(vec3(.02,.03,.042)+purskevalo(p,vec3(0.,1.,0.),1.)*.35+lyhtyvalo(p,vec3(0.,1.,0.),1.)*.16)*smoothstep(.5,2.,gl_Position.w)*min(1.,w/1.3+.3); }`,
    fragmentShader: `precision highp float; varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vC*max(0.,1.-r*r),0.); }` }));
  m.frustumCulled = false; m.renderOrder = 7; maailma.add(m);
}

// ---------- Tina ----------
const KUUTIO = TASO ? 192 : 112;
const kuutioRT = new THREE.WebGLCubeRenderTarget(KUUTIO, { type: HDR, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter });
const kuutio = new THREE.CubeCamera(.3, 1500, kuutioRT); kuutio.coordinateSystem = R.coordinateSystem; kuutio.updateCoordinateSystem(); kuutio.matrixWorldAutoUpdate = true;
const uYmp = { value: kuutioRT.texture };
const sdfTex = new THREE.Data3DTexture(new Uint8Array(8).fill(255), 2, 2, 2);
const sdfAseta = t => { t.format = THREE.RedFormat; t.type = THREE.UnsignedByteType; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t; }; sdfAseta(sdfTex);
// Metalli: GGX-karheus luetaan ympäristökuution tasoista. SDF-versio seuraa säteen heijastukset tinan omasta pinnasta.
const metalli = (o = {}) => new THREE.ShaderMaterial({
  uniforms: { ...U, uYmp, uSdf: { value: sdfTex }, uSavy: { value: o.savy || V3(.93, .92, .895) }, uKar: { value: o.kar ?? .16 }, uSula: { value: 0 }, uMaa: { value: new THREE.Matrix3() }, uPaa: { value: 0 }, uHanta: { value: 1 } },
  defines: o.d || {}, side: THREE.DoubleSide,
  vertexShader: `uniform float uSula; varying vec3 vP,vN,vO; varying float vV; void main(){ vec3 p=position, n=normal; vV=uv.y;
    #ifdef KENKA
      p.y=mix(p.y,p.y*.12-.02,uSula); p.xz*=1.+.45*uSula*(1.-uSula*.3); p.xz+=n.xz*.05*uSula;
    #endif
    #ifdef VIRTA
      float t=1.-uv.y; p.xz*=mix(1.5,.55,sqrt(t))*(1.+.22*sin(t*23.-uSula*31.)); p.x+=-.10*sqrt(t)+.012*sin(t*9.-uSula*22.); 
    #endif
    vO=p; vec4 w=modelMatrix*vec4(p,1.); vP=w.xyz; vN=mat3(modelMatrix)*n; gl_Position=projectionMatrix*viewMatrix*w; }`,
  fragmentShader: YHTEINEN + /* glsl */`precision highp sampler3D;
varying vec3 vP,vN,vO; varying float vV; uniform samplerCube uYmp; uniform sampler3D uSdf; uniform vec3 uSavy; uniform float uKar,uSula,uPaa,uHanta; uniform mat3 uMaa;
float kentta(vec3 p){ return texture(uSdf,p/${(2 * LAATIKKO).toFixed(2)}+.5).r-.5; }
vec3 ymp(vec3 d, float k){ return textureLod(uYmp, vec3(-d.x,d.yz), k*6.).rgb; }
void main(){
  #ifdef VIRTA
    float t=1.-vV; if(t>uPaa||t<uHanta) discard;
  #endif
  vec3 e=normalize(cameraPosition-vP), n=normalize(vN); if(dot(n,e)<0.) n=-n;
  float k=uKar; 
  #ifdef TINA
    vec2 h=vO.xy*.9+vO.z*.6; vec3 hn=vec3(texture2D(uKohina,h).r,texture2D(uKohina,h+.37).r,texture2D(uKohina,h+.71).r)-.5; n=normalize(n+hn*.075); k+=.12*texture2D(uKohina,h*.7).g-.06;
  #endif
  float nv=clamp(dot(n,e),0.,1.); vec3 F=uSavy+(1.-uSavy)*pow(1.-nv,5.); vec3 d=reflect(-e,n), c=vec3(0.), paino=F; float ao=1.;
  #ifdef TINA
    // Säteenseuranta etäisyyskentässä: enintään ${TASO ? 3 : 2} kimpoamista.
    ao=clamp(.35+kentta(vO+transpose(uMaa)*n*.16)*4.5,.25,1.);
    vec3 ro=vO+(transpose(uMaa)*n)*.055, rd=transpose(uMaa)*d; bool ulos=false;
    for(int j=0;j<${TASO ? 3 : 2};j++){ float s=0.; bool osuma=false; vec3 q=ro;
      for(int i=0;i<${TASO ? 26 : 16};i++){ q=ro+rd*s; if(any(greaterThan(abs(q),vec3(${(LAATIKKO - .03).toFixed(2)})))) break; float z=kentta(q); if(z<.008){ osuma=true; break; } s+=max(z*.95,.02); }
      if(!osuma){ ulos=true; break; }
      vec2 a=vec2(.035,0.); vec3 m=normalize(vec3(kentta(q+a.xyy)-kentta(q-a.xyy),kentta(q+a.yxy)-kentta(q-a.yxy),kentta(q+a.yyx)-kentta(q-a.yyx))+1e-5);
      paino*=uSavy*.88; k=min(k+.12,.6); rd=reflect(rd,m); ro=q+m*.055; }
    vec3 ul=uMaa*rd; float laatikko=smoothstep(.15,.95,dot(ul,normalize(vec3(-.35,.8,.45))))*.55+smoothstep(.75,.98,dot(ul,normalize(vec3(.95,.15,.25))))*.5; c=paino*(ymp(ul,k)*2.5+vec3(.62,.80,1.)*laatikko*.34+vec3(.012,.018,.026))*(ulos?1.:.4);
  #else
    c=paino*ymp(d,k);
  #endif
  // Lyhtyjen suora kiilto (GGX)
  float a2=max(k*k,.012); a2*=a2; for(int i=0;i<${N_LYHTY};i++){ vec3 l=uLy[i]+vec3(0.,.25,0.)-vP; float d2=dot(l,l); l*=inversesqrt(d2); vec3 hh=normalize(l+e); float nh=max(dot(n,hh),0.), nl=max(dot(n,l),0.); float q=nh*nh*(a2-1.)+1.; c+=F*LAMMIN*uLk[i]*nl*min(a2/(PI*q*q),14.)*.16/(.2+d2); }
  c+=uSavy*(purskevalo(vP,n,.3)*.05+lyhtyvalo(vP,n,.3)*.035);
  gl_FragColor=vec4(c*ao,1.); }`,
});
const KIRK = 1;  // taso: ei näy ympäristökuutiossa
const tinaMat = metalli({ d: { TINA: 1 } }), tina = new THREE.Mesh(new THREE.BufferGeometry(), tinaMat); tina.visible = false; tina.layers.set(KIRK); maailma.add(tina);
const kauha = new THREE.Group(), rauta = metalli({ savy: V3(.30, .30, .31), kar: .38 });
{
  const g = new THREE.LatheGeometry([[0, -.2], [.09, -.195], [.17, -.165], [.235, -.105], [.27, -.03], [.28, .03], [.265, .03], [.252, -.03], [.215, -.095], [.155, -.145], [.08, -.17], [0, -.175]].map(q => new THREE.Vector2(...q)), 40);
  const c = new THREE.Mesh(g, rauta), kahva = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V3(.26, .0, 0), V3(.42, .05, 0), V3(.8, .17, 0), V3(1.45, .3, 0)]), 24, .022, 8), rauta), puu = new THREE.Mesh(new THREE.CylinderGeometry(.042, .034, .5, 12), metalli({ savy: V3(.16, .085, .045), kar: .75 })); puu.position.set(1.5, .31, 0); puu.rotation.z = -Math.PI / 2 + .2; kauha.add(c, kahva, puu);
}
const kenkaMat = metalli({ d: { KENKA: 1 }, kar: .12 }), altaMat = metalli({ kar: .02 });
const kenka = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(taulu(11, (_, i) => { const a = -.62 + i / 10 * (Math.PI + 1.24); return V3(Math.cos(a) * .125, 0, Math.sin(a) * .145); })), 48, .036, 10), kenkaMat); kenka.position.y = -.075;
const allas = new THREE.Mesh(new THREE.CircleGeometry(1, 36).rotateX(-Math.PI / 2), altaMat); allas.visible = false; kauha.add(kenka, allas);
const virtaMat = metalli({ d: { VIRTA: 1 }, kar: .03 }), virta = new THREE.Mesh(new THREE.CylinderGeometry(.03, .03, 1, 12, 40, true).translate(0, -.5, 0), virtaMat); virta.visible = false; virta.frustumCulled = false; maailma.add(virta, kauha);
[kauha, ...kauha.children, virta].forEach(o => o.layers.set(KIRK));
// Höyry ja roiskeet
const uRoiske = { value: 1e3 };
{
  const n = 90, g = new THREE.InstancedBufferGeometry(), q = new Float32Array(n * 4), r = arpa(14); g.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.instanceCount = n; for (let i = 0; i < n * 4; i++) q[i] = r(); g.setAttribute("aR", new THREE.InstancedBufferAttribute(q, 4));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: { ...U, uRoiske }, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
    vertexShader: YHTEINEN + /* glsl */`uniform float uRoiske; attribute vec4 aR; varying vec2 vU; varying vec4 vR; varying float vA; varying vec3 vL;
void main(){ gl_Position=vec4(2.,2.,2.,1.); bool jatkuva=aR.w<.24; float a,el,voima; if(jatkuva){ el=5.+3.*aR.x; a=mod(uT+aR.y*el,el); voima=.35; } else { a=uRoiske-aR.y*1.5; el=2.2+1.8*aR.x; voima=1.; if(a<0.||a>el) return; }
  float an=aR.z*6.28+aR.x*30.; float u=a/el; vec3 p=vec3(cos(an)*.5*aR.x,.05+a*(jatkuva?.16:.62)*(1.-.35*u),-8.+sin(an)*.5*aR.x); p.x+=.12*a*a*.4+cos(an)*a*.13; p.z+=sin(an)*a*.13; float k=(jatkuva?.22:.26)+a*.20;
  vec4 c=viewMatrix*vec4(p,1.); c.xy+=mat2(cos(an),sin(an),-sin(an),cos(an))*position.xy*k; vU=position.xy; vR=aR; vA=voima*smoothstep(0.,.18,u)*(1.-u)*(1.-u); vL=vec3(.018,.028,.040)+purskevalo(p,vec3(0.,1.,0.),1.)*.45+lyhtyvalo(p,vec3(0.,1.,0.),1.)*.20; gl_Position=projectionMatrix*c; }`,
    fragmentShader: YHTEINEN + `varying vec2 vU; varying vec4 vR; varying float vA; varying vec3 vL; void main(){ float r=length(vU); if(r>1.) discard; float k=texture2D(uKohina,vU*.2+vR.xy+vec2(0.,-uT*.02)).r; float a=smoothstep(.25+.4*r,.9,k+.15)*(1.-r*r)*vA*.62; gl_FragColor=vec4(vL*a,a); }` }));
  m.frustumCulled = false; m.renderOrder = 4; maailma.add(m);
  const nn = 160, gp = new THREE.BufferGeometry(), qq = new Float32Array(nn * 3); for (let i = 0; i < nn * 3; i++) qq[i] = r(); gp.setAttribute("position", new THREE.BufferAttribute(qq, 3));
  const pp = new THREE.Points(gp, new THREE.ShaderMaterial({ uniforms: { ...U, uRoiske }, ...LISAAVA, vertexShader: YHTEINEN + `uniform vec2 uRuutu; uniform float uRoiske; varying vec3 vC; void main(){ vec3 q=position; float a=uRoiske-q.y*.9; gl_Position=vec4(2.,2.,2.,1.); gl_PointSize=1.; float an=q.x*6.283; float vy=1.4+2.6*q.z; vec3 p=vec3(cos(an)*(.12+a*(.25+.8*q.y)),vy*a-4.9*a*a,-8.+sin(an)*(.12+a*(.25+.8*q.y))); if(a<0.||p.y<0.) return; gl_Position=projectionMatrix*viewMatrix*vec4(p,1.); gl_PointSize=max(1.5,.016*projectionMatrix[1][1]*uRuutu.y*.5/gl_Position.w); vC=vec3(.05,.07,.09)+purskevalo(p,vec3(0.,1.,0.),1.)*.8+lyhtyvalo(p,vec3(0.,1.,0.),1.)*.9; }`, fragmentShader: `precision highp float; varying vec3 vC; void main(){ float r=length(gl_PointCoord-.5)*2.; gl_FragColor=vec4(vC*max(0.,1.-r*r),0.); }` })); pp.frustumCulled = false; pp.renderOrder = 6; maailma.add(pp);
}

// ---------- Jää ja kuvankäsittely ----------
const rt = (w, h, o = {}) => new THREE.WebGLRenderTarget(w, h, { type: HDR, depthBuffer: false, ...o });
const peiliRT = rt(4, 4, { depthBuffer: true, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), kuvaRT = rt(4, 4, { depthBuffer: true, samples: KOSKETUS ? 2 : 4 });
const uPeiliKaytossa = { value: 1 }, jaaMesh = jaa(U, { value: peiliRT.texture }, uPeiliKaytossa, uRoiske, kartat); maailma.add(jaaMesh);
const kamera = new THREE.PerspectiveCamera(46, 1, .1, 1500), peiliK = new THREE.PerspectiveCamera(); peiliK.matrixAutoUpdate = false; peiliK.matrixWorldAutoUpdate = false; kamera.layers.enable(KIRK); peiliK.layers.enable(KIRK);
const PEILAUS = new THREE.Matrix4().makeScale(1, -1, 1);
const ruutuK = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1), ruutuS = new THREE.Scene(), ruutuG = new THREE.BufferGeometry(); ruutuG.setAttribute("position", new THREE.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3)); const ruutu = new THREE.Mesh(ruutuG); ruutu.frustumCulled = false; ruutuS.add(ruutu);
const kalvo = (u, fs, o = {}) => new THREE.ShaderMaterial({ uniforms: u, depthTest: false, depthWrite: false, ...o, vertexShader: `varying vec2 vU; void main(){ vU=position.xy*.5+.5; gl_Position=vec4(position.xy,0.,1.); }`, fragmentShader: `precision highp float; varying vec2 vU; ` + fs });
const alas = kalvo({ t: { value: null }, p: { value: new THREE.Vector2() }, eka: { value: 0 } }, `uniform sampler2D t; uniform vec2 p; uniform float eka; vec3 g(float x,float y){ vec3 c=texture2D(t,vU+vec2(x,y)*p).rgb; return vec3(c.r>=0.?min(c.r,40.):0.,c.g>=0.?min(c.g,40.):0.,c.b>=0.?min(c.b,40.):0.); } float w(vec3 c){ return eka>.5?1./(1.+max(c.r,max(c.g,c.b))):1.; }
  void main(){ vec3 a=g(-1.,-1.),b=g(1.,-1.),c=g(-1.,1.),d=g(1.,1.),e=g(0.,0.); float wa=w(a),wb=w(b),wc=w(c),wd=w(d),we=w(e)*4.; gl_FragColor=vec4((a*wa+b*wb+c*wc+d*wd+e*we)/(wa+wb+wc+wd+we),1.); }`);
const ylos = kalvo({ t: { value: null }, p: { value: new THREE.Vector2() }, k: { value: 1 } }, `uniform sampler2D t; uniform vec2 p; uniform float k; void main(){ vec3 s=vec3(0.); for(int i=-1;i<2;i++) for(int j=-1;j<2;j++) s+=texture2D(t,vU+vec2(float(i),float(j))*p).rgb*(i==0?2.:1.)*(j==0?2.:1.)/16.; gl_FragColor=vec4(s*k,1.); }`, { ...LISAAVA });
const loppu = kalvo({ t: { value: null }, b: { value: null }, uT: U.uT, uP: { value: 1 }, uAA: { value: 0 }, uK: { value: new THREE.Vector2(1, 1) } }, `uniform sampler2D t,b; uniform float uT,uP,uAA; uniform vec2 uK; vec3 k(vec2 o){ vec3 c=min(texture2D(t,vU+o/uK).rgb,vec3(30.)); return c/(1.+max(c.r,max(c.g,c.b))); }
  void main(){ vec3 c=texture2D(t,vU).rgb;
  if(uAA>.5){ // Reunanpehmennys (FXAA), kun moninäytteistys on pois päältä
    vec3 w=vec3(.299,.587,.114), m=k(vec2(0.)); float a=dot(k(vec2(-1.,1.)),w),d=dot(k(vec2(1.,1.)),w),e=dot(k(vec2(-1.,-1.)),w),f=dot(k(vec2(1.,-1.)),w),g=dot(m,w); float lo=min(g,min(min(a,d),min(e,f))),hi=max(g,max(max(a,d),max(e,f)));
    if(hi-lo>max(.015,hi*.10)){ vec2 r=vec2((e+f)-(a+d),(a+e)-(d+f)); float q=1./(min(abs(r.x),abs(r.y))+max((a+d+e+f)*.03,.002)); r=clamp(r*q,-6.,6.); vec3 A=.5*(k(r*(-1./6.))+k(r*(1./6.))), B=A*.5+.25*(k(-r*.5)+k(r*.5)); float l=dot(B,w); vec3 h=(l<lo||l>hi)?A:B; c=h/max(1.-max(h.r,max(h.g,h.b)),.03); } }
  c+=texture2D(b,vU).rgb*.105; vec2 q=vU-.5; c*=1.-dot(q,q)*.55; c*=1.55*uP;
  float l=dot(c,vec3(.2126,.7152,.0722)); c=mix(vec3(l),c,1.12); c=max(c,0.); c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=clamp(c,0.,1.); c=mix(c*12.92,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));
  float d=fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715)))); gl_FragColor=vec4(c+(d-.5)/255.,1.); }`);
const hehku = []; for (let i = 0; i < 6; i++) hehku.push(rt(4, 4));
const aja = (m, kohde) => { ruutu.material = m; R.setRenderTarget(kohde); R.render(ruutuS, ruutuK); };

let W = 1, H = 1, tarkkuus = 1, luotain = 0;
const PIKSELIT = KOSKETUS ? 1.5e6 : 3.2e6;
function koko() {
  const w = kangas.clientWidth || innerWidth, h = kangas.clientHeight || innerHeight; let d = VIDEO ? +(par.get("s") || 1) : Math.min(devicePixelRatio || 1, 2); if (!VIDEO) d = Math.min(d, Math.sqrt(PIKSELIT / (w * h))); d *= tarkkuus;
  W = Math.max(2, Math.round(w * d)); H = Math.max(2, Math.round(h * d)); R.setSize(W, H, false); kuvaRT.setSize(W, H); peiliRT.setSize(W >> 1, H >> 1);
  hehku.forEach((r, i) => r.setSize(Math.max(2, W >> (i + 1)), Math.max(2, H >> (i + 1)))); kamera.aspect = w / h; U.uSkaala.value = Math.max(.7, d * .75);
}
addEventListener("resize", koko);

// ---------- Raketit ----------
const VARI = { kulta: V3(1, .56, .16), hopea: V3(.80, .90, 1), puna: V3(1, .09, .055), sini: V3(.09, .30, 1), vihrea: V3(.10, .85, .30), okra: V3(1, .33, .05) };
const purskeet = taulu(N_PURSKE, () => ({ t0: -1e5, kaynnissa: false })); let T = 0;
let aanet = null, ctx = null, aaniPaalla = false; const tapahtumat = [];
function aani(nimi, viive, ...a) { if (VIDEO) tapahtumat.push([nimi, T + viive, ...a]); else if (aanet && aaniPaalla) aanet[nimi](ctx.currentTime + viive, ...a); }
const LAJI = {
  pioni: { ty: 0, R: 44, k: 1.55, L: 2.7, g: 6, h: .42, w: .36 }, rengas: { ty: 1, R: 46, k: 1.5, L: 2.7, g: 5, h: .36, w: .36 }, paju: { ty: 2, R: 52, k: 1.05, L: 5.2, g: 6.5, h: 1.65, w: .30 },
  palmu: { ty: 3, R: 50, k: 1.2, L: 3.5, g: 8, h: .95, w: .40 }, kuori: { ty: 4, R: 46, k: 1.55, L: 3, g: 5.5, h: .4, w: .36 },
};
function laukaise(x, y, z, laji, c1, c2, o = {}) {
  let i = 0; for (let j = 1; j < N_PURSKE; j++) if (purskeet[j].t0 < purskeet[i].t0) i = j;
  const l = LAJI[laji], s = o.s || 1, tr = o.tr ?? (1.05 + y / 160), b = purskeet[i];
  Object.assign(b, { t0: T + (o.viive || 0), tr, p: V3(x, y, z), c1: VARI[c1], c2: VARI[c2 || c1], voima: s, pamahti: false, lahti: false, L: o.L ?? l.L * (.9 + .15 * s), rat: o.valke, laji });
  UB.uBo.value[i].set(x, y, z, -1); UB.uBs.value[i].set(x * .8 + (o.dx || 0), 1, z, tr); UB.uBa.value[i].set(l.R * l.k * s, l.k, b.L, l.g); UB.uBb.value[i].set(l.h, l.w * (.8 + .25 * s), l.ty, o.valke ? 1 : 0); UB.uBc.value[i].copy(b.c1); UB.uBd.value[i].copy(b.c2);
}
const PARIT = [["kulta", "hopea"], ["puna", "kulta"], ["sini", "hopea"], ["hopea", "sini"], ["puna", "hopea"], ["vihrea", "kulta"], ["kulta", "puna"], ["hopea", "vihrea"]];
const nakyvaX = z => Math.tan(kamera.fov * Math.PI / 360) * kamera.aspect * Math.abs(z) * .86;
function satunnainen(x, y, o = {}) {
  const u = satu(), z = o.z ?? v(-200, -145), laji = u < .30 ? "pioni" : u < .46 ? "rengas" : u < .66 ? "paju" : u < .82 ? "palmu" : "kuori", [a, b] = PARIT[Math.floor(satu() * PARIT.length)];
  laukaise(x ?? v(-1, 1) * Math.min(nakyvaX(z), 135), y ?? v(62, 118), z, laji, laji === "paju" ? (satu() < .7 ? "okra" : "hopea") : a, laji === "paju" ? "okra" : b, { s: v(.72, 1.12), valke: satu() < .35, ...o });
}
function kirjoita2027(viive = 0) {
  const leveys = Math.tan(kamera.fov * Math.PI / 360) * kamera.aspect * 175 * 2, k = Math.min(28, leveys * .84 / 5.2); LUKU.koko.value = k; LUKU.keski.value.set(0, kamera.aspect < 1 ? 76 : 76, -175); luku.t0 = T + viive + 1.7; luku.soi = false; luku.nousu = T + viive;
  for (let i = 0; i < 4; i++) laukaise((i - 1.5) * k * 1.3, LUKU.keski.value.y, -175, "pioni", "kulta", "hopea", { viive, tr: 1.7, s: .24, L: .8, dx: (1.5 - i) * k * .9 });
}
const luku = { t0: -1e5, soi: true };

let ohjelma = 0, seuraava = 0, kierros = 0;
function ohjaaja() {
  if (VIDEO || T < seuraava) return; 
  if (RAUHA) { if (!ohjelma++) kirjoita2027(); seuraava = T + 14; return; }
  if (tila.vaihe === 1) { if (satu() < .5) satunnainen(); seuraava = T + 2.2; return; }
  const n = ohjelma++;
  if (n === 0) { kirjoita2027(.5); seuraava = T + 6.8; return; }
  if (n % 16 === 0) { kirjoita2027(); seuraava = T + 8; return; }
  if (n % 7 === 0) { const l = satu() < .5 ? "paju" : "kuori", w = Math.min(nakyvaX(-175), 110); for (let i = 0; i < 5; i++) laukaise((i - 2) / 2 * w, 84 + 16 * Math.cos((i - 2) * .8), -175, l, l === "paju" ? "okra" : i % 2 ? "hopea" : "puna", l === "paju" ? "okra" : "kulta", { viive: Math.abs(i - 2) * .22, s: .86 }); seuraava = T + 5.2; return; }
  satunnainen(); if (satu() < .35) satunnainen(undefined, undefined, { viive: v(.2, .7) }); seuraava = T + v(1.1, 2.5);
}

// ---------- Tinanvalu ----------
const LEPO = { p: V3(1.12, .22, -6.75), r: -.42 }, tila = { vaihe: 0, t: 0, siemen: 0, laji: "", tulos: null, gen: null, kulma: 0, kulmaV: 0, kall: 0 };
kauha.position.copy(LEPO.p); kauha.rotation.y = LEPO.r;
function vala(siemen, pakko) {
  tila.siemen = siemen ?? 1 + Math.floor(satu() * 999998); tila.gen = laske(tila.siemen, pakko); tila.tulos = null; tila.vaihe = 1; tila.t = 0; tila.kaadettu = tila.noussut = false; tila.kulma = 0; tila.kall = 0; tina.visible = false; document.body.dataset.tila = "valu"; $("#tulos").hidden = true; uRoiske.value = 1e3;
  kerro("Tina sulaa kauhassa.");
}
function valmista(budjetti) {
  if (!tila.gen) return; const a = performance.now(); let r; do r = tila.gen.next(); while (!r.done && performance.now() - a < budjetti); if (!r.done) return;
  tila.gen = null; const d = tila.tulos = r.value; tila.laji = d.laji; tina.geometry.dispose(); const g = tina.geometry = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(d.pos, 3)); g.setAttribute("normal", new THREE.BufferAttribute(d.nor, 3)); g.setAttribute("uv", new THREE.BufferAttribute(new Float32Array(d.pos.length / 3 * 2), 2)); g.setIndex(new THREE.BufferAttribute(d.ind, 1));
  tinaMat.uniforms.uSdf.value.dispose(); tinaMat.uniforms.uSdf.value = sdfAseta(new THREE.Data3DTexture(d.sdf, G, G, G));
}
const KAATO = V3(.34, 1.28, -8), apu = V3(), ap2 = V3();
function tinanLiike(dt) {
  const t = tila;
  if (t.vaihe === 1) {
    if (!(t.t > 3.0 && !t.tulos)) t.t += dt; valmista(VIDEO ? 1e9 : 7);
    const a = t.t, n = pehmea(0, 1.25, a), pois = pehmea(5.2, 6.8, a), k = pehmea(3.15, 3.85, a) * (1 - pehmea(4.75, 5.4, a)), sula = pehmea(1.1, 2.9, a);
    kauha.position.lerpVectors(LEPO.p, KAATO, n); kauha.position.y += Math.sin(n * 3.14) * .25; kauha.rotation.y = LEPO.r * (1 - n); kauha.rotation.z = k * 1.12;
    kauha.position.lerp(LEPO.p, pois); kauha.position.y += Math.sin(pois * 3.14) * .2; kauha.rotation.y += LEPO.r * pois;
    kenkaMat.uniforms.uSula.value = sula; kenkaMat.uniforms.uKar.value = .12 - .1 * sula; kenka.scale.setScalar(a > 3.1 ? .001 : 1 - .75 * pehmea(2.3, 3.05, a));
    const tyhja = pehmea(3.35, 4.6, a), pinta = pehmea(1.5, 2.9, a) * (1 - tyhja); allas.visible = pinta > .01; allas.scale.setScalar(.07 + .165 * pinta); allas.position.y = -.15 + .085 * pinta; allas.rotation.z = -kauha.rotation.z * .8;
    kauha.updateMatrixWorld(); apu.set(-.275, .02, 0).applyMatrix4(kauha.matrixWorld); virta.visible = a > 3.45 && a < 5; if (virta.visible) { virta.position.copy(apu); virta.scale.set(1, apu.y + .05, 1); virtaMat.uniforms.uPaa.value = pehmea(3.45, 3.72, a) * 1.01; virtaMat.uniforms.uHanta.value = pehmea(4.6, 4.95, a); virtaMat.uniforms.uSula.value = a; }
    if (a > 3.68 && !t.kaadettu) { t.kaadettu = true; uRoiske.value = 0; aani("sihahdus", 0); kerro("Tina jähmettyy avannossa."); }
    if (a > 5.5) { tina.visible = true; const u = 1 - Math.pow(1 - rajaa((a - 5.5) / 1.9, 0, 1), 3); tina.position.set(0, -1.1 + (kamera.aspect < 1 ? 3.62 : 3.3) * u, -7.7 + .1 * u); tina.scale.setScalar(.45 + (kamera.aspect < 1 ? .33 : .45) * u); if (!t.noussut) { t.noussut = true; t.kulma = -.9; uRoiske.value = .9; aani("kilahdus", .35); } }
    if (a > 7.6) naytaTulos();
  }
  if (tina.visible) {
    t.kulma += dt * (RAUHA ? .12 : .42) + t.kulmaV; t.kulmaV *= Math.exp(-dt * 2.5);
    if (t.vaihe === 0 || t.vaihe === 3) { ap2.set(-1.02, .37, -6.7); tina.position.lerp(ap2, 1 - Math.exp(-dt * 3)); const s = tina.scale.x; tina.scale.setScalar(s + (.30 - s) * (1 - Math.exp(-dt * 3))); }
    tina.rotation.set(t.kall + .06 * Math.sin(T * .8), .3 + .9 * Math.sin(t.kulma * .8) + (t.vaihe === 1 && !RAUHA ? 3.4 * (1 - pehmea(5.5, 7.6, t.t)) : 0), 0); tina.updateMatrixWorld(); tinaMat.uniforms.uMaa.value.setFromMatrix4(new THREE.Matrix4().makeRotationFromEuler(tina.rotation));
  }
}
function naytaTulos() {
  tila.vaihe = 2; const [o, s] = ENNUSTEET[tila.laji]; $("#tulos h2").textContent = o; $("#tulos p").textContent = s; $("#tulos").hidden = false; document.body.dataset.tila = "tulos"; kerro(o + ". " + s);
  if (document.activeElement === document.body) $("#tulos h2").focus({ preventScroll: true });
  if (RAUHA) return; const w = Math.min(nakyvaX(-175) * .75, 80); laukaise(-w, 92, -180, "paju", "okra", "okra", { s: 1 }); laukaise(w, 84, -180, "kuori", "puna", "hopea", { viive: .5 }); laukaise(w * .1, 112, -190, "palmu", "kulta", "hopea", { viive: 1.3 });
}
function takaisin() { tila.vaihe = 3; document.body.dataset.tila = "taivas"; $("#tulos").hidden = true; $("#vala").focus({ preventScroll: true }); }

// ---------- Kamera ----------
const kam = { p: V3(0, 1.72, 1.4), pi: 0, ya: 0, vPi: 0, vYa: 0, lahi: 0 };
function kameraLiike(dt) {
  const pysty = kamera.aspect < 1, fov = pysty ? 64 : 47; const tavoite = tila.vaihe === 1 || tila.vaihe === 2 ? 1 : 0; kam.lahi += (tavoite - kam.lahi) * (RAUHA ? 1 : 1 - Math.exp(-dt * 1.7));
  const l = kam.lahi, ylos = tila.vaihe === 2 || (tila.vaihe === 1 && tila.t > 5.4) ? 1 : 0; kam.yl = (kam.yl || 0) + (ylos - (kam.yl || 0)) * (RAUHA ? 1 : 1 - Math.exp(-dt * 1.5));
  if (!kam.vedossa) { kam.vPi *= Math.exp(-dt * .25); kam.vYa *= Math.exp(-dt * .25); }
  const pi0 = pysty ? .235 : .175, pi1 = -.10 + kam.yl * (pysty ? .135 : .17), sw = RAUHA ? 0 : 1;
  const pi = pi0 + (pi1 - pi0) * l + kam.vPi * (1 - l) + sw * .004 * Math.sin(T * .31), ya = kam.vYa * (1 - l * .8) + sw * .012 * Math.sin(T * .17);
  kamera.fov = fov + (pysty ? -4 : -3) * l; kamera.position.set(sw * .12 * Math.sin(T * .13), 1.72 - .1 * l, 1.4 - (pysty ? 4.6 : 5.1) * l); kamera.rotation.set(pi, ya, 0, "YXZ"); kamera.updateProjectionMatrix(); kamera.updateMatrixWorld();
}

// ---------- Silmukka ----------
const kirkkaus = [];
function paivita(dt) {
  T += dt; U.uT.value = T; ohjaaja(); tinanLiike(dt); kameraLiike(dt); uRoiske.value += dt;
  kirkkaus.length = 0; const kx = kamera.position;
  purskeet.forEach((b, i) => { const a = T - b.t0; UB.uBo.value[i].w = b.p && a < b.tr + 14 ? a : 1e5; if (!b.p) return; const e = a - b.tr, pan = rajaa(b.p.x / 140, -.8, .8);
    if (a >= 0 && !b.lahti) { b.lahti = true; aani("lahto", .55, pan); } if (e >= 0 && !b.pamahti) { b.pamahti = true; aani("pamaus", b.p.distanceTo(kx) / 343, pan, b.voima * .8, b.rat); }
    if (e > 0 && e < b.L) { const s = Math.min(1, e / .07), I = b.voima * s * (1.0 * Math.exp(-e * 2.6) + .42 * Math.exp(-e * .75)) * (1 - e / b.L), m = pehmea(.28, .5, e / b.L); kirkkaus.push([I, b, m, e]); } });
  LUKU.ika.value = T - luku.t0; const li = LUKU.ika.value; if (li > 0 && !luku.soi) { luku.soi = true; aani("pamaus", .5, 0, .9, true); }
  kirkkaus.sort((a, b) => b[0] - a[0]);
  const YL = 2.4; let summa = 0; for (let i = 0; i < N_VALO; i++) summa += kirkkaus[i] ? kirkkaus[i][0] : 0; const vaimennus = YL / Math.max(YL, summa) * (RAUHA ? .5 : 1);
  for (let i = 0; i < N_VALO; i++) { const q = kirkkaus[i], p = U.uVp.value[i], c = U.uVc.value[i];
    if (i === N_VALO - 1 && li > 0 && li < 7) { const I = .75 * Math.min(1, li / .3) * (1 - pehmea(4.8, 7, li)); p.copy(LUKU.keski.value); c.set(I, I * .78, I * .52); continue; }
    if (!q) { c.set(0, 0, 0); continue; } p.copy(q[1].p); p.y -= 3 * q[3]; c.lerpVectors(q[1].c1, q[1].c2, q[2]).multiplyScalar(q[0] * 1.5 * vaimennus); }
  for (let i = 0; i < N_LYHTY; i++) U.uLk.value[i] = .92 + .09 * Math.sin(T * 7.1 + i * 2.7) * Math.sin(T * 3.3 + i) + .04 * Math.sin(T * 17 + i * 5);
}
function piirra() {
  maailma.updateMatrixWorld();
  // 1) Ympäristökuutio tinalle, yksi tai kaksi tahkoa kerrallaan
  if (kam.lahi > .02 || luotain < 6) {
    const n = VIDEO || luotain < 6 ? 6 : TASO ? 2 : 1; kuutio.position.copy(tina.visible ? tina.position : kauha.position); kuutio.position.y = Math.max(kuutio.position.y, .5); kuutio.updateMatrixWorld(); uPeiliKaytossa.value = 0; U.uRuutu.value.set(KUUTIO, KUUTIO); const sk = U.uSkaala.value; U.uSkaala.value = .6;
    for (let i = 0; i < n; i++) { R.setRenderTarget(kuutioRT, luotain++ % 6); R.render(maailma, kuutio.children[(luotain - 1) % 6]); if (luotain > 6e6) luotain = 6; } uPeiliKaytossa.value = 1; U.uSkaala.value = sk;
  }
  // 2) Peilikuva jäähän
  peiliK.projectionMatrix.copy(kamera.projectionMatrix); peiliK.projectionMatrixInverse.copy(kamera.projectionMatrixInverse); peiliK.matrixWorld.multiplyMatrices(PEILAUS, kamera.matrixWorld); peiliK.matrixWorldInverse.multiplyMatrices(kamera.matrixWorldInverse, PEILAUS);
  jaaMesh.visible = false; U.uRuutu.value.set(W >> 1, H >> 1); const sk = U.uSkaala.value; U.uSkaala.value = sk * .6; R.setRenderTarget(peiliRT); R.render(maailma, peiliK); U.uSkaala.value = sk; jaaMesh.visible = true;
  // 3) Kuva, hehku ja sävytys
  U.uRuutu.value.set(W, H); R.setRenderTarget(kuvaRT); R.render(maailma, kamera);
  let l = kuvaRT; hehku.forEach((r, i) => { alas.uniforms.t.value = l.texture; alas.uniforms.p.value.set(1 / l.width, 1 / l.height); alas.uniforms.eka.value = i ? 0 : 1; aja(alas, r); l = r; });
  R.autoClear = false; for (let i = hehku.length - 1; i > 0; i--) { ylos.uniforms.t.value = hehku[i].texture; ylos.uniforms.p.value.set(1 / hehku[i].width, 1 / hehku[i].height); ylos.uniforms.k.value = .85; aja(ylos, hehku[i - 1]); } R.autoClear = true;
  loppu.uniforms.t.value = kuvaRT.texture; loppu.uniforms.uAA.value = kuvaRT.samples ? 0 : 1; loppu.uniforms.uK.value.set(W, H); loppu.uniforms.b.value = hehku[0].texture; aja(loppu, null);
}
// Tarkkuus säätyy laitteen nopeuden mukaan: 30 kuvan mediaani ratkaisee, ja taso vain laskee.
const TASOT = [[1, KOSKETUS ? 2 : 4], [.84, 2], [.72, 2], [.62, 0], [.52, 0], [.42, 0]]; let taso = 0, ed = 0, ka = 0, seis = false, ohita = 12, edKa = 0, kokeiltu = 0, lukittu = false, piilossa = false; const ajat = [];
function asetaTaso(n) { taso = n; tarkkuus = TASOT[n][0]; if (kuvaRT.samples !== TASOT[n][1]) { kuvaRT.samples = TASOT[n][1]; kuvaRT.dispose(); } koko(); ohita = 6; }
function ruudunpaivitys(ms) {
  if (seis) return;
  requestAnimationFrame(ruudunpaivitys); const raaka = ed ? ms - ed : 16, dt = Math.min(.08, raaka / 1000); ed = ms; paivita(dt); piirra();
  if (ohita > 0) { ohita--; return; } if (piilossa) { piilossa = false; return; } if (tila.gen) return; ajat.push(raaka); if (ajat.length < 30 && !(ajat.length === 8 && Math.min(...ajat) > 70)) return;
  ka = ajat.sort((a, b) => a - b)[ajat.length >> 1]; ajat.length = 0; if (lukittu && ka < 45) return;
  // Virransäästötila rajoittaa sivun 30 kuvaan sekunnissa. Jos kaksi pudotusta ei auta, palataan täyteen laatuun.
  if (ka > 30 && ka < 37 && edKa > 30 && edKa < 37) { if (++kokeiltu >= 2) { lukittu = true; asetaTaso(Math.max(0, taso - 2)); return; } } edKa = ka;
  if (ka > 22 && taso < TASOT.length - 1) asetaTaso(Math.min(TASOT.length - 1, taso + (ka > 70 ? 3 : ka > 45 ? 2 : 1)));
}

// ---------- Ohjaus ----------
const kerro = t => { $("#kerro").textContent = t; };
const sade = new THREE.Raycaster(), nd = new THREE.Vector2();
function taivaalle(cx, cy) {
  nd.set(cx / kangas.clientWidth * 2 - 1, 1 - cy / kangas.clientHeight * 2); sade.setFromCamera(nd, kamera); const d = sade.ray.direction; if (d.y < .1) d.y = v(.32, .5); const s = 172 / Math.max(.3, -d.z); 
  satunnainen(rajaa(d.x * s, -230, 230), rajaa(d.y * s + 1.7, 34, 170), -172, { tr: RAUHA ? 1.6 : 1.0 }); document.body.classList.add("koskettu"); piilota();
}
const os = new Map();
kangas.addEventListener("pointerdown", e => { kangas.setPointerCapture(e.pointerId); os.set(e.pointerId, { x: e.clientX, y: e.clientY, x0: e.clientX, y0: e.clientY, veto: false }); });
kangas.addEventListener("pointermove", e => { const p = os.get(e.pointerId); if (!p) return; const dx = e.clientX - p.x, dy = e.clientY - p.y; if (Math.hypot(e.clientX - p.x0, e.clientY - p.y0) > 9) p.veto = true; p.x = e.clientX; p.y = e.clientY; if (!p.veto) return;
  if (tila.vaihe === 2) { tila.kulmaV = dx * .0022; tila.kall = rajaa(tila.kall + dy * .006, -.9, .9); } else { kam.vedossa = true; kam.vYa = rajaa(kam.vYa + dx * .0022, -.6, .6); kam.vPi = rajaa(kam.vPi + dy * .0018, -.16, .34); } });
const irti = e => { const p = os.get(e.pointerId); os.delete(e.pointerId); if (!os.size) kam.vedossa = false; if (p && !p.veto && e.type === "pointerup") taivaalle(e.clientX, e.clientY); };
kangas.addEventListener("pointerup", irti); kangas.addEventListener("pointercancel", irti);
let vihjeAika; function piilota() { clearTimeout(vihjeAika); $("#vihje").classList.remove("nakyy"); }
$("#raketti").addEventListener("click", () => { satunnainen(); piilota(); });
$("#vala").addEventListener("click", () => { piilota(); vala(); }); $("#uusi").addEventListener("click", () => vala()); $("#takaisin").addEventListener("click", takaisin);
$("#jaa").addEventListener("click", async e => { const b = e.currentTarget, url = `${location.origin}${location.pathname}?tina=${tila.siemen}`, [o] = ENNUSTEET[tila.laji];
  if (navigator.share && KOSKETUS) { try { await navigator.share({ title: "Uudenvuodentina", text: o + ".", url }); return; } catch (q) { if (q.name === "AbortError") return; } }
  let ok = false; try { await navigator.clipboard.writeText(url); ok = true; } catch { const a = document.createElement("textarea"); a.value = url; a.style.cssText = "position:fixed;top:0;opacity:0"; document.body.append(a); a.select(); try { ok = document.execCommand("copy"); } catch {} a.remove(); b.focus(); }
  if (!ok) { $("#tulos p").textContent = url; return; } b.textContent = "Linkki kopioitu"; kerro("Linkki kopioitu."); setTimeout(() => { b.textContent = "Jaa tinasi"; }, 2200); });
$("#aani").addEventListener("click", e => { if (!ctx) { ctx = new (window.AudioContext || window.webkitAudioContext)(); const g = ctx.createGain(); g.gain.value = .5; const c = ctx.createDynamicsCompressor(); g.connect(c); c.connect(ctx.destination); aanet = teeAanet(ctx, g); } ctx.resume(); aaniPaalla = !aaniPaalla; if (!aaniPaalla) ctx.suspend(); e.currentTarget.setAttribute("aria-pressed", aaniPaalla); });
document.addEventListener("visibilitychange", () => { piilossa = true; if (ctx && aaniPaalla) document.hidden ? ctx.suspend() : ctx.resume(); });
// Kontekstin menetys: yksi uudelleenlataus kevyemmällä tasolla, sitten tekstiversio.
const varalle = () => { seis = true; document.body.dataset.tila = "taivas"; $("#tulos").hidden = true; document.documentElement.classList.add("eituettu"); };
const uudelleen = () => { let n = 9; try { n = +(sessionStorage.uv || 0); sessionStorage.uv = n + 1; } catch {} if (n < 1) location.reload(); else varalle(); };
kangas.addEventListener("webglcontextlost", e => { e.preventDefault(); seis = true; document.hidden ? document.addEventListener("visibilitychange", uudelleen, { once: true }) : uudelleen(); });

// Laskuri vuodenvaihteeseen Suomen ajassa
const KESKIYO = Date.UTC(2026, 11, 31, 22, 0, 0); let juhlittu = Date.now() >= KESKIYO;
function kello() { const j = KESKIYO - Date.now(), e = $("#kello"); if (j <= 0) { e.hidden = true; if (!juhlittu && tila.vaihe !== 1) { juhlittu = true; { kirjoita2027(); for (let i = 0; !RAUHA && i < 8; i++) satunnainen(undefined, undefined, { viive: 3 + i * .45 }); seuraava = T + 9; } } return; }
  const s = Math.ceil(j / 1000), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60; e.hidden = s > 86400; e.textContent = "Vuosi vaihtuu " + (h ? `${h} h ${m} min` : m ? `${m} min ${s % 60} s` : `${s} s`) + " päästä"; }

koko(); kameraLiike(10); if (!VIDEO) { try { if (+sessionStorage.uv > 0) asetaTaso(3); } catch {} setTimeout(() => { try { sessionStorage.removeItem("uv"); } catch {} }, 30000); }
if (VIDEO) { document.documentElement.classList.add("video"); KARTAT.then(() => { window.__uv = { maailma, askel: (dt, ohita) => { paivita(dt); if (!ohita) piirra(); }, vala, takaisin, laukaise, satunnainen, kirjoita2027, tapahtumat, teeAanet, kam, tila, get T() { return T; } }; }); }
else { if (!juhlittu) { kello(); setInterval(kello, 1000); } Promise.all([R.compileAsync(maailma, kamera).catch(() => {}), Promise.race([KARTAT, new Promise(o => setTimeout(o, 6000))])]).then(() => { document.documentElement.classList.add("valmis"); requestAnimationFrame(ruudunpaivitys); }); const s = +par.get("tina"); if (s > 0 && s < 1e6) setTimeout(() => vala(Math.floor(s)), 1200); else vihjeAika = setTimeout(() => { $("#vihje").classList.add("nakyy"); vihjeAika = setTimeout(piilota, 9000); }, 7500); if (par.has("mittaa")) { window.__uv = { get ka() { return ka; }, get tarkkuus() { return tarkkuus; }, get koko() { return [W, H]; }, vala, kirjoita2027, satunnainen, paivita, piirra, R, maailma, kuvaRT, seis: () => { seis = true; }, get taso() { return taso; } }; } }
if (VIDEO) document.documentElement.classList.add("valmis");
