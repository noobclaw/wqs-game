// Pass & Mime | macOS offline design plates. Run in this directory:
// TMPDIR="$PWD" clang++ -O3 -ffast-math -std=c++20 -fobjc-arc -Wall render.mm -o .render -framework Cocoa -framework QuartzCore -lz
// ./.render --badges    # only regenerate runtime art in badges/
// ./.render --ui        # UI plates and review sheet (after --badges)
// ./.render             # regenerate all design plates
#import <Cocoa/Cocoa.h>
#import <QuartzCore/QuartzCore.h>
#include <zlib.h>
#include <vector>
#include <array>
#include <algorithm>
#include <cmath>
#include <functional>
using namespace std;
using V=float __attribute__((ext_vector_type(3)));
using P=float __attribute__((ext_vector_type(2)));
using Byte=unsigned char;
using Pixels=vector<Byte>;
float dot(V a,V b){V v=a*b;return v.x+v.y+v.z;}
float dot(P a,P b){P v=a*b;return v.x+v.y;}
V unit(V a){return a/sqrtf(dot(a,a));}
float len(P a){return sqrtf(dot(a,a));}
float sq(float x){return x*x;}
float sat(float x){return clamp(x,0.f,1.f);}
float sm(float a,float b,float x){float s=sat((x-a)/(b-a));return s*s*(3-2*s);}
template<class T>T mix(T a,T b,float t){return a+(b-a)*t;}
V rgb(int c){return V{float(c>>16),float((c>>8)&255),float(c&255)}/255.f;}
float rand2(int x,int y){
 unsigned h=unsigned(x)*0x9E3779B1u+unsigned(y)*0x85ebca77u;
 h=(h^(h>>16))*0x7feb352du;h=(h^(h>>15))*0x846ca68bu;
 return (h^(h>>16))*2.3283064e-10f;
}
P rot(P p,float a){return P{p.x*cosf(a)+p.y*sinf(a),p.y*cosf(a)-p.x*sinf(a)};}
P at(P p,float x,float y,float a=0){return rot(p-P{x,y},a);}
float box(P p,float w,float h,float r){
 float x=fabsf(p.x)-w+r,y=fabsf(p.y)-h+r;
 return min(max(x,y),0.f)+len(P{max(0.f,x),max(0.f,y)})-r;
}
float oval(P p,float w,float h){return (len(p/P{w,h})-1)*min(w,h);}
float segment(P p,P a,P b){P v=b-a; p-=a;return len(p-v*sat(dot(p,v)/dot(v,v)));}
float blend(float a,float b,float k){return min(a,b)-.25f*sq(max(k-fabsf(a-b),0.f))/k;}
float star(P p,float r,int n=5,float inner=.52f,float fillet=.14f){
 float k=M_PI/n, a=fabsf(remainderf(atan2f(p.x,-p.y),k*2));
 float l=len(p),s=r*(1-fillet);
 P v={l*sinf(a),l*cosf(a)},b={s*inner*sinf(k),s*inner*cosf(k)};
 return copysignf(segment(v,P{0,s},b), v.x*(s-b.y)+(v.y-s)*b.x)-fillet*r;
}
float arcSmile(P p,float w,float rise,float radius){
 float r=(w*w+rise*rise)/(2*rise);p.y+=r-rise;p.x=fabsf(p.x);
 return (p.x*(r-rise)>w*p.y?len(p-P{w,r-rise}):fabsf(len(p)-r))-radius;
}
void chunk(FILE *f,const char *key,const Byte *b,unsigned n){
 unsigned s=htonl(n);fwrite(&s,4,1,f);fwrite(key,1,4,f);
 uLong h=crc32(0,(Byte*)key,4);
 if(n){fwrite(b,1,n,f);h=crc32(h,b,n);}
 s=htonl((unsigned)h);fwrite(&s,4,1,f);
}
// Emit truecolour PNG explicitly, stripping alpha only at the final opaque canvas.
void save(const char*name,const Pixels &a,int w,int h){
 FILE *f=fopen(name,"wb"); if(!f)abort();
 fwrite("\211PNG\r\n\032\n",1,8,f);
 Byte header[]={0,0,Byte(w>>8),Byte(w),0,0,Byte(h>>8),Byte(h),8,2,0,0,0};
 chunk(f,"IHDR",header,13);Byte intent=0;chunk(f,"sRGB",&intent,1);
 Pixels raw((3*w+1)*h);
 for(int y=0;y<h;y++){
  Byte *b=raw.data()+y*(3*w+1); *b++=1;
  for(int x=0;x<w;x++){int j=4*(w*y+x);if(a[j+3]!=255)abort();
   for(int c=0;c<3;c++)*b++=a[j+c]-(x?a[j+c-4]:0);}
 }
 uLong n=compressBound(raw.size());Pixels comp(n);
 compress2(comp.data(),&n,raw.data(),raw.size(),6);
 chunk(f,"IDAT",comp.data(),n);chunk(f,"IEND",nullptr,0);fclose(f);
 fprintf(stderr,"%s   %d × %d\n",name,w,h);
}
enum Mat{Ground,Ceramic,Metal,Gold,Inset,Glass,Sand,Satin};
struct Surface{
 float z=0;int color=0;Mat mat=Ground;int part=0;
 void plane(float h,int c,Mat m,int id=1){if(h>z)*this={h,c,m,id};}
 void bevel(float d,float top,float r,int c,Mat m=Ceramic,int id=1,float depth=1){
  if(d>0)return;
  float u=sat(1+d/r);
  plane(top-depth*r*(1-sqrtf(1-u*u)),c,m,id);
 }
 void ball(P p,float x,float y,float w,float h,float z,int c,Mat m=Ceramic,float depth=.62){
  P q=(p-P{x,y})/P{w,h};float t=1-dot(q,q);
  if(t>=0)plane(z+sqrtf(t)*min(w,h)*depth,c,m);
 }
};
const int gold=0xffc261,pearl=0xfff5da,red=0xf45032,ink=0x282039;
void sparkle(Surface &s,P p,float x,float y,float r,float a=0){
 P q=at(p,x,y,a);
 s.bevel(star(q,r,4,.31,.09),74+r*.64f-len(q)*.33f,r*.185f,gold,Gold,5);
}
// Two convex shells. Signed distances control machined rims, recessed
// expression cutouts and paired enamel inlays on the cheeks.
void mask(Surface &s,P p,bool front){
 P q=front?at(p,661,593,.305):at(p,336,395,-.315);
 q/=front?.986f:.926f;
 if(fabsf(q.x)>325||fabsf(q.y)>340)return;
 float y=q.y,x=fabsf(q.x);
 float d=box(P{x+max(y+65.f,0.f)*.115f+sq(max(0.f,y+85))*.00042f,
             y+sq(x)*.00055f},266,307,156);
 d=blend(d,oval(P{x,y-105},205,207),36);
 float z=(front?352:181)-sq(x)*.00114f-sq(y)*.00065f+(front?1:-1)*.071f*q.x;
 int id=front?2:1;
 int edge=front?0x9d261b:0x106357,body=front?0xf65332:0xfff3ce;
 float side=box(P{x+max(y+40.f,0.f)*.115f+sq(max(0.f,y+60))*.00042f,
             y-25+sq(x)*.00055f},267,307,156);
 side=blend(side,oval(P{x,y-130},205,207),36);
 s.bevel(side,z-63,30,edge,Metal,id);
 s.bevel(side+4,z-54,18,gold,Gold,id);
 if(d>0)return;
 float eyes,mouth;
 P e={x-111,y+62};
 if(front){
  eyes=q.x<0?oval(e,34,55):arcSmile(-e-P{0,-7},47,31,18);
  mouth=max(oval(P{q.x,y-70},111,106),-y+68-sq(x)*.0017f);
  mouth=-blend(-mouth,-(oval(P{q.x,y-106},114,76)),22);
 }else{
  eyes=arcSmile(-e-P{0,-6},50,33,19);
  mouth=arcSmile(P{q.x,y-66},101,65,24);
 }
 float cut=min(eyes,mouth);
 if(cut<1){
  int c=front?0x571a25:0x09473f;
  if(front && mouth<0 && oval(P{q.x-12,y-182},69,43)<0)c=0xff8360;
  s.plane(z-32+min(0.f,cut)*.15f,c,Inset,id);
 }
 s.bevel(max(d+1,-cut),z-13,11,front?0xb62f1d:0x168574,Metal,id);
 s.bevel(max(d,-cut+3),z,mix(11.f,37.f,sm(14,55,cut)),body,front?Metal:Ceramic,id);
 if(d<-60&&cut>16){
  if(!front)s.bevel(oval(P{x-164,y-12},33,20),z+2,6,0xf4976c,Satin,id);
  else s.bevel(star(P{x-166,y-21},33,4,.34,.09),z+5,6,gold,Gold,id);
 }
}
void twins(Surface &s,P p){
 mask(s,p,false);mask(s,p,true);
 sparkle(s,p,749,149,68,.16);sparkle(s,p,859,209,32,.09);
 sparkle(s,p,199,805,62,-.14);
}
float bubble(P q){
 float d=box(q,384,306,225);
 P t=at(q,-186,296,.12);
 float tail=min(segment(t,P{-63,99},P{-60,-77}),segment(t,P{-63,99},P{118,-77}));
 if(t.y>-77&&t.x>-63+.017f*(99-t.y)&&t.x<-63+1.0284f*(99-t.y))tail=-tail;
 tail-=7;
 return blend(d,tail-19,54);
}
void charm(Surface &s,P p){
 P q=at(p,510,454,-.148);
 float z=242-sq(q.x)*.00035f-sq(q.y)*.00043f-q.x*.07f;
 float d=bubble(q);
 s.bevel(bubble(q-P{11,57}),z-85,44,0xe99833,Gold,1);
 s.bevel(bubble(q-P{7,35}),z-61,25,gold,Gold,1);
 s.bevel(d-3,z-42,21,0xffd68a,Gold,1);
 s.bevel(d+5,z,62,red,Metal,1);
 if(d>0)return;
 s.bevel(fabsf(d+47)-3,z-1,3,0xffaf56,Gold,1);
 P a=q-P{0,20};
 float f=star(a,242,5,.54,.158);
 float t=z+64-.00056f*dot(a,a);
 s.bevel(f-13,z+13,12,0xb03121,Metal,1);
 s.bevel(f-7,z+24,11,gold,Gold,1);
 s.bevel(f,t,32,pearl,Ceramic,3);
 P b={fabsf(a.x),a.y};
 float face=min(oval(b-P{63,-13},16,27),arcSmile(a-P{0,35},34,23,10));
 if(face<0)s.plane(t+3,ink,Inset,3);
 s.bevel(oval(b-P{93,24},20,13),t+2,4,0xff9574,Satin,3);
 for(P b:{P{268,-132},P{-269,84}}){
  float r=b.x<0?39:54;
  s.bevel(star(rot(q-b,.13),r,4,.3,.08),z+19-len(q-b)*.23f,9,gold,Gold,4);
 }
}
constexpr float angle=.245;
float neck(float y){
 float t=sat((fabsf(y)-6)/305);
 return 32+198*(t*t*(3-2*t))+.12f*min(30.f,fabsf(y));
}
float cap(P q,float y,float w,float h,float r){
 return box(P{q.x,q.y-y+sq(q.x/w)*30},w,h,r);
}
void timer(Surface &s,P p){
 P q=at(p,493,508,angle);
 float x=q.x,y=q.y,r=neck(y);
 if(fabsf(y)<332&&fabsf(x)<r){
  float front=sqrtf(r*r-x*x);
  s.plane(276+front,0xff8364,Glass,1);
 }
 for(int i:{-1,1}){
  float z=555-.00063f*sq(x);
  s.bevel(cap(q,310*i+21,248,25,19),z-42,17,0xcf7527,Gold,2);
  s.bevel(cap(q,330*i+23,275,35,28),z-21,28,0xffca70,Gold,2);
  s.bevel(cap(q,355*i+32,289,44,36),z,38,0xf9bd5c,Gold,2);
  s.bevel(cap(q,355*i+50,286,3,3),z+1,3,0xbc7222,Gold,2);
  s.bevel(cap(q,355*i+43,286,3,3),z+1,3,0xffea9a,Gold,2);
 }
 s.bevel(oval(q-P{0,-371},273,53),605-.00048f*sq(x)-sq(y+371)*.009f,18,0xffd887,Gold,2);
 s.bevel(oval(q-P{0,-372},233,39),611-.00048f*sq(x)-sq(y+371)*.009f,9,0xd79237,Gold,2);
 P a=at(p,713,686,.205);
 float f=star(a,186,5,.54,.135);
 float z=676-.0013f*dot(a,a);
 s.bevel(star(a-P{2,16},186,5,.54,.135),z-24,16,0xb1641a,Gold,3);
 s.bevel(f,z,21,gold,Gold,3);
 s.bevel(f+21,z+4,10,0xffe397,Gold,3);
 s.bevel(f+28,z+11,13,0xf45132,Metal,3);
 s.bevel(f+41,z+32-len(a)*.12f,21,0xffca55,Gold,3);
 sparkle(s,p,184,385,70,-.14);sparkle(s,p,270,274,32,.18);
 sparkle(s,p,854,441,48,.16);
}
// View space uses +Y down, +Z towards camera. Sample softbox reflections
// on the reflected view ray. Broad lobes simulate a satin clear coat.
float lobe(V v,V l,float k){return expf(k*(dot(v,unit(l))-1));}
float panel(V v,float x,float y,float w,float h,float soft){
 return sm(soft,-soft,box(P{v.x-x,v.y-y},w,h,min(w,h)*.55f));
}
V light(V n,V c,Mat mat,P p,float ao,float shadow,float noise){
 V key=unit(V{-.61,-.83,.78}),view={0,0,1};
 float nd=dot(n,key),nv=sat(n.z);
 V refl=n*(2*nv)-view;
 float edge=powf(1-nv,3.2f);
 bool metal=mat==Gold,gloss=mat==Ceramic;
 float rough=gloss?.052f:mat==Glass?.065f:metal?.117f:.185f;
 float spec=panel(refl,-.48,-.55,.286,.123,rough)*sm(-.15,.3,refl.z)
    +.85f*panel(refl,.81,-.16,.063,.44,rough)*sm(-.22,.28,refl.z)
    +.48f*panel(refl,-.86,.12,.048,.32,rough)*sm(-.3,.25,refl.z);
 float highlight=lobe(refl,V{-.53,-.73,.58},9)*.43+spec*.77+
  .52f*lobe(refl,V{.65,-.63,-.4},21)+.34f*lobe(refl,V{.16,.81,-.6},18);
 float diffuse=.53f+.61f*nd+.12f*max(0.f,-n.y);
 V bounce=mix(V{1,.91,.83},V{.73,.81,1},sat(n.x*.6+.44));
 V base=c*(.32f+.72f*max(0.f,diffuse)*shadow)+bounce*.09f*(1.f-nv);
 if(metal){
  float u=refl.x+.27f*refl.y;
  float band=.25f*sinf(u*10+.5)+.11f*cosf(u*16+2)+.1f*sinf(u*24-.4);
  float env=.81f-.22f*refl.y+band+.26f*nd-.22f*sm(.18,.35,refl.y);
  float brush=rand2(int(p.x*.14),int(p.y-p.x*.22))-.5;
  base=c*(env+brush*.067f)+V{.11,.034,.01};
  highlight+=.34*panel(refl,.25,-.38,.08,.65,.08)+.23*panel(refl,-.5,.08,.08,.72,.16);
 }
 if(mat==Inset){base=c*(.94f+.15f*nd);highlight*=.045;}
 if(mat==Satin)highlight*=.23;
 if(mat==Metal)highlight*=.44;
 if(gloss)highlight*=.43;
 if(mat==Glass){base=c;highlight*=.87;}
 float rim=edge*(mat==Inset?.08f:.63f)+.18f*lobe(n,V{.8,-.5,.25},14);
 V out=base*ao+V{1,.97,.91}*(highlight*shadow*ao+rim*ao);
 for(int i=0;i<3;i++) if(out[i]>.88f)out[i]=1-.12f*expf((.88f-out[i])/.15f);
 return out+noise*(metal?.032f:gloss?.012f:.019f);
}
V backdrop(int scene,P p,float noise){
 float r=len((p-P{362,294})/880.f);
 V c;
 if(scene==0)c=mix(rgb(0xfff4d2),rgb(0xf19d62),sat(r*.95f));
 else if(scene==1)c=mix(rgb(0x56477f),rgb(0x15152f),sat(r*1.14f));
 else c=mix(rgb(0xbff5dd),rgb(0x137775),sat(r*.95f));
 return c+noise*(scene==1?.033f:.014f);
}
// Refract an orthographic ray through the front of the glass to the
// sand plane. Focus bands depend on the change in ray density.
P through(P q){
 float r=neck(q.y),a=clamp(q.x/r,-.999f,.999f);
 float b=sqrtf(1-a*a),s=-(neck(q.y+.5)-neck(q.y-.5));
 V n=unit(V{a,b*s,b});float eta=1/1.46f;
 V t=V{0,0,-eta}+n*(eta*n.z-sqrtf(1-eta*eta*(1-n.z*n.z)));
 return q+P{t.x,t.y}*((r*b+10)/max(.1f,-t.z));
}
V glass(P p,float noise){
 P q=at(p,493,508,angle),v=through(q);
 float a=fabsf(q.x/neck(q.y)),x=v.x,y=v.y;
 float jac=fabsf(through(q+P{.5,0}).x-through(q-P{.5,0}).x);
 float focus=.32f*expf(-6*jac);
 V bg=backdrop(2,p+rot(v-q,-angle)*2,noise);
 V c=mix(bg,rgb(0xff846e),.46f+.26f*a);
 c+=V{.14,.11,.08}*(1-a*a);
 float top=-160-.14f*x;
 float pile=111+fabsf(x)*.57f;
 float sand=min(max(top-y,y+fabsf(x)*.82f-13),max(-y,pile-y));
 if(y>0)sand=min(sand,fabsf(x+noise*2)-4+noise*6-13*sm(29,0,y));
 if(sand<0){
  c=mix(rgb(0xff7840),rgb(0xb41c21),sat(.52f+.56f*q.x/neck(q.y)+.3f*cosf(y*.02)));
  c+=noise*.13f+V{.25,.19,.08}*sm(-20,0,sand);
 }
 if(oval(P{x,y-top},neck(top)*.85,24)<0)c=rgb(0xffad5b)+.14f*noise;
 float b=sm(.8,1,a);
 c+=V{1,.9,.86}*(.44f*expf(-sq((q.x/neck(q.y)+.665f)*13))+.38f*expf(-sq((a-.91f)*51)))*sm(22,140,fabsf(y));
 c=mix(c,rgb(0x9c3124),b*.54f)+V{1,.8,.5}*(focus+.44f*expf(-sq((a-.93f)*35))+.23f*expf(-sq((a-.78f)*16)));
 return c;
}
// Photon density on the studio sweep. Refract at both interfaces of
// the turned glass, discarding rays stopped by the brass end caps.
V transmit(V ray,V n,float eta){
 float c=-dot(n,ray),k=1-eta*eta*(1-c*c);
 if(k<=0||c<0)return V{0,0,0};
 return eta*ray+(eta*c-sqrtf(k))*n;
}
vector<float> caustics(){
 constexpr int w=1024;
 vector<float> map(w*w),tmp(w*w);
 auto normal=[](V p){return unit(V{p.x,neck(p.y)*(neck(p.y-.5)-neck(p.y+.5)),p.z});};
 V ray=unit(V{.62,.31,-1});
 for(int row=-620;row<=620;row++)for(int col=-470;col<=470;col++){
  float x=(col+rand2(col,row))*.5f,y=(row+rand2(row,col))*.5f,r=neck(y);
  if(fabsf(x)>=r)continue;
  V a={x,y,sqrtf(r*r-x*x)},n=normal(a),t=transmit(ray,n,1/1.46f);
  if(t.z>=0)continue;
  auto outside=[&](float u){V p=a+t*u;return p.z*p.z+p.x*p.x>sq(neck(p.y));};
  float lo=0,hi=8;
  while(hi<640&&!outside(hi)){lo=hi;hi+=8;}
  if(hi>=640)continue;
  for(int i=0;i<10;i++){
   float mid=(lo+hi)*.5;
   if(outside(mid))hi=mid;else lo=mid;
  }
  V b=a+t*hi;if(fabsf(b.y)>310)continue;
  V exitRay=transmit(t,-normal(b),1.46f);
  if(exitRay.z>-.12f)continue;
  V hit=b+exitRay*((-294-b.z)/exitRay.z);
  P screen=rot(P{hit.x,hit.y},-angle)+P{493,508};
  int i=screen.x,j=screen.y;
  if((unsigned)i>=w||(unsigned)j>=w)continue;
  float atten=sm(-132,-212,y)+sm(35,134,y)*sm(235,137,y);
  map[j*w+i]+=sat(-dot(n,ray))*(.05f+.2f*atten);
 }
 // A finite softbox and the rough exit surface diffuse the focal lines.
 for(int pass=0;pass<6;pass++){
  
  for(int y=0;y<w;y++)for(int x=0;x<w;x++){
   int i=w*y+x;float s=0;
   for(int k=-4;k<=4;k++)s+=map[pass%2?clamp(y+k,0,w-1)*w+x:y*w+clamp(x+k,0,w-1)];
   tmp[i]=s/9;
  }
  tmp.swap(map);
 }
 return map;
}
using Model=function<void(Surface&,P)>;
template<class F>void rows(int h,F f){
 dispatch_apply(h,dispatch_get_global_queue(QOS_CLASS_USER_INITIATED,0),^(size_t y){f(int(y));});
}
Pixels render(int scene,int w,int aa,Model model){
 int n=w*aa;float du=1024.f/n;
 vector<Surface> field(n*n);
 vector<float> photons;if(scene==2)photons=caustics();
 rows(n,[&](int y){for(int x=0;x<n;x++)model(field[y*n+x],P{x+.5f,y+.5f}*du);});
 Pixels pix(w*w*4);
 rows(w,[&](int j){
 for(int i=0;i<w;i++){
  V sum=0;float alpha=0;
  for(int v=0;v<aa;v++)for(int u=0;u<aa;u++){
   int x=i*aa+u,y=j*aa+v;
   P p=P{x+.5f,y+.5f}*du;
   Surface s=field[y*n+x];float z=s.z;
   float noise=rand2(x,y)-.5f;
   auto get=[&](int a,int b){return field[clamp(b,0,n-1)*n+clamp(a,0,n-1)];};
   auto sample=[&](float a,float b){return get(x+int(roundf(a/du)),y+int(roundf(b/du))).z-z;};
   if(!s.part&&scene>=3)continue;
   alpha++;
   if(!s.part){
    V bg=backdrop(scene,p,noise);
    float occ=0;
    for(float k:{.42f,1.f}){
     float sc=scene==2?.59f:1.f;
     float l=k*sc;
     float shadow=0;
     for(int t=0;t<48;t++){
      float r=sqrtf((t+.5f)/48)*l*124;
      float a=t*2.39996f+noise*6.28f;
      shadow+=sm(12,125,sample(-45*l+r*cosf(a),-99*l+r*sinf(a)));
     }
     occ+=shadow/48*(k<.5?.19:.34);
    }
    if(scene==2){
     P q=at(p,493,508,angle);
     float band=len((q-P{120,368})/P{393,88});
     float flux=photons[1024*int(p.y)+int(p.x)];
     bg+=V{.72,.47,.25}*(1-expf(-flux*.94f));
     bg+=V{.41,.32,.16}*(expf(-sq((band-1)*10))+.42f*expf(-sq((band-.82f)*18)))*sm(-20,340,q.x);
    }
    sum+=bg*(1-V{.79,.97,1}*occ);continue;
   }
   auto slope=[&](int a,int b){
    float l=get(x-a,y-b).z-z,r=get(x+a,y+b).z-z;
    if(fabsf(l)>du*7||fabsf(r)>du*7)return (l>0||r>0)?(fabsf(l)<fabsf(r)?l:-r)/du:clamp((l-r)/du,-7.f,7.f);
    return (l-r)*(.5f/du);
   };
   V normal=unit(V{slope(1,0),slope(0,1),1});
   float occ=0,shadow=0;
   for(int t=0;t<12;t++){
    float a=(t+noise*.38f)*2.39996f;
    float dx=cosf(a),dy=sinf(a),h=0;
    for(float r:{5.f,16.f,43.f,102.f,204.f}){
     float dz=sample(dx*r,dy*r);
     h=max(h,(dz-.12f*r)/sqrtf(dz*dz+r*r)*(1-r/300));
    }
    occ+=h;
    float b=0;
    for(float r:{12.f,30.f,65.f,118.f,192.f}){
     float dz=sample(r*(-.62f+.43f*dx),r*(-.83f+.45f*dy));
     b=max(b,sm(.44f,1.15f,dz/r));
    }
    shadow+=b;
   }
   V c=s.mat==Glass?glass(p,noise):rgb(s.color);
   sum+=light(normal,c,s.mat,p,1-occ*.051f,1-shadow*.049f,noise);
  }
  int k=4*(j*w+i);
  for(int c=0;c<3;c++)pix[k+c]=roundf(clamp(sum[c],0.f,alpha)*255/(aa*aa));
  pix[k+3]=roundf(alpha*255/(aa*aa));
 }});return pix;
}
const char *files[]={"icon_a_masks.png","icon_b_bubble_gem.png","icon_c_party_emblem.png"};
using Str=NSString*;
using Real=CGFloat;
const int paper=0xfbf7f0,coral=0xe85d3f,textColor=0x1f242d,muted=0x6d7078,white=0xffffff,
 green=0x1e9e63,amber=0xe09f1f,deepGreen=0x11724d,brick=0xb23820;
