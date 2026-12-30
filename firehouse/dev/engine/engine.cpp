// Firehouse physics. Metres, kilograms, seconds. The town behaves like a scale model, so gravity is stronger (G) and falls are faster.
//  - Fire: see fire.inc: a heat balance for every patch of ground, tree and piece of house.
//  - Water: shallow-water equations on a staggered grid (Stelling & Duinmeijer 2003) for run-off, single flying drops for hoses and drops.
//  - Solids: Box3D rigid bodies; buildings are wall, roof and floor pieces held by elastic joints that break past their strength, which fire eats away.
#include "box3d/box3d.h"
#include <math.h>
#include <stdlib.h>
#include <string.h>
#include <vector>
#include <algorithm>
#define X extern "C" __attribute__((visibility("default")))
struct V3{float x,y,z;};
static inline V3 operator+(V3 a,V3 b){return{a.x+b.x,a.y+b.y,a.z+b.z};}
static inline V3 operator-(V3 a,V3 b){return{a.x-b.x,a.y-b.y,a.z-b.z};}
static inline V3 operator*(float s,V3 a){return{s*a.x,s*a.y,s*a.z};}
static inline float dot(V3 a,V3 b){return a.x*b.x+a.y*b.y+a.z*b.z;}
static inline V3 crs(V3 a,V3 b){return{a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
static inline float len(V3 a){return sqrtf(dot(a,a));}
static inline V3 nrm(V3 a){float l=len(a);return l>1e-9f?(1/l)*a:V3{0,1,0};}
static inline b3Vec3 B_(V3 a){return{a.x,a.y,a.z};}
static inline V3 W_(b3Vec3 a){return{a.x,a.y,a.z};}
struct Q4{float x,y,z,w;};
static inline V3 rot(Q4 q,V3 v){V3 u={q.x,q.y,q.z};V3 t=2*crs(u,v);return v+q.w*t+crs(u,t);}
static inline V3 irot(Q4 q,V3 v){return rot({-q.x,-q.y,-q.z,q.w},v);}
static inline float cl(float x,float a,float b){return x<a?a:x>b?b:x;}
static uint32_t rs=1;static float rnd(){rs^=rs<<13;rs^=rs>>17;rs^=rs<<5;return(rs>>8)*(1.f/16777216.f);}
static float G=24.f;static const float RHO=1000.f;

// ------------------------------------------------------------ water grid: cell centres hold depth h, faces hold speed
static const int NX=180,NZ=288,NC=NX*NZ;static const float DX=1/3.f,IDX=3.f,WX=60,WZ=96;
static float bed[NC],bed0[NC],dug[NC],top_[NC],b_[NC],h[NC],ze[NC],u[NC],w[NC],qu[NC],qw[NC],un[NC],wn[NC],foam[NC],fo2[NC],hitv[NC];
// u[c]: speed through the face between c-1 and c (x). w[c]: through the face between c-NX and c (z).
static int16_t own[NC];static uint8_t wetRow[NZ+1];static int z0w=0,z1w=0;static float maxS=0;
static float visc=0;static bool openEnd=true;static float trail[NC],trailNow[NC]; // where the last flood went
static inline int C(int i,int k){return k*NX+i;}
static float bilin(const float*f,float x,float z){float a=cl(x*IDX-.5f,0,NX-1.001f),b=cl(z*IDX-.5f,0,NZ-1.001f);int i=(int)a,k=(int)b;a-=i;b-=k;const float*p=f+C(i,k);return(p[0]*(1-a)+p[1]*a)*(1-b)+(p[NX]*(1-a)+p[NX+1]*a)*b;}
static void waterSub(float dt){
  const float gd=G*dt*IDX,EPS=1e-3f;int z0=NZ,z1=-1;for(int k=0;k<NZ;k++){float m=0;const float*r=h+k*NX;for(int i=0;i<NX;i++)m+=r[i];if(m>1e-4f){if(k<z0)z0=k;z1=k;}}
  if(z1<0){z0w=z1w=0;return;}z0=std::max(z0-2,0);z1=std::min(z1+2,NZ-1);z0w=z0;z1w=z1;
  for(int c=C(0,z0);c<C(0,z1+1);c++)ze[c]=b_[c]+h[c];
  // flow through each face: the depth upstream above the higher of the two beds
  auto flux=[&](){for(int k=z0;k<=z1;k++)for(int i=0;i<NX;i++){int c=C(i,k);
      if(i){float bm=std::max(b_[c],b_[c-1]);float hh=u[c]>0?ze[c-1]:u[c]<0?ze[c]:std::max(ze[c],ze[c-1]);qu[c]=u[c]*std::max(0.f,hh-bm);}else qu[c]=0;
      if(k){float bm=std::max(b_[c],b_[c-NX]);float hh=w[c]>0?ze[c-NX]:w[c]<0?ze[c]:std::max(ze[c],ze[c-NX]);qw[c]=w[c]*std::max(0.f,hh-bm);}else qw[c]=0;}};
  flux();float ms=0;
  for(int k=z0;k<=z1;k++)for(int i=0;i<NX;i++){int c=C(i,k);
    if(i){int l=c-1;float bm=std::max(b_[c],b_[l]),zl=std::max(ze[l],bm),zr=std::max(ze[c],bm),hf=std::max(zl,zr)-bm;
      if(hf<EPS)un[c]=0;else{float U=u[c],hb=.5f*(h[c]+h[l]);float ad=0;
        if(hb>.01f){float qr=.5f*(qu[c]+(i<NX-1?qu[c+1]:0)),ql=.5f*(qu[c]+qu[l]);float ur=qr>0?U:(i<NX-1?u[c+1]:U),ul=ql>0?u[l]:U;ad=qr*(ur-U)-ql*(ul-U);
          float qt=k<NZ-1?.5f*(qw[c+NX]+qw[l+NX]):0,qb=k?.5f*(qw[c]+qw[l]):0;if(k<NZ-1)ad+=qt*((qt>0?U:u[c+NX])-U);if(k)ad-=qb*((qb>0?u[c-NX]:U)-U);ad/=hb;}
        float W=k<NZ-1?.25f*(w[c]+w[l]+w[c+NX]+w[l+NX]):.5f*(w[c]+w[l]);float v=U-dt*IDX*ad-gd*(zr-zl);float sp=sqrtf(v*v+W*W);if(visc>0){float t=1-foam[c];v/=1+dt*visc*(1+9*t*t)/(hf*hf*.55f+.05f);}else v/=1+dt*G*2.2e-4f*sp/(hf*cbrtf(hf)+.004f);
        float lim=26;v=cl(v,-lim,lim);un[c]=v;sp=fabsf(v)+sqrtf(G*hf);if(sp>ms)ms=sp;}}
    if(k){int l=c-NX;float bm=std::max(b_[c],b_[l]),zl=std::max(ze[l],bm),zr=std::max(ze[c],bm),hf=std::max(zl,zr)-bm;
      if(hf<EPS)wn[c]=0;else{float U=w[c],hb=.5f*(h[c]+h[l]);float ad=0;
        if(hb>.01f){float qr=.5f*(qw[c]+(k<NZ-1?qw[c+NX]:0)),ql=.5f*(qw[c]+qw[l]);float ur=qr>0?U:(k<NZ-1?w[c+NX]:U),ul=ql>0?w[l]:U;ad=qr*(ur-U)-ql*(ul-U);
          float qt=i<NX-1?.5f*(qu[c+1]+qu[l+1]):0,qb=i?.5f*(qu[c]+qu[l]):0;if(i<NX-1)ad+=qt*((qt>0?U:w[c+1])-U);if(i)ad-=qb*((qb>0?w[c-1]:U)-U);ad/=hb;}
        float W=i<NX-1?.25f*(u[c]+u[l]+u[c+1]+u[l+1]):.5f*(u[c]+u[l]);float v=U-dt*IDX*ad-gd*(zr-zl);float sp=sqrtf(v*v+W*W);if(visc>0){float t=1-foam[c];v/=1+dt*visc*(1+9*t*t)/(hf*hf*.55f+.05f);}else v/=1+dt*G*2.2e-4f*sp/(hf*cbrtf(hf)+.004f);
        float lim=26;v=cl(v,-lim,lim);wn[c]=v;sp=fabsf(v)+sqrtf(G*hf);if(sp>ms)ms=sp;}}}
  for(int k=z0;k<=z1;k++){memcpy(u+k*NX,un+k*NX,NX*4);memcpy(w+k*NX,wn+k*NX,NX*4);}maxS=ms;flux();
  // never let more water leave a cell than it holds
  const float dd=dt*IDX;for(int k=z0;k<=z1;k++)for(int i=0;i<NX;i++){int c=C(i,k);float o=std::max(0.f,-qu[c])+std::max(0.f,-qw[c])+(i<NX-1?std::max(0.f,qu[c+1]):0)+(k<NZ-1?std::max(0.f,qw[c+NX]):0);un[c]=o*dd>h[c]?h[c]/(o*dd):1;}
  for(int k=z0;k<=z1;k++)for(int i=0;i<NX;i++){int c=C(i,k);if(i)qu[c]*=qu[c]>0?un[c-1]:un[c];if(k)qw[c]*=qw[c]>0?un[c-NX]:un[c];}
  for(int k=z0;k<=z1;k++)for(int i=0;i<NX;i++){int c=C(i,k);float d=qu[c]-(i<NX-1?qu[c+1]:0)+qw[c]-(k<NZ-1?qw[c+NX]:0);h[c]=std::max(0.f,h[c]+dd*d);if(h[c]<1e-5f)h[c]=0;}
  if(openEnd)for(int i=0;i<NX;i++){for(int k=NZ-3;k<NZ;k++){int c=C(i,k);h[c]*=1-cl(dt*9,0,1);}}}

// ------------------------------------------------------------ solids
enum{WOOD,BRICK,PLASTER,ROOF,CONC,NMAT};
struct Mat{float rho,E,ft,fs;};static const Mat MT[NMAT]={{480,8e8f,1.7e6f,1.0e6f},{1700,4e9f,1.25e6f,.95e6f},{1300,3e9f,1.2e6f,.9e6f},{330,8e8f,1.3e6f,.9e6f},{2200,8e9f,3e6f,3e6f}};
static float strength=1,wallK=.29f,soft_=1;
struct Piece{int n;V3 p[12];V3 c;V3 N;float th,A,m,I[9];int mat,bl,cl,part;V3 ext;float hu;V3 F,T,Fw,Tw;double x[6];float vis[6];b3ShapeId sh;float wet;int kind;};
struct Bond{int a,b;V3 c,n,e,t;float L,th,k[6],ft,fs,ut;bool on,weak;float ut0;};
struct Cluster{b3BodyId id;bool alive,fixed,dirty,awake;std::vector<int>p;float m;V3 com;float I[9],Ii[9];V3 pos,wc,v,om;Q4 q;int bl;};
struct Building{int type;float x,z,w,d,yaw,y,H;float mass;int p0,p1;float gone;bool dirty;int i0,i1,k0,k1;};
static std::vector<Piece>P;static std::vector<Bond>B;static std::vector<Cluster>K;static std::vector<Building>H;static std::vector<std::vector<int>>adj;
static b3WorldId world={0};static b3BodyId land;static b3HeightFieldData*hf=nullptr;static b3ShapeId landShape;static bool landMade=false;static float gap_=4.6f;
static int cur=-1;static bool live=false;
// a flat piece: polygon (counter-clockwise seen from N) with thickness
static int prism(const V3*v,int n,V3 N,float th,int mat,int part){Piece p;memset(&p,0,sizeof p);p.n=n;p.N=N;p.th=th;p.mat=mat;p.bl=cur;p.part=part;p.cl=-1;V3 c={0,0,0};float A=0;for(int i=1;i+1<n;i++){V3 a=v[i]-v[0],b=v[i+1]-v[0];float k=.5f*dot(crs(a,b),N);A+=k;c=c+(k/3)*(a+b);}if(fabsf(A)<.02f)return-1;c=v[0]+(1/A)*c;A=fabsf(A);
  p.c=c;p.A=A;for(int i=0;i<n;i++)p.p[i]=v[i]-c;p.m=A*th*MT[mat].rho;V3 U=nrm(p.p[0]-dot(p.p[0],N)*N),W=crs(N,U);float su=0,sw=0,q=0;for(int i=0;i<n;i++){float a=dot(p.p[i],U),b=dot(p.p[i],W);su+=a*a;sw+=b*b;q=fmaxf(q,len(p.p[i]));}su/=n*2.4f;sw/=n*2.4f;p.hu=q;float t2=th*th/12;
  float iu=p.m*(sw+t2),iw=p.m*(su+t2),in=p.m*(su+sw);const V3 ax[3]={U,W,N};const float iv[3]={iu,iw,in};for(int r=0;r<3;r++){const float a[3]={ax[r].x,ax[r].y,ax[r].z};for(int i=0;i<3;i++)for(int j=0;j<3;j++)p.I[i*3+j]+=iv[r]*a[i]*a[j];}
  V3 e={0,0,0};for(int i=0;i<n;i++)for(int s=-1;s<2;s+=2){V3 a=p.p[i]+(s*th*.5f)*N;e.x=fmaxf(e.x,fabsf(a.x));e.y=fmaxf(e.y,fabsf(a.y));e.z=fmaxf(e.z,fabsf(a.z));}p.ext=e;P.push_back(p);return P.size()-1;}
// a wall, slab or roof slope cracked along a jittered grid; clipFn lets gables be cut to shape
static void panel(V3 o,V3 U,V3 V,float lu,float lv,int nu,int nv,float th,int mat,int part,float jit=.26f){V3 N=crs(U,V);std::vector<V3>g((nu+1)*(nv+1));for(int j=0;j<=nv;j++)for(int i=0;i<=nu;i++){float a=(float)i/nu,b=(float)j/nv;if(i&&i<nu)a+=(rnd()-.5f)*jit*2/nu*.8f;if(j&&j<nv)b+=(rnd()-.5f)*jit*2/nv*.8f;g[j*(nu+1)+i]=o+(a*lu)*U+(b*lv)*V;}
  for(int j=0;j<nv;j++)for(int i=0;i<nu;i++){V3 q[4]={g[j*(nu+1)+i],g[j*(nu+1)+i+1],g[(j+1)*(nu+1)+i+1],g[(j+1)*(nu+1)+i]};prism(q,4,N,th,mat,part);}}
static void gable(V3 o,V3 U,float l,float hh,float th,int mat,int part){V3 V={0,1,0},N=crs(U,V);float m=.5f+(rnd()-.5f)*.1f;V3 a=o,b=o+(l*m)*U,c=o+l*U,t=o+(.5f*l)*U+hh*V;V3 A[3]={a,b,t},D[3]={b,c,t};prism(A,3,N,th,mat,part);prism(D,3,N,th,mat,part);}
static void bond(int a,int b,V3 c,V3 n,V3 e,float L){Bond k;memset(&k,0,sizeof k);const Piece&p=P[a];k.a=a;k.b=b;k.c=c;k.e=e;k.n=nrm(n-dot(n,e)*e);k.t=crs(k.n,e);k.L=L;const Mat&A=MT[p.mat];float E=A.E,ft=A.ft,fs=A.fs,d=.5f,th=p.th;
  if(b>=0){const Piece&q=P[b];const Mat&Q=MT[q.mat];E=2/(1/A.E+1/Q.E);ft=fminf(ft,Q.ft);fs=fminf(fs,Q.fs);th=fminf(th,q.th);d=fmaxf(.35f,fabsf(dot(q.c-p.c,k.n)));if(p.part!=q.part){ft*=.8f;fs*=.9f;}if(p.part<4&&q.part<4){ft*=wallK;fs*=wallK;}}else{ft*=.85f*wallK;fs*=wallK;}
  float j=(.82f+.36f*rnd())*soft_;k.th=th;float Ar=L*th;k.k[0]=E*Ar/d;k.k[1]=k.k[2]=.35f*E*Ar/d;k.k[3]=.3f*E*L*th*th*th/d;k.k[4]=E*L*th*th*th/(12*d);k.k[5]=E*th*L*L*L/(12*d);k.weak=soft_<.99f;k.ft=ft*j;k.fs=fs*j;k.on=true;k.ut0=1;B.push_back(k);}
static void joinUp(int p0,int p1){for(int i=p0;i<p1;i++)for(int j=i+1;j<p1;j++){Piece&p=P[i],&q=P[j];if(len(p.c-q.c)>p.hu+q.hu+.5f)continue;float best=.18f;V3 bc={0,0,0},be={1,0,0};
      for(int a=0;a<p.n;a++){V3 s=p.c+p.p[a],t=p.c+p.p[(a+1)%p.n];V3 d=t-s;float l=len(d);if(l<.1f)continue;d=(1/l)*d;for(int b=0;b<q.n;b++){V3 x=q.c+q.p[b],y=q.c+q.p[(b+1)%q.n];V3 f=y-x;float m=len(f);if(m<.1f||fabsf(dot(f,d))/m<.96f)continue;V3 g=.5f*(x+y)-s;g=g-dot(g,d)*d;if(len(g)>.42f)continue;
          float t0=fmaxf(0,fminf(dot(x-s,d),dot(y-s,d))),t1=fminf(l,fmaxf(dot(x-s,d),dot(y-s,d)));if(t1-t0>best){best=t1-t0;bc=s+(.5f*(t0+t1))*d+.5f*g;be=d;}}}
      if(best>.18f)bond(i,j,bc,q.c-p.c,be,best);}
  for(int i=p0;i<p1;i++)for(int a=0;a<P[i].n;a++){V3 s=P[i].c+P[i].p[a],t=P[i].c+P[i].p[(a+1)%P[i].n];if(s.y<.02f&&t.y<.02f&&len(t-s)>.1f)bond(i,-1,.5f*(s+t),{0,-1,0},nrm(t-s),len(t-s));}}

// ------------------------------------------------------------ stress: block sparse LDL^T, 6 motions per piece
static std::vector<int>perm,ip,Lp,Li;static std::vector<double>Lx,Dx,rv;static std::vector<std::vector<std::pair<int,int>>>rowRef;
static void dissect(std::vector<int>s,std::vector<int>&out,std::vector<char>&in){if(s.size()<=3){for(int i:s)out.push_back(i);return;}V3 a={1e9,1e9,1e9},b={-1e9,-1e9,-1e9};for(int i:s){V3 c=P[i].c;a={fminf(a.x,c.x),fminf(a.y,c.y),fminf(a.z,c.z)};b={fmaxf(b.x,c.x),fmaxf(b.y,c.y),fmaxf(b.z,c.z)};}V3 e=b-a;int ax=e.x>e.y?(e.x>e.z?0:2):(e.y>e.z?1:2);auto k=[&](int i){return ax==0?P[i].c.x:ax==1?P[i].c.y:P[i].c.z;};std::sort(s.begin(),s.end(),[&](int p,int q){return k(p)<k(q);});
  size_t m=s.size()/2;std::vector<int>A(s.begin(),s.begin()+m),Cc,D;for(int i:A)in[i]=1;for(size_t q=m;q<s.size();q++){bool t=false;for(int e:adj[s[q]]){int j=B[e].a==s[q]?B[e].b:B[e].a;if(j>=0&&in[j])t=true;}(t?D:Cc).push_back(s[q]);}for(int i:A)in[i]=0;dissect(A,out,in);dissect(Cc,out,in);for(int i:D)out.push_back(i);}
static void symbolic(){int N=P.size();perm.clear();std::vector<char>in(N,0);for(auto&b:H){std::vector<int>s;for(int i=b.p0;i<b.p1;i++)s.push_back(i);dissect(s,perm,in);}ip.assign(N,0);for(int i=0;i<N;i++)ip[perm[i]]=i;std::vector<std::vector<int>>col(N),ch(N);for(auto&b:B)if(b.b>=0){int i=ip[b.a],j=ip[b.b];if(i>j)std::swap(i,j);col[i].push_back(j);}
  Lp.assign(N+1,0);Li.clear();for(int j=0;j<N;j++){auto&c=col[j];for(int k:ch[j])for(int r:col[k])if(r>j)c.push_back(r);std::sort(c.begin(),c.end());c.erase(std::unique(c.begin(),c.end()),c.end());if(!c.empty())ch[c[0]].push_back(j);Lp[j]=Li.size();for(int r:c)Li.push_back(r);}Lp[N]=Li.size();Lx.assign(Li.size()*36,0);Dx.assign(N*36,0);rv.assign(N*6,0);rowRef.assign(N,{});for(int j=0;j<N;j++)for(int k=Lp[j];k<Lp[j+1];k++)rowRef[Li[k]].push_back({j,k});}
static void Tm(const Bond&b,float s,V3 r,double*M){const V3 d[3]={b.n,b.e,b.t};memset(M,0,288);for(int i=0;i<3;i++){V3 q=crs(r,d[i]);double*a=M+i*6;a[0]=s*d[i].x;a[1]=s*d[i].y;a[2]=s*d[i].z;a[3]=s*q.x;a[4]=s*q.y;a[5]=s*q.z;a=M+(i+3)*6;a[3]=s*d[i].x;a[4]=s*d[i].y;a[5]=s*d[i].z;}}
static void addT(const double*A,const float*k,const double*Cc,double*R){for(int m=0;m<6;m++)for(int i=0;i<6;i++){double a=A[m*6+i]*k[m];if(a!=0)for(int j=0;j<6;j++)R[i*6+j]+=a*Cc[m*6+j];}}
static inline int fL(int j,int r){int a=Lp[j],b=Lp[j+1];while(a<b){int m=(a+b)/2;if(Li[m]<r)a=m+1;else b=m;}return a;}
static void inv6(double*M){double L[36]={0};for(int i=0;i<6;i++)for(int j=0;j<=i;j++){double s=M[i*6+j];for(int k=0;k<j;k++)s-=L[i*6+k]*L[j*6+k];L[i*6+j]=i==j?sqrt(s>1e-9?s:1e-9):s/L[j*6+j];}double Y[36]={0};for(int c=0;c<6;c++){for(int i=c;i<6;i++){double s=i==c?1:0;for(int k=c;k<i;k++)s-=L[i*6+k]*Y[k*6+c];Y[i*6+c]=s/L[i*6+i];}}for(int i=0;i<6;i++)for(int j=0;j<6;j++){double s=0;for(int k=std::max(i,j);k<6;k++)s+=Y[k*6+i]*Y[k*6+j];M[i*6+j]=s;}}
static std::vector<int>cols;static std::vector<double>Dd;
static void factor(Cluster&k){cols.clear();for(int i:k.p)cols.push_back(ip[i]);std::sort(cols.begin(),cols.end());if(Dd.size()<Dx.size())Dd.resize(Dx.size());for(int j:cols){memset(&Lx[Lp[j]*36],0,(Lp[j+1]-Lp[j])*288);memset(&Dx[j*36],0,288);double e=k.fixed?1:2e5;for(int q=0;q<6;q++)Dx[j*36+q*7]=e;}double A[36],Bm[36];
  for(int i:k.p)for(int e:adj[i]){const Bond&b=B[e];if(!b.on||b.a!=i)continue;Tm(b,-1,b.c-P[i].c,A);int ia=ip[i];addT(A,b.k,A,&Dx[ia*36]);if(b.b>=0){Tm(b,1,b.c-P[b.b].c,Bm);int ib=ip[b.b];addT(Bm,b.k,Bm,&Dx[ib*36]);if(ia<ib)addT(Bm,b.k,A,&Lx[fL(ia,ib)*36]);else addT(A,b.k,Bm,&Lx[fL(ib,ia)*36]);}}
  for(int j:cols){for(auto&rr:rowRef[j]){int c=rr.first,q=rr.second;if(P[perm[c]].cl!=P[perm[j]].cl)continue; /* a piece that has come away no longer holds this one */ double*L=&Lx[q*36];bool z=true;for(int m=0;m<36;m++)if(L[m]!=0){z=false;break;}if(z)continue;double W[36]={0};const double*D=&Dd[c*36];for(int a=0;a<6;a++)for(int m=0;m<6;m++){double l=L[a*6+m];for(int b=0;b<6;b++)W[a*6+b]+=l*D[m*6+b];}
      double*T=&Dx[j*36];for(int a=0;a<6;a++)for(int b=0;b<6;b++){double s=0;for(int m=0;m<6;m++)s+=W[a*6+m]*L[b*6+m];T[a*6+b]-=s;}int t=Lp[j];for(int s=q+1;s<Lp[c+1];s++){int r=Li[s];while(Li[t]<r)t++;double*S=&Lx[s*36],*R=&Lx[t*36];for(int a=0;a<6;a++)for(int b=0;b<6;b++){double v=0;for(int m=0;m<6;m++)v+=S[a*6+m]*W[b*6+m];R[a*6+b]-=v;}}}
    memcpy(&Dd[j*36],&Dx[j*36],288);inv6(&Dx[j*36]);double*D=&Dx[j*36];for(int s=Lp[j];s<Lp[j+1];s++){double*S=&Lx[s*36],R[36]={0};for(int a=0;a<6;a++)for(int m=0;m<6;m++){double l=S[a*6+m];if(l!=0)for(int b=0;b<6;b++)R[a*6+b]+=l*D[m*6+b];}memcpy(S,R,288);}}k.dirty=false;}
static void solveK(Cluster&k){cols.clear();for(int i:k.p)cols.push_back(ip[i]);std::sort(cols.begin(),cols.end());for(int j:cols){double*y=&rv[j*6];for(int s=Lp[j];s<Lp[j+1];s++){double*A=&Lx[s*36],*z=&rv[Li[s]*6];for(int a=0;a<6;a++)for(int b=0;b<6;b++)z[a]-=A[a*6+b]*y[b];}}
  for(int q=cols.size()-1;q>=0;q--){int j=cols[q];double*y=&rv[j*6],*D=&Dx[j*36],r[6]={0};for(int a=0;a<6;a++)for(int b=0;b<6;b++)r[a]+=D[a*6+b]*y[b];for(int s=Lp[j];s<Lp[j+1];s++){double*A=&Lx[s*36],*z=&rv[Li[s]*6];for(int a=0;a<6;a++)for(int b=0;b<6;b++)r[b]-=A[a*6+b]*z[a];}memcpy(y,r,48);}}

// ------------------------------------------------------------ bodies
static float ev[256*6];static int nev=0;static void event(V3 p,int kind,float s){if(nev<256){float*e=ev+6*nev++;e[0]=p.x;e[1]=p.y;e[2]=p.z;e[3]=kind;e[4]=s;}}
static void m3inv(const float*M,float*R){float a=M[0],b=M[1],c=M[2],d=M[3],e=M[4],f=M[5],g=M[6],h_=M[7],i=M[8];float A=e*i-f*h_,Bq=f*g-d*i,Cq=d*h_-e*g,D=1/(a*A+b*Bq+c*Cq);float r[9]={A*D,(c*h_-b*i)*D,(b*f-c*e)*D,Bq*D,(a*i-c*g)*D,(c*d-a*f)*D,Cq*D,(b*g-a*h_)*D,(a*e-b*d)*D};memcpy(R,r,36);}
static V3 mul3(const float*M,V3 v){return{M[0]*v.x+M[1]*v.y+M[2]*v.z,M[3]*v.x+M[4]*v.y+M[5]*v.z,M[6]*v.x+M[7]*v.y+M[8]*v.z};}
static void massOf(Cluster&k){float m=0;V3 c={0,0,0};for(int i:k.p){m+=P[i].m;c=c+P[i].m*P[i].c;}c=(1/m)*c;memset(k.I,0,36);for(int i:k.p){V3 r=P[i].c-c;float a[3]={r.x,r.y,r.z},rr=dot(r,r);for(int p=0;p<3;p++)for(int q=0;q<3;q++)k.I[p*3+q]+=P[i].I[p*3+q]+P[i].m*((p==q?rr:0)-a[p]*a[q]);}k.m=m;k.com=c;m3inv(k.I,k.Ii);}
static void bodyMass(Cluster&k){massOf(k);if(k.fixed)return;b3MassData d;d.mass=k.m;d.center=B_(k.com);d.inertia.cx={k.I[0],k.I[3],k.I[6]};d.inertia.cy={k.I[1],k.I[4],k.I[7]};d.inertia.cz={k.I[2],k.I[5],k.I[8]};b3Body_SetMassData(k.id,d);}
static void shapeFor(int i,b3BodyId b){Piece&p=P[i];b3Vec3 v[24];int n=0;float th=p.th*.5f-.02f;for(int s=-1;s<2;s+=2)for(int a=0;a<p.n;a++){float l=len(p.p[a]);V3 q=p.c+((l-.045f)/l)*p.p[a]+(s*th)*p.N;v[n++]=B_(q);}b3HullData*hd=b3CreateHull(v,n,n);b3ShapeDef d=b3DefaultShapeDef();d.density=MT[p.mat].rho;d.baseMaterial.friction=.5f;d.baseMaterial.restitution=.05f;d.updateBodyMass=false;d.userData=(void*)(intptr_t)(i+1);p.sh=b3CreateHullShape(b,&d,hd);b3DestroyHull(hd);}
static int newCluster(std::vector<int>p,bool fixed,V3 pos,Q4 q,V3 v,V3 om,int bl){int c=-1;for(size_t i=0;i<K.size();i++)if(!K[i].alive){c=i;break;}if(c<0){c=K.size();K.push_back({});}Cluster&k=K[c];k.p=p;k.alive=true;k.fixed=fixed;k.dirty=true;k.awake=!fixed;k.pos=pos;k.q=q;k.v=v;k.om=om;k.bl=bl;massOf(k);
  b3BodyDef d=b3DefaultBodyDef();d.type=fixed?b3_staticBody:b3_dynamicBody;d.position=B_(pos);d.rotation={{q.x,q.y,q.z},q.w};d.linearDamping=.02f;d.angularDamping=.25f;d.sleepThreshold=.12f;k.id=b3CreateBody(world,&d);for(int i:k.p){P[i].cl=c;shapeFor(i,k.id);}
  if(!fixed){bodyMass(k);b3Body_SetLinearVelocity(k.id,B_(v));b3Body_SetAngularVelocity(k.id,B_(om));}k.wc=pos+rot(q,k.com);return c;}
static std::vector<int>mark;static int broken=0;
static void split(int c){mark.assign(P.size(),-1);std::vector<std::vector<int>>comp;std::vector<char>an;std::vector<int>st;for(int s:K[c].p){if(mark[s]>=0)continue;int id=comp.size();comp.push_back({});an.push_back(0);st.assign(1,s);mark[s]=id;while(!st.empty()){int i=st.back();st.pop_back();comp[id].push_back(i);for(int e:adj[i])if(B[e].on){int j=B[e].a==i?B[e].b:B[e].a;if(j<0){an[id]=1;continue;}if(mark[j]<0){mark[j]=id;st.push_back(j);}}}}
  K[c].dirty=true;if(comp.size()==1&&(an[0]||!K[c].fixed))return;H[K[c].bl].dirty=true;int keep=-1;size_t big=0;for(size_t i=0;i<comp.size();i++)if(K[c].fixed?(an[i]&&comp[i].size()>big):comp[i].size()>big)keep=i,big=comp[i].size();
  V3 pos=K[c].pos,v=K[c].v,om=K[c].om,wc=K[c].wc;Q4 q=K[c].q;bool fx=K[c].fixed;int bl=K[c].bl;if(fx){v={0,0,0};om=v;}
  for(size_t i=0;i<comp.size();i++)if((int)i!=keep)for(int p:comp[i])b3DestroyShape(P[p].sh,false);if(keep<0){b3DestroyBody(K[c].id);K[c].alive=false;}else{K[c].p=comp[keep];bodyMass(K[c]);}
  for(size_t i=0;i<comp.size();i++)if((int)i!=keep){V3 g={0,0,0};float m=0;for(int p:comp[i]){g=g+P[p].m*P[p].c;m+=P[p].m;}V3 r=pos+rot(q,(1/m)*g)-wc;newCluster(comp[i],an[i],pos,q,v+crs(om,r),om,bl);}}
static std::vector<b3ContactData>cd;static float creak=0;
static void stress(float dt){for(auto&p:P){p.F=p.T={0,0,0};}
  for(auto&k:K)if(k.alive&&!k.fixed&&k.awake){int n=b3Body_GetContactCapacity(k.id);if(!n)continue;if((int)cd.size()<n)cd.resize(n+16);n=b3Body_GetContactData(k.id,cd.data(),n);int me=&k-&K[0];for(int i=0;i<n;i++){int a=(int)(intptr_t)b3Shape_GetUserData(cd[i].shapeIdA)-1,b=(int)(intptr_t)b3Shape_GetUserData(cd[i].shapeIdB)-1;if(a>=(int)P.size()||b>=(int)P.size())continue;if(a<0&&b<0)continue;int ca=a>=0?P[a].cl:-1,cb=b>=0?P[b].cl:-1;if(ca>=0&&cb>=0&&!K[ca].fixed&&!K[cb].fixed&&K[ca].awake&&K[cb].awake&&me!=std::min(ca,cb))continue;
      for(int m=0;m<cd[i].manifoldCount;m++){const b3Manifold&M=cd[i].manifolds[m];V3 nn=W_(M.normal);for(int q=0;q<M.pointCount;q++){const b3ManifoldPoint&z=M.points[q];float N=fminf(z.totalNormalImpulse/dt,6e5f);if(N<=0)continue;V3 f=N*nn;if(b>=0&&K[cb].p.size()>1){V3 at=K[cb].wc+W_(z.anchorB);if(K[cb].fixed)at=K[cb].pos+rot(K[cb].q,K[cb].com)+W_(z.anchorB);V3 c=K[cb].pos+rot(K[cb].q,P[b].c);V3 r=at-c;float l=len(r);if(l>P[b].hu)r=(P[b].hu/l)*r;P[b].F=P[b].F+f;P[b].T=P[b].T+crs(r,f);}
          if(a>=0&&K[ca].p.size()>1){V3 c=K[ca].pos+rot(K[ca].q,P[a].c);V3 r=K[ca].wc+W_(z.anchorA)-c;float l=len(r);if(l>P[a].hu)r=(P[a].hu/l)*r;P[a].F=P[a].F-f;P[a].T=P[a].T-crs(r,f);}
          if(z.normalVelocity<-2.5f&&!z.persisted&&k.m>60){int w_=b>=0?b:a;event(k.wc,10+P[w_].mat,-z.normalVelocity*sqrtf(fminf(k.m,2500))*.02f);}}}}}
  creak=0;static int turn=0;turn++;int nk=K.size();for(int c=0;c<nk;c++){if(!K[c].alive||K[c].p.size()<2)continue;if(K[c].fixed){bool act=K[c].dirty;for(int i:K[c].p)if(dot(P[i].Fw,P[i].Fw)>1||dot(P[i].F,P[i].F)>1){act=true;break;}if(!act)continue;}else if(!K[c].awake)continue;
    for(int it=0;it<3;it++){Cluster&k=K[c];if(k.dirty)factor(k);V3 at={0,0,0},al={0,0,0};if(!k.fixed){V3 F={0,0,0},T=F;for(int i:k.p){V3 f=P[i].F+P[i].Fw;F=F+f;T=T+P[i].T+P[i].Tw+crs(rot(k.q,P[i].c-k.com),f);}at=irot(k.q,(1/k.m)*F);al=mul3(k.Ii,irot(k.q,T));}
      for(int i:k.p){Piece&p=P[i];V3 f=p.F+p.Fw;if(k.fixed)f.y-=p.m*G;f=irot(k.q,f);V3 t=irot(k.q,p.T+p.Tw);if(!k.fixed){f=f-p.m*(at+crs(al,p.c-k.com));t=t-mul3(p.I,al);}double*y=&rv[ip[i]*6];y[0]=f.x;y[1]=f.y;y[2]=f.z;y[3]=t.x;y[4]=t.y;y[5]=t.z;}
      solveK(k);for(int i:k.p)memcpy(P[i].x,&rv[ip[i]*6],48);float tp=0;for(int i:k.p)for(int e:adj[i]){Bond&b=B[e];if(!b.on||b.a!=i)continue;auto mv=[&](int q,V3&t,V3&r){r={(float)P[q].x[3],(float)P[q].x[4],(float)P[q].x[5]};t=V3{(float)P[q].x[0],(float)P[q].x[1],(float)P[q].x[2]}+crs(r,b.c-P[q].c);};V3 ta,ra,tb={0,0,0},rb={0,0,0};mv(i,ta,ra);if(b.b>=0)mv(b.b,tb,rb);V3 d=tb-ta,r=rb-ra;float Ar=b.L*b.th;float N=b.k[0]*dot(d,b.n)/Ar,s1=b.k[1]*dot(d,b.e)/Ar,s2=b.k[2]*dot(d,b.t)/Ar,Me=fabsf(b.k[4]*dot(r,b.e))*6/(b.L*b.th*b.th),Mt=fabsf(b.k[5]*dot(r,b.t))*6/(b.th*b.L*b.L);
          float U=fmaxf((N+Me+Mt)/(b.ft*strength),sqrtf(s1*s1+s2*s2)/(b.fs*strength+.5f*fmaxf(0,-N)));if(!(U<1e9f))U=1e9f;if(!k.fixed)U*=.38f;b.ut=U;tp=fmaxf(tp,U);}
      if(tp>.6f&&tp<1)creak=fmaxf(creak,tp);if(tp<=1)break;float cut=fmaxf(1,tp*.6f);for(int i:k.p)for(int e:adj[i]){Bond&b=B[e];if(b.on&&b.a==i&&b.ut>=cut){b.on=false;broken++;event(k.pos+rot(k.q,b.c),P[i].mat,b.L);}}
      k.dirty=true;size_t bp=K[c].p.size(),bk=K.size();split(c);if(!K[c].alive||K[c].p.size()!=bp||K.size()!=bk)break;}}
  for(auto&p:P){bool s=p.cl>=0&&K[p.cl].alive&&K[p.cl].p.size()>1;for(int q=0;q<6;q++){float g=s?cl((float)p.x[q],-.25f,.25f):0;p.vis[q]+=(g-p.vis[q])*.3f;}}}

// ------------------------------------------------------------ walls in the water
struct Cell{int c;int lo,hi;};static std::vector<std::vector<Cell>>hc; // per building: wall cells and the pieces stacked there
static bool footprint(const Building&b,const Piece&p,float x,float z,V3 pos,Q4 q,float slack){V3 c=pos+rot(q,p.c),N=rot(q,p.N);V3 S=nrm(crs({0,1,0},N));float dx=x-c.x,dz=z-c.z;(void)b;if(fabsf(dx*N.x+dz*N.z)>p.th*.5f+slack)return false;float s=dx*S.x+dz*S.z,a=1e9,e=-1e9;for(int i=0;i<p.n;i++){V3 r=rot(q,p.p[i]);float t=r.x*S.x+r.z*S.z;a=fminf(a,t);e=fmaxf(e,t);}return s>=a-.09f&&s<=e+.09f;}
static void wallsOf(int bi){Building&b=H[bi];b.dirty=false;for(auto&c:hc[bi]){top_[c.c]=0;b_[c.c]=bed[c.c];own[c.c]=-1;}hc[bi].clear();static std::vector<int>slot;if(slot.size()!=NC)slot.assign(NC,-1);
  for(int i=b.p0;i<b.p1;i++){Piece&p=P[i];if(p.cl<0||!K[p.cl].alive||!K[p.cl].fixed||fabsf(p.N.y)>.5f)continue;const Cluster&k=K[p.cl];V3 c=k.pos+rot(k.q,p.c);float R=p.hu+.4f;for(int a=std::max(0,(int)((c.x-R)*IDX));a<=std::min(NX-1,(int)((c.x+R)*IDX));a++)for(int e=std::max(0,(int)((c.z-R)*IDX));e<=std::min(NZ-1,(int)((c.z+R)*IDX));e++){float x=(a+.5f)*DX,z=(e+.5f)*DX;if(!footprint(b,p,x,z,k.pos,k.q,.19f))continue;int q=C(a,e);if(slot[q]<0){slot[q]=hc[bi].size();hc[bi].push_back({q,i,i});}else{Cell&s=hc[bi][slot[q]];if(p.c.y<P[s.lo].c.y)s.lo=i;if(p.c.y>P[s.hi].c.y)s.hi=i;}}}
  for(auto&s:hc[bi]){slot[s.c]=-1;}size_t o=0;for(auto&s:hc[bi]){float y0=P[s.lo].c.y-P[s.lo].ext.y;if(y0>.7f)continue;top_[s.c]=b.y+P[s.hi].c.y+P[s.hi].ext.y;b_[s.c]=fmaxf(bed[s.c],top_[s.c]);own[s.c]=bi;hc[bi][o++]=s;h[s.c]=0;}hc[bi].resize(o);}
static void loads(){for(auto&p:P){p.Fw=.5f*p.Fw;p.Tw=.5f*p.Tw;}for(size_t bi=0;bi<H.size();bi++)for(auto&s:hc[bi]){int i=s.c%NX,k=s.c/NX;static const int di[4]={1,-1,0,0},dk[4]={0,0,1,-1};for(int f=0;f<4;f++){int a=i+di[f],e=k+dk[f];if(a<0||e<0||a>=NX||e>=NZ)continue;int n=C(a,e);if(h[n]<.03f||own[n]==(int)bi)continue;float Z=bed[n]+h[n];
        float vn=f<2?.5f*(u[n]+(a<NX-1?u[n+1]:0))*-di[f]:.5f*(w[n]+(e<NZ-1?w[n+NX]:0))*-dk[f];float dyn=vn>0?.5f*RHO*vn*vn:0;V3 dir={(float)-di[f],0,(float)-dk[f]};for(int q=0;q<(s.lo==s.hi?1:2);q++){Piece&p=P[q?s.hi:s.lo];if(p.cl<0)continue;const Cluster&K_=K[p.cl];V3 c=K_.pos+rot(K_.q,p.c);float y0=fmaxf(bed[n],c.y-p.ext.y),y1=fminf(Z,c.y+p.ext.y);if(y1<=y0)continue;float F=(RHO*G*.5f*((Z-y0)*(Z-y0)-(Z-y1)*(Z-y1))+dyn*(y1-y0))*DX;V3 at={(i+.5f)*DX,y0+(y1-y0)*.4f,(k+.5f)*DX};p.Fw=p.Fw+(.5f*F)*dir;p.Tw=p.Tw+.5f*crs(at-c,F*dir);p.wet=1;if(vn>hitv[s.c])hitv[s.c]=vn;}}}}

// ------------------------------------------------------------ things that float
struct Prop{int kind;float hx,hy,hz,m,vol;b3BodyId id;bool alive,fixed;V3 pos;Q4 q;float hold;float s;};static std::vector<Prop>R_; // 0 tree, 1 car, 2 duck, 3 boat, 4 crate
static Q4 yawQ(float a){return{0,sinf(a/2),0,cosf(a/2)};}
static void floatBody(b3BodyId id,V3 pos,Q4 q,V3 v,V3 om,V3 wc,const V3*pt,int n,float vol,float hy,float area,float m,float dt){ // buoyancy and drag at sample points
  bool any=false;V3 F={0,0,0},T=F;float cap=m/(n*dt);for(int i=0;i<n;i++){V3 a=pos+rot(q,pt[i]);if(a.x<0||a.z<0||a.x>=WX||a.z>=WZ)continue;int c=C((int)(a.x*IDX),(int)(a.z*IDX));if(h[c]<.04f)continue;float Z=bed[c]+h[c],s=cl((Z-(a.y-hy))/(2*hy),0,1);if(s<=0)continue;any=true;V3 r=a-wc,vp=v+crs(om,r);int ic=c%NX,kc=c/NX;float U=.5f*(u[c]+(ic<NX-1?u[c+1]:0)),W=.5f*(w[c]+(kc<NZ-1?w[c+NX]:0));V3 d={U-vp.x,-vp.y*.8f,W-vp.z};float sp=len(d);float k=fminf(.6f*RHO*area/n*s*sp+m/n*s*.6f,.35f*cap);V3 f=k*d;f.y+=RHO*G*vol/n*s;F=F+f;T=T+crs(r,f);
    float mw=RHO*h[c]*DX*DX;float dv=fminf(k*dt/mw*.35f,.10f);if(ic&&ic<NX-1){u[c]-=dv*d.x;u[c+1]-=dv*d.x;}if(kc&&kc<NZ-1){w[c]-=dv*d.z;w[c+NX]-=dv*d.z;}if(sp>2)foam[c]=fminf(1,foam[c]+dt*.8f);}
  if(any){b3Body_ApplyForceToCenter(id,B_(F),true);b3Body_ApplyTorque(id,B_(T),true);}}
static void buoy(float dt){for(auto&k:K)if(k.alive&&!k.fixed){for(int i:k.p){Piece&p=P[i];V3 S=nrm(p.p[0]-dot(p.p[0],p.N)*p.N),W=crs(p.N,S);float r=.45f*p.hu;V3 pt[4]={p.c+r*S,p.c-r*S,p.c+r*W,p.c-r*W};V3 q=rot(k.q,p.N);float hy=.5f*p.th*fabsf(q.y)+.45f*p.hu*sqrtf(fmaxf(0,1-q.y*q.y))+.03f;floatBody(k.id,k.pos,k.q,k.v,k.om,k.wc,pt,k.p.size()>12?1:4,p.A*p.th,hy,p.A*.6f,k.m/k.p.size(),dt);}}
  for(auto&r:R_)if(r.alive){V3 g={r.pos.x,r.pos.y,r.pos.z};if(r.fixed){if(g.x<0||g.z<0||g.x>=WX||g.z>=WZ)continue;int c=C((int)(g.x*IDX),(int)(g.z*IDX));float sp=hypotf(u[c],w[c]);if(h[c]*(sp*sp+.3f*G*h[c])>r.hold){r.fixed=false;b3Body_SetType(r.id,b3_dynamicBody);b3MassData d;d.mass=r.m;d.center={0,r.kind==0?-.25f*r.hy:-.35f*r.hy,0};float a=r.m/3;d.inertia.cx={a*(r.hy*r.hy+r.hz*r.hz),0,0};d.inertia.cy={0,a*(r.hx*r.hx+r.hz*r.hz),0};d.inertia.cz={0,0,a*(r.hx*r.hx+r.hy*r.hy)};b3Body_SetMassData(r.id,d);b3Body_SetLinearVelocity(r.id,{u[c]*.3f,0,w[c]*.3f});event(g,r.kind==0?WOOD:20,.6f);}continue;}
    V3 pt[4]={{r.hx*.8f,0,r.hz*.8f},{-r.hx*.8f,0,r.hz*.8f},{r.hx*.8f,0,-r.hz*.8f},{-r.hx*.8f,0,-r.hz*.8f}};V3 up=rot(r.q,{0,1,0});float hy=r.hy*fabsf(up.y)+.5f*(r.hx+r.hz)*(1-fabsf(up.y));V3 wc=W_(b3Body_GetWorldCenterOfMass(r.id));floatBody(r.id,r.pos,r.q,W_(b3Body_GetLinearVelocity(r.id)),W_(b3Body_GetAngularVelocity(r.id)),wc,pt,4,r.vol,hy,r.hx*r.hz*2.2f,r.m,dt);}}

// ------------------------------------------------------------ spray: real droplets thrown up where fast water is stopped
static const int MS=2600;static float sp_[MS*7];static int ns=0; // x y z vx vy vz life
static void drop(V3 p,V3 v,float l){if(ns<MS){float*s=sp_+7*ns++;s[0]=p.x;s[1]=p.y;s[2]=p.z;s[3]=v.x;s[4]=v.y;s[5]=v.z;s[6]=l;}}
static float roar=0;
static void froth(float dt){float rr=0;static float bore[NC];
  for(int k=std::max(1,z0w);k<std::min(NZ-1,z1w);k++)for(int i=1;i<NX-1;i++){int c=C(i,k);float H_=h[c];if(H_<.02f){foam[c]*=1-dt*3;continue;}float dv=(u[c+1]-u[c]+w[c+NX]-w[c])*IDX;float U=.5f*(u[c]+u[c+1]),W=.5f*(w[c]+w[c+NX]),s2=U*U+W*W;float gx=(h[c+1]+b_[c+1]-h[c-1]-b_[c-1])*.5f*IDX,gz=(h[c+NX]+b_[c+NX]-h[c-NX]-b_[c-NX])*.5f*IDX;bool wl=own[c-1]>=0||own[c+1]>=0||own[c-NX]>=0||own[c+NX]>=0;
      float g=cl(-dv*.5f-.9f,0,5)*cl(s2*.10f,0,1)+(s2>30?cl((s2-55)*.010f,0,.75f)*cl(.8f-H_*.4f,.05f,1):0);if(wl)g+=cl(s2*.03f,0,1.5f);foam[c]=cl(foam[c]+dt*g,0,1);
      float st=-(gx*U+gz*W);rr+=s2*H_;
      // the front of a bore throws water forward and up
      if(dv<-3.5f&&s2>16&&H_>.12f){float pr=dt*cl((-dv-3.5f)*1.1f,0,6)*cl(H_*2,0,1);if(rnd()<pr){float s=sqrtf(s2);drop({(i+rnd())*DX,bed[c]+H_,(k+rnd())*DX},{U*1.05f+(rnd()-.5f)*2,1.5f+s*.32f*rnd()+cl(st*.15f,0,3),W*1.05f+(rnd()-.5f)*2},1.4f);}}(void)bore;}
  for(auto&v:hc)for(auto&s:v){float V=hitv[s.c];if(V>2.4f){int i=s.c%NX,k=s.c/NX;float pr=dt*cl((V-2.4f)*4.5f,0,40);while(pr>0){if(rnd()<pr){float a=rnd()*6.28f;float up=V*(.55f+.75f*rnd());float y=bed[s.c];for(int q=0;q<4;q++){int n=s.c+(q==0?1:q==1?-1:q==2?NX:-NX);if(n>=0&&n<NC&&own[n]<0)y=fmaxf(y,bed[n]+h[n]);}drop({(i+.5f)*DX+cosf(a)*.5f,y,(k+.5f)*DX+sinf(a)*.5f},{cosf(a)*V*.3f,up,sinf(a)*V*.3f-V*.1f},1.8f);}pr-=1;}}hitv[s.c]*=.6f;}
  for(int i=0;i<ns;i++){float*s=sp_+7*i;s[4]-=G*dt;for(int q=0;q<3;q++)s[q]+=s[3+q]*dt;s[3]*=1-.5f*dt;s[5]*=1-.5f*dt;s[6]-=dt;bool dead=s[6]<=0||s[0]<0||s[2]<0||s[0]>=WX||s[2]>=WZ;if(!dead){int c=C((int)(s[0]*IDX),(int)(s[2]*IDX));if(s[1]<bed[c]+h[c]&&s[4]<0){dead=true;if(h[c]>.03f)foam[c]=fminf(1,foam[c]+.22f);}}if(dead){memcpy(s,sp_+7*--ns,28);i--;}}
  // foam rides the current
  for(int k=std::max(1,z0w);k<std::min(NZ-1,z1w);k++)for(int i=1;i<NX-1;i++){int c=C(i,k);if(h[c]<.02f){fo2[c]=foam[c];continue;}float x=(i+.5f)-dt*IDX*.5f*(u[c]+u[c+1]),z=(k+.5f)-dt*IDX*.5f*(w[c]+w[c+NX]);fo2[c]=bilin(foam,x*DX,z*DX)*(1-dt*.62f);}
  for(int k=std::max(1,z0w);k<std::min(NZ-1,z1w);k++)memcpy(foam+k*NX+1,fo2+k*NX+1,(NX-2)*4);roar+=(rr*DX*DX*.001f-roar)*.15f;}

// ------------------------------------------------------------ building the valley
static float riv[64][2];static int nr=0;static float hills[24][4];static int nh=0;static const float DZ=15.6f;static float level_=8.2f;
static float seg(float x,float z,float&t){float b=1e9;for(int i=0;i+1<nr;i++){float ax=riv[i][0],az=riv[i][1],dx=riv[i+1][0]-ax,dz=riv[i+1][1]-az;float s=cl(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1);float d=hypotf(x-ax-s*dx,z-az-s*dz);if(d<b)b=d;}t=0;return b;}
static float smooth(float a,float b,float x){x=cl((x-a)/(b-a),0,1);return x*x*(3-2*x);}
static int gmodeOf();static bool withRiver=true;static float extra(float x,float z,float y);
static float tiltA=3,tiltB=0;
static float land_(float x,float z){float y;if(gmodeOf()==3){y=1.5f+tiltA*(1-z/WZ)+tiltB*(x/WX-.5f)+.22f*sinf(x*.21f+1)*sinf(z*.17f)+.10f*sinf(x*.53f)*sinf(z*.41f+2);for(int i=0;i<nh;i++){float d=hypotf(x-hills[i][0],z-hills[i][1])/hills[i][2];if(d<1)y+=hills[i][3]*(1-d*d)*(1-d*d);}if(withRiver&&nr>1){float t,d=seg(x,z,t);y-=1.1f*(1-smooth(1.3f,2.8f,d));}return y;}
 if(gmodeOf()==2)y=5.6f*(1-z/WZ)*(1+.10f*sinf(z*.07f));else if(z<DZ){y=4.1f+3.8f*smooth(3.2f,.2f,z)+.4f*smooth(9,15,z);}else y=4.5f*(1-(z-DZ)/(WZ-DZ))*(1+.12f*sinf((z-DZ)*.078f));
  float sd=fminf(x,WX-x);float rise=z<DZ+4&&gmodeOf()<2?smooth(5.5f,1.f,sd)*6.2f:smooth(5.f,0,sd)*3.4f;y+=rise+.10f*sinf(x*.31f+1)*sinf(z*.23f);for(int i=0;i<nh;i++){float d=hypotf(x-hills[i][0],z-hills[i][1])/hills[i][2];if(d<1)y+=hills[i][3]*(1-d*d)*(1-d*d);}
  y=extra(x,z,y);if(withRiver&&nr>1&&(z>DZ+.6f||gmodeOf()==2)){float t,d=seg(x,z,t);y-=1.35f*(1-smooth(1.7f,3.4f,d));}return y;}
X void begin(int seed,int keepDug,float str){if(b3World_IsValid(world))b3DestroyWorld(world);if(hf){b3DestroyHeightField(hf);hf=nullptr;}landMade=false;rs=seed*2654435761u+99;strength=str;b3WorldDef d=b3DefaultWorldDef();d.gravity={0,-G,0};d.restitutionThreshold=2;d.contactSpeed=4;world=b3CreateWorld(&d);P.clear();B.clear();K.clear();H.clear();adj.clear();hc.clear();R_.clear();nr=nh=0;ns=nev=0;broken=0;live=false;roar=0;creak=0;if(!keepDug){memset(dug,0,sizeof dug);memset(trailNow,0,sizeof trailNow);}memcpy(trail,trailNow,sizeof trail);memset(trailNow,0,sizeof trailNow);memset(h,0,sizeof h);memset(u,0,sizeof u);memset(w,0,sizeof w);memset(foam,0,sizeof foam);memset(hitv,0,sizeof hitv);for(int c=0;c<NC;c++)own[c]=-1;}
X void tilt(float a,float b){tiltA=a;tiltB=b;}
X void river(float x,float z){if(nr<64){riv[nr][0]=x;riv[nr++][1]=z;}}
X void hill(float x,float z,float r,float a){if(nh<24){float*q=hills[nh++];q[0]=x;q[1]=z;q[2]=r;q[3]=a;}}
// ------------------------------------------------------------ live play: a gate, a plough, a duck, lava
static int gmode=0;                                   // 0 smash, 1 duck run, 2 lava
static float gateX=30,gateH=3,sill=0,supply=0,used_=0;static bool gateOpen=false;
static float gr0[NC];static uint8_t rk[NC];           // the land without rivers; ground too hard to dig (1 boulder, 2 cooled lava)
static float rocks[40][3];static int nrock=0;static float crust[NC];
static inline bool atGate(float x,float z){return gmode<2&&fabsf(x-gateX)<gateH&&fabsf(z-DZ)<.72f;}
static void gateBed(){for(int k=(int)((DZ-1)*IDX);k<(int)((DZ+1)*IDX);k++)for(int i=0;i<NX;i++)if(atGate((i+.5f)*DX,(k+.5f)*DX)){int c=C(i,k);b_[c]=gateOpen?bed[c]:14;if(!gateOpen)h[c]=0;}}
X void mode(int m,float gx,float gh,float si,float vol){gmode=m;gateX=gx;gateH=gh;sill=si;supply=vol;used_=0;gateOpen=false;nrock=0;visc=m==2?1.15f:0;openEnd=true;}
X void rock(float x,float z,float r){if(nrock<40){rocks[nrock][0]=x;rocks[nrock][1]=z;rocks[nrock++][2]=r;}}
static int gmodeOf(){return gmode;}
static float extra(float x,float z,float y){if(gmode==2){float d=hypotf(x-30,z-10);y+=6.5f*smooth(21,2.5f,d)-2.2f*smooth(4.2f,1.5f,d);y-=1.5f*smooth(8,2,WZ-z);}for(int i=0;i<nrock;i++){float d=hypotf(x-rocks[i][0],z-rocks[i][1])/rocks[i][2];if(d<1.25f)y+=(1.6f+.45f*rocks[i][2])*smooth(1.25f,.75f,d)*(.85f+.15f*sinf(x*3)*sinf(z*2.7f));}return y;}
static bool started=false,landDirty=false;static float landT=0;static std::vector<float>burn_;static int nvent=0;static float dk[6];
X void terrain(){for(int k=0;k<NZ;k++)for(int i=0;i<NX;i++){int c=C(i,k);float x_=(i+.5f)*DX,z_=(k+.5f)*DX;withRiver=false;gr0[c]=land_(x_,z_);withRiver=true;bed0[c]=land_(x_,z_)+(atGate(x_,z_)?sill:0);rk[c]=0;crust[c]=0;for(int q=0;q<nrock;q++)if(hypotf(x_-rocks[q][0],z_-rocks[q][1])<rocks[q][2]+.2f)rk[c]=1;bed[c]=b_[c]=bed0[c]+dug[c];top_[c]=0;}}
static void flatten(float x,float z,float w_,float d,float yaw,float y){float c=cosf(yaw),s=sinf(yaw);for(int k=0;k<NZ;k++)for(int i=0;i<NX;i++){float a=(i+.5f)*DX-x,b=(k+.5f)*DX-z;float p=fabsf(a*c-b*s)-w_*.5f,q=fabsf(a*s+b*c)-d*.5f;float e=fmaxf(p,q);if(e<1.6f){int n=C(i,k);float t=smooth(1.6f,.4f,e);bed0[n]+=(y-bed0[n])*t;if(e<.45f)dug[n]=0;bed[n]=b_[n]=bed0[n]+dug[n];}}}
// type: 0 timber cottage, 1 brick house, 2 shop with a flat roof, 3 tower, 4 barn, 5 little hut
X int building(int type,float x,float z,float w_,float d,float yaw){Building b;memset(&b,0,sizeof b);b.type=type;b.x=x;b.z=z;b.w=w_;b.d=d;b.yaw=yaw;float y=bilin(bed0,x,z);{float m=0;for(int q=0;q<9;q++)m=fmaxf(m,bilin(bed0,x+(q%3-1)*w_*.3f,z+(q/3-1)*d*.3f));y=.5f*(y+m);}b.y=y;flatten(x,z,w_,d,yaw,y);cur=H.size();b.p0=P.size();float a=w_/2,c=d/2;
  float Hh=type==1?5.2f:type==3?8.6f:type==2?3.5f:type==4?3.6f:type==5?2.3f:2.9f;int wm=type==1||type==3?BRICK:type==2?PLASTER:WOOD;float th=wm==BRICK?.34f:wm==PLASTER?.3f:.24f;auto cn=[](float l,float s){return std::max(1,(int)roundf(l/s));};int nv=Hh>7?4:Hh>4?3:2;float s=type==5?1.9f:2.3f;b.H=Hh;
  panel({-a,0,c},{1,0,0},{0,1,0},w_,Hh,cn(w_,s),nv,th,wm,0);panel({a,0,-c},{-1,0,0},{0,1,0},w_,Hh,cn(w_,s),nv,th,wm,1);panel({a,0,c},{0,0,-1},{0,1,0},d,Hh,cn(d,s),nv,th,wm,2);panel({-a,0,-c},{0,0,1},{0,1,0},d,Hh,cn(d,s),nv,th,wm,3);
  if(type==2)panel({-a,Hh,c},{1,0,0},{0,0,-1},w_,d,3,2,.26f,ROOF,4);
  else if(type==3){V3 t={0,Hh+3.6f,0};V3 q[4]={{-a,Hh,c},{a,Hh,c},{a,Hh,-c},{-a,Hh,-c}};for(int i=0;i<4;i++){V3 v[3]={q[i],q[(i+1)%4],t};V3 N=nrm(crs(v[1]-v[0],v[2]-v[0]));prism(v,3,N,.2f,ROOF,4+i);}}
  else{float rh=type==4?2.6f:type==5?1.2f:.36f*d;float o=.45f;float sl=hypotf(c,rh),ox=o;V3 up=nrm(V3{0,rh,-c}),dn=nrm(V3{0,rh,c});gable({a,Hh,c},{0,0,-1},d,rh,th*.8f,wm,2);gable({-a,Hh,-c},{0,0,1},d,rh,th*.8f,wm,3);panel({-a-ox,Hh,c},{1,0,0},up,w_+2*ox,sl,cn(w_,2.6f),2,.2f,ROOF,4);panel({a+ox,Hh,-c},{-1,0,0},dn,w_+2*ox,sl,cn(w_,2.6f),2,.2f,ROOF,5);}
  b.p1=P.size();size_t e0=B.size();joinUp(b.p0,b.p1);adj.resize(P.size());for(size_t e=e0;e<B.size();e++){adj[B[e].a].push_back(e);if(B[e].b>=0)adj[B[e].b].push_back(e);}for(int i=b.p0;i<b.p1;i++)b.mass+=P[i].m;H.push_back(b);hc.push_back({});std::vector<int>all;for(int i=b.p0;i<b.p1;i++)all.push_back(i);newCluster(all,true,{x,y,z},yawQ(yaw),{0,0,0},{0,0,0},cur);return cur;}
X void soft(float f){soft_=f;}
X void dam(){Building b;memset(&b,0,sizeof b);b.type=9;b.x=30;b.z=DZ;b.w=60;b.d=1.2f;b.p0=P.size();cur=H.size();b.y=4.0f;H.push_back(b);hc.push_back({});int n=20;float l=WX/n;for(int i=0;i<n;i++){for(int j=0;j<2;j++){float y0=j?2.9f:0,y1=j?5.5f:2.9f;V3 v[4]={{i*l+.03f,y0,0},{(i+1)*l-.03f,y0,0},{(i+1)*l-.03f,y1,0},{i*l+.03f,y1,0}};if(fabsf((i+.5f)*l-gateX)<gateH)continue;int p=prism(v,4,{0,0,1},j?1.0f:1.4f,CONC,j);adj.resize(P.size());newCluster({p},true,{0,4.0f,DZ},{0,0,0,1},{0,0,0},{0,0,0},cur);}}H[cur].p1=P.size();}
X int prop(int kind,float x,float z,float yaw,float s){Prop r;memset(&r,0,sizeof r);r.kind=kind;r.s=s;r.alive=true;float y=bilin(bed,x,z);if(kind==0){r.hx=r.hz=.55f*s;r.hy=1.5f*s;r.m=420*s*s*s;r.vol=r.m/520;r.hold=5.5f*s;r.fixed=true;}else if(kind==1){r.hx=.95f;r.hy=.62f;r.hz=1.95f;r.m=1100;r.vol=2.1f;r.hold=2.6f;r.fixed=true;}else if(kind==2){r.hx=1.25f*s;r.hy=1.f*s;r.hz=1.35f*s;r.m=900*s*s*s;r.vol=4.4f*s*s*s;}else if(kind==3){r.hx=.9f;r.hy=.45f;r.hz=2.1f;r.m=700;r.vol=2.4f;}else{r.hx=r.hy=r.hz=.5f*s;r.m=180*s*s*s;r.vol=r.m/420;r.hold=.8f;r.fixed=true;}
  if(kind==2||kind==3)y=fmaxf(y,level_);r.pos={x,y+r.hy+.02f,z};r.q=yawQ(yaw);b3BodyDef d=b3DefaultBodyDef();d.type=r.fixed?b3_staticBody:b3_dynamicBody;d.position=B_(r.pos);d.rotation={{r.q.x,r.q.y,r.q.z},r.q.w};d.angularDamping=.7f;d.linearDamping=.05f;r.id=b3CreateBody(world,&d);b3ShapeDef sd=b3DefaultShapeDef();sd.density=r.m/(8*r.hx*r.hy*r.hz);sd.baseMaterial.friction=.35f;sd.baseMaterial.restitution=kind==2?.4f:.1f;b3BoxHull bx=b3MakeBoxHull(r.hx*(kind==0?.5f:.95f),r.hy*.97f,r.hz*(kind==0?.5f:.95f));b3CreateHullShape(r.id,&sd,&bx.base);
  if(!r.fixed){b3MassData m;m.mass=r.m;m.center={0,-.45f*r.hy,0};float a=r.m/3;m.inertia.cx={a*(r.hy*r.hy+r.hz*r.hz),0,0};m.inertia.cy={0,a*(r.hx*r.hx+r.hz*r.hz),0};m.inertia.cz={0,0,a*(r.hx*r.hx+r.hy*r.hy)};b3Body_SetMassData(r.id,m);}R_.push_back(r);return R_.size()-1;}
// every building is sound before the flood: any joint its own weight already works hard is built stronger
static void settle(){float st=strength;for(auto&p:P)p.Fw=p.Tw=p.F=p.T={0,0,0};strength=1e6f;std::vector<b3BodyId>x;for(size_t c=0;c<K.size();c++)K[c].dirty=true;stress(1/60.f);strength=st;for(auto&b:B){float ut=b.ut*1e6f/st;float lim=.24f; // sound timber has a wide margin; fire has to eat through it
 if(ut>lim&&ut<1e6f){b.ft*=ut/lim;b.fs*=ut/lim;}}for(auto&p:P)memset(p.vis,0,sizeof p.vis);}
static void fireReady();
X void ready(){symbolic();settle();for(size_t i=0;i<H.size();i++)wallsOf(i);if(gmode<2)for(int k=0;k<(int)(DZ*IDX);k++)for(int i=0;i<NX;i++){int c=C(i,k);h[c]=own[c]<0?fmaxf(0,level_-bed[c]):0;}gateBed();started=false;landDirty=false;landT=0;nvent=0;burn_.clear();memset(dk,0,sizeof dk);fireReady();}
// dig (mode 0) or pile up (mode 1): returns the volume moved, in cubic metres
X float dig(float x,float z,int mode,float r,float amt){float v=0;int R=(int)(r*IDX)+1;int a=(int)(x*IDX),b=(int)(z*IDX);for(int k=std::max(0,b-R);k<=std::min(NZ-1,b+R);k++)for(int i=std::max(0,a-R);i<=std::min(NX-1,a+R);i++){float px=(i+.5f)*DX,pz=(k+.5f)*DX;float d=hypotf(px-x,pz-z)/r;if(d>=1||pz<DZ+1.3f)continue;int c=C(i,k);bool near=false;for(int q=-2;q<=2&&!near;q++)for(int s=-2;s<=2;s++){int I=i+q,L=k+s;if(I>=0&&L>=0&&I<NX&&L<NZ&&own[L*NX+I]>=0){near=true;break;}}if(near)continue;
    float g=(1-d*d);g=mode?g:g*sqrtf(g);float t=mode?2.1f*g:-2.5f*g,o=dug[c];if(mode?t>o:t<o){float n=o+(t-o)*amt;dug[c]=n;v+=fabsf(n-o)*DX*DX;bed[c]=bed0[c]+n;b_[c]=bed[c];}}return v;}
X float*dugPtr(){return dug;}
X void applyDug(){for(int c=0;c<NC;c++){bed[c]=bed0[c]+dug[c];b_[c]=own[c]>=0?fmaxf(bed[c],top_[c]):bed[c];}gateBed();}
X void clearDug(){memset(dug,0,sizeof dug);for(int c=0;c<NC;c++){bed[c]=bed0[c];b_[c]=own[c]>=0?fmaxf(bed[c],top_[c]):bed[c];}}
static void makeLand(){static float hh[90*144];const int nx=90,nz=144;for(int k=0;k<nz;k++)for(int i=0;i<nx;i++)hh[k*nx+i]=bilin(bed,i*(WX/(nx-1)),k*(WZ/(nz-1)));static uint8_t mi[90*144];b3HeightFieldDef d;memset(&d,0,sizeof d);d.heights=hh;d.materialIndices=mi;d.scale={WX/(nx-1),1,WZ/(nz-1)};d.countX=nx;d.countZ=nz;d.globalMinimumHeight=-10;d.globalMaximumHeight=30;hf=b3CreateHeightField(&d);b3BodyDef bd=b3DefaultBodyDef();land=b3CreateBody(world,&bd);b3ShapeDef s=b3DefaultShapeDef();s.baseMaterial.friction=.55f;landShape=b3CreateHeightFieldShape(land,&s,hf);landMade=true;}
static void pull(){for(auto&k:K)if(k.alive){if(k.fixed){k.awake=false;k.v=k.om={0,0,0};k.wc=k.pos+rot(k.q,k.com);continue;}k.awake=b3Body_IsAwake(k.id);if(!k.awake)continue;k.pos=W_(b3Body_GetPosition(k.id));b3Quat q=b3Body_GetRotation(k.id);k.q={q.v.x,q.v.y,q.v.z,q.s};k.v=W_(b3Body_GetLinearVelocity(k.id));k.om=W_(b3Body_GetAngularVelocity(k.id));k.wc=k.pos+rot(k.q,k.com);if(k.wc.z>WZ+1||k.wc.x<-2||k.wc.x>WX+2||k.wc.y<-8){b3DestroyBody(k.id);for(int i:k.p)P[i].cl=-1;k.alive=false;}}
  for(auto&r:R_)if(r.alive&&!r.fixed){r.pos=W_(b3Body_GetPosition(r.id));b3Quat q=b3Body_GetRotation(r.id);r.q={q.v.x,q.v.y,q.v.z,q.s};if(r.pos.z>WZ+1||r.pos.y<-8||r.pos.x<-2||r.pos.x>WX+2){b3DestroyBody(r.id);r.alive=false;}}}
X void gate(int on){gateOpen=on;gateBed();if(!live){live=true;makeLand();}started=true;}
X float gr0At(float x,float z){return bilin(gr0,x,z);}
// ---- explosions: snap joints near the centre and throw everything outwards
X void boom(float x,float y,float z,float R,float pw){V3 o={x,y,z};std::vector<int>hitc;for(size_t e=0;e<B.size();e++){Bond&b=B[e];if(!b.on)continue;const Cluster&k=K[P[b.a].cl<0?0:P[b.a].cl];if(P[b.a].cl<0||H[k.bl].type==9)continue;float d=len(k.pos+rot(k.q,b.c)-o);if(d<R*(.55f+.45f*rnd())){b.on=false;broken++;if(std::find(hitc.begin(),hitc.end(),P[b.a].cl)==hitc.end())hitc.push_back(P[b.a].cl);}}for(int c:hitc)if(K[c].alive)split(c);
  for(auto&k:K)if(k.alive&&!k.fixed){V3 d=k.wc-o;float l=len(d);if(l<R*1.3f){V3 n=nrm(d+V3{0,R*.35f,0});float f=pw*(1-l/(R*1.3f));b3Body_SetLinearVelocity(k.id,B_(k.v+f*n));b3Body_SetAngularVelocity(k.id,{(rnd()-.5f)*9,(rnd()-.5f)*9,(rnd()-.5f)*9});}}for(auto&r:R_)if(r.alive){V3 d=r.pos-o;if(len(d)<R*1.2f)r.hold=0;}event(o,40,R);}
// fill a hollow level, up to `up` above its middle
X void fill(float x,float z,float r,float up){int a=x*IDX,b=z*IDX,R=r*IDX;float y=bed[C(a,b)]+up;for(int k=-R;k<=R;k++)for(int i=-R;i<=R;i++){int A=a+i,Z=b+k;if(i*i+k*k>R*R||A<1||Z<1||A>=NX-1||Z>=NZ-1)continue;int c=C(A,Z);if(own[c]<0&&y>bed[c])h[c]=y-bed[c];}}
X void pour(float x,float z,float vol){int a=x*IDX,b=z*IDX;for(int k=-7;k<=7;k++)for(int i=-7;i<=7;i++){if(i*i+k*k>49)continue;int A=a+i,Z=b+k;if(A<1||Z<1||A>=NX-1||Z>=NZ-1)continue;int c=C(A,Z);if(own[c]<0)h[c]+=vol/(153*DX*DX);}}
#include "fire.inc"
static void fireReady(){po.assign(P.size(),Obj{1,0,TAIR,0,0,0,false,0});to_.assign(R_.size(),Obj{1,0,TAIR,0,0,0,false,0});for(size_t i=0;i<R_.size();i++)to_[i].w=R_[i].kind==0?.14f/dry_:0;in_.assign(H.size(),Inner{0,1,0,false,0,0});felled_.assign(R_.size(),0);wetHold=1;dr.clear();em.clear();
 for(size_t i=0;i<P.size();i++)if(H[P[i].bl].type==1&&P[i].mat==ROOF)po[i].w=0;
 for(int k=0;k<FZ;k++)for(int i=0;i<FX;i++)for(int q=0;q<4;q++)if(own[C(i*2+(q&1),k*2+(q>>1))]>=0){int c=k*FX+i;ft_[c]=0;fm[c]=fm0[c]=fw_[c]=0;}live=true;makeLand();}
X void step(float dt){nev=0;static float acc=0;for(size_t t=0;t<felled_.size();t++)if(felled_[t]>0&&R_[t].alive){felled_[t]+=dt;if(felled_[t]>2.6f){event(R_[t].pos,0,.8f);b3DestroyBody(R_[t].id);R_[t].alive=false;}}dropsStep(dt);embersStep(dt);acc+=dt;if(acc>=.05f){fireStep(acc*TS);acc=0;}
 float wet=0;for(int c=0;c<NC;c+=7)wet+=h[c];if(wet>0||maxS>0){int n=1+(int)(maxS*dt*IDX/.62f);if(n>4)n=4;for(int s=0;s<n;s++)waterSub(dt/n);if(wet<=0)maxS=0;froth(dt);for(int c=0;c<NC;c++)if(h[c]>0&&ft_[(c/NX/2)*FX+(c%NX)/2]!=6)h[c]=fmaxf(0,h[c]-dt*(.0035f+h[c]*.25f));}
 pull();b3World_Step(world,dt,3);pull();stress(dt);pull();for(size_t i=0;i<H.size();i++)if(H[i].dirty)wallsOf(i);
 for(auto&b:H){float m=0;for(int i=b.p0;i<b.p1;i++)if(P[i].cl>=0&&K[P[i].cl].alive&&K[P[i].cl].fixed)m+=P[i].m;b.gone=1-m/b.mass;}}
// ------------------------------------------------------------ views for the page
static uint16_t half(float f){union{float f;uint32_t u;}v={f};uint32_t s=(v.u>>16)&0x8000;int e=((v.u>>23)&255)-112;uint32_t m=v.u&0x7fffff;if(e<=0)return s;if(e>=31)return s|0x7bff;return s|(e<<10)|(m>>13);}
static uint16_t tw_[NC*4],tb_[NC*4];
// water texture: surface height, speed x, speed z, foam. Dry cells beside water borrow its level so the shoreline is smooth.
X uint16_t*waterTex(){for(int k=0;k<NZ;k++)for(int i=0;i<NX;i++){int c=C(i,k);uint16_t*o=tw_+c*4;float y;if(h[c]>.015f&&own[c]<0)y=bed[c]+h[c];else{float s=0;int n=0;for(int b=-2;b<=2;b++)for(int a=-2;a<=2;a++){int I=i+a,L=k+b;if(I<0||L<0||I>=NX||L>=NZ)continue;int q=C(I,L);if(h[q]>.03f&&own[q]<0){int wt=(abs(a)<2&&abs(b)<2)?4:1;s+=wt*(bed[q]+h[q]);n+=wt;}}y=n?s/n:bed[c]-.35f;if(n&&own[c]<0)y=fminf(y,bed[c]+.01f)-.04f;}o[0]=half(y);o[1]=half(i<NX-1?.5f*(u[c]+u[c+1]):0);o[2]=half(k<NZ-1?.5f*(w[c]+w[c+NX]):0);o[3]=half(foam[c]);}return tw_;}
X uint16_t*bedTex(){for(int c=0;c<NC;c++){uint16_t*o=tb_+c*4;o[0]=half(bed[c]);o[1]=half(dug[c]);o[2]=half(trail[c]);o[3]=half(rk[c]==1?1:crust[c]>0?2:0);}return tb_;}
X int pieceCount(){return P.size();}X int propCount(){return R_.size();}X int buildingCount(){return H.size();}X int sprayCount(){return ns;}X float*spray(){return sp_;}X float*events(){return ev;}X int eventCount(){return nev;}
X float*pieceShape(int i){static float o[64];Piece&p=P[i];o[0]=p.n;o[1]=p.mat;o[2]=p.part;o[3]=p.bl;o[4]=p.th;o[5]=p.N.x;o[6]=p.N.y;o[7]=p.N.z;o[8]=p.c.x;o[9]=p.c.y;o[10]=p.c.z;for(int k=0;k<p.n;k++){o[11+k*3]=p.p[k].x;o[12+k*3]=p.p[k].y;o[13+k*3]=p.p[k].z;}return o;}
X float*pieceState(){static float o[1600*8];for(size_t i=0;i<P.size();i++){Piece&p=P[i];float*q=o+i*8;if(p.cl<0||!K[p.cl].alive){memset(q,0,32);q[1]=-50;q[7]=1;continue;}const Cluster&k=K[p.cl];V3 c=k.pos+rot(k.q,p.c+V3{p.vis[0],p.vis[1],p.vis[2]});Q4 d={p.vis[3]*.5f,p.vis[4]*.5f,p.vis[5]*.5f,1};Q4 a=k.q;Q4 r={a.w*d.x+a.x*d.w+a.y*d.z-a.z*d.y,a.w*d.y-a.x*d.z+a.y*d.w+a.z*d.x,a.w*d.z+a.x*d.y-a.y*d.x+a.z*d.w,a.w*d.w-a.x*d.x-a.y*d.y-a.z*d.z};float l=1/sqrtf(r.x*r.x+r.y*r.y+r.z*r.z+r.w*r.w);q[0]=c.x;q[1]=c.y;q[2]=c.z;q[3]=p.wet;q[4]=r.x*l;q[5]=r.y*l;q[6]=r.z*l;q[7]=r.w*l;}return o;}
X float*propState(){static float o[400*10];for(size_t i=0;i<R_.size();i++){Prop&r=R_[i];float*q=o+i*10;q[0]=r.alive?r.pos.x:0;q[1]=r.alive?r.pos.y:-60;q[2]=r.pos.z;q[3]=r.q.x;q[4]=r.q.y;q[5]=r.q.z;q[6]=r.q.w;q[7]=r.kind;q[8]=r.s;q[9]=r.fixed;}return o;}
X float*buildingState(){static float o[80*8];for(size_t i=0;i<H.size();i++){Building&b=H[i];float*q=o+i*8;q[0]=b.gone;q[1]=b.x;q[2]=b.y;q[3]=b.z;q[4]=b.H;q[5]=b.type;q[6]=b.w;q[7]=b.d;}return o;}
X float buildingUtil(int i){float m=0;for(int q=H[i].p0;q<H[i].p1;q++)for(int e:adj[q])if(B[e].on&&B[e].ut<1e6f)m=fmaxf(m,B[e].ut);return m;}
X float speedAt(int k,float x,float z){return bilin(k?w:u,x,z);}
X float groundAt(float x,float z){return bilin(bed,x,z);}X float depthAt(float x,float z){return bilin(h,x,z);}
X float info(int k){switch(k){case 0:return maxS;case 1:return broken;case 2:{double s=0;for(int c=0;c<NC;c++)s+=h[c];return s*DX*DX;}case 3:{int n=0;for(auto&q:K)n+=q.alive&&!q.fixed;return n;}case 4:return roar;case 5:return creak;case 6:{double s=0;for(int c=0;c<NC;c++)if(c/NX>(int)(DZ*IDX)+3)s+=h[c]*(u[c]*u[c]+w[c]*w[c]);return s*DX*DX;}case 7:{int n=0;for(auto&q:K)n+=q.alive&&!q.fixed&&q.awake;return n;}case 8:return Li.size();case 9:return b3World_IsValid(world);}return 0;}
// a straight flat channel for checking the water against the exact answer
X float damTest(float H0,float t){memset(h,0,sizeof h);memset(u,0,sizeof u);memset(w,0,sizeof w);for(int c=0;c<NC;c++){bed[c]=b_[c]=0;own[c]=-1;h[c]=c/NX<NZ/2?H0:0;}openEnd=false;float T=0;double m0=info(2);while(T<t){float dt=fminf(.15f/(1+2*sqrtf(G*H0)),t-T);waterSub(dt);T+=dt;if(dt<=1e-6f)break;}openEnd=true;double m1=info(2);return(float)fabs(m1/m0-1);}
X float hAt(int i,int k){return h[C(i,k)];}X float wAt(int i,int k){return w[C(i,k)];}

X uint16_t*fireTex(){for(int c=0;c<FN;c++){uint16_t*o=ftx+c*4;o[0]=half(cl(fq[c]/900,0,1.5f));float ch=fm0[c]>0?1-fm[c]/fm0[c]:0;o[1]=half(ft_[c]?ch:0);o[2]=half(cl((fw_[c]-fm0[c]*FU[ft_[c]].mc)*2.2f,0,1));o[3]=half(fret[c]>.02f?fret[c]:-mow_[c]);}return ftx;}
X uint16_t*glowTex(){for(int i=0;i<TX*TZ;i++){gtx[i*4]=half(glow_[i]);gtx[i*4+1]=gtx[i*4+2]=0;gtx[i*4+3]=half(1);}return gtx;}
// a flat field with no buildings, for checking spread speed against published rules: returns metres per real second
X float spreadTest(int fuelType,float U,float dryness,float slope,float secs){nh=nr=0;mode(3,30,3,0,0);begin(7,0,1);tilt(slope*WZ,0);terrain();fireBegin(0,-1,U,dryness);fuel(fuelType,30,48,40,60,0,0,0);ready();for(int i=0;i<FX;i++)for(int k=FZ-9;k<FZ-6;k++){int c=k*FX+i;fT[c]=700;fw_[c]=0;fb[c]=true;fage[c]=1;}float t=0,t0=-1,z0=0,z1=0;auto front=[&](){for(int k=0;k<FZ;k++){int n=0;for(int i=20;i<70;i++)n+=fb[k*FX+i]||fm[k*FX+i]<fm0[k*FX+i]*.5f;if(n>25)return k*FD;}return 99.f;};while(t<secs){gustT=9;gust=1;fireStep(.12f);t+=.12f;float z=front();if(t0<0&&z<72){t0=t;z0=z;}if(t0>=0)z1=z;if(z<8)break;}if(t0<0)return(88-front())/t;return(z0-z1)/fmaxf(.1f,t-t0);}
