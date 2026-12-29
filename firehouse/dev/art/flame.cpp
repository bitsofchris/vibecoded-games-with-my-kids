// 3D burning-gas simulation (MAC grid, MacCormack advection, vorticity confinement, SOR pressure solve), filmed into a looping flipbook.
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <vector>
#include <algorithm>
#include <thread>
using namespace std;typedef vector<float>F;
static int N,M,H;static inline int I(int x,int y,int z){return(z*M+y)*N+x;}
static float cl(float a,float b,float c){return a<b?b:a>c?c:a;}
template<class Fn>void par(int n,Fn f){thread t([&]{for(int i=0;i<n/2;i++)f(i);});for(int i=n/2;i<n;i++)f(i);t.join();}
static float smp(const F&f,float x,float y,float z){x=cl(x,0,N-1.001f);y=cl(y,0,M-1.001f);z=cl(z,0,H-1.001f);int i=x,j=y,k=z;x-=i;y-=j;z-=k;const float*p=&f[I(i,j,k)];int a=N,b=N*M;auto L=[](float a,float b,float t){return a+(b-a)*t;};return L(L(L(p[0],p[1],x),L(p[a],p[a+1],x),y),L(L(p[b],p[b+1],x),L(p[b+a],p[b+a+1],x),y),z);}
static F u,v,w,T,Y,S,pr,dv,tmp,t1,cx,cy,cz;
static void vel(float x,float y,float z,float&a,float&b,float&c){a=smp(u,x+.5f,y,z);b=smp(v,x,y+.5f,z);c=smp(w,x,y,z+.5f);} // u at x-1/2 faces
static void adv(F&q,float ox,float oy,float oz,float dt,const F&u0){(void)u0;par(H,[&](int k){for(int j=0;j<M;j++)for(int i=0;i<N;i++){float x=i-ox,y=j-oy,z=k-oz,a,b,c;vel(x,y,z,a,b,c);float mx=x-.5f*dt*a,my=y-.5f*dt*b,mz=z-.5f*dt*c;vel(mx,my,mz,a,b,c);t1[I(i,j,k)]=smp(q,x-dt*a+ox,y-dt*b+oy,z-dt*c+oz);}});
 par(H,[&](int k){for(int j=0;j<M;j++)for(int i=0;i<N;i++){float x=i-ox,y=j-oy,z=k-oz,a,b,c;vel(x,y,z,a,b,c);float bk=smp(t1,x+dt*a+ox,y+dt*b+oy,z+dt*c+oz);float r=t1[I(i,j,k)]+.5f*(q[I(i,j,k)]-bk);float X=x-dt*a+ox,Y_=y-dt*b+oy,Z=z-dt*c+oz;int A=cl(X,0,N-2),B=cl(Y_,0,M-2),D=cl(Z,0,H-2);float lo=1e9,hi=-1e9;for(int s=0;s<8;s++){float e=q[I(A+(s&1),B+(s>>1&1),D+(s>>2))];lo=min(lo,e);hi=max(hi,e);}tmp[I(i,j,k)]=cl(r,lo,hi);}});q.swap(tmp);}
