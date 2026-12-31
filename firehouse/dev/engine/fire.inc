// ============================================================ FIRE
// Every bit of ground, every tree and every wall or roof piece keeps its own heat balance:
//   heat in (flame radiation + hot gas + its own flame) - heat lost - heat spent boiling off water = change in temperature.
// It lights when it reaches its ignition temperature and burns until its fuel is gone or water cools it. Nothing is scripted to "spread".
// Units: kW, kJ, kg, m, s, deg C. Plants run on a clock TS times faster than life, houses HS times faster again.
static const int FX=90,FZ=144,FN=FX*FZ;static const float FD=2/3.f,FA=FD*FD;static const float TAIR=25,LV=2600;static float TS=1.55f,HS=8.3f;static float HT=12.9f,nextG=0;X void pace(float k){TS=k;HS=HT/k;}
// streets: how fast rooms burn, and how strongly a burning building heats what stands within a few metres of its walls (windows, eaves, flames leaning with the wind)
X void townFire(float ht,float g){HT=ht;nextG=g;HS=HT/TS;}
static float nextDoor(V3 c,int self); // how fast plants burn; houses keep their own time

struct Fuel{float m,mc,tau,H,tig,grab,fine;};        // dry load kg/m2, moisture share, burn-out time s, heat kJ/kg, ignition C, share of passing heat it catches, share fine enough to light first
static const Fuel FU[8]={{0,0,1,0,9999,0,1},           // 0 bare earth, road
 {.16f,1.05f,9,15000,300,.5f,1},                       // 1 watered lawn
 {.55f,.07f,8,16500,290,1.f,1},                        // 2 tall dry grass
 {1.5f,.30f,26,18500,315,.8f,.30f},                      // 3 brush
 {.95f,.12f,28,18500,310,.62f,.34f},                      // 4 leaves and needles under trees
 {.34f,.22f,8,16000,295,.95f,1},                        // 5 half-dry pasture
 {0,0,1,0,9999,0,1},                          // 6 water
 {.11f,.16f,6,15000,300,.45f,1}};                    // 7 cut stubble: brush and tall grass after a crew has cleared it
static float mow_[FN],smol_[FN],flr_[FN],wetHold=1;static int knocked=0;static std::vector<float>felled_;                                  // 6 water
static uint8_t ft_[FN];static float fm[FN],fm0[FN],fw_[FN],fT[FN],fq[FN],fqin[FN],fcv[FN],fage[FN],fret[FN];static bool fb[FN];
static float windX=0,windZ=1,windU=5,gust=1,gustT=0,dry_=1;static double lostHeat=0;
struct Obj{float fuel,w,T,q,age,qin;bool on;float heat;float out;}; /* out: how far water has beaten down the flames on this piece, 0 to 1 */          // a tree crown or a piece of a house
static std::vector<Obj>po,to_;struct Inner{float heat,fuel,q;bool on;float dmg,worst;bool led;float rate;}; /* led: the page runs the fire inside (round.jets); rate: how fast the building burns away then */
static std::vector<Inner>in_;
struct Ember{V3 p,v;float life,m;};static std::vector<Ember>em;static float eo[400*4];
struct Src{V3 p;float P,L;};static std::vector<Src>src_;
static int TX=FX/2,TZ=FZ/2;static float th_[45*72],glow_[45*72],gl2[45*72];static float fclock=0;static int litCells=0,litTrees=0,litPieces=0;static float totalQ=0;
static bool canFire=true;
static inline int FC(float x,float z){return (int)cl(z/FD,0,FZ-1)*FX+(int)cl(x/FD,0,FX-1);}
static float RK=.08f;X void rekindle(float k){RK=k;} // how often a dry hot spot starts to warm up
static float flameL(float Q,float D){return fmaxf(0,.235f*powf(fmaxf(Q,0),.4f)-1.02f*D);} // Heskestad 1984
static void setFuel(int c,int t){ft_[c]=t;const Fuel&f=FU[t];float v=.8f+.4f*rnd();fm0[c]=fm[c]=f.m*v;fw_[c]=f.m*v*f.mc*(t==2||t==5||t==4?1/dry_:1/sqrtf(dry_));fT[c]=TAIR;fb[c]=false;fq[c]=0;fage[c]=0;fret[c]=0;mow_[c]=0;smol_[c]=0;flr_[c]=0;}
X void fireBegin(float wx,float wz,float U,float dryness){float l=hypotf(wx,wz);windX=wx/l;windZ=wz/l;windU=U;dry_=dryness;gust=1;gustT=0;fclock=0;em.clear();po.clear();to_.clear();in_.clear();memset(th_,0,sizeof th_);memset(glow_,0,sizeof glow_);memset(ft_,0,sizeof ft_);for(int c=0;c<FN;c++)setFuel(c,0);litCells=litTrees=litPieces=0;totalQ=0;}
X void wind(float wx,float wz,float U){float l=hypotf(wx,wz);windX=wx/l;windZ=wz/l;windU=U;}
X void fuel(int t,float x,float z,float rx,float rz,float yaw,int round,float ragged){float c=cosf(yaw),s=sinf(yaw);for(int k=0;k<FZ;k++)for(int i=0;i<FX;i++){float a=(i+.5f)*FD-x,b=(k+.5f)*FD-z,p=(a*c-b*s)/rx,q=(a*s+b*c)/rz;float d=round?hypotf(p,q):fmaxf(fabsf(p),fabsf(q));if(d<1-ragged*rnd())setFuel(k*FX+i,t);}}
X uint8_t*fuelMap(){return ft_;}
// water on the ground beyond what the plants hold by themselves. From DAMP up the player sees it, and nothing there can be lit
static const float DAMP=.05f;static inline float extra(int c){return fw_[c]-fm0[c]*FU[ft_[c]].mc;}
static inline bool canCatch(int c){return !fb[c]&&fm[c]>.05f&&fm[c]>fm0[c]*.25f&&fret[c]<.4f&&extra(c)<DAMP;}
// how many patches within r would catch fire right now
X int dryFuel(float x,float z,float r){int n=0;for(int k=0;k<FZ;k++)for(int i=0;i<FX;i++)if(hypotf((i+.5f)*FD-x,(k+.5f)*FD-z)<r)n+=canCatch(k*FX+i);return n;}
// force = 1: light it even if it is damp
X void ignite(float x,float z,float r,int force){for(int k=0;k<FZ;k++)for(int i=0;i<FX;i++)if(hypotf((i+.5f)*FD-x,(k+.5f)*FD-z)<r){int c=k*FX+i;if(fm[c]>.05f&&(force||fb[c]||extra(c)<DAMP)){fT[c]=700;fw_[c]=0;fb[c]=true;fage[c]=1;}}}
static bool air_=false;static void wetCell(int c,float kg){if(c<0||c>=FN)return;if(!air_&&smol_[c]>0&&!fb[c])smol_[c]=fmaxf(0,smol_[c]-kg*.35f);float cap=.25f+fm[c]*1.1f,room=fmaxf(0,cap+fm0[c]*FU[ft_[c]].mc-fw_[c])*FA;float a=fminf(room,kg);fw_[c]+=a/FA;kg-=a;
 // more than the ground takes: it soaks into the patches right beside it, and the rest is gone. (It used to run off downhill as a
 // sheet a few mm thick, which flickered in and out in places nobody had sprayed.)
 if(kg>0){int i=c%FX,k=c/FX;static const int nx[4]={1,-1,0,0},nz[4]={0,0,1,-1};for(int q=0;q<4;q++){int I=i+nx[q],L=k+nz[q];if(I<0||L<0||I>=FX||L>=FZ)continue;int n=L*FX+I;if(ft_[n]==6)continue;float rm=fmaxf(0,.25f+fm[n]*1.1f+fm0[n]*FU[ft_[n]].mc-fw_[n])*FA;fw_[n]+=fminf(rm*.5f,kg*.25f)/FA;}}}
