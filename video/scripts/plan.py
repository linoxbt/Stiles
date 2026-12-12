import json,re,sys
V=sys.argv[1]; vo=json.load(open(V+'/vo/vo.json'))
GAP=0.85; t=1.3; vs={}
order=['s01','s02','STING','s03','s04','s05','s06','s07','s08','s09','s10','s11']
for k in order:
    if k=='STING': vs['STING']=t-0.35; t=t-0.35+4.6; continue
    if k=='s11': t+=0.5
    vs[k]=round(t,3); t+=vo[k]['dur']+GAP
end=round(vs['s11']+vo['s11']['dur']+4.2,2)
words={k:[[re.sub(r'[^\w-]','',w[0]).lower(),round(vs[k]+w[1],3),round(vs[k]+w[2],3)] for w in vo[k]['words'] if re.sub(r'[^\w-]','',w[0])] for k in vo}
json.dump({'vo':vs,'dur':{k:vo[k]['dur'] for k in vo},'words':words,'end':end},open(V+'/plan.json','w'),indent=0)
open(V+'/motion/plan.js','w').write('window.PLAN='+json.dumps({'vo':vs,'dur':{k:vo[k]['dur'] for k in vo},'words':words,'end':end})+';')
print(vs,end)
