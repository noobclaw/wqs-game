// Pocket Rewind | orthographic product studio. Distances in model units.
// Y down, Z towards the lens. Mesh rasterization, horizon AO, translucent
// top layer, split softboxes, procedural brushed surfaces and optical bloom.
#import <Cocoa/Cocoa.h>
#include <simd/simd.h>
#include <algorithm>
#include <vector>
#include <cmath>
#include <string>
#include <zlib.h>
using namespace std;
using V=simd_float3;
const float PI=M_PI, tau=2*PI;
float sat(float x){return min(1.f,max(0.f,x));}
float sq(float a){return a*a;}
float gauss(float x){return expf(-x*x);}
V rgb(int c){return V{float(c>>16&255),float(c>>8&255),float(c&255)}/255.f;}
V unit(V p){return p/sqrtf(max(1.e-12f,simd_dot(p,p)));}
V radial(float a){return {cosf(a),sinf(a),0};}
float noise(int x,int y){
 unsigned t=x*17315517u+y*3928619u;t=(t^(t>>16))*0x45d9f3bu;
 return float((t^(t>>15))&0xffff)/65535.f-.5f;
}
struct Frame{
 V o={0,0,0},i={1,0,0},j={0,1,0},k={0,0,1};
 V dir(V p)const{return p.x*i+p.y*j+p.z*k;}
 V pos(V p)const{return o+dir(p);}
 Frame at(float x,float y,float z=0)const{return {pos({x,y,z}),i,j,k};}
 Frame spin(float a)const{float c=cosf(a),s=sinf(a);return {o,i*c+j*s,j*c-i*s,k};}
 Frame pitch(float a)const{float c=cosf(a),s=sinf(a);return {o,i,j*c+k*s,k*c-j*s};}
 Frame yaw(float a)const{float c=cosf(a),s=sinf(a);return {o,i*c-k*s,j,k*c+i*s};}
 Frame scale(float t)const{return {o,i*t,j*t,k*t};}
};
enum Finish {poly,brass,steel,gloss,rubber,lit,glass,vinyl,turned,walnut,leather,recordGroove};
struct Mat{
 int col; Finish kind;
 Mat(int c=0,Finish k=poly):col(c),kind(k){}
};
const Mat gold(0xe6ad4b,brass),honey(0xca7928,brass),copper(0xd67a47,brass),
 ivory(0xefe5cf),jade(0x104235,gloss),ink(0x172426,gloss),black(0x101518,rubber),
 dark(0x354041,brass),silver(0xcbcfcd,steel),chrome(0xe4e4df,turned),
 red(0xcc4521,gloss),green(0x26ff86,lit),amber(0xff9012,lit),lens(0xa8ddf2,glass);