// --- water in the air: every drop flies on its own and carries its own weight of water
struct Drop{V3 p,v;float m,life;int kind;};static std::vector<Drop>dr;static float dro[2600*8];static float doused=0;
static V3 pc_(int i){const Cluster&k=K[P[i].cl];return k.pos+rot(k.q,P[i].c);}
static float inW[64],roomKg=75,roomCap=9,roomGrow=1;X void rooms(float kg,float cap,float grow){roomKg=kg;roomCap=cap;roomGrow=grow;} // how much water a building's rooms need, how fast water can work inside, how fast they flare up again
static bool hitHouse(Drop&d){for(size_t bi=0;bi<H.size();bi++){Building&b=H[bi];float R=.5f*(b.w+b.d)+1;if(fabsf(d.p.x-b.x)>R||fabsf(d.p.z-b.z)>R||d.p.y>b.y+b.H+4)continue;int at=-1;float best=1.35f;for(int i=b.p0;i<b.p1;i++){if(P[i].cl<0||!K[P[i].cl].alive)continue;V3 e=d.p-pc_(i);float n=fabsf(dot(rot(K[P[i].cl].q,P[i].N),e));float l=len(e);if(n<.45f&&l<P[i].hu*1.05f&&n+l*.2f<best)best=n+l*.2f,at=i;}
   if(at>=0){float A=P[at].A;po[at].w=fminf(1.6f,po[at].w+d.m*1.6f/A);for(int e:adj[at]){int j=B[e].a==at?B[e].b:B[e].a;if(j>=0&&B[e].on)po[j].w=fminf(1.6f,po[j].w+d.m*.8f/P[j].A);}float tot=2*(b.w+b.d)*b.H+b.w*b.d*1.3f;for(int i=b.p0;i<b.p1;i++)po[i].w=fminf(1.6f,po[i].w+d.m*2.6f/tot);if((in_[bi].on||in_[bi].heat>0)&&bi<64)inW[bi]+=d.m;return true;}
   if(in_[bi].on&&fabsf(d.p.x-b.x)<b.w*.4f&&fabsf(d.p.z-b.z)<b.d*.4f&&d.p.y<b.y+b.H){if(bi<64)inW[bi]+=d.m*1.4f;return true;}}return false;}
static bool hand_=false;static float big_=0;X void hand(int on,float big){hand_=on;big_=big;} // the jets that follow come from the player's own hose: tall flames boil much of that water away before it gets down to what burns
X void jet(float x0,float y0,float z0,float x,float y,float z,float flow,float dt,float spread){ // aim a thrown stream so that it lands on (x,y,z)
 float dx=x-x0,dz=z-z0,d=hypotf(dx,dz);float T=.34f+d*.026f;float vy=(y-y0)/T+.5f*G*T;int n=4;for(int i=0;i<n;i++){if(dr.size()>=2400)return;float t=rnd()*dt;Drop q;q.p={x0,y0,z0};float s=spread*(.25f+.75f*sqrtf(rnd())),a=rnd()*6.283f;q.v={(dx+s*cosf(a))/T,vy+(rnd()-.5f)*1.2f,(dz+s*sinf(a))/T};q.p=q.p+t*q.v;q.m=flow*dt/n;q.life=4;q.kind=hand_?4:0;dr.push_back(q);}}
X void bucketDrop(float x,float y,float z,float vx,float vz,float kg,int n,float r,int kind){for(int i=0;i<n;i++){if(dr.size()>=2400)return;float a=rnd()*6.283f,s=r*sqrtf(rnd());dr.push_back({{x+s*cosf(a),y-rnd()*1.2f,z+s*sinf(a)},{vx*(.5f+.3f*rnd())+(rnd()-.5f)*2,-2-rnd()*3,vz*(.5f+.3f*rnd())+(rnd()-.5f)*2},kg/n,5,kind});}}
static void dropsStep(float dt){for(size_t i=0;i<dr.size();i++){Drop&d=dr[i];d.v.y-=G*dt;float k=1-.35f*dt;d.v.x*=k;d.v.z*=k;d.p=d.p+dt*d.v;d.life-=dt;bool dead=d.life<0||d.p.x<0||d.p.z<0||d.p.x>=WX||d.p.z>=WZ;
   if(!dead){int c=C((int)(d.p.x*IDX),(int)(d.p.z*IDX));float g=bed[c];if(d.v.y<0&&d.p.y<g+12&&hitHouse(d))dead=true;else if(d.p.y<=g+.05f){dead=true;int f=FC(d.p.x,d.p.z);if(d.kind==1){int a=f%FX,b=f/FX;for(int q=-1;q<=1;q++)for(int s=-1;s<=1;s++){int I=a+s,L=b+q;if(I>=0&&L>=0&&I<FX&&L<FZ){fret[L*FX+I]=fminf(1,fret[L*FX+I]+.5f);fw_[L*FX+I]+=.05f;}}}
      if(d.kind==4)d.m/=1+big_*fmaxf(0,th_[(int)cl(d.p.z/1.3333f,0,TZ-1)*TX+(int)cl(d.p.x/1.3333f,0,TX-1)]-.8f);
      air_=d.kind==2;if(fb[f]&&rnd()<.35f)event({d.p.x,g+.5f,d.p.z},31,.6f);wetCell(f,d.m*.5f);int a=f%FX,b=f/FX;wetCell(b*FX+std::min(FX-1,a+1),d.m*.125f);wetCell(b*FX+std::max(0,a-1),d.m*.125f);wetCell(std::min(FZ-1,b+1)*FX+a,d.m*.125f);wetCell(std::max(0,b-1)*FX+a,d.m*.125f);air_=false;doused+=d.m;
      for(size_t t=0;t<R_.size();t++)if(R_[t].kind==0&&R_[t].alive&&hypotf(R_[t].pos.x-d.p.x,R_[t].pos.z-d.p.z)<1.5f*R_[t].s)to_[t].w=fminf(1.2f,to_[t].w+d.m*.05f);}}
   if(dead){dr[i]=dr.back();dr.pop_back();i--;}}}