static uint32_t rs=12345;static float rn(){rs^=rs<<13;rs^=rs>>17;rs^=rs<<5;return(rs>>8)/16777216.f;}
struct Par{float R,buoy,cool,burn,inj,eps,expn;int puff;};
static void step(const Par&P,float dt,int t){int n=N*M*H;static float px[9],py[9],ph[9],fr[9];if(t==0)for(int i=0;i<9;i++){px[i]=(rn()-.5f)*1.5f;py[i]=(rn()-.5f)*1.5f;ph[i]=rn()*6.28f;fr[i]=.05f+.09f*rn();}
 float cxm=N*.5f,cym=M*.5f;for(int k=1;k<5;k++)for(int j=0;j<M;j++)for(int i=0;i<N;i++){float X=(i-cxm)/P.R,Yy=(j-cym)/P.R;float r=sqrtf(X*X+Yy*Yy);if(r>1.25f)continue;float s=0;for(int q=0;q<9;q++){float a=X-px[q]*.7f,b=Yy-py[q]*.7f;s+=expf(-(a*a+b*b)*6)*(.55f+.45f*sinf(t*fr[q]+ph[q]));}s=cl(s*1.1f,0,1)*cl((1.2f-r)*4,0,1);int c=I(i,j,k);Y[c]=max(Y[c],s*P.inj);T[c]=max(T[c],s*.55f);w[c]+=dt*s*3;u[c]+=dt*(rn()-.5f)*9*s;v[c]+=dt*(rn()-.5f)*9*s;}
 fill(dv.begin(),dv.end(),0);par(H,[&](int k){for(int c=I(0,0,k);c<I(0,0,k)+N*M;c++){float o=min(Y[c],P.burn*dt*(.25f+T[c]));if(T[c]<.08f)o=0;Y[c]-=o;T[c]=min(1.6f,T[c]+o*1.55f);S[c]+=o*1.f;dv[c]=o/dt*P.expn;float q=T[c];T[c]=max(0.f,q-dt*P.cool*(q*q*q*q*.9f+.22f*q+.06f));S[c]*=1-dt*.35f;}});
 // swirl
 par(H,[&](int k){for(int j=0;j<M;j++)for(int i=0;i<N;i++){int c=I(i,j,k);if(!i||!j||!k||i==N-1||j==M-1||k==H-1){cx[c]=cy[c]=cz[c]=0;continue;}int a=N,b=N*M;cx[c]=.5f*((w[c+a]-w[c-a])-(v[c+b]-v[c-b]));cy[c]=.5f*((u[c+b]-u[c-b])-(w[c+1]-w[c-1]));cz[c]=.5f*((v[c+1]-v[c-1])-(u[c+a]-u[c-a]));}});
 par(H,[&](int k){if(k<2||k>H-3)return;for(int j=2;j<M-2;j++)for(int i=2;i<N-2;i++){int c=I(i,j,k),a=N,b=N*M;auto m=[&](int q){return sqrtf(cx[q]*cx[q]+cy[q]*cy[q]+cz[q]*cz[q]);};float gx=m(c+1)-m(c-1),gy=m(c+a)-m(c-a),gz=m(c+b)-m(c-b),l=1/(sqrtf(gx*gx+gy*gy+gz*gz)+1e-4f);gx*=l;gy*=l;gz*=l;float e=P.eps*dt*(.3f+T[c]);u[c]+=e*(gy*cz[c]-gz*cy[c]);v[c]+=e*(gz*cx[c]-gx*cz[c]);w[c]+=e*(gx*cy[c]-gy*cx[c])+dt*P.buoy*(.5f*(T[c]+T[c-b]));}});
 // pressure
 par(H,[&](int k){for(int j=0;j<M;j++)for(int i=0;i<N;i++){int c=I(i,j,k);if(k==0)w[c]=0;float r=(i<N-1?u[c+1]:u[c])-u[c]+(j<M-1?v[c+N]:v[c])-v[c]+(k<H-1?w[c+N*M]:w[c])-w[c];dv[c]=r-dv[c];pr[c]*=.9f;}});
 for(int it=0;it<46;it++)for(int col=0;col<2;col++)par(H,[&](int k){for(int j=0;j<M;j++)for(int i=(k+j+col)&1;i<N;i+=2){int c=I(i,j,k);float s=0;s+=i?pr[c-1]:0;s+=i<N-1?pr[c+1]:0;s+=j?pr[c-N]:0;s+=j<M-1?pr[c+N]:0;s+=k?pr[c-N*M]:pr[c];s+=k<H-1?pr[c+N*M]:0;pr[c]+=1.75f*((s-dv[c])/6-pr[c]);}});
 par(H,[&](int k){for(int j=0;j<M;j++)for(int i=0;i<N;i++){int c=I(i,j,k);u[c]-=pr[c]-(i?pr[c-1]:0);v[c]-=pr[c]-(j?pr[c-N]:0);if(k)w[c]-=pr[c]-pr[c-N*M];else w[c]=0;}});
 F U=u,V=v,W=w;adv(T,0,0,0,dt,u);adv(Y,0,0,0,dt,u);adv(S,0,0,0,dt,u);F nu=u,nv=v,nw=w;adv(nu,.5f,0,0,dt,u);adv(nv,0,.5f,0,dt,u);adv(nw,0,0,.5f,dt,u);u.swap(nu);v.swap(nv);w.swap(nw);(void)n;}
// film: straight-on view tipped down by `el`
static void film(vector<float>&o,int W_,int H_,float el){o.assign(W_*H_*3,0);float ce=cosf(el),se=sinf(el);par(H_,[&](int y){for(int x=0;x<W_;x++){float X=(x+.5f)/W_*N,V=(H_-1-y+.5f)/H_*(H*ce+M*se*.5f);float e=0,te=0,a=0,tr=1;for(float d=-M*.8f;d<M*.8f;d+=.8f){float yy=M*.5f+d*ce- (V-M*.0f)*0,zz=V/ce*1.f+0-d*se-M*.25f*se;yy=M*.5f+d;zz=(V-M*se*.25f)/ce-d*se/ce;if(zz<0||zz>H-1||yy<0||yy>M-1)continue;float t=smp(T,X,yy,zz),s=smp(S,X,yy,zz);if(t<.03f&&s<.02f)continue;float hot=cl((t-.30f)/.34f,0,1);hot=hot*hot*(3-2*hot);float j=hot*(.12f+t*t)*.8f*.16f;e+=tr*j;te+=tr*j*t;float al=.045f*min(s,1.2f)+j*.35f;a+=tr*al;tr*=1-min(.9f,al);}o[(y*W_+x)*3]=1-expf(-e*2.6f);o[(y*W_+x)*3+1]=e>1e-5f?te/e:0;o[(y*W_+x)*3+2]=1-tr;}});}
int main(int c,char**a){int kind=atoi(a[1]);N=M=atoi(a[2]);H=atoi(a[3]);int warm=atoi(a[4]),frames=atoi(a[5]),sub=atoi(a[6]);int n=N*M*H;for(F*f:{&u,&v,&w,&T,&Y,&S,&pr,&dv,&tmp,&t1,&cx,&cy,&cz})f->assign(n,0);rs+=kind*777;float q=N/72.f;
 Par P;if(kind==0)P={12*q,3.4f*q,atof(getenv("COOL")),atof(getenv("BURN")),1.6f,atof(getenv("EPS"))*q,.28f,0};else P={19*q,3.6f*q,atof(getenv("COOL")),atof(getenv("BURN")),1.6f,atof(getenv("EPS"))*q,.28f,0};
 int cw=128,ch=192,cross=14;vector<vector<float>>fr;for(int t=0;t<warm+(frames+cross)*sub;t++){step(P,.32f,t);if(t>=warm&&(t-warm)%sub==0){vector<float>o;film(o,cw,ch,.35f);fr.push_back(o);}}
 for(int i=0;i<cross;i++){float k=(i+1)/(cross+1.f);for(size_t j=0;j<fr[i].size();j++)fr[i][j]=fr[frames+i][j]*(1-k)+fr[i][j]*k;}
 FILE*f=fopen(a[7],"wb");for(int i=0;i<frames;i++)fwrite(fr[i].data(),4,fr[i].size(),f);fclose(f);}
