import numpy as np
from PIL import Image
o=np.zeros((2304,1024,3),'u1')
for k,n in enumerate('AB'):
    f=np.fromfile(n+'.raw','f4').reshape(-1,192,128,3)
    print(n,f[...,0].max(),np.percentile(f[...,0][f[...,0]>.02],[50,90]),'height used',np.where(f[...,0].max((0,2))>.1)[0].min(),'width',np.where(f[...,0].max((0,1))>.15)[0][[0,-1]])
    for i in range(48):
        g=f[i].copy();g[...,0]=np.sqrt(np.clip(g[...,0],0,1));g[...,1]=np.clip(g[...,1],0,1);g[...,2]=np.clip(g[...,2],0,1)
        e=np.ones(128);e[:5]=np.linspace(0,1,5);e[-5:]=np.linspace(1,0,5);v=np.ones(192);v[:8]=np.linspace(0,1,8)
        g[...,0]*=e*v[:,None];g[...,2]*=e*v[:,None]
        y,x=divmod(i,8);o[(k*6+y)*192:(k*6+y+1)*192,x*128:(x+1)*128]=(g*255).astype('u1')
Image.fromarray(o).save('../site/flame.jpg',quality=86,subsampling=0)
s=np.array(Image.open('smoke.ppm'));S=s.shape[0];y,x=np.mgrid[0:S,0:S*4];r=np.hypot((x%S)/S*2-1,y/S*2-1);s[...,1]=(s[...,1]*np.clip((1-r)*6,0,1)).astype('u1')
Image.fromarray(s).save('../site/smoke.png')