X float*drops(){int n=std::min<int>(dr.size(),2600);for(int i=0;i<n;i++){float*o=dro+i*8;o[0]=dr[i].p.x;o[1]=dr[i].p.y;o[2]=dr[i].p.z;o[3]=dr[i].kind;o[4]=dr[i].v.x;o[5]=dr[i].v.y;o[6]=dr[i].v.z;}return dro;}X int dropCount(){return std::min<int>(dr.size(),2600);}
// --- a hand-cut fire line: scrape the ground down to bare earth, nothing left to burn
// a felled tree tips over as a real body, then gets hauled away
static void fell(int t,float dx,float dz){Prop&r=R_[t];if(r.kind||!r.alive||felled_[t]>0)return;felled_[t]=.001f;to_[t].on=false;to_[t].q=0;r.fixed=false;b3Body_SetType(r.id,b3_dynamicBody);b3MassData d;d.mass=r.m;d.center={0,-.1f*r.hy,0};float a=r.m/3;d.inertia.cx={a*(r.hy*r.hy+r.hz*r.hz),0,0};d.inertia.cy={0,a*(r.hx*r.hx+r.hz*r.hz),0};d.inertia.cz={0,0,a*(r.hx*r.hx+r.hy*r.hy)};b3Body_SetMassData(r.id,d);float l=hypotf(dx,dz)+1e-4f;dx/=l;dz/=l;b3Body_SetAngularVelocity(r.id,{dz*1.5f,0,-dx*1.5f});b3Body_SetLinearVelocity(r.id,{dx*1.6f,0,dz*1.6f});event(r.pos,0,1.2f);}
X void fellTree(int t,float dx,float dz){fell(t,dx,dz);}X int treeCut(int t){return felled_[t]>0;}
static int fellToo=1;X void cutTrees(int k){fellToo=k;}
X float cutLine(float x,float z,float r){float n=0;for(int k=0;k<NZ;k++){float dz=(k+.5f)*DX-z;if(fabsf(dz)>r+.4f)continue;for(int i=0;i<NX;i++){float d=hypotf((i+.5f)*DX-x,dz);if(d<r){int c=C(i,k),q=k/2*FX+i/2;if(own[c]<0&&(ft_[q]||mow_[q]==1)){/* roads and drives stay as they are */float t=-.16f*(1-d*d/(r*r))-.05f;if(t<dug[c]){dug[c]=t;bed[c]=bed0[c]+t;b_[c]=bed[c];}}}}}
 for(int k=0;k<FZ;k++)for(int i=0;i<FX;i++){int c=k*FX+i;if(ft_[c]&&ft_[c]!=6&&hypotf((i+.5f)*FD-x,(k+.5f)*FD-z)<r){n+=1;fw_[c]=fmaxf(0,extra(c));mow_[c]=1;ft_[c]=0;fm[c]=0;smol_[c]=flr_[c]=0;fb[c]=false;fq[c]=0;fT[c]=TAIR;}}
 for(size_t t=0;t<R_.size();t++)if(R_[t].kind==0&&R_[t].alive&&!to_[t].on&&fellToo&&hypotf(R_[t].pos.x-x,R_[t].pos.z-z)<r+.25f)fell(t,R_[t].pos.x-x+.3f*(rnd()-.5f),R_[t].pos.z-z+.3f*(rnd()-.5f));return n;}
// brush, tall grass and dead leaves cut down to short stubble; trees stay
X float clearAt(float x,float z,float r){float n=0;for(int k=0;k<FZ;k++)for(int i=0;i<FX;i++){int c=k*FX+i,t=ft_[c];if(t<2||t>5||fb[c]||hypotf((i+.5f)*FD-x,(k+.5f)*FD-z)>r)continue;float wet=fw_[c]-fm0[c]*FU[t].mc;setFuel(c,7);fw_[c]+=fmaxf(0,wet);mow_[c]=.75f;n+=1;}return n;}
// radiant heat a person standing here would feel, kW per square metre (about 7 is the most a firefighter in full gear can stand for long)
X float heatAt(float x,float z){V3 p={x,bilin(bed,x,z)+1.1f,z};float s=0;for(auto&q:src_){V3 d=q.p-p;float r2=dot(d,d);if(r2<320)s+=q.P/(12.566f*(r2+1.2f));}int c=FC(x,z);if(fb[c])s+=35;return s*.8f;}
X void hold(float k){wetHold=k;}

