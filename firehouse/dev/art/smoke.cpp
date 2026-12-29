// lit smoke puffs: cloud density from layered noise, light marched through it
#include <cmath>
#include <cstdio>
#include <vector>
#include <algorithm>
using namespace std;static float h3(int x,int y,int z){unsigned n=x*374761393u+y*668265263u+z*2147483647u;n=(n^(n>>13))*1274126177u;return((n^(n>>16))&0xffff)/65535.f;}
static float ns(float x,float y,float z){int i=floorf(x),j=floorf(y),k=floorf(z);x-=i;y-=j;z-=k;x=x*x*(3-2*x);y=y*y*(3-2*y);z=z*z*(3-2*z);float r=0;for(int q=0;q<8;q++)r+=h3(i+(q&1),j+(q>>1&1),k+(q>>2))*(q&1?x:1-x)*(q&2?y:1-y)*(q&4?z:1-z);return r;}
static float den(float x,float y,float z,float s){float w=0,a=.5f,f=2.1f;for(int o=0;o<5;o++){w+=a*fabsf(2*ns(x*f+s,y*f+s*1.7f,z*f-s)-1);f*=2.07f;a*=.55f;}float r=sqrtf(x*x+y*y+z*z);return max(0.f,min(1.f,(.86f-r-w*.62f+.12f)*5.f));}
int main(){const int S=160;vector<unsigned char>o(S*4*S*3);for(int v=0;v<4;v++){float s=v*13.7f+2;const int N=56;for(int y=0;y<S;y++)for(int x=0;x<S;x++){float X=(x+.5f)/S*2-1,Y=1-(y+.5f)/S*2,tr=1,L=0;for(int k=0;k<N;k++){float Z=1-2*(k+.5f)/N,d=den(X,Y,Z,s);if(d<=0)continue;float sh=0;for(int q=1;q<9;q++)sh+=den(X-.42f*q*.1f,Y+.78f*q*.1f,Z+.45f*q*.1f,s);float l=expf(-sh*.55f);float a=1-expf(-d*.17f);L+=tr*a*l;tr*=1-a;}int i=(y*S*4+v*S+x)*3;float al=1-tr;o[i]=min(255.f,L/max(al,.01f)*255);o[i+1]=al*255;o[i+2]=0;}}
FILE*f=fopen("smoke.ppm","wb");fprintf(f,"P6 %d %d 255\n",S*4,S);fwrite(o.data(),1,o.size(),f);}
