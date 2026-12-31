// Järvi, metsä, kylä ja jäälyhdyt.
import * as THREE from "three";
import { YHTEINEN, N_LYHTY, N_VALO } from "./glsl.js";
import { arpa } from "./tina.js";

export const AVANTO = new THREE.Vector3(0, 0, -8);
export const LYHDYT = [[-1.75, -6.5], [1.9, -7.1], [-2.7, -9.6], [2.95, -10.4], [-1.15, -11.9], [1.5, -13.6]];

export function kohinatekstuuri(q = 256) {
  const r = arpa(5), a = new Uint8Array(q * q * 4), H = {};
  const hila = n => H[n] || (H[n] = Float32Array.from({ length: n * n }, r));
  const vn = (x, y, n) => { const h = hila(n), i = Math.floor(x * n), j = Math.floor(y * n); let u = x * n - i, v = y * n - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); const g = (p, s) => h[((s + n) % n) * n + (p + n) % n]; return (g(i, j) * (1 - u) + g(i + 1, j) * u) * (1 - v) + (g(i, j + 1) * (1 - u) + g(i + 1, j + 1) * u) * v; };
  const M = 7, pt = Array.from({ length: M * M }, () => [r(), r()]);
  for (let j = 0; j < q; j++) for (let i = 0; i < q; i++) {
    const x = i / q, y = j / q, o = (j * q + i) * 4; let s = 0, w = .5, ri = 0;
    for (let n = 4; n <= 128; n *= 2) { const v = vn(x, y, n); s += v * w; ri += (1 - Math.abs(2 * v - 1)) * w; w *= .5; }
    const wx = x + (vn(x, y, 8) - .5) * .09, wy = y + (vn(y, x, 8) - .5) * .09, cx = Math.floor(wx * M), cy = Math.floor(wy * M); let d1 = 9, d2 = 9;
    for (let b = -1; b < 2; b++) for (let c = -1; c < 2; c++) { const p = pt[((cy + b + M) % M) * M + (cx + c + M) % M], e = Math.hypot(cx + c + p[0] - wx * M, cy + b + p[1] - wy * M); if (e < d1) { d2 = d1; d1 = e; } else if (e < d2) d2 = e; }
    a[o] = s * 255; a[o + 1] = ri * 255; a[o + 2] = 255 * Math.min(1, (d2 - d1) * 1.6); a[o + 3] = r() * 255;
  }
  const t = new THREE.DataTexture(a, q, q); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}

function kuusi(kerroksia, sivuja, r) {
  const p = [], n = [], s = [], T = (a, b, c, sa, sb, sc) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]], m = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...m) || 1; p.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]); for (let i = 0; i < 3; i++) n.push(m[0] / l, m[1] / l, m[2] / l); s.push(sa, sb, sc); };
  for (let k = 0; k < kerroksia; k++) {
    const u = k / kerroksia, y0 = .05 + u * .9, y1 = Math.min(1, y0 + 1.9 / kerroksia + .04), R = .2 * Math.pow(1 - u, .85) + .012, f = r() * 6.28, ring = [];
    for (let i = 0; i < sivuja * 2; i++) { const a = f + i / (sivuja * 2) * 6.283, q = R * (i % 2 ? .52 : 1) * (.85 + r() * .3); ring.push([Math.cos(a) * q, y0 - (i % 2 ? -.012 : .022) - r() * .01, Math.sin(a) * q, i % 2 ? .35 : 1]); }
    for (let i = 0; i < ring.length; i++) { const a = ring[i], b = ring[(i + 1) % ring.length]; T(b, a, [0, y1, 0], b[3], a[3], .1); }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(n, 3)); g.setAttribute("karki", new THREE.Float32BufferAttribute(s, 1)); return g;
}

const VS = /* glsl */`
varying vec3 vP; varying vec3 vN; varying vec3 vO;
#ifdef PUU
attribute float karki; varying float vK;
#endif
void main(){
  mat4 m = modelMatrix;
  #ifdef USE_INSTANCING
  m = modelMatrix*instanceMatrix;
  #endif
  #ifdef PUU
  vK = karki;
  #endif
  vO = position; vec4 w = m*vec4(position,1.); vP = w.xyz; vN = normalize(mat3(m)*normal);
  gl_Position = projectionMatrix*viewMatrix*w;
}`;