// --- burnt wood is weak wood: the joints of a burning piece lose strength until the real loads snap them
static void weaken(int i){for(int e:adj[i]){Bond&b=B[e];if(!b.on)continue;float j=.10f+.30f*((e*2654435761u>>16&255)/255.f);float f=cl((po[i].fuel-j)/.5f,.01f,1);float g=f/fmaxf(.001f,b.ut0);if(g<.97f){b.ft*=g;b.fs*=g;b.ut0=f;}}}
static void drawn(int i){int c=P[i].cl;if(c<0||!K[c].alive)return;if(K[c].p.size()>1){for(int e:adj[i])if(B[e].on)B[e].on=false,broken++;split(c);}c=P[i].cl;if(c>=0&&K[c].alive&&K[c].p.size()==1){H[P[i].bl].dirty=true;b3DestroyBody(K[c].id);K[c].alive=false;P[i].cl=-1;}}
static void spark(V3 p,float s,float up){if(em.size()>=380)return;Ember e;e.p=p;e.v={windX*windU*.8f+(rnd()-.5f)*5,up*(.6f+.9f*rnd()),windZ*windU*.8f+(rnd()-.5f)*5};e.life=1.2f+3.2f*rnd();e.m=s;em.push_back(e);}
static void fireStep(float dt){ // dt is in plant seconds
 gustT-=dt;static float gt=1;if(gustT<0){static bool up=false;up=!up;gustT=up?1.4f+1.8f*rnd():2.2f+3.5f*rnd();gt=up?1.3f+.45f*rnd():.68f+.22f*rnd();}gust+=(gt-gust)*fminf(1,dt*(gt>gust?1.6f:.7f));const float U=windU*gust;
 // 1. what is burning now, gathered into 1.3 m patches that act as one flame
 static float tq[45*72];memset(tq,0,sizeof tq);litCells=0;totalQ=0;for(int c=0;c<FN;c++)if(fb[c]){litCells++;tq[(c/FX/2)*TX+(c%FX)/2]+=fq[c]*FA;}
 src_.clear();memset(fqin,0,sizeof fqin);memset(fcv,0,sizeof fcv);
 auto lean=[&](float L){float t=1.25f*sqrtf(U*U/(9.8f*fmaxf(L,.3f)));return t/sqrtf(1+t*t);}; // sine of the flame's tilt (Albini 1981 form)
 for(int k=0;k<TZ;k++)for(int i=0;i<TX;i++){int t=k*TX+i;float Q=tq[t],L=0;if(Q>1){totalQ+=Q;float N=0;int n=0;for(int b=-1;b<=1;b++)for(int a=-1;a<=1;a++){int I=i+a,Z=k+b;if(I>=0&&Z>=0&&I<TX&&Z<TZ){N+=tq[Z*TX+I];if(tq[Z*TX+I]>1)n++;}}L=fmaxf(.35f,flameL(N,1.33f*sqrtf((float)n)));}
   th_[t]+=(L-th_[t])*fminf(1,dt*(L>th_[t]?2.2f:1.1f));if(Q<=1)continue;float x=(i+.5f)*1.3333f,z=(k+.5f)*1.3333f,sn=lean(L),cs=sqrtf(1-sn*sn);float y=bilin(bed,x,z);Src s;s.p={x+windX*sn*L*.5f,y+.3f+cs*L*.5f,z+windZ*sn*L*.5f};s.P=.30f*Q;s.L=L;src_.push_back(s);
   // radiation to the ground, and hot gas lying over the ground downwind
   int R=(int)(1.5f+cl(L*1.6f+2,2,7)/FD);int ci=(int)(s.p.x/FD),ck=(int)(s.p.z/FD);for(int b=-R;b<=R;b++)for(int a=-R;a<=R;a++){int I=ci+a,Z=ck+b;if(I<0||Z<0||I>=FX||Z>=FZ||a*a+b*b>R*R)continue;int c=Z*FX+I;if(fm[c]<=0)continue;float dx=(I+.5f)*FD-s.p.x,dz=(Z+.5f)*FD-s.p.z,dy=bed[C(I*2,Z*2)]+.15f-s.p.y;float r2=dx*dx+dz*dz+dy*dy+.35f;fqin[c]+=s.P/(12.566f*r2)*(.35f+.65f*-dy/sqrtf(r2));}
   for(int b=-1;b<3;b++)for(int a=-1;a<3;a++){int I=i*2+a,Z=k*2+b;if(I<0||Z<0||I>=FX||Z>=FZ)continue;int c=Z*FX+I;fcv[c]=fmaxf(fcv[c],20);} // the foot of the flame licks its neighbours
   float reach=sn*L*(.75f+U*.10f);if(reach>.3f){int n=(int)ceilf((reach+1)/FD);for(int q=1;q<=n;q++)for(int l=-1;l<=1;l++){float X_=x+windX*q*FD-windZ*l*FD,Z_=z+windZ*q*FD+windX*l*FD;if(X_<0||Z_<0||X_>=WX||Z_>=WZ)continue;int c=FC(X_,Z_);float up=cl((bed[C((int)(X_*IDX),(int)(Z_*IDX))]-y)/(q*FD),-.5f,.6f);float f=(40+5.f*U)*fmaxf(0,1-q*FD/(reach+1))*(1+1.3f*up)*(l?.75f:1);if(f>fcv[c])fcv[c]=f;}}}
 // 2. trees and buildings are flames too
 litTrees=litPieces=0;for(size_t t=0;t<R_.size();t++)if(to_[t].on&&R_[t].alive){litTrees++;float Q=to_[t].q;totalQ+=Q;float L=flameL(Q,1.6f*R_[t].s),sn=lean(L);src_.push_back({R_[t].pos+V3{windX*sn*L*.4f,.6f+L*.3f,windZ*sn*L*.4f},.3f*Q,L});}
 for(size_t i=0;i<P.size();i++)if(po[i].on&&P[i].cl>=0){litPieces++;totalQ+=po[i].q;src_.push_back({pc_(i)+V3{0,.7f,0},.26f*po[i].q,1.5f});}
 for(size_t b=0;b<H.size();b++)if(in_[b].on){totalQ+=in_[b].q;src_.push_back({{H[b].x,H[b].y+H[b].H*.8f,H[b].z},.16f*in_[b].q,3});}
 for(size_t q=0;q<src_.size();q++){Src&s=src_[q];if(s.P<150)continue;if(q>=(size_t)0&&s.L>0){ // big objects also heat the ground round them
   bool tile=q<src_.size()-(litTrees+litPieces+0)&&false;(void)tile;}}
 {size_t first=src_.size();size_t cnt=0;for(size_t b=0;b<H.size();b++)cnt+=in_[b].on;first-=litTrees+litPieces+cnt;for(size_t q=first;q<src_.size();q++){Src&s=src_[q];int R=9,ci=s.p.x/FD,ck=s.p.z/FD;for(int b=-R;b<=R;b++)for(int a=-R;a<=R;a++){int I=ci+a,Z=ck+b;if(I<0||Z<0||I>=FX||Z>=FZ||a*a+b*b>R*R)continue;int c=Z*FX+I;if(fm[c]<=0)continue;float dx=a*FD,dz=b*FD,dy=bed[C(I*2,Z*2)]-s.p.y;float r2=dx*dx+dz*dz+dy*dy+.6f;fqin[c]+=s.P/(12.566f*r2)*.7f;}}}
 // 3. the ground
 for(int c=0;c<FN;c++){float base=fm0[c]*FU[ft_[c]].mc;if(fw_[c]>base+.01f&&!fb[c])fw_[c]-=(fw_[c]-base)*dt*.0035f/wetHold;float q=fqin[c]+fcv[c];if(fm[c]<=0||(!fb[c]&&q<.4f&&fT[c]<TAIR+2))continue;const Fuel&f=FU[ft_[c]];float net=q*f.grab-.036f*(fT[c]-TAIR);if(fb[c])net+=fminf(26,.030f*fq[c]);if(fret[c]>.4f&&!fb[c])net=fminf(net,3); // retardant
   if(h[C((c%FX)*2,(c/FX)*2)]>.004f)fw_[c]=fmaxf(fw_[c],.5f);
   const float fi=fb[c]?1:f.fine;if(fT[c]>=100&&fw_[c]>0&&net>0){float e=fminf(net*dt/LV/fi,fw_[c]);fw_[c]-=e;net-=e*fi*LV/dt;}
   else if(fb[c]&&fw_[c]>.02f){ /* water thrown on a burning cell boils and takes the heat with it */ }
   if(fw_[c]>.02f&&fT[c]>100){float ex=fminf(fw_[c],(fT[c]-100)*(fm[c]*1.8f+.05f)/LV+ (fb[c]?.35f*dt:0));fw_[c]-=ex;fT[c]-=ex*LV/(fm[c]*1.8f+.12f);if(fT[c]<100)fT[c]=100;}
   fT[c]+=net*dt/((fm[c]*1.8f+fw_[c]*4.2f)*fi+.05f);fT[c]=cl(fT[c],TAIR,850);
   if(!fb[c]&&fT[c]>=f.tig&&fm[c]>.03f){fb[c]=true;fage[c]=0;}
   if(fb[c]){fage[c]+=dt;if(fT[c]<f.tig-90){fb[c]=false;fq[c]=0;if(fm[c]>fm0[c]*.12f){knocked++;{int t=ft_[c];bool deep=t==3||t==4;smol_[c]=deep?.75f+.25f*rnd():rnd()<.4f?.35f+.3f*rnd():0;} /* grass is thin and cools fast; brush and the litter under trees hold heat */ }continue;} /* put out, but still hot inside */float r=fm0[c]/f.tau*cl(fage[c]*.6f+.15f,0,1);float d=fminf(fm[c],r*dt);fm[c]-=d;fq[c]=d/dt*f.H*.8f;if(rnd()<dt*(ft_[c]>=3&&ft_[c]<5?.0011f:.0006f)*U*gust*gust)spark({(c%FX+.5f)*FD,bed[C(c%FX*2,c/FX*2)]+1.5f,(c/FX+.5f)*FD},.6f,6);if(fm[c]<fm0[c]*.06f){fm[c]=0;fb[c]=false;fq[c]=0;}}}
 // hot spots: the ground is out but still hot inside. Water on top first has to steam away, which costs the spot its heat. Once it is dry
 // and there is unburnt, dry fuel beside it, it may start to warm up: that takes 4.5 s of real time whatever the pace, the player sees it, and any water stops it.
 {const float REKINDLE=4.5f*TS;for(int c=0;c<FN;c++){if(fb[c]){flr_[c]=0;continue;}if(smol_[c]<=0){flr_[c]=0;continue;}const Fuel&f=FU[ft_[c]];float ex=extra(c);bool wet=ex>=DAMP;
   if(flr_[c]<=0||wet)smol_[c]=fmaxf(0,smol_[c]-dt*(wet?.020f:.016f));if(ex>0)fw_[c]-=ex*dt*.18f*smol_[c];if(wet){flr_[c]=0;continue;}
   if(flr_[c]>0){flr_[c]+=dt/REKINDLE;if(flr_[c]>=1){fb[c]=true;fT[c]=f.tig+220;fage[c]=0;fw_[c]*=.2f;smol_[c]=flr_[c]=0;}continue;}
   if(smol_[c]<=.35f||!canCatch(c)||rnd()>dt*RK*smol_[c]*dry_)continue;int x=c%FX,z=c/FX,near=0;bool other=false;
   for(int b=-4;b<=4&&!other;b++)for(int a=-4;a<=4;a++){int I=x+a,K=z+b;if(I<0||K<0||I>=FX||K>=FZ||!(a||b))continue;int q=K*FX+I;if(flr_[q]>0||fb[q]){other=true;break;}if(abs(a)<2&&abs(b)<2)near+=canCatch(q);}
   if(!other&&near>=3)flr_[c]=.001f;}}
 // 4. trees: the leaves dry out first, then the whole crown goes up at once
 auto flux=[&](V3 p,V3 n,bool dir,int skip){float s=0;for(auto&q:src_){V3 d=q.p-p;float r2=dot(d,d);if(r2>240)continue;float v=1;if(dir)v=fmaxf(.10f,dot(d,n)/sqrtf(r2+.01f));s+=q.P/(12.566f*(r2+.5f))*v;}(void)skip;return s;};
 for(size_t t=0;t<R_.size();t++){Prop&r=R_[t];if(r.kind||!r.alive||felled_[t]>0)continue;Obj&o=to_[t];if(o.fuel<=0)continue;float s=r.s;if(!o.on){V3 p=r.pos;p.y+=.3f;float q=flux(p,{0,0,0},false,0);int tx=(int)cl(p.x/1.3333f,0,TX-1),tz=(int)cl(p.z/1.3333f,0,TZ-1);float fl=th_[tz*TX+tx];if(fl>1.2f*s)q+=42*cl((fl-1.2f*s)/1.5f,0,1);o.qin=q;float net=q*.8f-.03f*(o.T-TAIR);float mc=.35f; // only the fine outer needles have to reach the ignition point
     if(o.T>=100&&o.w>0&&net>0){o.w-=fminf(o.w,net*dt/LV);net*=.1f;}o.T=cl(o.T+net*dt/(mc*1.8f+o.w*4),TAIR,500);if(o.T>300){o.on=true;o.age=0;}}
   else{o.age+=dt;o.w=fmaxf(0,o.w-dt*.10f);if(o.w>.55f){o.on=false;o.T=90;o.q=0;continue;}float ramp=cl(o.age/3,.1f,1)*cl(o.fuel*3.5f,.25f,1);o.q=9500*s*s*ramp;o.fuel-=dt/17*ramp;if(rnd()<dt*1.5f*s*gust*gust)spark(r.pos+V3{(rnd()-.5f)*s,1.4f*s,(rnd()-.5f)*s},1,9);if(o.fuel<=0){o.fuel=0;o.on=false;o.q=0;}}}
 // 5. houses, piece by piece
 const float hd=dt*HS;for(size_t bi=0;bi<H.size();bi++){Building&b=H[bi];Inner&n=in_[bi];float any=0,dm=0,tot=0;bool near=n.on;V3 bc={b.x,b.y+b.H*.5f,b.z};if(!near)for(auto&s:src_){V3 d=s.p-bc;if(dot(d,d)<200){near=true;break;}}
   for(int i=b.p0;i<b.p1;i++){Obj&o=po[i];Piece&p=P[i];tot+=p.A;dm+=p.A*(p.cl>=0&&K[p.cl].alive&&K[p.cl].fixed?1-o.fuel:1);if(p.cl<0||!K[p.cl].alive){o.on=false;continue;}if(!near&&o.T<TAIR+3&&!o.on)continue;bool burnable=p.mat==WOOD||p.mat==ROOF;const Cluster&k=K[p.cl];V3 c=pc_(i),N=rot(k.q,p.N);if(N.y<-.5f)N=-1.f*N;float q=flux(c+.3f*N,N,true,i);
     {float nb=0;for(int e:adj[i]){if(!B[e].on)continue;int j=B[e].a==i?B[e].b:B[e].a;if(j>=0&&po[j].on){float up=cl((c.y-pc_(j).y)*.6f,-.7f,1);nb+=15+13*up;}}q+=fminf(nb,38);}if(n.on)q+=34*cl(n.heat,0,1);if(near&&nextG>0)q+=nextDoor(c,(int)bi);o.qin=q;
     if(!burnable){o.T+=(q*18-(o.T-TAIR))*fminf(1,hd*.01f);if(o.T>380){o.fuel=fmaxf(.30f,o.fuel-hd*.0016f);if((i+(int)(fclock*4))%8==0&&(!n.led||n.worst>.45f))weaken(i);}o.w=fmaxf(0,o.w-hd*.002f);continue;}
     float grab=p.mat==ROOF?.86f:.9f;float net=q*grab-.034f*(o.T-TAIR)-(o.on?0:0)+(o.on?14:0);if(o.w>0&&(o.T>95||o.on)){float e=fminf(o.w,(fmaxf(0,net)+(o.on?45:4))*hd/LV);o.w-=e;net-=e*LV/hd;if(o.on&&o.w>.08f)net-=170;}
     o.T=cl(o.T+net*hd/((p.mat==ROOF?4.6f:4.f)*1.7f+o.w*4.2f),TAIR,820);if(!o.on&&o.T>350&&o.fuel>.05f){o.on=true;o.age=0;o.out=0;}
     if(o.on){any+=p.A;o.age+=hd;if(o.T<250){o.on=false;o.q=0;continue;}float ramp=cl(o.age/30,.25f,1);o.q=210*p.A*ramp;float br=n.led?n.rate:1;o.fuel-=br*hd*ramp/(p.mat==ROOF?215.f:520.f);if((i+(int)(fclock*4))%6==0&&(!n.led||n.worst>.45f)){/* led: it holds until the bar is nearly empty */weaken(i);K[p.cl].dirty=true;}if(rnd()<dt*.02f*(p.mat==ROOF?2.5f:1))spark(c+.4f*N,.9f,6);if(o.fuel<.05f){o.fuel=0;o.on=false;o.q=0;event(c,0,.8f);drawn(i);}}}
   n.dmg=dm/tot;if(!n.on&&n.fuel>0){n.heat+=hd*(any/tot-.03f)*.10f;n.heat=cl(n.heat,0,1);if(n.heat>.35f){n.on=true;n.heat=.6f;}}
   if(!n.led&&bi<64&&inW[bi]>0){n.heat-=fminf(roomCap*dt,inW[bi]/roomKg);inW[bi]=0;}
   if(n.on&&n.led)n.q=5200*n.heat*(b.w*b.d/40);else if(n.on){n.heat=cl(n.heat+hd*.012f*roomGrow*(n.heat>0?1:0),-1,1);if(n.heat<=0){n.on=false;n.heat=-.6f;n.q=0;}else{n.q=5200*n.heat*cl(n.fuel*4,.2f,1)*(b.w*b.d/40);n.fuel-=hd/420*n.heat;if(n.fuel<=0){n.on=false;n.q=0;n.heat=-9;}}}if(n.dmg>n.worst)n.worst=n.dmg;}
 // 6. gas tanks: hot steel lets go
 for(size_t t=0;t<R_.size();t++){Prop&r=R_[t];if(r.kind!=5||!r.alive)continue;Obj&o=to_[t];float q=flux(r.pos,{0,0,0},false,0)+3.2f*nextDoor(r.pos,-1);float net=q-.02f*(o.T-TAIR);if(o.w>0&&o.T>60){o.w-=dt*.05f;net=-20;}o.T=cl(o.T+net*dt/14,TAIR,700);if(o.T>330){V3 p=r.pos;b3DestroyBody(r.id);r.alive=false;boom(p.x,p.y,p.z,7.5f,13);ignite(p.x,p.z,6,1);for(size_t u=0;u<R_.size();u++)if(R_[u].kind==0&&len(R_[u].pos-p)<7){to_[u].T=320;to_[u].w=0;}for(size_t i=0;i<P.size();i++)if(P[i].cl>=0&&len(pc_(i)-p)<6.5f&&(P[i].mat==WOOD||P[i].mat==ROOF)){po[i].T=500;po[i].w=0;}for(int e=0;e<40;e++)spark(p+V3{0,1,0},1,14);}}
 // 7. light on the surroundings
 static float g[45*72];for(int i=0;i<TX*TZ;i++)g[i]=tq[i];auto add=[&](V3 p,float Q){int a=(int)cl(p.x/1.3333f,0,TX-1),b=(int)cl(p.z/1.3333f,0,TZ-1);g[b*TX+a]+=Q;};for(size_t t=0;t<R_.size();t++)if(to_[t].on)add(R_[t].pos,to_[t].q*.6f);for(size_t i=0;i<P.size();i++)if(po[i].on&&P[i].cl>=0)add(pc_(i),po[i].q*.7f);for(size_t b=0;b<H.size();b++)if(in_[b].on)add({H[b].x,0,H[b].z},in_[b].q*.5f);
 for(int it=0;it<3;it++){for(int k=0;k<TZ;k++)for(int i=0;i<TX;i++){float s=0;for(int a=-2;a<=2;a++)s+=g[k*TX+(int)cl(i+a,0,TX-1)];gl2[k*TX+i]=s*.2f;}for(int k=0;k<TZ;k++)for(int i=0;i<TX;i++){float s=0;for(int a=-2;a<=2;a++)s+=gl2[(int)cl(k+a,0,TZ-1)*TX+i];g[k*TX+i]=s*.2f;}}
 for(int i=0;i<TX*TZ;i++)glow_[i]+=(g[i]/900-glow_[i])*fminf(1,dt*1.6f);fclock+=dt;}
