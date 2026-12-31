// Uudenvuodentina: siemenluvusta syntyy muoto (etäisyyskenttä), josta tehdään verkko ja 3D-tekstuuri.
export const G = 80;            // ruudukon sivu
export const LAATIKKO = 1.3;    // puolikas sivu
export function arpa(s) {       // mulberry32
  let a = s >>> 0;
  return () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
export const ENNUSTEET = {
  laiva: ["Tinasta tuli laiva", "Perinteen mukaan se tietää matkoja."],
  avain: ["Tinasta tuli avain", "Perinteen mukaan työssä aukeaa uusi ovi."],
  kori: ["Tinasta tuli kori", "Perinteen mukaan tulossa on hyvä sienivuosi."],
  hevonen: ["Tinasta tuli hevonen", "Perinteen mukaan se tietää uutta autoa."],
  kupla: ["Tinasta tuli kuplainen", "Perinteen mukaan se tietää rahaa."],
};
export const LAJIT = Object.keys(ENNUSTEET);

export function muoto(siemen, pakko) {
  const r = arpa(siemen * 7919 + 13), v = (a, b) => a + (b - a) * r();
  const laji = pakko || LAJIT[Math.floor(r() * LAJIT.length)];
  const P = [];                 // kapselit: ax ay az bx by bz ra rb
  const K = (a, b, ra, rb = ra) => P.push([...a, b[0] - a[0], b[1] - a[1], b[2] - a[2], ra, rb]);
  let sulo = 0.09;
  const kaari = (n, f, ra) => { let e = f(0); for (let i = 1; i <= n; i++) { const q = f(i / n); K(e, q, ra * v(.8, 1.25), ra * v(.8, 1.25)); e = q; } };
  if (laji === "laiva") {
    for (let i = 0; i < 9; i++) { const u = i / 8 * 2 - 1, w = .26 * Math.sqrt(1 - u * u * .92); const y = -.42 + u * u * .3; K([u * .92, y, -w], [u * .92, y, w], .1 * v(.8, 1.2)); if (i) { const p = (i - 1) / 8 * 2 - 1; K([p * .92, -.55 + p * p * .42, 0], [u * .92, -.55 + u * u * .42, 0], .1); } }
    const m = v(-.1, .12); K([m, -.45, 0], [m + .05, .92, v(-.06, .06)], .055, .03);
    const l = v(.42, .58); for (let i = 0; i < 6; i++) { const u = i / 6; K([m + .03, -.12 + u * .92, 0], [m + l * (1 - u) + .04, -.16 + u * .85, .16 * Math.sin(u * 3)], .045, .035); }
  } else if (laji === "avain") {
    const R = v(.3, .37); kaari(12, u => [Math.cos(u * 6.283) * R - .55, Math.sin(u * 6.283) * R * v(.93, 1.07) + .12, .05 * Math.sin(u * 9)], .1);
    kaari(5, u => [-.25 + u * 1.2, .1 - u * v(.02, .12), .03 * Math.sin(u * 8)], .09);
    const n = 2 + Math.floor(r() * 2); for (let i = 0; i < n; i++) { const x = .9 - i * .2; K([x, .02, 0], [x + v(-.03, .03), -v(.28, .42), v(-.04, .04)], .08, .06); }
  } else if (laji === "kori") {
    for (let k = 0; k < 4; k++) { const y = -.72 + k * .17, R = .36 + k * .075; kaari(12, u => [Math.cos(u * 6.283) * R, y + v(-.02, .02), Math.sin(u * 6.283) * R], .072); }
    for (let i = 0; i < 4; i++) K([v(-.2, .2), -.76, v(-.2, .2)], [v(-.25, .25), -.76, v(-.25, .25)], .12);
    kaari(10, u => [-Math.cos(u * 3.1416) * .57, -.2 + Math.sin(u * 3.1416) * v(.86, .95), .04 * Math.sin(u * 5)], .06);
    for (let i = 0; i < 3; i++) { const x = v(-.28, .28), z = v(-.2, .2); K([x, -.4, z], [x, -.08, z], .07); K([x - .06, -.03, z], [x + .06, -.03, z], .13); }
  } else if (laji === "hevonen") {
    K([-.42, .02, 0], [.36, .06, 0], .22, .2); K([.4, .1, 0], [.62, .6, 0], .15, .1); K([.62, .62, 0], [.92, .42, 0], .105, .07);
    K([.6, .68, .04], [.6, .84, .05], .04, .02); K([.44, .3, 0], [.5, .72, 0], .08, .06);
    for (const [x, z] of [[-.5, .12], [-.42, -.12], [.34, .12], [.44, -.12]]) { const a = v(-.16, .16); K([x, -.05, z], [x + a, -.45, z], .095, .06); K([x + a, -.45, z], [x + a * .3 - .04, -.88, z], .055, .05); }
    kaari(4, u => [-.6 - u * .32, .14 - u * u * .62, .05 * Math.sin(u * 5)], .07);
  } else {
    sulo = .05; const n = 24; for (let i = 0; i < n; i++) { const y = 1 - 2 * (i + .5) / n, q = Math.sqrt(1 - y * y), a = i * 2.39996 + v(-.3, .3), R = v(.36, .6); const c = [Math.cos(a) * q * R * 1.15, y * R * .95, Math.sin(a) * q * R]; K(c, c, v(.13, .27)); }
    K([0, 0, 0], [.05, 0, 0], .4);
  }
  // Roiskeet: ohuet kielekkeet ja pisarat, joita syntyy, kun sula tina osuu veteen.
  const ohut = laji === "kupla" ? 4 : 7;
  for (let i = 0; i < ohut; i++) {
    const o = P[Math.floor(r() * P.length)], a = v(0, 6.283), y = v(-.9, .35), q = Math.sqrt(1 - y * y), L = v(.12, .3);
    const s = [o[0], o[1], o[2]], e = [s[0] + Math.cos(a) * q * (L + o[6]), s[1] + y * (L + o[6]), s[2] + Math.sin(a) * q * (L + o[6])].map(x => Math.max(-1.08, Math.min(1.08, x)));
    K(s, e, .05, .018); K(e, e, v(.03, .05));
  }
  const f1 = v(0, 9), f2 = v(0, 9), f3 = v(0, 9);
  const f = (x, y, z) => {
    // Vääristys rikkoo muodon symmetrian, ja rypyt tekevät pinnasta valetun.
    const X = x + .05 * Math.sin(y * 5.1 + f1) + .025 * Math.sin(z * 11 + f2), Y = y + .05 * Math.sin(z * 4.7 + f2) + .025 * Math.sin(x * 12 + f3), Z = z + .05 * Math.sin(x * 5.3 + f3);
    let d = 9;
    for (let i = 0; i < P.length; i++) {
      const p = P[i], ax = X - p[0], ay = Y - p[1], az = Z - p[2], l = p[3] * p[3] + p[4] * p[4] + p[5] * p[5];
      let h = l > 1e-9 ? (ax * p[3] + ay * p[4] + az * p[5]) / l : 0; h = h < 0 ? 0 : h > 1 ? 1 : h;
      const dx = ax - p[3] * h, dy = ay - p[4] * h, dz = az - p[5] * h, e = Math.sqrt(dx * dx + dy * dy + dz * dz) - (p[6] + (p[7] - p[6]) * h);
      const w = sulo - Math.abs(d - e); d = (d < e ? d : e) - (w > 0 ? w * w * .25 / sulo : 0);
    }
    if (d < .16) {
      const s = Math.sin(X * 17 + f1 + 2 * Math.sin(Y * 9)) * Math.sin(Y * 19 + f2 + 2 * Math.sin(Z * 8)) * Math.sin(Z * 18 + f3 + 2 * Math.sin(X * 7));
      d += .013 * s - .006 * Math.abs(Math.sin(X * 31 + Y * 23 + f2) * Math.sin(Z * 29 - Y * 13 + f1));
    }
    return d;
  };
  return { laji, f };
}

// Laskee kentän paloina, jotta selain ei pysähdy. Generaattori antaa valmiusasteen 0–1.
export function* laske(siemen, pakko) {
  const { laji, f } = muoto(siemen, pakko), D = new Float32Array(G * G * G), h = 2 * LAATIKKO / (G - 1);
  for (let k = 0, i = 0; k < G; k++) {
    for (let j = 0; j < G; j++) for (let l = 0; l < G; l++) D[i++] = f(l * h - LAATIKKO, j * h - LAATIKKO, k * h - LAATIKKO);
    yield k / G;
  }
  // Surface nets.
  const pos = [], ind = [], id = new Int32Array(G * G * G).fill(-1), GG = G * G;
  for (let z = 0; z < G - 1; z++) for (let y = 0; y < G - 1; y++) for (let x = 0; x < G - 1; x++) {
    const o = x + y * G + z * GG; let n = 0, sx = 0, sy = 0, sz = 0, m = 0;
    for (let c = 0; c < 8; c++) if (D[o + (c & 1) + ((c >> 1) & 1) * G + (c >> 2) * GG] < 0) m |= 1 << c;
    if (m === 0 || m === 255) continue;
    for (let a = 0; a < 8; a++) for (let ax = 1; ax < 8; ax <<= 1) {
      if (a & ax) continue; const b = a | ax; if (((m >> a) & 1) === ((m >> b) & 1)) continue;
      const da = D[o + (a & 1) + ((a >> 1) & 1) * G + (a >> 2) * GG], db = D[o + (b & 1) + ((b >> 1) & 1) * G + (b >> 2) * GG], u = da / (da - db);
      sx += (a & 1) + (ax === 1 ? u : 0); sy += ((a >> 1) & 1) + (ax === 2 ? u : 0); sz += (a >> 2) + (ax === 4 ? u : 0); n++;
    }
    id[o] = pos.length / 3; pos.push((x + sx / n) * h - LAATIKKO, (y + sy / n) * h - LAATIKKO, (z + sz / n) * h - LAATIKKO);
    const nelio = (d, a, b) => { const p = id[o], q = id[o - a], r = id[o - a - b], s = id[o - b]; if (q < 0 || r < 0 || s < 0) return; if (d) ind.push(p, q, r, p, r, s); else ind.push(p, r, q, p, s, r); };
    const s0 = m & 1;
    if (y && z && s0 !== ((m >> 1) & 1)) nelio(!s0, G, GG);
    if (x && z && s0 !== ((m >> 2) & 1)) nelio(!s0, GG, 1);
    if (x && y && s0 !== ((m >> 4) & 1)) nelio(!s0, 1, G);
  }
  yield .97;
  const P = new Float32Array(pos), N = new Float32Array(pos.length), e = .012;
  for (let i = 0; i < P.length; i += 3) {
    const x = P[i], y = P[i + 1], z = P[i + 2], a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1;
    N[i] = a / l; N[i + 1] = b / l; N[i + 2] = c / l;
    if (i % 9000 === 0) yield .97;
  }
  const T = new Uint8Array(D.length); for (let i = 0; i < T.length; i++) T[i] = Math.max(0, Math.min(255, (D[i] / .5 * .5 + .5) * 255));
  return { laji, pos: P, nor: N, ind: new Uint32Array(ind), sdf: T };
}
