// LinkedIn-video: node video.mjs <kansio> <osa> <osia>. Kuvat lasketaan kiinteällä askeleella, joten osat voi ajaa rinnakkain.
import { createRequire } from "module"; import fs from "fs"; const { chromium } = createRequire(process.env.HOME + "/.htpc-drive/")("playwright-core");
const [dir, osa, osia] = [process.argv[2], +process.argv[3], +process.argv[4]], FPS = 30, N = 27 * FPS;
const b = await chromium.launch({ executablePath: "/usr/bin/google-chrome", args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader", "--ignore-gpu-blocklist"] });
const p = await b.newPage({ viewport: { width: 540, height: 675 } }); p.on("pageerror", e => console.log("ERR", e.message)); p.setDefaultTimeout(120000);
await p.goto("http://localhost:8772/uusivuosi.html?video&s=2"); await p.waitForFunction("window.__uv");
await p.evaluate(() => { const u = __uv, K = (t, f) => (window.K = window.K || []).push([t, f]);
  K(0, () => u.kirjoita2027(-.25));
  K(4.6, () => { u.laukaise(-42, 98, -185, "paju", "okra", "okra", { s: .9 }); u.laukaise(40, 82, -170, "pioni", "puna", "hopea", { viive: .45, s: .85 }); u.laukaise(2, 122, -190, "kuori", "sini", "hopea", { viive: 1.0, s: .9 }); });
  K(6.9, () => { u.laukaise(-34, 74, -165, "rengas", "hopea", "sini", { s: .75 }); u.laukaise(30, 108, -185, "palmu", "kulta", "hopea", { viive: .5, s: .9 }); });
  K(8.4, () => u.vala(21, "kori")); K(10.6, () => u.laukaise(-30, 92, -180, "paju", "okra", "okra", { s: .8 })); K(13.2, () => u.laukaise(36, 88, -180, "kuori", "vihrea", "kulta", { s: .8 }));
  K(19.0, () => u.laukaise(-26, 112, -185, "pioni", "sini", "hopea", { s: .9, valke: true }));
  K(20.4, () => { u.takaisin(); u.kirjoita2027(.1); }); K(22.6, () => { for (let i = 0; i < 5; i++) u.laukaise((i - 2) * 24, 100 + 14 * Math.cos((i - 2) * .8), -195, i % 2 ? "kuori" : "paju", i % 2 ? (i === 1 ? "puna" : "sini") : "okra", i % 2 ? "hopea" : "okra", { viive: Math.abs(i - 2) * .2, s: .7 }); });
  window.i = 0; window.askel = piirra => { const t = window.i++ / 30; while (window.K.length && window.K[0][0] <= t + 1e-6) window.K.shift()[1](); u.askel(1 / 30, !piirra); };
});
if (osa < 0) { // ääni
  const wav = await p.evaluate(async N => { for (let i = 0; i < N; i++) askel(false); const sr = 48000, c = new OfflineAudioContext(2, sr * N / 30, sr), g = c.createGain(); g.gain.value = .5; const k = c.createDynamicsCompressor(); g.connect(k); k.connect(c.destination); const a = __uv.teeAanet(c, g); for (const [n, t, ...r] of __uv.tapahtumat) if (t < N / 30 - .1) a[n](t, ...r); const b = await c.startRendering(); const o = new Float32Array(b.length * 2); for (let i = 0; i < b.length; i++) { o[2 * i] = b.getChannelData(0)[i]; o[2 * i + 1] = b.getChannelData(1)[i]; } const u = new Uint8Array(o.buffer); let s = ""; for (let i = 0; i < u.length; i += 32768) s += String.fromCharCode(...u.subarray(i, i + 32768)); return btoa(s); }, N);
  fs.writeFileSync(dir + "/aani.f32", Buffer.from(wav, "base64"));
} else { const a = Math.floor(N * osa / osia), z = Math.floor(N * (osa + 1) / osia); await p.evaluate(n => { for (let i = 0; i < n; i++) askel(false); }, a);
  for (let i = a; i < z; i++) { const u = await p.evaluate(() => { askel(true); return document.querySelector("canvas").toDataURL("image/jpeg", .97); }); fs.writeFileSync(`${dir}/k${String(i).padStart(4, "0")}.jpg`, Buffer.from(u.split(",")[1], "base64")); } }
await b.close();