struct Vertex{V p,n;};
struct Pixel{V n={0,0,1}; float z=-10000,u=0,v=0;Mat m;};
struct Surface{
 int w,h;float s;
 vector<Pixel> px,window;
 vector<V> glow;
 Surface(int w,int h,float s):w(w),h(h),s(s),px(w*h){}
 void tri(Vertex a,Vertex b,Vertex c,Mat m,Frame t){
  V e=b.p-a.p,f=c.p-a.p;
  float den=e.x*f.y-e.y*f.x;if(fabsf(den)<.0001f)return;
  int l=max(0,int(floorf(min({a.p.x,b.p.x,c.p.x})))),r=min(w-1,int(ceilf(max({a.p.x,b.p.x,c.p.x}))));
  int top=max(0,int(floorf(min({a.p.y,b.p.y,c.p.y})))),bot=min(h-1,int(ceilf(max({a.p.y,b.p.y,c.p.y}))));
  if(m.kind==glass&&window.empty())window.resize(w*h);
  auto &buf=m.kind==glass?window:px;
  for(int y=top;y<=bot;y++)for(int x=l;x<=r;x++){
   float X=x+.5f-a.p.x,Y=y+.5f-a.p.y;
   float u=(X*f.y-Y*f.x)/den,v=(e.x*Y-e.y*X)/den;
   if(u<-.00001||v<-.00001||u+v>1.00001)continue;
   Pixel &p=buf[x+y*w]; float z=a.p.z+e.z*u+f.z*v;
   if(z<=p.z)continue;
   V d=V{x+.5f,y+.5f,z}-t.o;
   p={unit(a.n*(1-u-v)+b.n*u+c.n*v),z,simd_dot(d,unit(t.i))/s,simd_dot(d,unit(t.j))/s,m};
  }
 }
 void quad(Vertex a,Vertex b,Vertex c,Vertex d,Mat m,Frame t){
  tri(a,b,c,m,t);tri(c,d,a,m,t);
 }
 // Horizon angles sampled through the visible depth field. A broad tungsten
 // key, negative fill at camera right and a narrow cool rim share this pass.
 float visibility(int x,int y,float z,V n)const{
  float ao=0,shadow=0;
  for(int j=0;j<16;j++){
   V a=radial((j+.35f*noise(x,y))*tau/16);
   float horizon=0,obstacle=0;
   for(float r=1.8f;r<240*s;r=r*1.55f+1){
    int X=roundf(x+a.x*r),Y=roundf(y+a.y*r);
    if(X<0||Y<0||X>=w||Y>=h)break;
    float dz=px[X+Y*w].z-z-.65f;
    float slope=dz/r;
    horizon=max(horizon,(simd_dot(n,a)+n.z*slope)/sqrtf(1+slope*slope)/(1+r/(46*s)));
    obstacle=max(obstacle,sat((slope-.54f)*.88f)/(1+r/(300*s)));
   }
   ao+=horizon;
   shadow+=obstacle*powf(sat(-a.x*.63f-a.y*.777f),7);
  }
  return max(.115f,(1-.82f*sat(ao/9))*(1-.76f*sat(shadow/2.12f)));
 }
 V shade(int x,int y,V bg,bool floorShadow,V &light)const{
  int id=x+y*w;
  auto &p=px[id]; V n=p.n;
  if(p.z<-9999){
   if(!floorShadow)return bg;
   float fade=sat(min({x,w-1-x,y,h-1-y})/(85.f*s));
   fade=fade*fade*(3-2*fade);
   return bg*(1-.76f*fade*(1-visibility(x,y,0,V{0,0,1})));
  }
  if(n.z<0)n=-n;
  float X=float(x)/w,Y=float(y)/h;
  float r=sqrtf(sq(p.u)+sq(p.v)),a=atan2f(p.v,p.u);
  V base=rgb(p.m.col);
  float ao=visibility(x,y,p.z,n);
  float grain=noise(x,y);
  float key=sat(simd_dot(n,V{-.44f,-.61f,.66f}));
  float edge=sq(1-n.z);
  float f=.455f+.545f*key+.13f*(1-X-Y)+.12f*sat(-n.y);
  V L=V{1.04f,1,.936f}*f;
  V refl=2*n.z*n-V{0,0,1};
  float u=refl.x+.53f*(X-.5f),v=refl.y+.48f*(Y-.5f);
  float stripe=gauss((u+.39f*v+.57f)*5)+.8f*gauss((u+.32f*v-.76f)*9);
  float box=gauss((v+.58f)*7)+.6f*gauss((v-.62f)*12);
  float spec=gauss((u+.4f)*4)*gauss((v+.58f)*4);
  V col=base*L;
  switch(p.m.kind){
   case turned:case steel:case brass:{
    bool spin=p.m.kind!=brass;
    float groove=spin?noise(int(r*s),3):noise(int(p.v*s),33);
    float brushed=.072f*groove+.034f*grain;
    float sun=spin?powf(fabsf(cosf(a-.82f)),10)+.48f*powf(fabsf(cosf(a+1.1f)),24):0;
    float env=.44f+.205f*f+.24f*cosf(10*u+4*v+1)+.43f*stripe+.215f*box+.54f*sun;
    if(spin)env+=.21f*sinf(5*a);
    col=base*(env+brushed)+V{1,.947f,.81f}*(.14f*sq(stripe)+.14f*sq(box)+.26f*spec+.105f*sun+.12f*edge);
    break;
   }
   case lit:col=base*(1.02f+.12f*key)+.45f*spec;light=base;ao=1;break;
   case rubber:col=base*L+.035f*stripe+.045f*edge;break;
   case walnut:{
    float v=p.v+2.9f*sinf(p.u*.028f+p.v*.009f)+.32f*sinf(p.u*.088f);
    float growth=.065f*sinf(1.71f*v)+.088f*sinf(.55f*v)+.054f*sinf(.154f*v);
    col=col*(1+growth+.17f*noise(int(p.u*.028f),int(v*3)))+.074f*stripe+.15f*edge+.2f*spec;
    break;
   }
   case leather:{
    float pebble=noise(int(p.u*.55f),int(p.v*.55f));
    col=col*(1+.21f*pebble+.12f*grain)+.055f*stripe+.14f*edge+.18f*spec;
    break;
   }
   case recordGroove:{
    float streak=powf(fabsf(cosf(a-.91f)),12)+.55f*powf(fabsf(cosf(a+1.24f)),24);
    float cut=.65f+.33f*sinf(2.13f*r)+.21f*noise(int(3*r),3);
    col=col+V{.83f,.91f,1}*(.044f+.26f*streak)*cut+.08f*edge;
    break;
   }
   case vinyl:col=base*(.74f+.21f*noise(int(r*s),3)+.3f*sq(cosf(a-.6f)))+.08f*stripe;break;
   default:{
    float k=p.m.kind==gloss?1.f:.52f;
    col+=k*(.095f*stripe+.052f*box+.31f*spec+.21f*edge);
    break;
   }
  }
  col=col*(.065f+.935f*ao)+grain*.022f;
  if(!window.empty()&&window[id].z>p.z){
   auto &q=window[id];V N=q.n;
   float d=q.u+.48f*q.v;
   float gl=.12f*sat((-d-38)*.55f)+.096f*sat((-d-126)*.75f)+.072f*gauss((d-125)/28)+.52f*sq(1-fabsf(N.z));
   col=col*V{.94f,.97f,.98f}+V{.83f,.94f,1}*(gl+.018f);
  }
  return col;
 }
};
Surface *scene;
Vertex vertex(Frame t,V pos,V n){return {t.pos(pos),t.dir(n)};}
void bridge(Frame t,Mat m,const vector<Vertex>&a,const vector<Vertex>&b){
 for(int i=0,j=int(a.size())-1;i<(int)a.size();j=i++)scene->quad(a[j],a[i],b[i],b[j],m,t);
}
// Extruded rounded rectangle with independent plan and edge radii.
void slab(Frame t,float w,float h,float depth,float rad,float bevel,Mat m){
 rad=min({rad,w/2,h/2});bevel=min({depth/2,bevel,rad});
 vector<Vertex> a,b;
 for(int side:{-1,1})for(int s=0;s<=5;s++){
  float beta=side<0?(s-5)*PI/10:s*PI/10;
  float rr=rad-bevel+bevel*cosf(beta),z=side*(depth/2-bevel)+bevel*sinf(beta);
  b.clear();
  for(int j=0;j<4;j++)for(int k=0;k<=12;k++){
   V d=radial((j+k/12.f)*PI/2);
   V p={(j==0||j==3?1.f:-1.f)*(w/2-rad),(j<2?1.f:-1.f)*(h/2-rad),z};
   b.push_back(vertex(t,p+rr*d,d*cosf(beta)+V{0,0,sinf(beta)}));
  }
  if(!a.empty())bridge(t,m,a,b);
  a.swap(b);
 }
 Vertex c=vertex(t,V{0,0,depth/2},V{0,0,1});
 for(int i=0;i<(int)a.size();i++)scene->tri(c,a[i],a[(i+1)%a.size()],m,t);
}
// Lathe profile. Parameters denote outside radius, depth, bevel and bore.
void ring(Frame t,float R,float d,float b,Mat m,float hole=0,int count=0){
 b=max(.001f,min({b,d/2,(R-hole)/2}));
 int N=count?count:clamp(int(R*2),24,160);
 vector<Vertex> prev,next;
 auto band=[&](float r,float z,float nr,float nz){
  next.clear();
  for(int i=0;i<N;i++){V v=radial(tau*i/N);next.push_back(vertex(t,r*v+V{0,0,z},nr*v+V{0,0,nz}));}
  if(!prev.empty())bridge(t,m,prev,next);
  prev.swap(next);
 };
 for(int j=0;j<4;j++){
  if(!hole&&j>=2)break;
  for(int k=0;k<=5;k++){
   float a=(j-1+k/5.f)*PI/2;
   band((j<2?R-b:hole+b)+b*cosf(a),(j==1||j==2?1:-1)*(d/2-b)+b*sinf(a),cosf(a),sinf(a));
  }
 }
 if(!hole){
  for(float side:{-1.f,1.f}){
   prev.clear();band(R-b,d/2*side,0,side);band(0,d/2*side,0,side);
  }
 }else band(R-b,-d/2,0,-1);
}
void rod(Frame t,V from,V to,float radius,Mat m,float b=1){
 V k=unit(to-from),i=unit(simd_cross(k,fabsf(k.z)>.91f?V{1,0,0}:V{0,0,1})),j=simd_cross(k,i);
 Frame g=t.at((from.x+to.x)/2,(from.y+to.y)/2,(from.z+to.z)/2);
 ring({g.o,t.dir(i),t.dir(j),t.dir(k)},radius,simd_length(to-from),b,m);
}
void cable(Frame t,vector<V> path,float r,Mat m){
 for(int i=1;i<(int)path.size();i++){
  V a=path[i-1],b=path[i],v=unit(b-a)*(.6f*r);
  rod(t,a-v,b+v,r,m,.6f*r);
 }
}
void screw(Frame t,float r=13,float a=0,Mat m=gold){
 t=t.spin(a);ring(t,r*1.17,4,1,black);ring(t.at(0,0,2),r,6,2,m);
 for(int i:{0,1})slab(t.at(0,0,5).spin(i*PI/2),r*1.32,r*.29,1,r*.12,.35,black);
}
void gear(Frame t,float r,int teeth,Mat m,float phase=0,int spokes=5){
 t=t.spin(phase);float p=tau*r/teeth;
 ring(t,r,17,2.8,m,.73*r);
 for(int i=0;i<teeth;i++){
  auto q=t.spin(i*tau/teeth);
  slab(q.at(r+.044*p,0),p*.49,p*.426,16.8f,p*.105,2.1,m);
 }
 for(int i=0;i<spokes;i++){
  auto q=t.spin(i*tau/spokes);
  slab(q.at(.48*r,0),r*.61,r*.168,13,5,2.3,m);
 }
 ring(t,r*.31,21,3,m);ring(t.at(0,0,11),r*.204,6,2,dark);
 ring(t.at(0,0,15),r*.138,6,2,chrome);ring(t.at(0,0,18),r*.048,2,1,black);
}
void knurl(Frame t,float r,float d,Mat m,int count){
 ring(t,r,d,3,m);
 for(int i=0;i<count;i++)slab(t.spin(tau*i/count).at(r,0),3,r*3.2f/count,d*.78,1,1,m);
}