export function maisema(U, taso) {
  const TIHEYS = taso ? 34 : 24;
  const ryhma = new THREE.Group(), r = arpa(77);
  const mat = (fs, o = {}) => new THREE.ShaderMaterial({ uniforms: { ...U, ...(o.u || {}) }, vertexShader: o.vs || VS, fragmentShader: YHTEINEN + "varying vec3 vP; varying vec3 vN; varying vec3 vO;\n" + fs, side: THREE.DoubleSide, defines: o.d || {}, ...(o.m || {}) });

  // Vastaranta: napakoordinaatisto, jossa rannan etäisyys vaihtelee suunnan mukaan.
  const ranta = a => 205 + 26 * Math.sin(a * 3.1 + 1) + 13 * Math.sin(a * 7.3) - 40 * Math.max(0, Math.abs(a) - .55);
  const korkeus = (a, d) => { const u = Math.min(1, d / 170), h = 13 + 12 * Math.sin(a * 2.3 + .6) + 8 * Math.sin(a * 5.1 + 2); return .5 * Math.min(1, d / 2) + Math.max(3, h) * u * u * (3 - 2 * u) * 1.5; };
  { const A = 150, B = 14, p = [], ix = [];
    for (let i = 0; i <= A; i++) for (let j = 0; j <= B; j++) { const a = (i / A - .5) * 3.6, d = 230 * Math.pow(j / B, 1.8), R = ranta(a) + d; p.push(Math.sin(a) * R, j ? korkeus(a, d) : -.2, -Math.cos(a) * R); if (i < A && j < B) { const o = i * (B + 1) + j; ix.push(o, o + 1, o + B + 1, o + 1, o + B + 2, o + B + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
    ryhma.add(new THREE.Mesh(g, mat(`void main(){ vec3 n=normalize(vN); if(n.y<0.)n=-n; float k=texture2D(uKohina,vP.xz*.02).r;
      vec3 c=vec3(.66,.74,.82)*(.75+.5*k); vec3 v=c*(vec3(.016,.026,.040)+purskevalo(vP,n,.35)*.55); gl_FragColor=vec4(usva(v,cameraPosition,vP),1.);}`)));
  }
  // Kuuset
  const puuMat = mat(`varying float vK; void main(){ vec3 n=normalize(vN); vec3 q=vP*.35; float k=texture2D(uKohina,q.xz+q.y*.7).r; float et=length(cameraPosition-vP);
      if(et<90.){ float ne=texture2D(uKohina,vec2(atan(vO.x,vO.z)*5.,vO.y*9.+vK*.35)).g; if(ne<vK*.62-.02) discard; n=normalize(n+(vec3(ne,k,texture2D(uKohina,q.zy*3.).r)-.5)*1.1); }
      if(!gl_FrontFacing) n=-n; float lumi=smoothstep(.42,.74,vK*.42+k*.62+max(n.y,0.)*.42-.16); vec3 a=mix(vec3(.020,.034,.028),vec3(.70,.78,.86),lumi);
      float ala=(.30+.70*smoothstep(0.,.45,vO.y))*(.35+.65*smoothstep(.0,.8,vK)); vec3 v=a*ala*(vec3(.016,.025,.038)+purskevalo(vP,n,.45)*.6+lyhtyvalo(vP,n,.4)*.25);
      gl_FragColor=vec4(usva(v,cameraPosition,vP),1.);}`, { d: { PUU: 1 } });
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), S = new THREE.Vector3(), V = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0);
  const istuta = (geo, lista) => { const m = new THREE.InstancedMesh(geo, puuMat, lista.length); lista.forEach(([x, y, z, h, w], i) => m.setMatrixAt(i, M.compose(V.set(x, y, z), Q.setFromAxisAngle(Y, r() * 6.28), S.set(h * w, h, h * w)))); m.frustumCulled = false; ryhma.add(m); };
  const KYLA = [.13, .52];
  for (let v = 0; v < 3; v++) {
    const l = []; const n = taso ? 560 : 330;
    for (let i = 0; i < n; i++) { const a = (r() - .5) * 3.3; let d = 3 + 125 * Math.pow(r(), 1.7); if (a > KYLA[0] && a < KYLA[1] && d < 62) d += 62; const R = ranta(a) + d; l.push([Math.sin(a) * R, korkeus(a, d) - .4, -Math.cos(a) * R, 9 + 13 * r() * (.6 + .4 * Math.sin(a * 9)), .8 + r() * .5]); }
    istuta(kuusi(6, 5, r), l);
  }
  istuta(kuusi(TIHEYS, 13, r), [[-13, -.2, -31, 15, 1.05], [-17.5, -.2, -36, 19, 1], [-22, -.2, -30, 13, 1.15], [-27, -.2, -39, 21, .95], [-34, -.2, -34, 17, 1.1], [17.5, -.2, -37, 14, 1.1], [23, -.2, -42, 20, 1], [29, -.2, -36, 16, 1.1], [36, -.2, -43, 22, .95], [-41, -.2, -44, 22, 1], [44, -.2, -39, 18, 1]]);
  // Lumipenkat lähikuusten alla
  { const g = new THREE.SphereGeometry(1, 40, 14, 0, 6.2832, 0, 1.571), m = mat(`void main(){ vec3 n=normalize(vN); if(n.y<0.)n=-n; vec2 e=vP.xz*.09; n=normalize(n+vec3(texture2D(uKohina,e).r-.5,0.,texture2D(uKohina,e+.4).r-.5)*.9);
      vec3 c=vec3(.70,.78,.87); vec3 v=c*(vec3(.017,.028,.043)+purskevalo(vP,n,.35)*.5+lyhtyvalo(vP,n,.3)*.8); gl_FragColor=vec4(usva(v,cameraPosition,vP),1.);}`);
    for (const [x, z, a, b] of [[-28, -37, 19, 1.5], [31, -41, 18, 1.4]]) { const s = new THREE.Mesh(g, m); s.position.set(x, -.25, z); s.scale.set(a, b, 9); ryhma.add(s); } }
  // Kylä ja tehtaan piippu
  { const taloMat = mat(`uniform float uKatto; void main(){ vec3 n=normalize(vN); vec3 c; vec3 v; float k=texture2D(uKohina,vP.xz*.05+vP.y*.07).r;
        vec3 valo=vec3(.016,.025,.038)+purskevalo(vP,n,.3)*.6;
        if(n.y>.25){ v=vec3(.70,.78,.86)*valo; }
        else { v=vec3(.16,.055,.040)*(.6+.8*k)*valo;
          float s=abs(n.x)>abs(n.z)?vP.z:vP.x; vec2 g=vec2(s/2.6,vP.y/3.); vec2 f=fract(g); vec2 id=floor(g);
          float h=fract(sin(dot(id,vec2(12.98,78.23)))*43758.5); float w=smoothstep(.27,.31,f.x)*smoothstep(.73,.69,f.x)*smoothstep(.24,.28,f.y)*smoothstep(.80,.76,f.y);
          v+=LAMMIN*vec3(1.,1.15,1.3)*w*step(.42,h)*(.5+1.6*h)*uKatto; }
        gl_FragColor=vec4(usva(v,cameraPosition,vP),1.);}`, { u: { uKatto: { value: 1 } } });
    const talo = (a, d, w, h, l, kulma) => { const R = ranta(a) + d, y = korkeus(a, d) - .3, g = new THREE.Group(); const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, l), taloMat); b.position.y = h / 2; g.add(b);
      const s = new THREE.Shape([new THREE.Vector2(-l * .56, 0), new THREE.Vector2(l * .56, 0), new THREE.Vector2(0, l * .42)]), k = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth: w * 1.06, bevelEnabled: false }), taloMat); k.rotation.y = Math.PI / 2; k.position.set(-w * .53, h, 0); g.add(k); g.position.set(Math.sin(a) * R, y, -Math.cos(a) * R); g.rotation.y = -a + kulma; ryhma.add(g); };
    talo(.34, 14, 46, 13, 13, .06); talo(.225, 9, 11, 6, 8, .3); talo(.17, 16, 10, 5, 7, -.4); talo(.265, 34, 12, 7, 8, .1); talo(.46, 11, 10, 5.5, 7, .5); talo(.5, 25, 12, 6, 8, -.2); talo(.2, 38, 11, 6, 8, .8); talo(.42, 42, 13, 7, 9, 0);
    const a = .405, R = ranta(a) + 20, p = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.9, 37, 14, 1), mat(`void main(){ vec3 n=normalize(vN); float t=step(.5,fract(vP.y*.9)); vec3 v=vec3(.18,.06,.042)*(.8+.3*t)*(vec3(.016,.025,.038)+purskevalo(vP,n,.3)*.7); gl_FragColor=vec4(usva(v,cameraPosition,vP),1.);}`)); p.position.set(Math.sin(a) * R, 18, -Math.cos(a) * R); ryhma.add(p);
  }
  // Jäälyhdyt
  { const g = new THREE.LatheGeometry([[0, .05], [.105, .05], [.12, .4], [.155, .425], [.185, .39], [.205, .2], [.215, 0]].map(q => new THREE.Vector2(...q)), 28);
    const m = mat(`uniform float uI; void main(){ vec3 n=normalize(vN); vec3 e=normalize(cameraPosition-vP); if(dot(n,e)<0.)n=-n; vec2 q=vec2(atan(vO.x,vO.z)*.16,vO.y*.5)+uI*.37; float k=texture2D(uKohina,q).r; float s=texture2D(uKohina,q*1.7).b;
        float et=length(vec2(vO.y-.17,.12)); float hehku=.0125/(et*et*et*3.2+.0045)*(.35+1.1*k)*(.55+.45*smoothstep(0.,.16,s))*smoothstep(.47,.30,vO.y);
        float sisa=step(length(vO.xz),.128); vec3 v=LAMMIN*vec3(1.,1.08,1.2)*hehku*(.32+.9*sisa)*uLk[int(uI)]; float f=pow(1.-max(dot(n,e),0.),4.);
        v+=vec3(.5,.6,.7)*(vec3(.02,.03,.045)+purskevalo(vP,n,.4)*.5)*(.25+f)+f*taivas(reflect(-e,n))*3.; gl_FragColor=vec4(v,1.);}`, { u: { uI: { value: 0 } } });
    const liekki = new THREE.PlaneGeometry(.11, .2);
    LYHDYT.forEach(([x, z], i) => { const mm = m.clone(); mm.uniforms = { ...U, uI: { value: i + .1 } }; const l = new THREE.Mesh(g, mm); l.position.set(x, 0, z); l.rotation.y = i * 1.3; l.scale.setScalar(1.12); ryhma.add(l);
      const f = new THREE.Mesh(liekki, mat(`varying vec2 vU; uniform float uI; void main(){ vec2 p=vU*2.-1.; p.x+=.16*sin(uT*5.+uI*9.+p.y*2.)*(p.y+1.)*.5; float w=.42*sqrt(max(0.,1.-p.y*p.y))*(1.-.55*max(p.y,0.)); float a=smoothstep(w,w*.25,abs(p.x))*step(abs(p.y),1.);
        gl_FragColor=vec4(mix(vec3(1.,.42,.10),vec3(1.,.80,.42),a)*a*5.*uLk[int(uI)],0.);}`, { u: { uI: { value: i + .1 } }, vs: `varying vec2 vU; varying vec3 vP,vN,vO; void main(){ vU=uv; vP=vN=vO=position; vec4 c=modelMatrix*vec4(0.,0.,0.,1.); vec3 e=cameraPosition-c.xyz; vec3 s=normalize(vec3(e.z,0.,-e.x)); gl_Position=projectionMatrix*viewMatrix*vec4(c.xyz+s*position.x+vec3(0.,position.y,0.),1.);}`, m: { transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor } })); f.position.set(x, .27, z); f.renderOrder = 6; f.frustumCulled = false; ryhma.add(f); });
  }
  return ryhma;
}