static float nextDoor(V3 c,int self){if(nextG<=0)return 0;float s=0;for(size_t j=0;j<H.size();j++){if((int)j==self||!in_[j].on)continue;const Building&b=H[j];float cs=cosf(b.yaw),sn=sinf(b.yaw),ex=c.x-b.x,ez=c.z-b.z,p=fabsf(ex*cs-ez*sn)-b.w*.5f,q=fabsf(ex*sn+ez*cs)-b.d*.5f,d=hypotf(fmaxf(0,p),fmaxf(0,q));if(d>5.5f)continue;float l=hypotf(ex,ez)+.1f,lean=(ex*windX+ez*windZ)/l;s+=nextG*cl(in_[j].heat*1.5f-.3f,0,1)*(1-d/5.5f)*(1+.5f*lean*fminf(1.4f,windU/5));}return s;}
static float roofG=1;X void roofEmbers(float g){roofG=g;} // how readily flying embers light a dry roof
static void embersStep(float dt){for(size_t i=0;i<em.size();i++){Ember&e=em[i];float U=windU*gust*1.15f;float k=fminf(1,dt*1.8f);e.v.x+=(windX*U-e.v.x+(rnd()-.5f)*9)*k;e.v.z+=(windZ*U-e.v.z+(rnd()-.5f)*9)*k;e.v.y+=(-2.6f-e.v.y)*fminf(1,dt*1.1f);e.p=e.p+dt*e.v;e.life-=dt;bool dead=e.life<0||e.p.x<0||e.p.z<0||e.p.x>=WX||e.p.z>=WZ;
   if(!dead&&e.p.y<bilin(bed,e.p.x,e.p.z)+5.5f&&e.v.y<0){for(size_t b=0;b<H.size()&&!dead;b++){if(fabsf(e.p.x-H[b].x)>.6f*(H[b].w+H[b].d)||fabsf(e.p.z-H[b].z)>.6f*(H[b].w+H[b].d))continue;for(int i2=H[b].p0;i2<H[b].p1;i2++){if(P[i2].cl<0||P[i2].mat!=ROOF)continue;V3 d=e.p-pc_(i2);if(dot(d,d)<P[i2].hu*P[i2].hu*.8f&&fabsf(dot(d,rot(K[P[i2].cl].q,P[i2].N)))<.5f){dead=true;if(po[i2].w<.05f&&rnd()<.30f*roofG*e.m*cl((windU-4)/3.2f,.12f*(roofG-1),1.2f)) /* embers need wind to keep them glowing */{po[i2].T=fmaxf(po[i2].T,480);event(e.p,33,1);}else if(po[i2].w<.05f)po[i2].T+=25;break;}}}}
   if(!dead&&e.p.y<=bilin(bed,e.p.x,e.p.z)+.1f){dead=true;int c=FC(e.p.x,e.p.z);const Fuel&f=FU[ft_[c]];float mc=fw_[c]/fmaxf(.01f,fm[c]);if(!fb[c]&&fm[c]>.1f&&fret[c]<.4f&&mc<.22f&&extra(c)<DAMP&&rnd()<(ft_[c]==2?.55f:.28f)*cl((windU-2.6f)/2.6f,0,1)*e.m*(1-mc*4)){fb[c]=true;fT[c]=f.tig+260;fage[c]=0;fw_[c]*=.1f;smol_[c]=flr_[c]=0;event(e.p,32,1);}}
   if(dead){em[i]=em.back();em.pop_back();i--;}}}
