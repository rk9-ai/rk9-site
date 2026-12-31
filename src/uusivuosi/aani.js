// Syntetisoitu ääni. Pamaus kuullaan vasta, kun ääni on ehtinyt järven yli (343 m/s).
export function teeAanet(ctx, ulos) {
  const sr = ctx.sampleRate, koh = ctx.createBuffer(1, sr * 2, sr), k = koh.getChannelData(0);
  let s = 12345; const rnd = () => ((s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) / 0x7fffffff);
  for (let i = 0; i < k.length; i++) k[i] = rnd() * 2 - 1;
  const ir = ctx.createBuffer(2, sr * 3.2, sr);
  for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let y = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; y += ((rnd() * 2 - 1) - y) * (.05 + .5 * Math.exp(-t * 3)); let e = Math.exp(-t * 1.9) * .5; for (const q of [.31, .74, 1.32]) e += .9 * Math.exp(-Math.abs(t - q - c * .02) * 22) * Math.exp(-q); d[i] = y * e; } }
  const kaiku = ctx.createConvolver(); kaiku.buffer = ir; const kg = ctx.createGain(); kg.gain.value = .55; kaiku.connect(kg); kg.connect(ulos);
  const lahde = (t, kesto, f0, f1, tyyppi, g, pan, q = .7) => {
    const n = ctx.createBufferSource(); n.buffer = koh; n.loop = true; const f = ctx.createBiquadFilter(); f.type = tyyppi; f.Q.value = q;
    f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + kesto);
    const a = ctx.createGain(); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .006); a.gain.exponentialRampToValueAtTime(1e-4, t + kesto);
    const p = ctx.createStereoPanner(); p.pan.value = pan; n.connect(f); f.connect(a); a.connect(p); p.connect(ulos); p.connect(kaiku); n.start(t, rnd()); n.stop(t + kesto + .05);
  };
  const savel = (t, kesto, f0, f1, g, pan) => {
    const o = ctx.createOscillator(); o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + kesto);
    const a = ctx.createGain(); a.gain.setValueAtTime(0, t); a.gain.linearRampToValueAtTime(g, t + .008); a.gain.exponentialRampToValueAtTime(1e-4, t + kesto);
    const p = ctx.createStereoPanner(); p.pan.value = pan; o.connect(a); a.connect(p); p.connect(ulos); p.connect(kaiku); o.start(t); o.stop(t + kesto + .05);
  };
  return {
    lahto(t, pan) { savel(t, .28, 95, 42, .22, pan); lahde(t + .05, 1.1, 700, 2600, "bandpass", .035, pan, 3); },
    pamaus(t, pan, koko, ratina) {
      savel(t, .75, 88, 30, .75 * koko, pan); lahde(t, .5, 1500, 120, "lowpass", .7 * koko, pan); lahde(t, .06, 3200, 900, "highpass", .1 * koko, pan);
      if (ratina) for (let i = 0; i < 46; i++) lahde(t + .55 + rnd() * 1.7, .02 + rnd() * .03, 2500 + rnd() * 4000, 1800, "bandpass", .1 * rnd() * koko, pan + (rnd() - .5) * .4, 1.5);
    },
    sihahdus(t) { lahde(t, 1.7, 5200, 900, "bandpass", .3, 0, .6); for (let i = 0; i < 16; i++) savel(t + .15 + rnd() * 1.3, .07, 300 + rnd() * 500, 700 + rnd() * 700, .035, rnd() - .5); },
    kilahdus(t) { for (const [f, g] of [[1870, .05], [2930, .03], [4410, .018]]) savel(t, 1.3, f, f * .998, g, 0); },
  };
}