// Jää: peilikuva sumennetaan karheuden mukaan, päällä tuulen kasaama lumi, halkeamat ja avanto.
export function jaa(U, uPeili, uPeiliKaytossa, uRoiske) {
  const g = new THREE.CircleGeometry(520, 96); g.rotateX(-Math.PI / 2);
  return new THREE.Mesh(g, new THREE.ShaderMaterial({
    uniforms: { ...U, uPeili, uPeiliKaytossa, uRoiske, uKoko: U.uRuutu }, side: THREE.DoubleSide,
    vertexShader: `varying vec3 vP; void main(){ vec4 w=modelMatrix*vec4(position,1.); vP=w.xyz; gl_Position=projectionMatrix*viewMatrix*w; }`,
    fragmentShader: YHTEINEN + /* glsl */`
varying vec3 vP; uniform sampler2D uPeili; uniform float uPeiliKaytossa, uRoiske; uniform vec2 uKoko;
vec3 peili(vec2 uv, float lod, float veny){
  vec3 s=vec3(0.); float w=0.;
  for(int i=-2;i<=2;i++){ float f=float(i); float q=exp(-f*f*.35); s+=textureLod(uPeili, clamp(uv+vec2(0.,f*veny),.002,.998), lod).rgb*q; w+=q; }
  return s/w;
}
void main(){
  vec3 e=cameraPosition-vP; float d=length(e); e/=d; vec2 p=vP.xz;
  vec4 a=texture2D(uKohina,p*.021), b=texture2D(uKohina,p*.13+.3), c=texture2D(uKohina,p*.62);
  float r=length(p-vec2(${AVANTO.x}.,${AVANTO.z}.)); float kulma=atan(p.x,p.y+8.);
  float reuna=.78+.10*(texture2D(uKohina,vec2(kulma*.16,.1)).r-.5)*2.+.03*sin(kulma*5.);
  float vesi=1.-smoothstep(reuna-.03,reuna,r);
  float penkka=smoothstep(reuna-.02,reuna+.06,r)*(1.-smoothstep(reuna+.12,reuna+.55+b.r*.3,r));
  // Lumen määrä: laikut, rannassa enemmän
  float lumi=smoothstep(.53,.66,a.r*.72+b.r*.34+smoothstep(130.,215.,d)*.35);
  lumi=max(lumi*smoothstep(1.4,3.2,r),penkka);
  vec3 n=normalize(vec3((b.r-.5)*.05+(c.r-.5)*.035,1.,(b.g-.5)*.05+(c.g-.5)*.03));
  vec3 nl=normalize(vec3((b.r-.5)*.8+(c.r-.5)*.9-(a.r-.5)*.5,1.,(b.g-.6)*.8+(c.g-.6)*.9));
  if(penkka>0.) nl=normalize(nl+vec3(p.x,0.,p.y+8.)/max(r,.1)*(r-reuna-.2)*2.2*penkka);
  // Halkeamat kahdessa syvyydessä
  vec2 sy=-e.xz/max(e.y,.12);
  float h1=1.-smoothstep(0.,.035+.0006*d,texture2D(uKohina,p*.035).b);
  float h2=1.-smoothstep(0.,.05,texture2D(uKohina,(p+sy*.22)*.06+.5).b);
  float kuplat=smoothstep(.93,1.,texture2D(uKohina,(p+sy*.15)*.31).a)*smoothstep(14.,4.,d);
  float hk=(h1*.8+h2*.4)*smoothstep(150.,10.,d)*(1.-vesi);
  float ik=uRoiske; float ae=0.;
  if(vesi>0.){ float amp=.5*exp(-ik*1.3)+.018; ae=sin(r*24.-uT*9.)*amp+.02*sin(p.x*13.+uT*2.)*sin(p.y*11.-uT*1.6); n=normalize(vec3(p.x*ae*.8,1.,(p.y+8.)*ae*.8)); }
  float cs=max(dot(n,e),0.); float F=.02+.98*pow(1.-cs,5.); F=mix(min(1.,F*1.15+.045),min(1.,F*1.25+.07),vesi);
  vec3 heij;
  if(uPeiliKaytossa>.5){ vec2 uv=gl_FragCoord.xy/uKoko; float lah=smoothstep(60.,3.,d); vec2 v=n.xz*vec2(.55,.9)*(.25+.75*lah);
    float kar=mix(1.1+1.9*b.g*(1.-lah*.4),.4,vesi); heij=peili(uv+v*.5,kar,mix(.0042+.004*b.r,.001,vesi)); }
  else heij=taivas(reflect(-e,n));
  vec3 syva=mix(vec3(.0035,.0088,.0115),vec3(.001,.003,.004),vesi);
  vec3 up=vec3(0.,1.,0.); vec3 pv=purskevalo(vP,up,.2), lv=lyhtyvalo(vP,up,.1);
  syva*=1.+pv*2.5; syva+=vec3(.10,.17,.19)*(hk*.34+kuplat*.5)*(vec3(.03,.05,.07)+pv*.5+lv*.55);
  vec3 jv=syva+heij*F*(1.-hk*.35)+lv*vec3(.02,.03,.03);
  for(int i=0;i<${N_VALO};i++){ vec3 l=uVp[i]-vP; l.y+=4.; vec3 h=normalize(normalize(l)+e); vec3 s=normalize(cross(up,e)); vec3 q=cross(s,up); float hx=dot(h,s)+(b.r-.5)*.05, hz=dot(h,q)+(c.g-.5)*.05; jv+=uVc[i]*exp(-hx*hx*260.-hz*hz*13.)*(.10+.30*F)*(.55+.9*b.g)*(1.-vesi*.6); }
  vec3 lm=vec3(.72,.80,.88)*(.8+.4*c.r)*(vec3(.018,.029,.044)+purskevalo(vP,nl,.3)*.5+lyhtyvalo(vP,nl,.25)*.85);
  float kimm=step(.992,texture2D(uKohina,p*1.9+e.xz*.02).a)*smoothstep(12.,2.,d); lm+=kimm*(pv*1.6+lv*1.4+.02);
  vec3 col=mix(jv,lm,lumi*(1.-vesi));
  gl_FragColor=vec4(usva(col,cameraPosition,vP),1.);
}` }));
}
