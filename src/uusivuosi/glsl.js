// Yhteinen GLSL: valot, sironta ja kohina.
export const N_PURSKE = 18;   // yhtaikaisten rakettien enimmäismäärä
export const N_VALO = 4;      // kirkkaimmat purskeet, jotka valaisevat maiseman
export const N_LYHTY = 6;     // jäälyhdyt

export const YHTEINEN = /* glsl */`
precision highp float;
#define PI 3.14159265
uniform float uT;
uniform vec3 uVp[${N_VALO}];
uniform vec3 uVc[${N_VALO}];
uniform vec3 uLy[${N_LYHTY}];
uniform float uLk[${N_LYHTY}];
uniform sampler2D uKohina;
const vec3 LAMMIN = vec3(1.0, .47, .15);

vec3 taivas(vec3 d){
  float h = max(d.y, 0.);
  vec3 c = mix(vec3(.0085,.0200,.0310), vec3(.0014,.0042,.0105), smoothstep(0., .42, h));
  c += vec3(.018,.015,.012) * exp(-h*15.) * (.45 + .55*smoothstep(-.7,.5,d.x));
  return c;
}
// Hajavalo purskeista ja lyhdyistä pintaan p, normaali n.
vec3 purskevalo(vec3 p, vec3 n, float kietoutuma){
  vec3 s = vec3(0.);
  for(int i=0;i<${N_VALO};i++){
    vec3 l = uVp[i]-p; float d2 = dot(l,l);
    s += uVc[i] * max((dot(n, l*inversesqrt(d2))+kietoutuma)/(1.+kietoutuma), 0.) / (1.+d2/9000.);
  }
  return s;
}
vec3 lyhtyvalo(vec3 p, vec3 n, float kietoutuma){
  float s = 0.;
  for(int i=0;i<${N_LYHTY};i++){
    vec3 l = uLy[i]+vec3(0.,.22,0.)-p; float d2 = dot(l,l);
    s += uLk[i] * max((dot(n, l*inversesqrt(d2+1e-4))+kietoutuma)/(1.+kietoutuma), 0.) / (.05+d2*1.6);
  }
  return LAMMIN*s;
}
// Volumetrinen sironta: pistevalon integraali säteen matkalta suljetussa muodossa.
float sironta1(vec3 ro, vec3 rd, vec3 l, float d, float e){
  vec3 q = ro-l; float b = dot(rd,q); float c = dot(q,q);
  float h = inversesqrt(max(c-b*b,0.)+e);
  return h*(atan((d+b)*h)-atan(b*h));
}
vec3 sironta(vec3 ro, vec3 rd, float d){
  vec3 s = vec3(0.);
  for(int i=0;i<${N_VALO};i++) s += uVc[i]*sironta1(ro,rd,uVp[i],d,90.)*.13;
  float w = 0.;
  for(int i=0;i<${N_LYHTY};i++) w += uLk[i]*sironta1(ro,rd,uLy[i]+vec3(0.,.25,0.),d,.05);
  return s + LAMMIN*w*.0022;
}
vec3 usva(vec3 c, vec3 ro, vec3 p){
  vec3 v = p-ro; float d = length(v); vec3 rd = v/d;
  float f = 1.-exp(-d*.0021);
  return mix(c, taivas(vec3(rd.x, abs(rd.y)*.4, rd.z)), f) + sironta(ro,rd,d);
}
`;

// Tähtien rata: sama kaava tähdille ja kipinöille. Tila lasketaan ajasta, joten prosessorilla ei ole hiukkasia.
export const RATA = /* glsl */`
uniform vec4 uBo[${N_PURSKE}];  // räjähdyspiste, ikä laukaisusta
uniform vec4 uBs[${N_PURSKE}];  // lähtöpiste, nousuaika
uniform vec4 uBa[${N_PURSKE}];  // säde, vastus, elinaika, painovoima
uniform vec4 uBb[${N_PURSKE}];  // hännän pituus s, leveys, tyyppi, välke
uniform vec3 uBc[${N_PURSKE}];
uniform vec3 uBd[${N_PURSKE}];
uniform vec2 uRuutu;
uniform float uSkaala;
mat3 kierto(float a, float b){ float c=cos(a),s=sin(a),e=cos(b),f=sin(b);
  return mat3(c,0.,-s, 0.,1.,0., s,0.,c)*mat3(1.,0.,0., 0.,e,f, 0.,-f,e); }
vec4 lahto(vec3 d, vec4 r, float tyyppi, float siemen){
  float m = .9+.12*r.y;
  if(tyyppi>.5 && tyyppi<1.5){            // rengas ja ydin
    float a = r.x*6.28318;
    if(r.z<.62){ d = kierto(siemen, .5+siemen)*vec3(cos(a),sin(a)*.0+(r.w-.5)*.06,sin(a)); m = 1.12+.03*r.y; }
    else m = .46+.06*r.y;
  } else if(tyyppi>1.5 && tyyppi<2.5){    // paju
    m = .55+.5*sqrt(r.y); d = normalize(d+vec3(0.,.22,0.));
  } else if(tyyppi>2.5 && tyyppi<3.5){    // palmu
    float i = floor(r.x*13.); float a = i*2.39996+siemen; float y = .15+.8*fract(i*.618+.2);
    float q = sqrt(1.-y*y); d = normalize(vec3(cos(a)*q,y,sin(a)*q)+ (d*.045)); m = .8+.25*fract(i*.37)+.03*r.y;
  } else if(tyyppi>3.5 && tyyppi<4.5){    // kaksoiskuori
    m = r.z<.4 ? .5+.05*r.y : 1.+.06*r.y;
  }
  return vec4(d,m);
}
vec3 rata(int b, vec4 dm, float t){
  float k = uBa[b].y; float e = (1.-exp(-k*t));
  vec3 p = uBo[b].xyz + dm.xyz*dm.w*uBa[b].x*e;
  p.y -= uBa[b].w/k*(t-e/k);
  p.x += 1.1*t;
  return p;
}
vec3 nousu(int b, float u){
  float e = 1.-(1.-u)*(1.-u);
  vec3 p = mix(uBs[b].xyz, uBo[b].xyz, e);
  p.x += sin(u*7.+uBo[b].x)*.7*(1.-u);
  return p;
}
`;
