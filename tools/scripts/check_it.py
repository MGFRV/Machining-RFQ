import re,json,sys
from decimal import Decimal
IT=json.load(open('it_table.json'))
steps=[tuple(map(int,k.split('-'))) for k in IT]
P=json.load(open('parsed.json'))
bad=[];fixed=0
for e in P:
    lo=int(e['lo'].replace('—','0')); hi=int(e['hi'])
    row=[s for s in steps if s[0]<=lo and hi<=s[1]][0]
    g=re.sub(r'^[A-Za-z]+','',e['cls'])
    it=Decimal(IT[f'{row[0]}-{row[1]}'][g])
    es,ei=Decimal(e['es']),Decimal(e['ei'])
    if es-ei!=it and (es-ei)*1000==it:
        es*=1000;ei*=1000;fixed+=1
    e['es'],e['ei']=format(es.normalize(),'f'),format(ei.normalize(),'f')
    e['unit_fixed']= es-ei==it
    if es-ei!=it: bad.append((e['table'],e['cls'],lo,hi,e['es'],e['ei'],str(it),e['page']))
print('mm->um fixed',fixed,'bad',len(bad))
for b in bad: print(b)
json.dump(P,open('parsed_um.json','w'))