NSColor* color(int c,Real opacity=1){
 V v=rgb(c);return [NSColor colorWithSRGBRed:v.x green:v.y blue:v.z alpha:opacity];
}
CGColorSpaceRef space=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
CGContextRef gc(){return NSGraphicsContext.currentContext.CGContext;}
void push(){[NSGraphicsContext saveGraphicsState];}
void pop(){[NSGraphicsContext restoreGraphicsState];}
void translate(Real x,Real y){CGContextTranslateCTM(gc(),x,y);}
struct Canvas{
 int w,h; Pixels bytes;CGContextRef context;
 Canvas(int width,int height,float scale=3):w(width*scale),h(height*scale),bytes(w*h*4){
  context=CGBitmapContextCreate(bytes.data(),w,h,8,w*4,space,kCGImageAlphaPremultipliedLast);
  push();[NSGraphicsContext setCurrentContext:[NSGraphicsContext graphicsContextWithCGContext:context flipped:YES]];
  translate(0,h);CGContextScaleCTM(gc(),scale,-scale);
  CGContextSetInterpolationQuality(gc(),kCGInterpolationHigh);
 }
 ~Canvas(){pop();CGContextRelease(context);}
 void write(const char *path){save(path,bytes,w,h);}
};
void drop(Real dy=5,Real blur=12,float opacity=.08,int c=textColor){
 CGContextSetShadowWithColor(gc(),CGSizeMake(0,-dy),blur,color(c,opacity).CGColor);
}
void rect(Real x,Real y,Real w,Real h,Real r,int c,float alpha=1,Real lw=0){
 NSBezierPath *path=[NSBezierPath bezierPathWithRoundedRect:NSMakeRect(x,y,w,h) xRadius:r yRadius:r];
 [color(c,alpha) set];if(lw){path.lineWidth=lw;[path stroke];}else [path fill];
}
void dotAt(Real x,Real y,Real r,int c,float alpha=1){rect(x-r,y-r,2*r,2*r,r,c,alpha);}
void gradient(Real x,Real y,Real w,Real h,int c1,int c2,Real angle=90,Real r=0){
 auto g=[[NSGradient alloc]initWithStartingColor:color(c1) endingColor:color(c2)];
 [g drawInBezierPath:[NSBezierPath bezierPathWithRoundedRect:NSMakeRect(x,y,w,h) xRadius:r yRadius:r] angle:angle];
}
void card(float x,float y,float w,float h,float r=22){
 push();drop(4,13);rect(x,y,w,h,r,white);pop();
}
NSFont *font(Real pt,Real weight, bool rounded=true){
 NSFont *f=[NSFont systemFontOfSize:pt weight:weight];
 if(!rounded)return f;
 return [NSFont fontWithDescriptor:[f.fontDescriptor fontDescriptorWithDesign:NSFontDescriptorSystemDesignRounded] size:pt]?:f;
}
const Real normalWeight=NSFontWeightRegular,medium=NSFontWeightMedium,semi=NSFontWeightSemibold,strong=NSFontWeightBold,heavy=NSFontWeightHeavy,black=NSFontWeightBlack;
Real label(Str s,Real x,Real y,Real size,Real weight=strong,int c=textColor,float align=.5,Real kern=0,bool rounded=true){
 NSDictionary *attr=@{NSFontAttributeName:font(size,weight,rounded),NSForegroundColorAttributeName:color(c),NSKernAttributeName:@(kern)};
 NSSize m=[s sizeWithAttributes:attr];
 [s drawAtPoint:NSMakePoint(x-m.width*align,y-m.height*.5) withAttributes:attr];
 return m.width;
}
void glyph(Str name,Real x,Real y,Real pt,int c=textColor,Real weight=semi){
 NSImage *img=[NSImage imageWithSystemSymbolName:name accessibilityDescription:nil];
 if(!img){fprintf(stderr,"Missing symbol %s\n",name.UTF8String);abort();}
 img=[img imageWithSymbolConfiguration:[NSImageSymbolConfiguration configurationWithPointSize:pt weight:weight]];
 NSSize size=img.size;
 push();CGContextBeginTransparencyLayer(gc(),nullptr);
 NSRect dest=NSMakeRect(x-size.width/2,y-size.height/2,size.width,size.height);
 [img drawInRect:dest fromRect:NSZeroRect operation:NSCompositingOperationSourceOver fraction:1 respectFlipped:YES hints:nil];
 [color(c) setFill]; NSRectFillUsingOperation(dest,NSCompositingOperationSourceIn);
 CGContextEndTransparencyLayer(gc());pop();
}
CGImageRef raster(const Pixels& pix,int w,int h){
 CGDataProviderRef provider=CGDataProviderCreateWithCFData((__bridge CFDataRef)[NSData dataWithBytes:pix.data() length:pix.size()]);
 CGImageRef img=CGImageCreate(w,h,8,32,w*4,space,kCGImageAlphaPremultipliedLast,provider,NULL,YES,kCGRenderingIntentDefault);
 CGDataProviderRelease(provider);return img;
}
void picture(CGImageRef image,float x,float y,float side){
 push();translate(x,y+side);CGContextScaleCTM(gc(),1,-1);
 CGContextDrawImage(gc(),CGRectMake(0,0,side,side),image);pop();
}
void linen(int w=390,int h=844,int c=paper){
 rect(0,0,w,h,0,c);
 int n=384; Pixels a(n*n*4);
 for(int i=0;i<n*n;i++){
  int v=rand2(i%n,i/n)>.5f?3:0;
  for(int j=0;j<3;j++)a[i*4+j]=v;
  a[i*4+3]=3;
 }
 CGImageRef img=raster(a,n,n);
 for(int y=0;y<h;y+=128)for(int x=0;x<w;x+=128)picture(img,x,y,128);
 CGImageRelease(img);
}
void status(){
 label(@"9:41",56,25,15,semi,textColor,.5,0,false);
 glyph(@"cellularbars",303,25,13);glyph(@"wifi",325,25,13);glyph(@"battery.100percent",351,25,19);
}
void indicator(float w=390,float h=844){rect((w-134)/2,h-13,134,5,2.5,textColor);}
void tile(CGImageRef image,Real x,Real y,int side){
 CALayer *l=[CALayer layer]; l.frame=CGRectMake(0,0,side,side);
 l.cornerCurve=kCACornerCurveContinuous;l.cornerRadius=side*.2237;
 l.masksToBounds=YES;l.contents=(__bridge id)image;l.contentsGravity=kCAGravityResize;
 l.minificationFilter=kCAFilterTrilinear;
 push();translate(x,y+side);CGContextScaleCTM(gc(),1,-1);drop(3,8,.18);
 CGContextBeginTransparencyLayer(gc(),nullptr);[l renderInContext:gc()];CGContextEndTransparencyLayer(gc());pop();
}
void comparison(CGImageRef *icons){
 Canvas page(1024,904,1);
 Str names[]={@"Twin Masks",@"Smile Gem",@"Party Timer"};
 for(int mode=0;mode<2;mode++){
  push();translate(0,mode*452);
  int fg=mode?white:textColor;
  gradient(0,0,1024,452,mode?0x31334a:0xffefdf,mode?0x10131c:0xdccfee,22);
  push();NSRectClip(NSMakeRect(0,0,1024,452));
  for(int i=0;i<3;i++){
   push();translate(640+i*16,610+i*48);CGContextRotateCTM(gc(),-.36);
   [color(mode?0x6678ab:0xffffff,.13+i*.06) setFill];
   [[NSBezierPath bezierPathWithOvalInRect:NSMakeRect(-820,-376,1640,752)] fill];pop();
  }
  pop();
  label(mode?@"Dark":@"Light",38,38,23,heavy,fg,0);
  label(@"Pass & Mime",982,38,18,strong,fg,1);
  label(@"180 px",40,169,16,strong,fg,0);
  label(@"60 px",40,358,16,strong,fg,0);
  for(int j=0;j<3;j++){
   float x=247+j*279;
   tile(icons[j],x-90,79,180);tile(icons[j],x-30,328,60);
   label([NSString stringWithFormat:@"%c   %@",'A'+j,names[j]],x,284,18,strong,fg);
   label(@"Pass & Mime",x,406,12,medium,fg,.5,0,false);
  }
  pop();
 }
 page.write("icon_comparison_sheet.png");
}
void icons(){
 Model models[]={twins,charm,timer};CGImageRef art[3];
 for(int i=0;i<3;i++){
  auto a=render(i,1024,2,models[i]);save(files[i],a,1024,1024);art[i]=raster(a,1024,1024);
 }
 comparison(art); for(auto a:art)CGImageRelease(a);
}
// Small enamel toys for the library. Each model is shaded with the same rig.
void toy(Surface &s,P p,int k){
 P q=at(p,512,512,k%2?-.14:.115);
 P b={fabsf(q.x),q.y};
 int pink=0xfa6682, orange=0xff982a, blue=0x469efa;
 float r=dot(q,q);
 float z=337-.00065f*r;
 switch(k){
 case 0:{ // Tiger
  s.ball(b,295,-238,148,151,73,orange);
  s.ball(b,295,-238,99,98,114,0x652c26);
  float d=oval(q-P{0,27},403,354);
  if(d>0)break;
  int base=orange;
  if(b.y<-130&& (b.x<(-b.y-104)*.27|| fabsf(b.x-143)<(-b.y-123)*.28))base=0x582721;
  if(b.x>258&&fabsf(fabsf(b.y-36)-76)<(b.x-245)*.41) base=0x582721;
  s.bevel(d,z,145,base);
  s.ball(b,128,155,148,128,287,pearl);
  s.ball(b,152,-15,40,53,329,ink);
  s.ball(b,145,-32,11,12,352,white);
  s.ball(b,249,64,42,23,307,0xf66b49);
  s.bevel(arcSmile(q-P{0,142},58,37,12),385,8,ink);
  s.bevel(box(q-P{0,93},61,41,38),405,31,0x592d2c);
  break;
 }
 case 1:{ // Stacked burger
  s.bevel(box(q-P{0,231},395,108,104),z,92,0xf49b39);
  s.bevel(box(q-P{0,145},418,83,78),z+28,70,0x863925);
  s.bevel(box(P{q.x,q.y-52-114*sat(1-fabsf(q.x-87)/180)},407,46,38),z+77,32,0xffc221);
  s.bevel(box(q-P{0,15},393,71,70),z+41,42,red);
  s.bevel(box(P{q.x,q.y+50+23*sinf(.032f*q.x)},443,47,45),z+86,41,0x89c732);
  s.bevel(max(oval(q-P{0,-114},412,265),q.y+62),z+103,63,0xf49930);
  for(P a:{P{-213,-205},P{-31,-265},P{63,-182},P{208,-228},P{-109,-152}})
   s.bevel(oval(rot(q-a,a.x*.007),36,13),z+121,11,pearl);
  break;
 }
 case 2:{ // Basketball
  q=rot(q,-.47);b=P{fabsf(q.x),q.y};if(r>390*390)break;
  float d=min(min(b.x,fabsf(b.y)),fabsf(oval(P{b.x-482,b.y},288,402)));
  float h=94+.93f*sqrtf(390*390-r);
  s.plane(h-9,0x45202a,Satin);s.bevel(16-d,h,13,0xff7425,Metal);
  break;
 }
 case 3:{ // Cinema
  s.bevel(box(q-P{0,127},375,247,62),z,50,0x353756);
  s.bevel(star(q-P{0,154},173,5,.51,.12),z+43,27,gold,Gold);
  for(int i=0;i<2;i++){
   P a=i?at(q,-30,-240,-.29):at(q,0,-75);
   s.bevel(box(a,386,65,23),z+23,20,fmodf(a.x+a.y*.71f+511,201)<99?pearl:0x232337);
  }
  s.ball(q,-308,-106,37,37,z+42,gold,Gold);
  break;
 }
 case 4:{ // Music
  P a=rot(q,-.08);
  float d=min(box(a-P{0,-254},285,99,52),box(P{fabsf(a.x)-227,a.y+31},55,308,54));
  d=blend(d,oval(a-P{-322,251},158,127),27);
  d=blend(d,oval(a-P{126,237},158,127),27);
  s.bevel(d,z,51,0x9961ec,Metal);sparkle(s,p,856,284,92,.2);break;
 }
 case 5:{ // Jet
  P a=rot(q,.86);
  float d=box(P{a.x,a.y-28-fabsf(a.x)*.49f},464,80-.086f*fabsf(a.x),38);
  d=min(d,box(P{a.x,a.y-309-fabsf(a.x)*.31f},186,49,35));
  s.bevel(d,z-36,38,blue);
  s.bevel(oval(a,107,479),z+35,87,a.y>240?red:pearl);
  s.bevel(oval(a-P{0,-241},77,50),z+54,29,0x155699);
  sparkle(s,p,202,216,90,-.2);break;
 }
 case 6:{ // Joy
  s.bevel(len(q)-385,z,184,0xffc62c);
  s.bevel(arcSmile(-b+P{146,-49},78,60,26),z+10,14,ink);
  s.bevel(oval(b-P{246,61},77,47),z+7,7,pink);
  s.bevel(max(oval(q-P{0,62},149,174),79-q.y),z+9,6,ink);
  s.bevel(oval(q-P{0,222},85,71),z+19,31,pink);
  break;
 }
 case 7:{ // Saturn
  q=rot(q,-.25)*1.17f;
  float d=fabsf(oval(q,490,122))-25;
  s.bevel(d,q.y>0?z+105:89,28,gold,Gold);
  float y=q.y-.00067f*sq(q.x);
  s.bevel(len(q)-313,z+25,155,y>40?0x468ee5:y>-41?0x8ce4fd:0x38baed);
  sparkle(s,p,855,149,81,.2);sparkle(s,p,220,884,55,.1);break;
 }
 case 8:{
  P a=rot(q,-.31);float d=star(a,463,5,.55,.157);
  s.bevel(d,z+57,84,0xffc245,Metal);
  b=P{fabsf(a.x),a.y};
  s.bevel(oval(b-P{119,-24},31,50),z+73,12,ink);
  s.bevel(arcSmile(a-P{0,58},67,44,18),z+73,12,ink);
  s.bevel(oval(b-P{176,48},37,22),z+69,11,pink);
  break;
 }
 case 9:twins(s,p);break;
 case 10:{ // Marble temple, fluted columns and gilded pediment
  s.bevel(box(q,311,272,38),125,26,0x995136,Metal);
  for(float x:{-250.f,-83.f,83.f,250.f}){
   P a=q-P{x,48};
   s.bevel(box(a,57,216,30),z,53,pearl);
   s.bevel(box(a,12,145,12),z+1,6,0xf5bf81,Satin);
   s.bevel(box(P{a.x,fabsf(a.y)-183},75,28,18),z+20,18,pearl);
  }
  for(int i=0;i<2;i++)s.bevel(box(q-P{0,272.f+i*58},349+43*i,40,23),z+30+19*i,23,i?gold:pearl,i?Gold:Ceramic);
  float d=max(box(q-P{0,-257},399,120,27),b.x*.54f-411-q.y);
  s.bevel(d,z+42,27,pearl);
  s.bevel(d+32,z+47,15,0xd76c42);
  s.bevel(star(q-P{0,-251},69),z+66,12,gold,Gold);
  break;
 }
 case 11:{ // Buckled leather work case
  s.bevel(fabsf(box(q-P{0,-255},142,105,65))-34,z-58,29,0x633342);
  s.bevel(box(q-P{0,59},396,276,76),z,68,0x188394);
  s.bevel(box(b-P{242,62},37,264,20),z+7,16,0x094f6b);
  s.bevel(box(P{q.x,q.y+99+.00055f*sq(q.x)},403,151,64),z+59,43,0x26c7bc);
  s.bevel(box(q-P{0,59},85,83,25),z+78,23,ink);
  s.bevel(box(q-P{0,51},74,74,23),z+97,21,gold,Gold);
  s.ball(q,0,56,21,26,z+99,0x773733);
  s.ball(b,248,-20,21,21,z+62,gold,Gold);
  break;
 }
 case 12:{ // Filament lamp
  s.ball(q,0,335,96,84,150,ink);
  for(int i=0;i<3;i++)s.bevel(box(at(q,0,209+55*i,-.09),145-i*10,43,33),z+25+i*12,32,i==1?0x515680:0x777da5);
  float d=blend(len(q-P{0,-103})-255,box(q-P{0,98},143,94,37),92);
  s.bevel(d,z+16,145,0xffb115);
  float wire=segment(b,P{46,162},P{87,-34})-16;
  s.bevel(min(wire,arcSmile(q-P{0,-47},87,47,16)),z+39,12,pearl);
  for(int i=-2;i<=2;i++){
   P a=rot(q-P{0,-103},i*.84);
   s.bevel(box(a-P{0,-349},23,49,22),170,18,gold,Gold);
  }
  break;
 }
 case 13:{ // Sun peeking over a rain cloud
  P a=q-P{124,-133};
  s.bevel(star(a,342,10,.71,.085),148,27,orange);
  s.ball(a,0,0,204,204,167,0xffce22);
  float d=blend(len(q-P{-69,22})-194,len(q-P{-265,98})-143,52);
  d=blend(d,len(q-P{139,91})-150,59);
  s.bevel(blend(d,box(q-P{-51,158},273,91,87),38),z+92,88,0xe5faff);
  for(float x:{-253.f,-88.f,77.f})s.bevel(box(at(q,x,343,.41),32,68,31),z,25,blue);
  break;
 }
 case 14:{ // Festival silk lantern
  s.bevel(fabsf(len(q-P{0,-305})-100)-19,122,17,gold,Gold);
  for(float x:{-38.f,0.f,38.f})s.bevel(box(q-P{x,349},19,90,18),z,16,red);
  s.bevel(box(P{q.x,fabsf(q.y)-280},168,44,23),z+30,22,gold,Gold);
  float d=oval(q,354,289);
  s.bevel(d,z,115,red);
  for(float w:{119.f,252.f})
    s.bevel(max(d+27,fabsf(oval(q,w,307))-7),z+5,6,0xffab38,Gold);
  s.bevel(star(q,115,5,.54,.14),z+47,19,gold,Gold);
  sparkle(s,p,134,263,66);sparkle(s,p,896,735,54);break;
 }
 case 15:{ // Enamel casserole, brass knob and curls of steam
  s.bevel(fabsf(box(b-P{356,59},80,57,45))-24,145,20,0x39466b);
  s.bevel(box(q-P{0,167},342,192,114),z,87,0xf94a38);
  s.bevel(box(q-P{0,23},338,23,21),z+33,17,0xa92132);
  s.bevel(max(oval(q-P{0,-47},345,116),q.y+32),z+49,37,pearl);
  s.bevel(box(q-P{0,-29},365,32,27),z+74,25,gold,Gold);
  s.bevel(box(q-P{0,-178},89,45,36),z+55,33,0x384466);
  for(int i:{-1,1}){
   P a=q-P{i*159.f,-286};
   s.bevel(box(P{a.x+19*sinf(.034f*a.y),a.y},22,104,22),212,19,0x93d7ff);
  }
  break;
 }
 case 16:{ // Mortarboard with cord, button and tassel
  s.bevel(box(q-P{0,104},279,178,89),z-33,78,0x404499);
  s.bevel(box(q-P{0,227},271,22,19),z-18,16,0x777bf8);
  P a=rot(P{q.x,(q.y+117)*1.85f},M_PI_4);
  s.bevel(box(a,337,337,63),z+30,43,0x30336e);
  s.bevel(box(a+P{34,34},337,337,63),z+60,29,0x6267df);
  s.bevel(min(segment(q,P{0,-144},P{329,-44}),segment(q,P{329,-44},P{329,159}))-14,z+85,12,gold,Gold);
  s.ball(q,0,-151,48,35,z+91,gold,Gold);
  s.bevel(box(P{(q.x-329)*(1.2f-.003f*(q.y-235)),q.y-235},63,98,42),z+85,40,orange);
  s.ball(q,329,148,48,46,z+98,gold,Gold);break;
 }
 case 17:{ // Wizard hat, bent velvet crown, enamel band and crescent
  P a=P{q.x-161*sq(sat(-q.y/380)),q.y};
  float d=box(P{a.x/(1+.002f*a.y),a.y+97},218,327,62);
  s.bevel(d,z,82,0x7645c8);
  s.bevel(max(d,box(q-P{0,138},345,59,15)),z+21,18,0x321d7c);
  s.bevel(oval(q-P{0,260},429,107),z+51,67,0x563595);
  s.bevel(star(q-P{0,117},121),z+97,23,gold,Gold);
  P moon=q-P{13,-85};
  s.bevel(max(len(moon)-85,68-len(moon-P{39,-31})),z+26,15,pearl);
  sparkle(s,p,251,376,96,.15);sparkle(s,p,846,479,66);sparkle(s,p,795,241,48);break;
 }
 case 18:{ // Blushing face, sidelong glance and a raised glassy sweat drop
  P a=q-P{-18,36}, e={fabsf(a.x),a.y};
  float d=len(a)-373;
  s.bevel(d,z,176,0xffad54);
  s.bevel(oval(e-P{233,74},80,49),z+10,16,0xf65b5f,Satin);
  s.bevel(oval(e-P{133,-31},84,99),z+31,40,pearl);
  s.ball(a+P{41,3},a.x<0?-133:133,-31,40,57,z+34,ink);
  s.ball(a+P{50,19},a.x<0?-133:133,-31,12,13,z+59,white);
  s.bevel(arcSmile(at(e,129,-180,.28),60,11,17),z+19,13,0x733037);
  s.bevel(box(P{a.x,a.y-168+17*sinf(a.x*.046f)},115,20,19),z+21,16,0x802639);
  P drop=at(q,284,-244,-.28);
  float w=100*sm(-194,26,drop.y);
  float tear=blend(len(drop)-99,segment(drop,P{0,-155},P{0,0})-w-6,25);
  s.bevel(tear,422-.0014f*dot(drop,drop),73,0x25bbfc);
  s.ball(drop,-36,-35,16,29,424,0xd4ffff);
  break;
 }
 case 19:{ // Teal disguise spectacles with brass rims and a curled moustache
  P a=b-P{214,-76};
  float rim=fabsf(len(a)-168);
  s.bevel(rim-42,z,32,0x105477);
  s.bevel(rim-22,z+18,20,gold,Gold);
  s.bevel(box(b-P{423,-101},41,53,29),z+24,22,0x168fa7);
  s.ball(b,426,-100,18,18,z+47,gold,Gold);
  s.bevel(arcSmile(-q-P{0,61},57,35,33),z+33,23,0x168fa7);
  s.bevel(arcSmile(-a-P{0,-18},72,58,25),z+5,20,ink);
  s.bevel(box(at(b,218,-307,-.195),147,45,42),z+36,37,ink);
  P curl=at(b,160,230,.29);
  float lip=oval(curl,191,98);
  float tip=max(len(b-P{259,188})-142,99-len(b-P{274,138}));
  s.bevel(blend(lip,max(tip,135-b.y),44),z+40,72,0x372842);
  s.ball(q,0,77,138,134,351,red,Ceramic,.88);
  break;
 }
 }
}
CGImageRef charms[20]={};
void sticker(int k,float x,float y,float size){
 if(!charms[k]){
  int n=k==9?720:k==8?480:300;
  charms[k]=raster(render(3,n,2,[=](Surface &s,P p){toy(s,p,k);}),n,n);
 }
 push();drop(size*.045,size*.067,.20,0x642c1c);picture(charms[k],x-size/2,y-size/2,size);pop();
}
void primary(float x,float y,float w,Str title,Str symbol=nil){
 push();drop(5,11,.24,0xcc4c28);rect(x,y,w,56,28,coral);pop();
 rect(x+1,y+1,w-2,54,27,white,.18,.8);
 float cx=x+w/2;
 float width=label(title,cx+(symbol?13:0),y+27.5,19,heavy,white);
 if(symbol)glyph(symbol,cx-width/2-7,y+28,15,white,strong);
}
constexpr int deckArt[]={0,1,2,18,3,4,5,6,7,10,11,12,13,14,15,16,17,19};
void home(){
 Canvas page(390,844);linen();status();
 label(@"Pass & Mime",20,77,32,black,textColor,0,-.85);
 for(int i=0;i<2;i++){
  float x=302+50*i;card(x-19,58,38,38,19);
  if(i)glyph(@"gearshape.fill",x,77,18);else label(@"?",x,77,23,heavy);
 }
 label(@"Choose a deck",21,126,18,heavy,textColor,0,-.25);
 rect(232,111,139,29,14.5,0xffe3d8);
 glyph(@"lock.fill",248,125.5,11,brick);
 label(@"Unlock All",310,125,13,strong,brick);
 Str names[]={@"Animals",@"Food",@"Sports",@"Awkward Moments",@"Movies",@"Music",@"Travel",@"Feelings",@"Space"};
 Str zh[]={@"动物",@"美食",@"运动",@"尴尬瞬间",@"电影",@"音乐",@"旅行",@"心情",@"太空"};
 int colors[]={0xffe7bd,0xffe0ce,0xffdac8,0xffdadb,0xe2defc,0xeddcff,0xd6edfe,0xffeac2,0xd4f1f8};
 for(int k=0;k<8;k++){
  push();translate(18+(k%2)*182,151+(k/2)*132);
  card(0,0,172,124,21);
  push();
  [[NSBezierPath bezierPathWithRoundedRect:NSMakeRect(1,1,170,122) xRadius:20 yRadius:20]addClip];
  auto glow=[[NSGradient alloc]initWithStartingColor:color(colors[k],.93) endingColor:color(white,0)];
  [glow drawFromCenter:NSMakePoint(87,40) radius:7 toCenter:NSMakePoint(87,40) radius:78 options:NSGradientDrawsBeforeStartingLocation];pop();
  sticker(deckArt[k],86,45,deckArt[k]==5?89:82);
  if(k<4){
   rect(9,10,40,18,9,0xe2f5e9);label(@"FREE",29,19,10,heavy,deepGreen);
  }else{
   rect(9,10,42,18,9,0xf3f0ee);glyph(@"lock.fill",19,19,8,0x68605d);
   label(@"Pro",35,19,10,heavy,0x685f58);
  }
  label(names[k],86,90,k==3?15:18,heavy,textColor,.5,-.2);
  label(zh[k],86,109,12,medium,muted);
  pop();
 }
 rect(18,682,354,38,13,0xebe4da);
 card(108,685,84,32,11);
 Str modes[]={@"30",@"60",@"90",@"∞"};
 for(int i=0;i<4;i++)label(modes[i],62+88*i,700,i==3?21:16,heavy,i==1?brick:muted);
 primary(18,735,354,@"Quick Play",@"play.fill");indicator();
 page.write("ui_01_home.png");
}
void game(){
 Canvas page(844,390); linen(844,390);
 push();translate(-32,0);
 card(365,26,178,52,26);
 dotAt(392,52,21,0xf5eae1);dotAt(392,52,17.6,white);
 push();CGContextSetLineWidth(gc(),3.6);CGContextSetStrokeColorWithColor(gc(),color(coral).CGColor);
 CGContextSetLineCap(gc(),kCGLineCapRound);
 CGContextAddArc(gc(),392,52,19.4,-M_PI_2,M_PI*(47./30-.5),0);CGContextStrokePath(gc());pop();
 label(@"0:47",392,52,13,heavy);
 glyph(@"checkmark.circle.fill",433,52,17,green);label(@"6",458,52,21,heavy);
 gradient(477,36,56,32,0xffdf69,0xff9963,50,16);
 label(@"🔥 4",505,52,16,heavy,0x792200);
 pop();
 label(@"Elephant",422,147,76,black,textColor,.5,-1.9);
 label(@"Elefante",422,212,32,semi,0x535663);
 for(int i=0;i<2;i++){
  rect(166+i*261,265,251,48,14,0xbd263e);
  label(i?@"Don’t say · Ivory":@"Don’t say · Trunk",291+i*261,289,21,heavy,white);
 }
 for(int i=0;i<2;i++){
  int c=i?green:amber;float x=i?771:73;
  dotAt(x,197,26,c,.12);glyph(i?@"checkmark":@"forward.end.fill",x,197,21,i?0x168352:0xb4780b,strong);
 }
 indicator(844,390);page.write("ui_02_gameplay_landscape.png");
}
void closeControl(float x=350,float y=76){
 card(x-17,y-17,34,34,17);glyph(@"xmark",x,y,14,textColor,strong);
}
void switchControl(float x,float y,bool on){
 rect(x-23,y-14,46,28,14,on?green:0xdad9d8);
 push();drop(1,3,.19);dotAt(x+(on?9:-9),y,12,white);pop();
}
void confetti(float x,float y,float scale=1){
 int c[]={coral,amber,green,0x8291e2};
 for(int i=0;i<18;i++){
  float a=(i%9)*M_PI/8;
  float d=(1+.4*rand2(i,24))*scale;
  push(); translate(x+(i<9?1:-1)*(56+38*sinf(a))*d,y+(37*cosf(a))*d);
  CGContextRotateCTM(gc(),(i+.7)*1.15);
  if(i%3==1)dotAt(0,0,2.4*scale,c[i%4]);
  else rect(-1.6*scale,-4*scale,3.2*scale,8*scale,1.4*scale,c[i%4]);
  pop();
 }
}
void badgeMark(float x,float y,bool correct){
 dotAt(x,y,10,correct?green:amber);
 glyph(correct?@"checkmark":@"minus",x,y,10,white,heavy);
}
void shareCard(){
 // Full 360 x 450 pt drawing at 3x. Keep aligned to physical pixels.
 push();NSRectClip(NSMakeRect(0,0,360,450));
 gradient(0,0,360,450,0xffe2ac,0xfff5df);
 for(int i=0;i<24;i++){
  push();translate(180,156);CGContextRotateCTM(gc(),i*M_PI/12);
  auto path=[NSBezierPath bezierPath];[path moveToPoint:NSZeroPoint];
  [path lineToPoint:NSMakePoint(-20,-332)];[path lineToPoint:NSMakePoint(20,-332)];
  [path closePath];[color(white,.22)setFill];[path fill];pop();
 }
 label(@"Pass & Mime",180,38,23,black,textColor,.5,-.6);
 confetti(180,151,1.28);
 sticker(0,180,150,192);
 for(int i:{-1,1}){
  push();translate(180+i*108,184-i*32);CGContextRotateCTM(gc(),.26*i);
  sticker(8,0,0,49);pop();
 }
 push();drop(3,11,.19,0xbb4e29);
 rect(20,244,320,148,27,white);pop();
 label(@"Maya’s round",180,270,18,heavy,brick);
 label(@"8 / 10",180,318,60,black,textColor,.5,-2.2);
 badgeMark(77,366,true);label(@"8 Correct",132,366,15,strong);
 badgeMark(201,366,false);label(@"2 Passed",251,366,15,strong);
 label(@"Animals · Classic · 60 seconds · Forbidden Words",180,420,12,heavy);
 pop();
}
void screenAt(int x){
 push();translate(x,0);NSRectClip(NSMakeRect(0,0,390,844));linen();status();indicator();
}
void summary(){
 Canvas board(792,844);
 rect(0,0,792,844,0,0xe7ded3);
 screenAt(0);
 label(@"Round complete",20,76,26,heavy,textColor,0,-.6);closeControl();
 gradient(118,104,154,30,0xffdf69,0xff9963,50,15);
 label(@"🔥 Best streak 4",195,119,15,heavy,0x792200);
 confetti(195,166,.63);sticker(8,195,166,74);
 rect(47,198,296,46,23,white);badgeMark(73,221,true);badgeMark(218,221,false);
 label(@"8 Correct",134,221,19,heavy,deepGreen);
 label(@"·",194,220,21,strong,0xa29b8e);
 label(@"2 Passed",277,221,19,heavy,0x996100);
 label(@"Animals",24,270,18,heavy,textColor,0);
 rect(108,253,125,31,15,0xffdedf);
 label(@"Forbidden Words",170,268,12,heavy,brick);
 rect(239,253,135,31,15,0xffedc4);
 label(@"Classic · 60 seconds",306,268,12,heavy,0x935a17);
 card(18,291,354,376,22);
 Str words[]={@"Elephant",@"Penguin",@"Octopus",@"Tiger",@"Giraffe",@"Rabbit",@"Dolphin",@"Peacock",@"Lion",@"Panda"};
 Str arabic[]={@"فيل",@"بطريق",@"أخطبوط",@"نمر",@"زرافة",@"أرنب",@"دلفين",@"طاووس",@"أسد",@"باندا"};
 for(int i=0;i<10;i++){
  float y=314.5+i*36.5;
  bool good=i!=2&&i!=7;
  badgeMark(43,y,good);
  label(words[i],66,y,16,strong,textColor,0);
  label(arabic[i],350,y-1,17,medium,0x545864,1);
  if(i<9)rect(66,y+18,284,.5,0,0xece9e4);
 }
 primary(18,687,354,@"Play Again",@"arrow.clockwise");
 glyph(@"square.and.arrow.up",118,773,16,brick);
 label(@"Share Result Card",208,775,16,strong,brick);
 pop();
 screenAt(402);
 label(@"Share preview",20,76,26,heavy,textColor,0,-.6);closeControl();
 push();translate(15,124);drop(4,14,.15);rect(0,0,360,450,0,white);pop();
 push();translate(15,124);shareCard();pop();
 label(@"1080 × 1350 px",195,598,13,semi,muted);
 card(18,633,354,60,19);
 glyph(@"person.fill",46,663,16,muted);label(@"Hide player names",68,663,16,strong,textColor,0);
 switchControl(330,663,false);
 primary(18,735,354,@"Share Result Card",@"square.and.arrow.up");
 pop();board.write("ui_03_summary_share.png");
}
void paywall(){
 screenAt(0);
 closeControl();
 sticker(9,195,149,183);
 label(@"Pay Once.",195,265,33,black,textColor,.5,-.7);
 label(@"Play Forever.",195,302,33,black,textColor,.5,-.7);
 label(@"Zero Ads.",195,339,33,black,coral,.5,-.7);
 card(18,388,354,221,24);
 Str names[]={@"18 Decks / 2,160 Words",@"Unlimited Custom Decks",@"11×11 Bilingual Mode",@"Team Scoreboard"};
 Str symbols[]={@"square.grid.2x2.fill",@"plus.circle.fill",@"globe",@"person.2.fill"};
 int tints[]={coral,0x8c60d6,0x3087b1,0x188456};
 for(int i=0;i<4;i++){
  int y=425+49*i;
  dotAt(51,y,17,tints[i],.12);glyph(symbols[i],51,y,16,tints[i]);
  label(names[i],81,y,17,strong,textColor,0);
 }
 label(@"One payment. No subscription.",195,647,15,semi,muted);
 primary(18,675,354,@"Unlock Forever");
 label(@"Restore Purchases",195,766,16,strong,brick);
 pop();
}
void settings(){
 screenAt(402);
 label(@"Settings",20,78,31,black,textColor,0,-.7);closeControl();
 card(18,120,354,129,22);card(18,268,354,332,22);card(18,616,354,105,22);
 Str symbols[]={@"globe",@"hand.raised.fill",@"speaker.wave.2.fill",@"waveform",@"iphone.gen3.radiowaves.left.and.right",@"questionmark.circle.fill",@"star.fill",@"music.note",@"figure.stand"};
 Str titles[]={@"Language",@"Privacy Policy",@"Sound Effects",@"Haptics",@"Tilt Sensitivity",@"Replay Interactive Tutorial",@"Rate App",@"Party Music",@"Reduce Motion"};
 int colors[]={0x2980b7,0x13895a,coral,0x885ad1,0x33768d,0x2566af,0xb67410,0x885ad1,0x13895a};
 int ys[]={150,212,400,450,502,642,695,300,350};
 for(int i=0;i<9;i++){
  float y=ys[i];int c=colors[i];
  dotAt(48,y,16,c,.1);glyph(symbols[i],48,y,15,c);
  label(titles[i],76,y-(i==1?10:0),i==5?15.5:16,strong,textColor,0);
  if(i==0)label(@"English",327,y,15,medium,muted,1);
  if(i==1)label(@"https://bigpump.cc/privacy/",76,y+12,14,normalWeight,0x465777,0,0,false);
  if(i==2||i==3||i>=7)switchControl(330,y,i<8);
  else if(i==4)label(@"Medium",347,y,15,medium,muted,1);
  else glyph(i==1?@"arrow.up.right":@"chevron.right",348,y,12,0x8f8c89);
 }
 for(int y:{179,325,375,425,475,668})rect(76,y,273,.6,0,0xede9e3);
 rect(42,538,306,5,2.5,0xebe7e3);
 rect(42,538,153,5,2.5,coral);
 push();drop(2,6,.22);dotAt(195,540,13,white);pop();
 label(@"Low",42,568,13,medium,muted,0);
 label(@"High",348,568,13,medium,muted,1);
 card(18,737,354,58,21);
 glyph(@"arrow.clockwise",48,766,16,brick);label(@"Restore Purchases",76,766,16,strong,brick,0);

 pop();
}
void purchaseBoard(){
 Canvas board(792,964);rect(0,0,792,964,0,0xe7ded3);
 paywall();settings();
 // Alternate store state, separated from the successful price fetch.
 rect(0,844,792,120,0,0x282933);
 label(@"Store unavailable",26,892,21,heavy,white,0);
 label(@"Replaces the price and purchase button",26,918,14,medium,0xdadbe6,0);
 rect(402,860,372,88,21,paper);
 glyph(@"exclamationmark.triangle.fill",432,904,18,0xb3770d);
 label(@"Couldn’t load the price.",455,891,15,strong,textColor,0);
 label(@"Check your connection.",455,915,14,medium,muted,0);
 rect(669,882,87,44,22,coral);label(@"Retry",712,904,16,heavy,white);
 board.write("ui_04_paywall_settings.png");
}
const char *badgeFiles[]={"animals","food","sports","movies","music","travel","feelings","space","star","masks",
  "history","professions","inventions","nature","festivals","kitchen","school","fantasy","awkward","impressions"};

