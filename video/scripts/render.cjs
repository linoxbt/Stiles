const { chromium } = require('playwright');
const [V,from,to,fps]=[process.argv[2],+process.argv[3],+process.argv[4],+process.argv[5]];
(async()=>{const b=await chromium.launch({args:['--allow-file-access-from-files']});
const p=await b.newPage({viewport:{width:1920,height:1080}});
p.on('pageerror',e=>console.log('PAGEERR',e.message));
await p.goto('file://'+V+'/motion/index.html'); await p.evaluate(()=>window.READY);
const t0=Date.now();
for(let f=from;f<to;f++){ await p.evaluate(t=>window.seek(t),f/fps); await p.screenshot({path:`${V}/frames/f${String(f).padStart(5,'0')}.jpg`,type:'jpeg',quality:94}); }
console.log('done',from,to,((Date.now()-t0)/(to-from)).toFixed(0),'ms/frame');
await b.close();})();