X int emberCount(){return em.size();}X float*embers(){for(size_t i=0;i<em.size();i++){eo[i*4]=em[i].p.x;eo[i*4+1]=em[i].p.y;eo[i*4+2]=em[i].p.z;eo[i*4+3]=cl(em[i].life,0,1);}return eo;}
// flames for the page, far to near: x y z, height, width, phase, heat, kind (0 ground 1 tree 2 house)
static float fo[900*8];static int nfo=0;
static float looseSize(int i){return cl(1-po[i].out,0,1)*cl((po[i].T-200)/200,.3f,1);}
X int flames(){nfo=0;auto put=[&](V3 p,float L,float W,float ph,float q,int k){if(nfo<900&&L>.2f){float*o=fo+8*nfo++;o[0]=p.x;o[1]=p.y;o[2]=p.z;o[3]=L;o[4]=W;o[5]=ph;o[6]=q;o[7]=k;}};
 for(int k=0;k<TZ;k++)for(int i=0;i<TX;i++){float L=th_[k*TX+i];if(L<.22f)continue;uint32_t r=(k*7919+i*104729)*2654435761u;float a=(r>>8&255)/255.f,b=(r>>16&255)/255.f;float x=(i+.2f+.6f*a)*1.3333f,z=(k+.2f+.6f*b)*1.3333f;put({x,bilin(bed,x,z)-.05f,z},L*(.75f+.5f*b),1.5f+L*.34f,a,1,0);}
 for(size_t t=0;t<R_.size();t++)if(to_[t].on&&R_[t].alive){float s=R_[t].s,L=flameL(to_[t].q,1.6f*s)+1.2f*s;float a=t*.37f;put(R_[t].pos+V3{0,-1.3f*s,0},L+1.6f*s,2.6f*s,a-floorf(a),1,1);put(R_[t].pos+V3{.5f*s,-.2f*s,.25f*s},L*.7f,1.8f*s,a*1.7f-floorf(a*1.7f),1,1);}
 for(size_t i=0;i<P.size();i++)if(po[i].on&&P[i].cl>=0&&K[P[i].cl].alive){V3 c=pc_(i),N=rot(K[P[i].cl].q,P[i].N);if(N.y<0)N=-1.f*N;float a=i*.618f;float g=cl(po[i].age/40,.25f,1);float L=(in_[P[i].bl].led?.5f*looseSize(i):1)*(P[i].mat==ROOF?5.4f:3.6f)*g*(.7f+.6f*(a*3-floorf(a*3)));if(P[i].mat!=ROOF&&K[P[i].cl].fixed&&N.z<-.5f)continue;put(c+.25f*N+V3{0,-.35f*P[i].ext.y,0},L+.6f*P[i].ext.y,1.5f*g+.4f*P[i].hu,a-floorf(a),1,2);}
 for(size_t b=0;b<H.size();b++)if(in_[b].on){float r=0,t=0;for(int i=H[b].p0;i<H[b].p1;i++)if(P[i].mat==ROOF){t+=1;if(P[i].cl<0||!K[P[i].cl].alive||!K[P[i].cl].fixed)r+=1;}float op=t>0?r/t:1; /* through a whole roof and the windows: round.jets */if(op>.1f){float L=flameL(in_[b].q,3)*(.55f+.6f*op)+1.5f;for(int q=0;q<6;q++){float a=b*.31f+q*.37f;put({H[b].x+(q-2.5f)*H[b].w*.15f,H[b].y+(r<t*.5f?H[b].H*.9f:.3f),H[b].z+((q&1)-.3f)*H[b].d*.2f},L*(.8f+.16f*((q*5)%4)),3.2f,a-floorf(a),1,2);}}}
 static std::vector<int>ix;ix.resize(nfo);for(int i=0;i<nfo;i++)ix[i]=i;std::sort(ix.begin(),ix.end(),[&](int a,int b){return fo[a*8+2]<fo[b*8+2];});static float t2[900*8];for(int i=0;i<nfo;i++)memcpy(t2+i*8,fo+ix[i]*8,32);memcpy(fo,t2,nfo*32);return nfo;}