// Review the exported pixels at the same scale, in runtime catalog order.
void badgeSheet(){
 Canvas page(916,1152,2);
 linen(916,1152);
 label(@"Pass & Mime",32,47,32,black,textColor,0,-.85);
 label(@"18 decks    /    2,160 prompts    /    11 languages",884,49,16,strong,muted,1);
 Str names[]={@"Animals",@"Food",@"Sports",@"Awkward Moments",@"Movies",@"Music",@"Travel",@"Feelings",@"Space",
              @"History & Landmarks",@"Professions",@"Inventions",@"Nature & Weather",
              @"World Festivals",@"Kitchen & Cooking",@"School & Campus",@"Myths & Fantasy",@"Impressions"};
 for(int i=0;i<std::size(deckArt);i++){
  push();translate(32+i%4*216,90+i/4*208);
  card(0,0,204,194,24);
  NSString *path=[NSString stringWithFormat:@"badges/%s.png",badgeFiles[deckArt[i]]];
  auto image=[[NSBitmapImageRep alloc] initWithData:[NSData dataWithContentsOfFile:path]];
  if(!image)abort();
  push();drop(6,10,.18,0x642c1c);picture(image.CGImage,28,6,148);pop();
  label(names[i],102,168,16,heavy);
  pop();
 }
 page.write("badge_sheet_v2.png");
}
void exportGameArt(){
 // Same noise tile as linen(), retained with its original 3/255 opacity.
 int n=384;
 Pixels a(n*n*4);
 for(int i=0;i<n*n;i++){
  int v=rand2(i%n,i/n)>.5f?3:0;
  for(int c=0;c<3;c++)a[i*4+c]=v;
  a[i*4+3]=3;
 }
 auto tile=raster(a,n,n);
 NSBitmapImageRep *grain=[[NSBitmapImageRep alloc] initWithCGImage:tile];
 if(![[grain representationUsingType:NSBitmapImageFileTypePNG properties:@{}] writeToFile:@"badges/linen.png" atomically:YES])abort();
 CGImageRelease(tile);
 for(int k=0;k<std::size(badgeFiles);k++){
  auto pixels=render(3,512,3,[=](Surface &s,P p){toy(s,p,k);});
  auto image=raster(pixels,512,512);
  NSBitmapImageRep *bitmap=[[NSBitmapImageRep alloc] initWithCGImage:image];
  NSString *path=[NSString stringWithFormat:@"badges/%s.png",badgeFiles[k]];
  if(![[bitmap representationUsingType:NSBitmapImageFileTypePNG properties:@{}] writeToFile:path atomically:YES])abort();
  CGImageRelease(image);
 }
}
int main(int argc,char **argv){@autoreleasepool{
 if(argc==2 && !strcmp(argv[1],"--badges")){exportGameArt();return 0;}
 if(argc!=2 || strcmp(argv[1],"--ui"))icons();
 home();game();summary();purchaseBoard();badgeSheet();
 for(auto a:charms)if(a)CGImageRelease(a);
 CGColorSpaceRelease(space);
}}
