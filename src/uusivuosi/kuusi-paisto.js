// Kasvattaa lumiset kuuset skannatuista oksista (Poly Haven fir_tree_01, CC0) ja piirtää ne kuvakartoiksi:
// väri + peitto ja pinnan suunta. Ajetaan kerran selaimessa, tulokset ovat site/uusivuosi/kuusi*.webp.
import * as THREE from "three"; import { arpa } from "./tina.js";
const W = 512, H = 1024, N = 4, SS = 2;
const lataa = u => new Promise((o, e) => new THREE.TextureLoader().load(u, t => { t.anisotropy = 8; t.generateMipmaps = true; o(t); }, undefined, e));
// Oksakortit kuvassa: tyvi, kärki ja puolileveys (uv, y alaspäin)
const KORTIT = [[.483, .775, .49, .40, .175], [.79, .828, .85, .458, .165], [.81, .37, .835, .042, .15]];
export async function paista(osoite) {
  const [vari, peitto, nor] = await Promise.all([lataa(osoite + "vari.jpg"), lataa(osoite + "alpha.png"), lataa(osoite + "nor.jpg")]);
  const R = new THREE.WebGLRenderer({ antialias: false, preserveDrawingBuffer: true, alpha: true, premultipliedAlpha: false }); R.outputColorSpace = THREE.LinearSRGBColorSpace; R.setPixelRatio(1); R.setSize(W * SS, H * SS); R.setClearColor(0, 0);
  const ulos = [document.createElement("canvas"), document.createElement("canvas")]; ulos.forEach(c => { c.width = W * N; c.height = H; });
  for (let n = 0; n < N; n++) {
    const r = arpa(301 + n * 17), v = (a, b) => a + (b - a) * r(), S = new THREE.Scene(), P = [], U = [], X = [], A = [], Z = [], ix = [], V = (x, y, z) => new THREE.Vector3(x, y, z);
    const kortti = (o, d, sivu, pit, ao) => { const k = KORTIT[Math.floor(r() * 3)], up = V().crossVectors(sivu, d).normalize(); if (up.y < 0) up.negate(); const uv = [k[2] - k[0], k[3] - k[1]], l = Math.hypot(...uv), nu = [-uv[1] / l, uv[0] / l], w = k[4], b = P.length / 3, lev = pit * w / l;
      for (let j = 0; j < 4; j++) for (let i = 0; i < 3; i++) { const s = i - 1, t = j / 3, p = o.clone().addScaledVector(d, pit * t).addScaledVector(sivu, lev * s).addScaledVector(up, -pit * (.30 * t * t + .16 * Math.abs(s))); P.push(p.x, p.y, p.z); X.push(up.x, up.y, up.z); U.push(k[0] + uv[0] * t + nu[0] * w * s, 1 - (k[1] + uv[1] * t + nu[1] * w * s)); A.push(ao); Z.push(r()); if (i < 2 && j < 3) { const q = b + j * 3 + i; ix.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); } } };
    const LP = [], LX = [], LA = [], LI = [], ico = new THREE.IcosahedronGeometry(1, 3), ip = ico.attributes.position;
    const paakku = (c, a, b, k, ao) => { const o = LP.length / 3, q = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), k), f = v(0, 9); for (let i = 0; i < ip.count; i++) { const p = V().fromBufferAttribute(ip, i), h = 1 + .22 * Math.sin(p.x * 4 + f) * Math.sin(p.z * 5 + f) + .10 * Math.sin(p.x * 11 + f * 2) * Math.sin(p.z * 9 + p.y * 7); const nn = p.clone(); p.multiplyScalar(h); p.set(p.x * a, p.y * b * (p.y < 0 ? .5 : 1), p.z * a * .62).applyQuaternion(q).add(c); nn.set(nn.x * .8, nn.y * 1.3, nn.z).normalize().applyQuaternion(q); LP.push(p.x, p.y, p.z); LX.push(nn.x, nn.y, nn.z); LA.push(ao); } for (let i = 0; i < ip.count; i++) LI.push(o + i); };
    const leveys = [.215, .19, .235, .175][n], harva = [1, .9, 1.05, .8][n];
    for (let y = .035; y < .985;) {
      const kpl = 4 + Math.floor(r() * 3), L0 = leveys * Math.pow(1 - y, .82) * (y < .12 ? .72 + y * 2.3 : 1) + .003, a0 = v(0, 6.283);
      for (let i = 0; i < kpl; i++) {
        const a = a0 + (i + v(-.3, .3)) / kpl * 6.283, L = L0 * v(.68, 1.12), d = V(Math.cos(a), 0, Math.sin(a)), s = V(-d.z, 0, d.x), al = y + v(-.008, .008), nousu = .55 * y - .05, roik = (.55 - .35 * y) * v(.8, 1.25);
        const kayra = t => V(d.x * L * t, al + L * (nousu * t - roik * t * t + .26 * t * t * t * t), d.z * L * t); const M = Math.max(3, Math.round(L / .0135 * harva));
        for (let j = 0; j < M; j++) { const t = (j + r()) / M, o = kayra(t), tan = kayra(Math.min(1, t + .05)).sub(kayra(Math.max(0, t - .05))).normalize(), ao = Math.min(1, .16 + 1.05 * Math.pow(t, 1.25)) , koko = v(.034, .052) * (.20 + .92 * Math.pow(1 - y, .62));
          for (const m of [-1, 1]) { const dd = tan.clone().multiplyScalar(v(.55, .95)).addScaledVector(s, m * v(.45, .95)); dd.y -= v(.05, .35); kortti(o, dd.normalize(), V().crossVectors(dd, V(0, 1, 0)).normalize(), koko * (1 - .35 * t), ao); }
          if (r() < .55) { const dd = V(tan.x * .35 + v(-.3, .3), -1, tan.z * .35 + v(-.3, .3)).normalize(); kortti(o, dd, V().crossVectors(dd, d).normalize(), koko * .8, ao * .7); } }
        kortti(kayra(.93), kayra(1).sub(kayra(.85)).normalize(), s.clone(), .045 * (.18 + .95 * Math.pow(1 - y, .62)), 1);
        const Q = Math.round(L / .022); for (let j = 0; j < Q; j++) if (r() < .66) { const t = .18 + .82 * (j + r() * .8) / Q, c = kayra(Math.min(t, 1)).addScaledVector(s, v(-.35, .35) * L * .32 * t); c.y += .0035 - Math.abs(v(0, .004)); paakku(c, v(.006, .021) * (.25 + .9 * Math.pow(1 - y, .6)), v(.0026, .0078) * (.4 + .7 * (1 - y)), -a, .55 + .5 * t); }
      }
      y += v(.014, .024) * (1.12 - .45 * y) ;
    }
    for (let i = 0; i < 6; i++) { const a = i * 1.05; kortti(V(0, .962 + i * .004, 0), V(Math.cos(a) * .10, 1, Math.sin(a) * .10).normalize(), V(-Math.sin(a), 0, Math.cos(a)), .020, 1); }
    const G = (p, x, a, i, u, z) => { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new THREE.Float32BufferAttribute(x, 3)); g.setAttribute("ao", new THREE.Float32BufferAttribute(a, 1)); if (u) { g.setAttribute("uv", new THREE.Float32BufferAttribute(u, 2)); g.setAttribute("sat", new THREE.Float32BufferAttribute(z, 1)); } g.setIndex(i); return g; };
    const u = { vari: { value: vari }, peitto: { value: peitto }, nor: { value: nor }, tila: { value: 0 } };
    const vs = d => `attribute float ao; ${d ? "attribute float sat; varying float vZ;" : ""} varying vec3 vN,vP; varying float vA; varying vec2 vU; void main(){ ${d ? "vZ=sat; vU=uv;" : "vU=vec2(0.);"} vA=ao; vN=normal; vP=position; gl_Position=projectionMatrix*viewMatrix*vec4(position,1.); }`;
    const apu = `float h3(vec3 p){ return fract(sin(dot(floor(p),vec3(12.98,78.23,37.7)))*43758.5); } float k3(vec3 p){ vec3 f=fract(p); f=f*f*(3.-2.*f); vec3 i=floor(p); float a=0.; for(int x=0;x<8;x++){ vec3 o=vec3(float(x&1),float((x>>1)&1),float(x>>2)); vec3 w=mix(1.-f,f,o); a+=w.x*w.y*w.z*h3(i+o+.5);} return a; }
      void anna(vec3 c, vec3 n, float ao){ vec3 pp=normalize(vec3(vP.x*3.,.10,vP.z*3.)+1e-4); n=normalize(mix(n,pp,.38)); if(tila<.5) gl_FragColor=vec4(sqrt(c*ao),1.); else gl_FragColor=vec4(n*.5+.5,1.); }`;
    const neula = new THREE.ShaderMaterial({ uniforms: u, side: THREE.DoubleSide, vertexShader: vs(1), fragmentShader: `uniform sampler2D vari,peitto,nor; uniform float tila; varying vec3 vN,vP; varying float vA,vZ; varying vec2 vU; ${apu} void main(){ if(texture2D(peitto,vU).r<.42) discard; vec3 c=texture2D(vari,vU).rgb; c=pow(c,vec3(2.2))*vec3(.62,.80,.72)*(.55+.6*vZ); vec3 n=normalize(vN); vec3 m=texture2D(nor,vU).rgb*2.-1.; n=normalize(n+vec3(m.x,0.,m.y)*.45);
      float q=smoothstep(.50,.74,k3(vP*150.)*.6+k3(vP*420.)*.4+n.y*.16)*smoothstep(.1,.7,vA); c=mix(c,vec3(.80,.85,.90),q*.86); anna(c,n,vA*vA*.8+.2*vA); }` });
    const lumi = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs(0), fragmentShader: `uniform float tila; varying vec3 vN,vP; varying float vA; varying vec2 vU; ${apu} void main(){ vec3 n=normalize(vN); float g=k3(vP*520.),h=k3(vP*230.); if(n.y<.02+.45*(h-.45)) discard; n=normalize(n+(vec3(g,h,k3(vP.zxy*400.))-.5)*.55); anna(vec3(.86,.90,.94)*(.80+.28*g),n,min(1.,vA)*(.62+.38*smoothstep(-.1,.7,n.y))); }` });
    const runko = new THREE.CylinderGeometry(.0015, .0125, 1, 10).translate(0, .5, 0); runko.setAttribute("ao", new THREE.Float32BufferAttribute(new Array(runko.attributes.position.count).fill(.4), 1));
    const puu = new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs(0), fragmentShader: `uniform float tila; varying vec3 vN,vP; varying float vA; varying vec2 vU; ${apu} void main(){ anna(vec3(.10,.075,.06)*(.5+k3(vP*vec3(300.,90.,300.))),normalize(vN),vA); }` });
    for (const m of [new THREE.Mesh(G(P, X, A, ix, U, Z), neula), new THREE.Mesh(G(LP, LX, LA, LI), lumi), new THREE.Mesh(runko, puu)]) { m.frustumCulled = false; S.add(m); }
    const K = new THREE.OrthographicCamera(-.26, .26, 1.03, -.01, .1, 10); K.position.set(0, 0, 4); K.updateMatrixWorld(); // katse hieman ylhäältä ei muuta siluettia
    for (let t = 0; t < 2; t++) { u.tila.value = t; R.render(S, K); const c = ulos[t].getContext("2d"); c.imageSmoothingQuality = "high"; c.drawImage(R.domElement, n * W, 0, W, H); }
  }
  return ulos.map(c => c.toDataURL("image/png"));
}
window.paista = paista;
