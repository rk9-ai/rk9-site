// node kuva.mjs <leveys> <korkeus> <etuliite> <ohjelma> t1,t2,...
import {createRequire} from 'module'; import fs from 'fs'; const {chromium}=createRequire(process.env.HOME+'/.htpc-drive/')('playwright-core');
const [w,h,nimi,ohj,ajat]=process.argv.slice(2);
const b=await chromium.launch({executablePath:'/usr/bin/google-chrome',args:['--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']});
const p=await b.newPage({viewport:{width:+w,height:+h}}); p.on('console',m=>console.log(m.type(),m.text().slice(0,900))); p.on('pageerror',e=>console.log('ERR',e.message.slice(0,900)));
await p.goto('http://localhost:8771/uusivuosi.html?video'); await p.waitForFunction('window.__uv',null,{timeout:25000});
await p.evaluate(o=>eval(o),ohj); let t=0;
for(const a of ajat.split(',').map(Number)){ const s=Date.now(); const u=await p.evaluate(([t,a])=>{const n=Math.round((a-t)*30);for(let i=0;i<n;i++)__uv.askel(1/30,i<n-6);return document.querySelector('canvas').toDataURL('image/png')},[t,a]); t=a; fs.writeFileSync(`${nimi}-${a}.png`,Buffer.from(u.split(',')[1],'base64')); console.log(a,Date.now()-s,'ms'); }
await b.close();
