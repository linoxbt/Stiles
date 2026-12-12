import json,sys,soundfile as sf,numpy as np
from kokoro import KPipeline
S=sys.argv[1]; p=KPipeline(lang_code='a')
out={}
for k,t in json.load(open(S+'/script.json')):
    parts=[];words=[];off=0.0
    for r in p(t,voice='af_heart',speed=0.98):
        a=np.asarray(r.audio); parts.append(a)
        for tk in (r.tokens or []):
            if tk.start_ts is not None: words.append([tk.text,round(off+tk.start_ts,3),round(off+(tk.end_ts or tk.start_ts),3)])
        off+=len(a)/24000
    a=np.concatenate(parts); sf.write(f'{S}/vo/{k}.wav',a,24000)
    out[k]={'dur':round(len(a)/24000,3),'words':words}; print(k,out[k]['dur'],len(words),flush=True)
json.dump(out,open(S+'/vo/vo.json','w'))
