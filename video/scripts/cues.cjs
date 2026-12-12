const { chromium } = require('playwright');const fs=require('fs');const V=process.argv[2];
(async()=>{const b=await chromium.launch({args:['--allow-file-access-from-files']});const p=await b.newPage();
await p.goto('file://'+V+'/motion/index.html'); await p.evaluate(()=>window.READY);
fs.writeFileSync(V+'/cues.json',JSON.stringify(await p.evaluate(()=>({cues:window.CUES,music:window.MUSIC}))));await b.close();})();
