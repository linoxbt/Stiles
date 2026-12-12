const { chromium } = require('playwright');
const B='https://stiles-delta.vercel.app', NS='gno.land/r/g163mvadwwuelhs7ygjxzedlkcyyc8le5mv0h2yv';
const V=process.argv[2]||require('path').resolve(__dirname,'..');
const V1=NS+'/tavernpoints/v1', V2=NS+'/tavernpoints/v2';
const L=[['home','/','light'],['home','/','dark'],['realms','/realms','light'],['v1','/r/'+V1,'light'],['v2','/r/'+V2,'light'],['run1','/runs/run-1','dark'],
['fnd1','/findings/fnd-1','light'],['timeline','/r/'+V2+'/-/timeline','light'],['rules','/r/'+V2+'/-/rules','light'],['records','/records','light'],
['verify','/verify?path='+encodeURIComponent(V2),'light'],['verify1','/verify?path='+encodeURIComponent(V1),'light'],['integrate','/r/'+V2+'/-/integrate','dark'],['v1findings','/r/'+V1+'/-/findings','light'],['tests','/r/'+V2+'/-/tests','light']];
(async()=>{const b=await chromium.launch();
for (const [n,u,scheme] of L){
 const ctx=await b.newContext({viewport:{width:1440,height:900},deviceScaleFactor:2,colorScheme:scheme});
 await ctx.addInitScript(s=>{try{localStorage.setItem('theme',s)}catch(e){}}, scheme);
 const p=await ctx.newPage();
 for (let a=0;a<5;a++){ try{ await p.goto(B+u,{waitUntil:'networkidle',timeout:90000}); await p.waitForTimeout(1200);
   const t=await p.textContent('body'); if((/Reading the chain|Stale\./.test(t))&&a<4){await p.waitForTimeout(10000);continue}
   await p.screenshot({path:`${V}/hd/${n}-${scheme}.png`}); await p.screenshot({path:`${V}/hd/${n}-${scheme}-full.png`,fullPage:true});
   console.log('ok',n,scheme,/Stale\./.test(t)?'STALE':''); break;}catch(e){console.log('retry',n,e.message.slice(0,80))} }
 await ctx.close(); }
await b.close();})();