X float*flameData(){return fo;}
static uint16_t ftx[FN*4],gtx[45*72*4];
X uint16_t*fireTex();X uint16_t*glowTex();
X float fireInfo(int k){switch(k){case 0:return litCells;case 1:return litTrees;case 2:return litPieces;case 3:return totalQ;case 4:return em.size();case 5:return gust*windU;case 6:return doused;case 7:{int n=0;for(auto&i:in_)n+=i.on;return n;}}return 0;}
X float damage(int b){return b<(int)in_.size()?in_[b].worst:0;}X int houseLit(int b){if(in_[b].on)return 2;for(int i=H[b].p0;i<H[b].p1;i++)if(po[i].on)return 1;return 0;}X float houseHeat(int b){float m=0;for(int i=H[b].p0;i<H[b].p1;i++)m=fmaxf(m,po[i].T);return m;}
X float treeFuel(int t){return to_[t].fuel;}X float treeOn(int t){return to_[t].on;}X float propHeat(int t){return to_[t].T;}
X int cellLit(float x,float z){return fb[FC(x,z)];}X float cellFuel(float x,float z){return fm[FC(x,z)];}X float cellWet(float x,float z){int c=FC(x,z);return fw_[c]/fmaxf(.05f,fm[c]);}
X float*pieceFire(){static float o[1600*4];for(size_t i=0;i<P.size();i++){o[i*4]=1-po[i].fuel;o[i*4+1]=cl((po[i].T-150)/500,0,1);o[i*4+2]=cl(po[i].w,0,1);o[i*4+3]=in_[P[i].bl].on?cl(in_[P[i].bl].heat,0,1):0;}return o;}
X uint16_t*halfs(){return ftx;}
X void leafy(int t,float w){to_[t].w=w/dry_;}
X float dbg(int k,int b){float s=0;int n=0;for(int i=H[b].p0;i<H[b].p1;i++){bool r=P[i].mat==ROOF;if(k==0&&!r)s+=po[i].fuel,n++;if(k==1&&r)s+=po[i].fuel,n++;if(k==2)s+=po[i].w,n++;if(k==3&&P[i].cl>=0&&K[P[i].cl].alive&&K[P[i].cl].fixed&&!r)s+=1,n=1;if(k==4&&P[i].cl>=0&&K[P[i].cl].alive&&K[P[i].cl].fixed&&r)s+=1,n=1;if(k==5&&po[i].on)s+=1,n=1;}if(k==6)return in_[b].heat;if(k==7)return in_[b].fuel;return n?s/n:0;}

