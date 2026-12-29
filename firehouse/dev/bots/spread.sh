#!/bin/bash
cd "$(dirname "$0")"
# same campaign, several stations and several sittings, side by side
rm -f /tmp/sp*; printf '%s\n' "mixed 1" "crews 2" "trucks 3" "random 5" "random 7"| xargs -P2 -d '\n' -I{} sh -c 'set -- $1; PACE=${PACE:-5} SLOP=${SLOP:-.2} SEED=$2 node campaign.js $1 > /tmp/sp$2' _ {}
python3 - <<'P'
import re,glob
F=sorted(glob.glob('/tmp/sp*'));R=[open(f).read().split('\n') for f in F]
for i in range(25):
    o=[];nm=''
    st=0;pay=0
    for r in R:
        l=r[i];nm=l[:17];m=re.search(r'homes (\S+) out\s+(\d+) (\d)(\d)(\d) (LOST)?\s*tries (\d) pay\s+(-?\d+).*trap (\d+)',l);h,t,a,b,c,L,tr,p,k=m.groups();st+=int(a)+int(b)+int(c);pay+=int(p);o.append(f"{h} {t:>3} {a}{b}{c}{'!' if L or tr!='1' else ' '}{'t' if k!='0' else ' '}")
    print(nm,' | '.join(o),'| %.1f stars, pay %d'%(st/len(R),pay/len(R)))
for r in R:print([l for l in r if l.startswith('==')][0])
P