#include "devices.hpp"
using Byte4=uint32_t;
Byte4 pack(V c){
 c=simd_clamp(c*255.f+.5f,V{0,0,0},V{255,255,255});
 return 0xff000000u|(int(c.z)<<16)|(int(c.y)<<8)|int(c.x);
}
V unpack(Byte4 b){return V{float(b&255),float((b>>8)&255),float((b>>16)&255)}/255.f;}
struct Canvas {
 int w,h;
 vector<Byte4> buf;
 CGContextRef ctx;
 NSGraphicsContext *ns;
 Canvas(int W,int H):w(W),h(H),buf(w*h,0xff000000){
  CGColorSpaceRef cs=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
  ctx=CGBitmapContextCreate(buf.data(),w,h,8,4*w,cs,kCGImageAlphaPremultipliedLast|kCGBitmapByteOrder32Big);
  CGColorSpaceRelease(cs);CGContextTranslateCTM(ctx,0,h);CGContextScaleCTM(ctx,1,-1);
  ns=[NSGraphicsContext graphicsContextWithCGContext:ctx flipped:YES];
 }
 void use(){[NSGraphicsContext setCurrentContext:ns];}
 ~Canvas(){if(NSGraphicsContext.currentContext==ns)[NSGraphicsContext setCurrentContext:nil];CGContextRelease(ctx);}
 void save(const char* path,bool rgba=false){
  vector<uint8_t> scan;
  for(int j=0;j<h;j++){
   scan.push_back(1);for(int i=0;i<w;i++){
    int n=i+j*w;for(int k=0;k<(rgba?32:24);k+=8)scan.push_back((buf[n]>>k)-(i?(buf[n-1]>>k):0));
   }
  }
  uLongf len=compressBound(scan.size());vector<uint8_t> data(len);
  compress2(data.data(),&len,scan.data(),scan.size(),6);
  FILE *fp=fopen(path,"wb");if(!fp)abort();
  auto chunk=[&](const char *tag,const void *p,int size){
   uint32_t n=htonl(size);fwrite(&n,4,1,fp);fwrite(tag,4,1,fp);
   auto crc=crc32(0,(const Bytef*)tag,4);
   if(size){fwrite(p,1,size,fp);crc=crc32(crc,(const Bytef*)p,size);}
   n=htonl(crc);fwrite(&n,4,1,fp);
  };
  fwrite("\211PNG\r\n\032\n",8,1,fp);
  uint32_t head[]={htonl(w),htonl(h),htonl(rgba?0x08060000:0x08020000),0};
  chunk("IHDR",head,13);chunk("sRGB","",1);chunk("IDAT",data.data(),len);chunk("IEND","",0);
  fclose(fp);fprintf(stderr,"%s  %d x %d\n",path,w,h);
 }
};
void mat(Canvas &c,bool icon=false){
 for(int y=0;y<c.h;y++)for(int x=0;x<c.w;x++){
  float X=float(x)/c.w,Y=float(y)/c.h;
  float a=icon?.125:0;
  float u=x*cosf(a)-y*sinf(a)+12,v=x*sinf(a)+y*cosf(a)+18;
  float g=icon?49:45;
  float grid=min(fabsf(remainderf(u,g)),fabsf(remainderf(v,g)));
  float main=min(fabsf(remainderf(u,5*g)),fabsf(remainderf(v,5*g)));
  float key=expf(-2.7f*(sq(X-.27f)+sq(Y-.22f)));
  float edge=sq(X-.5f)+sq(Y-.49f);
  V p=rgb(0x1e352a)+V{.119f,.132f,.066f}*key;
  p+=(rgb(0x2e5241)-rgb(0x1e352a))*(.86f*sat(1-grid)+.56f*sat(1.6f-main));
  p=p*(1-(icon?1.68f:1.05f)*edge)+noise(x,y)*.031f;
  c.buf[x+y*c.w]=pack(p);
 }
}
void blur(vector<V>&p,int w,int h,int r){
 vector<V> tmp(p.size());
 for(int pass=0;pass<3;pass++){
  for(int y=0;y<h;y++){
   V sum={0,0,0};for(int x=-r;x<w;x++){
    if(x+r<w)sum+=p[y*w+x+r];if(x-r>0)sum-=p[y*w+x-r-1];
    if(x>=0)tmp[y*w+x]=sum/(2*r+1.f);
   }
  }
  for(int x=0;x<w;x++){
   V sum={0,0,0};for(int y=-r;y<h;y++){
    if(y+r<h)sum+=tmp[(y+r)*w+x];if(y-r>0)sum-=tmp[(y-r-1)*w+x];
    if(y>=0)p[y*w+x]=sum/(2*r+1.f);
   }
  }
 }
}
template<class Build> void product(Canvas&c,float cx,float cy,int w,int h,float scale,Build build,int aa=2,bool shadows=true){
 int x0=roundf(cx-w*.5),y0=roundf(cy-h*.5);
 Surface s(w*aa,h*aa,scale*aa);
 scene=&s;
 build(Frame{}.at(w*aa*.5,h*aa*.5).scale(scale*aa));
 scene=nullptr;
 vector<V> color(w*h),glow(w*h);
 auto *S=&s;auto *P=color.data();auto *G=glow.data();auto *C=&c;
 dispatch_apply(h,dispatch_get_global_queue(QOS_CLASS_USER_INITIATED,0),^(size_t row){
  int y=(int)row;
  for(int x=0;x<w;x++){
   int n=x+y*w;
   if(x+x0<0||x+x0>=C->w||y+y0<0||y+y0>=C->h)continue;
   V bg=unpack(C->buf[x+x0+(y+y0)*C->w]);
   V sum={0,0,0},emit={0,0,0};
   for(int i=0;i<aa;i++)for(int j=0;j<aa;j++){
    V l={0,0,0};sum+=S->shade(x*aa+i,y*aa+j,bg,shadows,l);emit+=l;
   }
   P[n]=sum/float(aa*aa);G[n]=emit/float(aa*aa);
  }
 });
 blur(glow,w,h,max(2,int(scale*14)));
 for(int y=0;y<h;y++)for(int x=0;x<w;x++){
  if(x+x0<0||x+x0>=c.w||y+y0<0||y+y0>=c.h)continue;
  int i=x+y*w;
  V p=color[i]+glow[i]*V{.39f,.31f,.27f};
  if(s.px[(y*aa)*s.w+x*aa].z>-9999)
   for(int k=0;k<3;k++)if(p[k]>.81f)p[k]=1-.19f*expf(-5.26f*(p[k]-.81f));
  c.buf[x+x0+(y+y0)*c.w]=pack(p);
 }
}
const char *icons[]={"icon_a_cassette_wrench.png","icon_b_clockwork_heart.png","icon_c_retro_dial.png"};
void makeIcon(int i){
 Canvas c(1024,1024);mat(c,true);
 product(c,512,512,1024,1024,1.0,[&](Frame f){
  if(i==0){
   cassette(f.at(-22,17,124).spin(-.23).pitch(.28).yaw(-.23));
   driver(f.at(165,177,402).spin(-.74).pitch(.17).yaw(.13));
  }
  if(i==1)clockwork(f.at(15,84,116).scale(1.085).spin(.23).pitch(.24).yaw(-.23));
  if(i==2)radio(f.at(47,85,120).scale(1.02).spin(-.09).pitch(.32).yaw(-.24));
 });
 c.save(icons[i]);
}
#include "layout.hpp"
#include "sprites.hpp"
int main(int argc,char**argv){@autoreleasepool{
 string target=argc>1?argv[1]:"all";
 if(target=="icons"||target=="all")for(int i=0;i<3;i++)makeIcon(i);
 if(target=="sprites")exportSprites();
 if(target=="sprites"||target=="mat")exportMat();
 if(target=="sprites"||target=="housings")housings();
 if(target=="sprites"||target=="v2"||target=="bare")expansionSprites(target=="bare");
 pages(target);
}return 0;}