// firefighters with hand tools and backpack pumps: cool what burns or smoulders within reach; returns how much was burning
// spots that are about to light again: x, y, z and how far along, from 0 to 1
static float wrm[60*4];X int warms(){int n=0;for(int c=0;c<FN&&n<60;c++)if(flr_[c]>0&&!fb[c]){float x=(c%FX+.5f)*FD,z=(c/FX+.5f)*FD;wrm[n*4]=x;wrm[n*4+1]=bilin(bed,x,z);wrm[n*4+2]=z;wrm[n*4+3]=flr_[c];n++;}return n;}X float*warmData(){return wrm;}
X int beat(float x,float z,float r,float kg){int n=0,hit[200],hn=0;for(int k=0;k<FZ;k++)for(int i=0;i<FX;i++){int c=k*FX+i;if((!fb[c]&&smol_[c]<=0)||hypotf((i+.5f)*FD-x,(k+.5f)*FD-z)>r)continue;if(fb[c])n++;if(hn<200)hit[hn++]=c;}for(int q=0;q<hn;q++)wetCell(hit[q],kg/hn);return n;}
X int knockedDown(){return knocked;}X void knockReset(){knocked=0;}
static float smo[90*3],smh[90];X int smoulders(){int n=0,m=0;for(int c=0;c<FN;c++)if(smol_[c]>.10f&&!fb[c])m++;int st=m/90+1,q=0;for(int c=0;c<FN&&n<90;c++)if(smol_[c]>.10f&&!fb[c]&&(q++%st)==0){float x=(c%FX+.5f)*FD,z=(c/FX+.5f)*FD;smo[n*3]=x;smo[n*3+1]=bilin(bed,x,z);smo[n*3+2]=z;smh[n]=smol_[c];n++;}return n;}X float*smoulderData(){return smo;}X float*smoulderHeat(){return smh;}
// how many are still hot enough to flare up
X int smoulderCount(){int m=0;for(int c=0;c<FN;c++)m+=smol_[c]>.35f&&!fb[c];return m;}
// which homes could this fire still reach over the ground? Walk outwards from every flame through anything that would burn;
// a gap of 2 m of bare, soaked, painted or burnt ground stops the walk. Bit i set = home i is still exposed.
static uint8_t seen_[FN];static int seed_[64],nseed=0;X void probe(float x,float z){if(nseed<64)seed_[nseed++]=FC(x,z);}X void probeClear(){nseed=0;}
X int exposed(){memset(seen_,0,sizeof seen_);static int st[FN];int n=0;auto can=[&](int c){int t=ft_[c];return t>1&&t!=6&&!(t==7)&&fm[c]>.05f&&fret[c]<.4f&&fw_[c]<fm[c]*1.1f+.02f;};for(int c=0;c<FN;c++)if(fb[c]||flr_[c]>0){seen_[c]=1;st[n++]=c;}for(int i=0;i<nseed;i++)if(!seen_[seed_[i]]){seen_[seed_[i]]=1;st[n++]=seed_[i];}
 while(n){int c=st[--n],x=c%FX,z=c/FX;for(int b=-2;b<=2;b++)for(int a=-2;a<=2;a++){int I=x+a,K=z+b;if(I<0||K<0||I>=FX||K>=FZ||a*a+b*b>5)continue;int q=K*FX+I;if(!seen_[q]&&can(q)){seen_[q]=1;st[n++]=q;}}}
 int mask=0;for(size_t b=0;b<H.size()&&b<31;b++){float hw=H[b].w*.5f+3.1f,hd=H[b].d*.5f+3.1f,cs=cosf(H[b].yaw),sn=sinf(H[b].yaw);int R=(int)((hw+hd)/FD)+1,ci=H[b].x/FD,ck=H[b].z/FD;for(int k=-R;k<=R&&!(mask>>b&1);k++)for(int i=-R;i<=R;i++){int I=ci+i,K=ck+k;if(I<0||K<0||I>=FX||K>=FZ||!seen_[K*FX+I])continue;float dx=(I+.5f)*FD-H[b].x,dz=(K+.5f)*FD-H[b].z,p=dx*cs-dz*sn,q=dx*sn+dz*cs;float ex=fmaxf(0,fabsf(p)-H[b].w*.5f),ez=fmaxf(0,fabsf(q)-H[b].d*.5f);if(ex*ex+ez*ez<3.1f*3.1f){mask|=1<<b;break;}}}return mask;}

// a building that is already burning when the call comes in: rooms alight, and the fire coming out through part of the walls and roof
// the page runs the fire inside building b: how hot it is (0 to 1) and how fast it burns away. Returns the kg of water that hit it since the last call
X float lead(int b,float heat,float rate){if(b<0||b>=(int)in_.size())return 0;Inner&n=in_[b];n.led=true;n.heat=heat;n.rate=rate;float w=b<64?inW[b]:0;if(b<64)inW[b]=0;return w;}
// put out the walls and the roof of building b within r of a point, and leave them wet
X void outAt(int b,float x,float y,float z,float r,float wet){for(int i=H[b].p0;i<H[b].p1;i++)if(P[i].cl>=0&&len(pc_(i)-V3{x,y,z})<r){Obj&o=po[i];o.on=false;o.q=0;o.T=fminf(o.T,90);o.w=fmaxf(o.w,wet);}}
// the flames on the walls and the roof of building b that the player can see: x y z size
static float lo_[400*4];X float*looseAt(){return lo_;}
X int loose(int b){int n=0;for(int i=H[b].p0;i<H[b].p1&&n<400;i++)if(po[i].on&&P[i].cl>=0&&K[P[i].cl].alive){V3 N=rot(K[P[i].cl].q,P[i].N);if(N.y<0)N=-1.f*N;if(P[i].mat!=ROOF&&K[P[i].cl].fixed&&N.z<-.5f)continue;V3 c=pc_(i)+.25f*N;float*o=lo_+4*n++;o[0]=c.x;o[1]=c.y;o[2]=c.z;o[3]=looseSize(i);}return n;}
// water on them: near = how much smaller they get within r of a point as the camera sees it, far = everywhere else on the building
X void douse(int b,float x,float y,float z,float r,float near,float far){for(int i=H[b].p0;i<H[b].p1;i++){Obj&o=po[i];if(!o.on||P[i].cl<0)continue;V3 N=rot(K[P[i].cl].q,P[i].N),d=pc_(i)-V3{x,y,z};if(N.y<0)N=-1.f*N;d.y+=.7f;float s=d.y*.841f+d.z*.54f;bool back=P[i].mat!=ROOF&&N.z<-.5f;o.out+=(back||dot(d,d)-s*s<r*r)?fmaxf(near,far):far;if(o.out>=1){o.on=false;o.q=0;o.T=80;o.w=1.1f;o.out=0;event(pc_(i),31,.8f);}}}
// all of the fire inside building b is out
X void outHouse(int b){Inner&n=in_[b];n.led=n.on=false;n.heat=-.6f;n.q=0;outAt(b,H[b].x,H[b].y,H[b].z,99,.9f);}
X void lightHouse(int b,float amount){if(b<0||b>=(int)H.size())return;Inner&n=in_[b];n.on=true;n.heat=cl(amount,.2f,1);int k=0;for(int i=H[b].p0;i<H[b].p1;i++)if(P[i].mat==WOOD||P[i].mat==ROOF){if((k++%7)<(int)(amount*3.5f)){po[i].T=520;po[i].w=0;po[i].on=true;po[i].age=8;}}}
X int propAlive(int t){return t<(int)R_.size()&&R_[t].alive;}
