// ZeroSector orthographic relief studio. Geometry in output pixels, front to camera.
#import <Cocoa/Cocoa.h>
#include <algorithm>
#include <vector>
#include <cmath>
#include <string>
#include <zlib.h>
using namespace std;
using V = float __attribute__((ext_vector_type(3)));
constexpr float PI=M_PI;
float sat(float v){return clamp(v,0.f,1.f);}
float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
V unit(V a){return a/sqrtf(dot(a,a)+1e-10f);}
float noise(int x,int y){
 unsigned k=123456789u*x+y*778931u;k=(k^(k>>15))*31821911u;
 return ((k^(k>>13))&65535)/65535.f-.5f;
}
enum Skin{coat,metal,cloth,glass,led};
struct M{
 int c;Skin k;
 M(int c=0,Skin k=coat):c(c),k(k){}
 V color()const{return V{float(c>>16),float(c>>8&255),float(c&255)}/255.f;}
};
M ink(0x11171c),black(0x20262c),gun(0x434e57,metal),steel(0x829099,metal),chrome(0xd7e3e4,metal),
 gold(0xffbd48,metal),bronze(0xbd7131,metal),fde(0x987550),olive(0x676d50,cloth),rubber(0x262f31,cloth),
 red(0xc33123),ivory(0xe9e3cd),blue(0x127898,glass),cyan(0x43ffff,led),amber(0xff981f,led),green(0x6fff8e,led);
struct Sample{float z=-99,u=0,v=0;V n={0,0,1}; M m;};
struct Studio{
 static constexpr int ss=3;
 int w,h;vector<Sample> surface;
 Studio(int W=160,int H=160):w(W*ss),h(H*ss),surface(w*h){}
 V shade(int x,int y){
  auto &p=surface[y*w+x];V n=p.n,b=p.m.color();auto k=p.m.k;
  if(k==led)return b*1.52f+0.15f;
  float ao=0;
  for(int j=0;j<10;j++){
   float a=.6283185f*j,hi=0;
   for(float r:{2.f,5.f,11.f,22.f,42.f}){
    int X=x+roundf(r*cosf(a)),Y=y+roundf(r*sinf(a));
    if(X>=0&&Y>=0&&X<w&&Y<h)hi=max(hi,sat((surface[X+Y*w].z-p.z-.2f)*ss/r)*(.98f-r/60));
   }
   ao+=hi*(j==6||j==7?2:1);
  }
  float grit=noise(x,y),grain=noise(p.u*.25f,p.v*3);
  bool hard=k==metal||k==glass;
  float tex=k==cloth?.18f*sinf(p.u*4)*sinf(p.v*5)+grit*.42f:k==metal?grain*.18f+grit*.09f:grit*.19f;
  n=unit(n+V{grit,grain,0}*(k==cloth?.29f:hard?.027f:.095f));
  V base=b*b*(1.f+tex),f0=k==metal?base*.86f+.045f:V{.045,.045,.045};
  V L=base*(V{.14,.19,.25}+sat(-n.y)*.28f);
  float rough=k==cloth?.8f:hard?.32f:.55f;
  auto box=[&](V light,V color,float size){
   V l=unit(light),half=unit(l+V{0,0,1});
   float nl=sat(dot(n,l)),nh=sat(dot(n,half)),nv=sat(n.z),a=rough*rough+size;
   float d=a/(1+nh*nh*(a*a-1)),g=(rough+1)*(rough+1)/8;
   V F=f0+(1-f0)*powf(1-half.z,5);
   L+=color*nl*(base*(hard?.39f:.85f)+F*(d*d/(4*PI*(nv*(1-g)+g)*(nl*(1-g)+g))));
  };
  box(V{-.65,-.95,.8},V{1.8,1.49,1.09},.18);
  box(V{.96,-.28,.18},V{.51,1.23,2.18},.065);
  box(V{-.68,.82,.12},V{.96,.53,.25},.12);
  float stripe=n.y+.25f*n.x+.24f*sinf(.049*x/ss+.019*y/ss);
  if(hard)L+=f0*(.14f+.68f*expf(-90*(stripe+.18f)*(stripe+.18f)));
  if(k==glass)L+=V{.35,.84,1}*(.06f+.62f*sat(-stripe*3)+1.8f*expf(-540*(stripe+.24f)*(stripe+.24f)));
  L*=expf(-.21f*ao);
  return V{sqrtf(L.x),sqrtf(L.y),sqrtf(L.z)};
 }
 void save(string name);
};
struct XY{float x,y;};
struct Pen{
 Studio *s;float x,y,a=0,scale=1;
 Pen at(float u,float v,float angle=0,float z=1)const{
  return {s,x+scale*(cosf(a)*u-sinf(a)*v),y+scale*(sinf(a)*u+cosf(a)*v),a+angle,scale*z};
 }
 // Evaluate rounded solids and their analytic height gradients in local coordinates.
 template<class Shape> void draw(float w,float h,M m,Shape height)const{
  float C=cosf(a),S=sinf(a),dx=(abs(C)*w+abs(S)*h)*scale,dy=(abs(S)*w+abs(C)*h)*scale;
  for(int j=max(0,int((y-dy)*3));j<min(s->h,int((y+dy)*3+1));j++)
  for(int i=max(0,int((x-dx)*3));i<min(s->w,int((x+dx)*3+1));i++){
   float X=((i+.5f)/3-x)/scale,Y=((j+.5f)/3-y)/scale,u=C*X+S*Y,v=C*Y-S*X;
   float z=height(u,v);if(z<0)continue;
   auto &p=s->surface[j*s->w+i];
   if(m.c<0){p=Sample{};continue;}
   float du=height(u-.12f,v)-height(u+.12f,v),dv=height(u,v-.12f)-height(u,v+.12f);
   p={max(0.f,p.z)+scale*(.65f+z),u,v,unit(V{C*du-S*dv,S*du+C*dv,.24f}),m};
  }
 }
 void b(float X,float Y,float W,float H,M m,float r=2,float angle=0,float bevel=0)const{
  float w=W/2,h=H/2;r=min({r,w,h});float f=min({bevel?bevel:max(.48f,r*.66f),w,h});
  at(X,Y,angle).draw(w,h,m,[=](float u,float v){
   float l=abs(u)-w+r,t=abs(v)-h+r;
   float d=r-min(0.f,max(l,t))-hypotf(max(0.f,l),max(0.f,t));
   if(d<0)return -1.f;
   float e=max(0.f,f-d);
   return sqrtf(f*f-e*e)+f*.12f*(1-u*u/(w*w)-v*v/(h*h));
  });
 }
 void o(float X,float Y,float w,float h,M m,float depth=0,float hole=0)const{
  at(X,Y).draw(w,h,m,[=](float u,float v){
   float t=u*u/(w*w)+v*v/(h*h);
   if(t>1||t<hole*hole)return -1.f;
   if(hole){float q=(2*sqrtf(t)-1-hole)/(1-hole);t=q*q;}
   return (depth?depth:min(w,h)*.6f)*sqrtf(max(0.f,1-t));
  });
 }
 void poly(initializer_list<XY> pts,M m,float f=2)const{
  float w=0,h=0;for(auto p:pts){w=max(w,abs(p.x));h=max(h,abs(p.y));}
  draw(w,h,m,[=](float u,float v){
   XY q=*(pts.end()-1);bool in=false;float d=f;
   for(auto p:pts){
    float X=p.x-q.x,Y=p.y-q.y,l=u-q.x,t=v-q.y;
    if((q.y>v)!=(p.y>v)&&l<X*t/Y)in=!in;
    float k=sat((l*X+t*Y)/(X*X+Y*Y+.00001f));
    d=min(d,hypotf(l-k*X,t-k*Y));q=p;
   }
   return in?sqrtf(d*(2*f-d)):-1.f;
  });
 }
 void screw(float x,float y,float r=2)const{
  o(x,y,r,r,steel);b(x,y,r*1.45,r*.44,ink,.3,.65);
 }
 void studs(float w,float h,float r=2)const{for(int i:{-1,1})for(int j:{-1,1})screw(i*w,j*h,r);}
 void ribs(float x,float y,int count,float pitch,float w,float h,M m,float a=0)const{
  for(int i=0;i<count;i++)b(x+pitch*i,y,w,h,m,1,a);
 }
 void cross(float x,float y,float r)const{b(x,y,r,r*.34,ivory);b(x,y,r*.34,r,ivory);}
};
void Studio::save(string name){
 int W=w/ss,H=h/ss;
 NSBitmapImageRep *bmp=[[NSBitmapImageRep alloc] initWithBitmapDataPlanes:nullptr pixelsWide:W pixelsHigh:H bitsPerSample:8 samplesPerPixel:4 hasAlpha:YES isPlanar:NO colorSpaceName:NSDeviceRGBColorSpace bitmapFormat:NSBitmapFormatAlphaNonpremultiplied bytesPerRow:W*4 bitsPerPixel:32];
 for(int y=0;y<H;y++)for(int x=0;x<W;x++){
  V col={};int count=0;
  for(int i=x*ss;i<(x+1)*ss;i++)for(int j=y*ss;j<(y+1)*ss;j++)if(surface[j*w+i].z>0){col+=shade(i,j);count++;}
  if(count){
   col/=float(count);
   for(int j=-12;j<=12;j+=2)for(int i=-12;i<=12;i+=2){
    int X=x*3+i*3+1,Y=y*3+j*3+1;
    if(X<0||Y<0||X>=w||Y>=h)continue;
    M m=surface[Y*w+X].m;if(m.k==led)col+=m.color()*(.044f*expf(-.019f*(i*i+j*j)));
   }
  }
  auto d=bmp.bitmapData+4*(x+y*W);
  for(int i=0;i<3;i++)d[i]=roundf(255*sat(col[i]));
  d[3]=255*count/9*(H==200?sat((H-1-y)/18.f):1);
 }
 NSString *path=[NSString stringWithFormat:@"../web/assets/pbr/%s.png",name.c_str()];
 if(![[bmp representationUsingType:NSBitmapImageFileTypePNG properties:@{}] writeToFile:path atomically:YES])abort();
 [bmp release];
}
void optic(Pen p){
 p.b(0,0,48,9,gun);
 p.b(-4,-12,30,23,ink,5);
 p.b(-4,-13,26,20,steel,4);
 p.b(-4,-13,21,17,black,4);
 p.b(7,-14,4,14,blue);
 p.b(9,-15,1,8,cyan);
 p.b(-4,-10,11,7,gun);
 p.screw(-4,-10);
 p.screw(-17,0);p.screw(17,0);
}
void scope(Pen p){
 p.b(0,0,119,13,gun,6);
 p.poly({{23,-6},{39,-13},{62,-13},{62,13},{39,13},{23,6}},gun,5);
 p.b(-45,0,39,20,black,5);
 p.ribs(-60,0,6,3,2,20,gun);
 for(int i:{-1,1}){
  p.b(i*18,8,10,35,black);
  p.b(i*18,0,12,20,gun);
  p.screw(i*18,2);
 }
 p.b(0,-10,14,14,steel);
 p.ribs(-6,-13,5,3,1,7,black);
 p.o(0,0,10,10,gun);p.o(0,0,7,7,black);
 p.screw(0,0,3);
 p.b(55,0,13,27,black);
 p.ribs(50,0,4,3,1,25,gun);
 p.o(62,0,5,13,steel);p.o(63,0,4,11,blue);
}
void grip(Pen p,float h,M color){
 p.b(0,h/2,26,h,black,5);p.b(0,h/2,22,h-5,color,4);
 for(int i=0;i<7;i++)for(int j=0;j<(h-16)/3;j++)p.o(i*2.7-8,j*3+9,1,1,rubber);
 p.screw(0,7);p.screw(0,h-7);
 p.b(0,h,28,5,gun);
}
void trigger(Pen p){
 p.b(0,0,40,22,gun,9);p.b(0,0,34,16,-1,6);
 p.poly({{-5,-10},{1,-10},{-2,-1},{3,7},{-5,2}},black,1);
}
void firearm(string id){
 Studio img(420,160);Pen p{&img,0,0};
 bool sr=id=="sr",mp=id=="mp5";
 if(id=="m9"){
  p=p.at(210,80,0,1.18).at(-200,-80);
  trigger(p.at(195,85,0,1.15));
  grip(p.at(157,72,.27,1.18),52,fde);
  p.b(140,133,39,7,ink,2,.22);
  p.o(130,52,9,9,gun);p.o(130,52,4,4,-1);
  p.b(124,44,6,18,steel,2,-.6);
  p.poly({{120,68},{145,52},{276,52},{276,74},{216,76},{176,89},{140,79}},fde,4);
  p.b(216,45,156,15,gun,7);p.b(294,45,15,16,black,3);
  p.ribs(289,45,5,2.4,1,14,steel);
  p.poly({{137,37},{183,37},{189,46},{258,46},{261,37},{282,37},{282,61},{135,61}},M(0xb3936a,metal),3);
  p.b(208,51,144,3,fde);p.b(244,71,57,7,gun);
  p.ribs(222,74,7,8,5,4,fde);
  p.ribs(147,49,10,3,1.8,19,gun,.19);
  p.b(153,36,18,6,ink);p.b(271,35,9,6,ink);p.o(270,35,1.5,1.5,amber);
  p.b(180,65,30,6,gun);p.screw(169,65,4);p.screw(186,66);
  p.b(149,55,19,6,black,2,-.4);p.screw(143,57,4);
  p.o(169,79,4,4,gun);p.screw(203,64);
 }else if(id=="m870"){
  p.poly({{17,68},{77,66},{104,52},{140,55},{151,76},{122,79},{114,107},{92,110},{90,87},{20,119}},rubber,6);
  p.b(18,94,10,55,ink,4,-.05);
  p.b(56,78,61,14,black,6,-.12);
  p.b(103,92,19,25,black,6,.28);
  trigger(p.at(139,89));
  p.b(291,55,222,11,gun,5);
  p.b(286,70,206,13,steel,5);
  p.b(377,63,13,28,black);
  p.b(392,54,13,13,black);p.b(387,46,8,6,gun);p.o(388,45,2,2,amber);
  p.b(169,65,97,35,gun,7);p.b(164,65,76,28,ink);
  p.b(142,46,24,7,black);p.o(139,39,7,7,gun,2,.61);
  for(int i=0;i<4;i++){
   int x=143+15*i;
   p.b(x,64,12,30,red,4);p.b(x,76,13,9,gold);p.b(x,80,14,2,bronze);
   p.b(x,64,14,7,black);
  }
  p.b(270,71,94,22,black,8);p.ribs(231,71,14,6,4,22,gun);
  p.screw(206,69);p.screw(129,66);
 }else{
  // Receiver, extension, furniture and controls.
  if(mp){
   for(int y:{66,77})p.b(89,y,138,5,steel);
   p.b(24,84,13,57,black,5,-.17);p.b(28,70,23,18,gun);
   p.b(151,70,19,33,black);p.b(220,63,126,23,gun,8);
   p.b(213,82,96,24,black,6);
   p.b(209,65,103,7,steel);p.b(227,61,42,13,ink);p.b(226,60,34,9,gun);
   p.b(304,56,93,10,gun,5);p.b(296,54,48,4,black);p.b(281,49,15,10,steel);
   p.b(309,72,82,28,rubber,11);p.ribs(277,72,12,6,3,25,black,.12);
   p.b(370,65,58,12,gun,5);p.ribs(359,65,3,6,4,17,steel);
   p.b(389,65,25,16,black,4);p.b(346,58,10,25,gun);
   p.o(346,40,11,11,gun,2,.71);p.b(346,44,2,7,gun);
   p.b(178,50,23,6,ink);p.b(178,42,16,12,gun,4);p.ribs(172,42,5,3,1,9,steel);
   trigger(p.at(212,98,0,.8));grip(p.at(184,87,.32,.93),56,rubber);
   for(int i=0;i<20;i++){
    float a=i*.028f;float x=246+112*(1-cosf(a)),y=89+112*sinf(a);
    p.b(x,y,23,6,gun,2,-a);p.b(x-6,y,3,6,black);p.b(x+5,y,3,6,black);
   }
   p.b(262,145,25,6,ink,1,-.52);p.screw(177,80,4);p.b(187,81,17,5,steel,2,.48);
  }else{
   p.b(83,67,127,17,gun,6);p.b(22,82,13,57,ink,4,-.08);
   p.poly({{24,53},{104,53},{101,73},{80,86},{33,110},{25,110}},sr?fde:rubber,4);
   p.poly({{42,79},{78,74},{43,96}},ink);
   p.b(63,62,86,18,sr?rubber:gun,6);p.b(70,81,29,6,steel,2,-.26);
   p.screw(35,70);p.screw(94,65);p.ribs(120,66,4,3,2,22,black);
   if(sr){p.b(63,49,74,13,fde,5);p.b(37,95,9,27,gun);p.b(57,101,46,9,black);}
   trigger(p.at(175,95,0,.86));grip(p.at(148,88,.31,.91),55,sr?rubber:fde);
   Pen mag=p.at(212,89,sr?-.03:-.13);
   mag.b(0,22,32,53,gun,3);
   if(!sr){mag.b(3,43,32,24,gun,2,-.21);mag.b(5,55,35,6,black,2,-.21);}
   else mag.b(0,47,34,6,black);
   mag.ribs(-10,24,4,7,4,38,black);
   if(!sr)for(int i=0;i<3;i++)mag.b(0,10+i*14,31,3,gun);
   p.poly({{128,60},{145,49},{230,49},{230,94},{195,94},{186,87},{141,87}},gun,4);
   p.b(181,62,100,23,sr?M(0x967856,metal):gun,4);
   p.b(199,63,44,12,ink);p.b(199,64,39,9,steel);p.b(198,64,28,6,gun);
   p.b(177,74,90,3,steel);p.b(150,66,21,9,gun,3,-.52);p.o(141,71,6,6,steel);
   p.screw(149,81,3);p.screw(218,82,3);p.b(162,81,13,4,black,1,.25);
   p.b(315,64,160,9,steel,4);p.b(390,64,27,14,gun,3);p.ribs(382,64,4,5,3,10,ink);
   int end=sr?351:327;
   p.b((227+end)/2,64,end-227,28,sr?fde:black,5);
   p.ribs(144,49,(end-143)/6,6,4.6,5,steel);
   p.ribs(232,78,(end-230)/6,6,4.6,6,gun);
   p.ribs(235,64,(end-230)/7,7,4,sr?11:18,sr?ink:gun);
   if(sr){
    scope(p.at(201,25));p.b(310,88,78,8,gun,3,.08);p.b(298,94,69,5,black,2,.08);
    p.screw(340,88,6);p.b(269,88,10,14,rubber);
   }else{
    optic(p.at(184,44));p.b(271,96,16,38,fde,6);p.b(271,114,19,6,black);
    p.b(271,84,27,9,gun);p.b(295,45,46,15,fde,4);p.b(313,45,14,17,gun);
    p.screw(287,45,4);p.o(319,45,2,4,amber);
    p.poly({{325,64},{340,33},{344,33},{347,66}},gun);p.b(340,32,9,6,ink);
   }
  }
 }
 img.save("gun_"+id);
}
// Secondary and special weapons. All heights feed the same material and AO pass.
void arsenal(string id){
 Studio img(420,160);Pen p{&img,0,0};
 M titanium(0x9ca7ad,metal),sand(0xc8a371),anodized(0xb48b55,metal);
 auto brake=[&](int x,int y,int n,int h){
  p.b(x-13,y,32,h,gun,4);p.ribs(x-23,y,n,21.f/(n-1),4,h-5,ink,.15);
  p.b(x-29,y,5,h-2,steel);p.b(x,y,4,h,black);
 };
 auto rail=[&](int x,int y,int n){
  p.b(x+n*3-3,y+2,n*6,4,black);p.ribs(x,y,n,6,4.7,5,gun);
 };
 auto action=[&](int x,int y){
  Pen q=p.at(x,y);
  q.b(0,0,52,10,ink,4);q.b(1,0,43,7,steel,3);q.b(10,0,23,5,gun);
  q.b(-15,2,15,8,black,3);q.screw(-16,1,2.5);
  q.b(-28,14,21,4,steel,1,.24);q.screw(-36,12,3);q.screw(22,12);
 };
 auto suppressor=[&](int x,int y,int length,int h){
  Pen q=p.at(x,y);
  q.b(length*.5,0,length,h,gun,5,0,h*.46);
  for(int i:{4,10,length-12,length-4})q.b(i,0,4,h+1,black);
  q.b(length,0,4,h-2,steel);q.b(length+1,0,3,h-6,ink);
  q.b(22,-h*.26,13,2,steel);
 };
 if(id=="glock18"){
  Pen mag=p.at(167,67,.27);
  mag.b(0,49,26,66,gun,3);mag.b(0,80,31,8,black);
  for(int i=0;i<5;i++)mag.o(6,56+i*4,1.4,1.4,ink);
  trigger(p.at(204,73,0,1.09));grip(mag,53,rubber);
  p.poly({{124,45},{303,46},{303,61},{235,61},{222,68},{171,70},{148,59},{119,59}},black,4);
  p.b(213,35,185,30,gun,4);p.b(213,46,183,5,black);
  p.ribs(128,35,9,4,2.3,21,ink,.11);p.ribs(249,24,5,10,7,9,ink);
  p.b(208,31,42,15,ink);p.b(211,31,35,12,steel);
  p.b(135,18,24,7,black);p.b(294,18,9,7,black);p.b(292,17,3,3,green);
  p.b(305,36,5,14,steel);p.b(306,36,4,9,ink);
  p.b(165,52,19,5,gun);p.screw(195,55);p.screw(140,33,5);p.b(146,29,15,5,black,2,-.55);
  p.b(264,72,59,19,gun,5);p.b(269,79,37,8,rubber);
  p.b(290,73,23,24,ink,5);p.ribs(282,73,4,5,2,22,steel);p.o(303,73,4,10,blue);
  p.b(256,65,43,9,black);p.screw(254,65,3);
 }else if(id=="revolver"){
  grip(p.at(125,80,.46,1.43),48,rubber);trigger(p.at(166,98,0,1.23));
  p.poly({{88,56},{112,40},{298,40},{346,58},{346,87},{143,87},{119,103},{102,86}},gun,5);
  p.b(288,73,122,24,titanium,6);p.b(290,79,106,6,gun);
  p.b(343,73,11,26,black);p.o(349,73,4,10,ink);
  p.ribs(255,53,6,13,8,13,ink,.24);rail(246,88,15);
  p.b(198,61,90,65,ink,12);p.b(197,61,80,63,steel,10,0,17);
  for(int i:{-1,0,1}){
   p.b(203,61+19*i,56,12,gun,6);p.b(205,61+19*i,48,7,black,3);
   p.b(168,61+19*i,6,7,ink);
  }
  for(int i:{158,234})p.b(i,61,6,54,gun);
  p.b(192,33,160,8,gun);rail(124,26,21);optic(p.at(184,24,0,.71));
  p.b(309,33,9,19,black);p.b(308,25,8,3,red);
  p.o(126,61,19,19,black);p.o(126,61,14,14,gun);p.screw(126,61,6);
  p.b(115,78,28,6,steel,2,-.17);p.screw(250,74,4);
 }else if(id=="mp7"){
  for(int i:{54,74})p.b(99,i,143,6,steel);
  p.b(31,75,15,70,rubber,5);p.b(63,54,60,10,black);p.screw(35,61);
  suppressor(305,62,89,25);
  Pen mag=p.at(176,77,.23);mag.b(0,43,24,65,gun);mag.b(0,73,29,6,black);
  mag.ribs(-7,60,3,7,3,17,ink);grip(mag,47,rubber);
  trigger(p.at(204,91,0,.94));grip(p.at(265,84,-.08,.84),55,black);
  p.poly({{94,45},{296,45},{314,54},{306,81},{235,81},{222,87},{148,87},{94,74}},black,4);
  p.b(191,55,192,16,gun,5);rail(99,42,34);action(166,59);
  p.b(259,68,83,19,rubber);rail(224,62,13);rail(236,82,11);
  p.b(197,77,21,5,steel,2,.44);p.o(209,75,2,2,red);p.screw(112,65,4);
  p.ribs(119,75,6,6,3,10,gun,.28);optic(p.at(176,37));p.b(276,37,21,8,gun);
 }else if(id=="hk416"){
  p.b(85,63,128,14,gun);p.b(23,85,13,62,rubber,4,-.12);
  p.poly({{29,54},{104,54},{104,71},{56,94},{40,113},{29,110}},fde,5);
  p.poly({{48,73},{80,73},{47,90}},-1);p.b(65,58,79,19,sand,5);p.screw(38,60,4);
  trigger(p.at(178,93,0,.85));grip(p.at(149,76,.32),56,rubber);
  Pen mag=p.at(215,85,-.17);
  mag.b(0,28,32,67,black,4);mag.ribs(-10,30,4,7,4,47,gun);mag.b(0,60,35,7,ink);
  p.b(358,64,75,9,steel);brake(404,64,4,16);
  p.b(184,68,110,36,fde,5);p.b(236,57,211,24,anodized,4);
  rail(135,43,35);action(189,61);p.screw(145,68,3);p.screw(226,76);
  p.b(288,65,109,31,gun,4);p.ribs(246,55,12,8,5,6,ink);
  rail(238,64,18);rail(242,81,17);
  p.poly({{259,85},{314,85},{298,105},{264,92}},sand);
  p.b(280,96,36,6,black,2,.38);p.screw(298,91);
  optic(p.at(208,38));p.b(155,32,14,19,black);p.b(154,25,47,19,gun,5);
  p.ribs(135,25,4,3,2,19,black);p.b(176,25,4,14,blue);
 }else if(id=="val"||id=="vss"){
  bool sniper=id=="vss";
  M walnut(0xa85129),plum(0x503442);
  if(sniper){
   p.poly({{19,58},{113,59},{133,68},{133,84},{116,98},{126,123},{105,128},{92,110},{39,109},{19,120}},walnut,7);
   for(int i=0;i<9;i++)p.b(66,68+4*i,83,1,M(0x6d391f),.4,.04*sinf(i));
   p.o(74,86,28,16,-1);p.b(65,56,82,15,M(0x693521),6);p.b(20,88,12,68,rubber,4);
   p.screw(111,81,3);p.screw(36,99);
  }else{
   p.b(69,65,101,8,gun);p.b(67,90,103,7,steel,2,-.4);
   p.b(20,86,12,58,rubber,4);p.b(51,64,66,11,black);p.b(118,73,12,32,gun);
   grip(p.at(135,79,.31),57,black);
  }
  trigger(p.at(158,93,0,.82));
  p.poly({{177,80},{205,80},{211,106},{228,133},{202,147},{186,119}},sniper?black:plum,4);
  for(int i=0;i<4;i++){
   p.b(185+6*i,102,3,26,ink,1,-.26);p.b(196+6*i,126,3,26,ink,1,-.56);
  }
  p.b(215,140,31,5,gun,2,-.5);
  suppressor(269,66,132,28);
  p.b(172,69,108,35,gun,4);p.b(176,55,101,12,black,6);p.b(192,68,65,6,ink);
  p.b(185,69,22,7,steel);p.screw(127,72,3);p.screw(151,78);
  p.b(247,69,71,32,rubber,7);p.ribs(221,68,8,7,4,23,black,.18);
  p.b(372,55,9,31,gun,2,.23);p.o(375,39,7,7,gun,2,.64);
  p.b(155,54,18,34,gun);p.b(156,72,40,7,black);p.screw(155,70,3);
  if(sniper){
   p.b(88,28,40,20,black,6);p.ribs(71,28,4,5,3,23,gun);scope(p.at(164,28));
   p.b(208,27,32,24,gun,5);p.b(224,27,7,27,black);p.o(228,27,4,11,blue);
  }else optic(p.at(161,42,0,1.17));
 }else if(id=="aa12"){
  p.b(343,53,104,19,steel,5);brake(402,53,4,24);
  p.poly({{20,36},{329,36},{344,54},{329,73},{144,73},{103,67},{34,102},{20,100}},black,6);
  p.b(21,67,12,72,rubber);p.b(71,45,95,15,gun,6);p.screw(44,67,3);
  trigger(p.at(168,83,0,.92));grip(p.at(141,71,.29),58,rubber);
  p.b(219,49,226,23,titanium,4);p.b(204,65,192,14,gun);
  p.b(202,49,78,12,ink);p.b(204,49,40,9,steel);
  p.b(303,62,78,24,rubber,5);p.ribs(272,62,9,8,4,19,ink,.13);
  for(int x:{119,326}){
   p.b(x,26,9,25,gun);p.b(x,14,21,7,black);p.screw(x,48,3);
  }
  Pen q=p.at(226,108);q.o(0,0,46,46,ink);q.o(0,0,42,42,gun,6);q.o(0,0,38,38,black);
  for(int i=0;i<16;i++)q.at(0,0,i*PI/8).b(0,27,6,17,gun,3);
  q.o(0,0,20,20,steel,3,.83);q.o(0,0,13,13,gun);q.screw(0,0,6);
 }else if(id=="pkp"){
  p.poly({{17,54},{103,54},{120,68},{99,80},{40,102},{17,104}},M(0x5d4a34),5);
  p.poly({{42,68},{93,68},{42,91}},-1);p.b(19,79,11,59,rubber);p.b(58,55,68,14,black);
  p.b(308,64,163,19,gun,6);p.b(307,65,139,5,steel);p.b(289,80,105,8,black);
  p.ribs(243,57,21,6,3,8,ink,.22);brake(405,64,4,19);
  p.b(353,55,10,38,gun);p.o(353,35,8,8,black,3,.62);
  for(int i:{-1,1}){
   p.b(312,92+i*4,91,6,i==1?steel:gun,2,-.1);
   p.b(268,96+i*4,16,8,rubber);
  }
  p.screw(354,87,7);
  trigger(p.at(150,91,0,.84));grip(p.at(122,76,.34),55,rubber);
  p.b(207,112,78,72,olive,6);p.b(207,117,65,47,M(0x474e36,metal),5);
  p.b(207,117,55,36,olive,4);p.b(207,115,34,8,rubber);p.b(207,87,82,12,gun);
  p.b(173,62,150,40,gun,5);p.b(172,45,134,17,black,5);action(144,63);
  p.b(256,35,9,36,gun,3,.44);p.b(297,36,9,47,steel,2,-.53);
  p.b(273,18,68,13,rubber,5);p.ribs(247,18,11,5,2,12,black);
  p.b(201,48,51,16,ink);
  for(int i=0;i<9;i++){
   Pen q=p.at(177+7*i,53+.54*i*i,-.19);
   q.b(0,0,6,31,bronze);q.b(0,4,6,22,gold);q.b(0,-1,7,7,gun);q.b(0,15,7,2,chrome);
  }
 }else if(id=="barrett"){
  trigger(p.at(119,93,0,.74));grip(p.at(98,82,.28,.82),54,rubber);
  p.b(327,63,123,13,steel,5);for(int i:{-1,1})p.b(330,63+3*i,73,3,gun);
  p.poly({{366,63},{380,44},{409,44},{399,63},{409,82},{380,82}},gun,3);
  for(int i:{-1,1})for(int j:{0,1})p.b(381+j*11,63+9*i,7,13,ink,1,-i*.4);
  p.b(400,63,7,15,steel);p.b(403,63,4,9,black);
  for(int i:{-1,1}){
   Pen q=p.at(271,78,i*.48);q.b(0,32,8,69,gun);q.b(0,51,5,34,steel);q.b(0,68,18,8,ink);
  }
  p.b(164,102,46,52,gun,4);p.ribs(149,104,4,10,6,38,black);p.b(164,128,48,6,ink);
  p.poly({{17,52},{280,52},{295,66},{281,80},{91,86},{27,101},{17,101}},gun,4);
  p.b(17,78,13,59,rubber,4);p.b(59,51,73,14,black,5);
  p.b(144,60,121,12,black);action(144,68);
  for(int i=0;i<7;i++)p.o(200+12*i,65,5,6,ink);
  p.screw(271,79,6);p.screw(46,80,3);rail(88,48,21);
  scope(p.at(142,26,0,1.21));p.b(210,26,36,31,gun,5);
  p.b(226,26,9,32,black);p.o(231,26,5,14,blue);
 }else if(id=="deagle"){
  trigger(p.at(196,81,0,1.36));
  grip(p.at(148,67,.29,1.48),51,rubber);
  p.b(124,143,50,8,black,3,.21);
  p.b(118,43,10,26,gun,3,-.63);p.o(111,34,6,6,steel,2,.5);
  p.poly({{112,58},{142,48},{318,49},{318,66},{230,70},{179,79},{139,73}},titanium,4);
  p.poly({{120,25},{212,25},{221,20},{309,20},{325,41},{325,54},{119,54}},chrome,4);
  p.poly({{217,21},{310,21},{324,39},{217,39}},titanium,2);
  p.b(224,49,194,6,steel);p.b(279,63,74,6,gun);p.ribs(247,66,9,8,6,5,steel);
  p.ribs(128,39,10,3.7,2,25,gun,.21);p.ribs(224,21,11,8,5,5,steel);
  p.b(136,22,25,8,black);p.b(306,16,10,8,gun);p.o(303,15,2,2,amber);
  p.b(195,35,43,14,gun);p.b(196,34,40,10,titanium,4);
  p.b(174,60,38,6,gun);p.screw(186,60,4);p.screw(216,59);
  p.o(141,39,8,8,gun);p.b(149,36,21,5,ink,2,-.35);p.o(155,43,2,2,red);
  p.o(135,103,9,9,gun);p.o(135,103,7,7,black);p.at(135,103).studs(3,3,1);
  p.b(324,43,5,21,gun);p.b(325,43,3,13,ink);
 }else if(id=="p90"){
  p.b(345,74,91,14,steel,6);brake(392,74,3,19);
  p.poly({{30,65},{128,64},{160,72},{332,65},{352,79},{337,112},{304,120},{280,140},{224,138},{188,123},{148,110},{104,112},{34,139}},black,8);
  p.b(32,98,15,86,rubber,7);p.b(86,85,99,51,rubber,9);
  p.b(82,80,66,19,black,8);p.b(79,78,44,6,gun);
  p.b(165,121,102,11,black,4,.28);p.o(182,96,39,19,-1);p.b(222,107,30,57,rubber,12,-.57);
  p.o(269,103,26,24,-1);p.b(256,87,7,23,gun,3,-.28);
  p.b(310,102,31,52,rubber,12,.49);
  p.b(203,68,311,17,gun,6);p.ribs(124,70,16,7,4,8,black);
  for(int x:{51,115,213,301,332})p.screw(x,85,3);
  p.o(237,118,9,9,gun);p.screw(237,118,5);
  p.b(188,51,258,24,black,7);p.b(190,51,245,19,M(0x483825,glass),7);
  for(int i=0;i<28;i++){
   int x=78+8*i;p.b(x,51,5,15,bronze,2,.33);p.b(x+1,48,4,8,gold,2,.33);
  }
  p.b(183,44,220,2,titanium);p.b(63,51,19,23,gun);p.b(315,52,23,24,gun);
  p.b(252,34,132,9,ink);rail(194,30,20);
  for(int x:{198,294})p.b(x,48,14,33,gun,3,.19);
  optic(p.at(241,27,0,.83));p.b(325,37,12,35,black);p.screw(325,38);
 }else if(id=="vector"){
  p.b(104,54,157,15,gun,5);p.b(99,85,148,10,black,3,-.34);
  p.b(33,80,16,72,rubber,6,-.12);p.b(89,49,114,14,black,4);p.b(169,58,15,38,gun);
  trigger(p.at(227,88,0,.84));grip(p.at(201,77,.39),59,rubber);
  p.b(302,121,24,53,gun);p.b(302,146,28,8,ink);p.ribs(296,129,3,6,2,21,black);
  p.b(351,65,86,12,steel);brake(397,65,4,23);
  p.poly({{176,44},{352,44},{349,80},{325,86},{318,117},{260,117},{229,80},{176,77}},gun,5);
  p.poly({{234,76},{284,70},{288,112},{261,112}},black,4);
  p.ribs(255,89,5,6,3,21,gun,-.49);
  p.b(305,93,33,44,rubber,5);p.ribs(294,94,5,5,2,31,black);
  p.b(262,59,174,28,black,4);rail(181,43,29);
  action(235,56);p.ribs(291,58,8,7,4,16,gun,-.33);
  p.b(329,79,39,8,gun);p.screw(331,78,3);
  p.b(303,113,39,8,ink);optic(p.at(222,38));p.b(274,33,43,15,gun);p.b(291,33,11,16,ink);
 }else if(id=="awm"){
  p.b(285,66,212,11,steel,5);p.b(315,66,109,4,gun);brake(405,66,3,22);
  for(int i:{-1,1}){
   Pen q=p.at(260,82,-i*.46f);q.b(0,32,7,67,gun);q.b(0,51,4,27,steel);q.b(0,65,14,8,rubber);
  }
  p.b(28,87,12,56,ink,4);p.b(63,68,75,14,steel);p.b(64,97,75,7,gun);
  p.poly({{39,62},{122,56},{273,61},{268,81},{145,86},{116,99},{109,122},{87,122},{84,101},{39,109}},olive,6);
  p.o(78,87,21,13,-1);p.b(60,57,61,17,olive,6);p.b(38,86,8,51,gun);
  trigger(p.at(137,93,0,.66));p.b(172,94,30,27,gun);p.ribs(162,96,4,6,3,18,ink);
  p.b(148,60,93,16,gun,6);p.b(156,58,52,8,chrome);rail(109,51,14);
  p.b(122,69,6,31,steel,2,.45);p.o(116,82,8,8,black);
  for(int x:{53,99,191,251,263})p.screw(x,75,3);
  p.ribs(205,71,6,7,4,6,black);
  p.b(237,31,44,28,gun,4);p.b(257,31,9,29,black);
  scope(p.at(156,30,0,1.19));p.b(257,31,4,24,blue);p.o(260,83,8,8,gun);p.screw(260,83,4);
 }else if(id=="m249"){
  for(int y:{56,76})p.b(82,y,122,7,steel);
  p.b(23,77,13,61,black,4);p.b(68,55,77,14,rubber,5);
  p.b(316,61,165,12,gun);brake(401,61,4,17);
  p.b(313,77,78,8,steel);p.b(347,60,10,45,gun);p.b(347,35,15,9,ink);
  p.b(315,89,90,9,black,3,-.07);p.b(310,96,93,5,steel,2,-.08);p.screw(351,88,6);
  trigger(p.at(168,94,0,.83));grip(p.at(143,83,.32),52,rubber);
  p.b(225,113,79,64,black,7);p.b(225,116,74,55,olive,5);
  p.b(224,114,49,41,fde,5);p.b(224,115,42,35,olive);p.b(224,113,34,10,rubber);
  p.b(224,90,80,12,rubber);p.ribs(196,137,10,6,3,8,black);
  p.b(188,65,150,43,gun,6);p.b(180,48,125,18,olive,6);rail(133,38,17);optic(p.at(166,34,0,.86));
  p.b(293,61,95,33,black,6);
  for(int j=0;j<3;j++)for(int i=0;i<9;i++)p.o(256+i*9+j%2*4,52+9*j,3.1,3.1,ink);
  p.b(288,75,83,7,gun);p.b(267,37,61,8,black,4,-.32);p.b(240,46,8,22,steel);
  action(164,66);p.b(222,66,44,18,ink);
  for(int i=0;i<8;i++){
   Pen q=p.at(196+7*i,67+min(16,i*i/2),-.17);
   q.b(0,0,6,28,bronze);q.b(0,3,6,21,gold);q.b(0,3,7,7,gun);q.b(0,14,6,2,chrome);
  }
 }else{
  bool scar=id=="scar",saiga=id=="saiga";
  p.b(85,62,134,16,gun,5);p.b(23,83,15,58,ink,4,-.12);
  p.poly({{24,52},{106,50},{104,73},{64,95},{34,111}},scar?sand:rubber,6);
  p.b(63,56,79,17,scar?fde:black,6);
  if(scar){
   p.b(71,46,72,11,sand,4);p.b(116,65,31,32,fde);p.b(131,64,10,39,anodized);
   p.b(57,83,32,7,gun,3,-.33);
  }else{
   p.poly({{43,72},{79,72},{44,93}},-1);
   p.ribs(107,62,6,4,2,19,black);p.b(128,64,11,27,gun);
  }
  p.screw(37,63,3);p.screw(97,60);
  trigger(p.at(178,92,0,.83));grip(p.at(151,80,.31),53,rubber);
  p.b(320,62,149,saiga?16:10,steel,4);brake(402,62,4,saiga?23:17);
  if(saiga){
   p.o(227,113,39,39,ink);p.o(227,113,35,35,gun,5);p.o(227,113,31,31,black,6);
   for(int i=0;i<12;i++)p.at(227,113,i*PI/6).b(0,22,5,15,gun);
   p.o(227,113,15,15,gun);p.screw(227,113,7);
  }else if(scar){
   p.b(221,112,35,62,gun);p.ribs(210,112,4,7,4,46,black);p.b(221,141,38,6,ink);
   p.b(292,101,17,48,black,6);p.b(292,122,21,7,gun);p.b(292,84,28,9,gun);
  }else{
   p.poly({{198,73},{230,73},{232,94},{242,117},{256,133},{228,150},{210,123},{201,98}},gun,3);
   for(int i=0;i<4;i++){
    int x=204+i*7;p.b(x,95,4,25,black,2,-.16);p.b(x+9,121,4,34,black,2,-.49);
   }
   p.b(242,141,36,6,ink,2,-.53);
  }
  p.b(194,67,119,39,scar?sand:gun,4);p.b(243,59,214,25,scar?anodized:black,4);
  rail(143,45,35);action(188,62);
  p.b(294,66,98,25,scar?fde:rubber,5);p.ribs(252,63,11,8,5,saiga?14:7,ink,.21);
  rail(251,79,15);p.screw(237,76);p.screw(144,70,3);
  if(scar){scope(p.at(197,24,0,.81));p.b(348,52,10,34,gun);}
  else{
   optic(p.at(182,40));p.b(354,52,9,29,gun);p.o(354,32,10,10,gun,2,.63);
   p.b(354,35,2,7,steel);p.b(342,49,32,8,gun);
  }
 }
 img.save("gun_"+id);
}
M ruby(0xff0625,led),violet(0x7b37ff,led);
const M ember(0xff4506,led),teal(0x087665),mint(0x06ff87,led),scarlet(0xff081c,led),hood(0x282c38,cloth);
void kit(string id,M &shell,M &trim,M &lamp){
 if(id=="pyro"){shell=M(0x35383c,metal);trim=M(0xe95f0c,metal);lamp=ember;}
 if(id=="medic"){shell=M(0xe8ede7);trim=teal;lamp=mint;}
 if(id=="reaper"){shell=hood;trim=M(0x565063,metal);lamp=scarlet;}
}
void tank(Pen q){
 q.b(0,0,31,81,black,12);q.b(0,-42,14,14,gun);q.b(0,-48,18,6,bronze);
 q.b(0,0,27,73,M(0xeb580b,metal),11);
 for(int i:{-1,1}){q.b(0,i*21,31,9,gun);q.b(0,i*22,27,2,steel);}
 q.b(0,0,13,25,ink);q.b(0,0,6,20,ember);
}
void rangeLens(Pen q){
 q.o(0,0,24,24,ink);q.o(0,0,22,22,gun);q.o(0,0,19,19,gold);
 q.o(0,0,16,16,ink);q.o(0,0,13,13,M(0x990427,glass));q.o(0,0,9,9,scarlet,2,.72);
 q.o(1,0,4,4,amber);
 for(int i=0;i<8;i++)q.at(0,0,i*PI/4).b(0,-19,3,4,black);
}
void portrait(bool heavy,bool viper=false,string id=""){

 Studio img(320,200);Pen p{&img,160,95};
 M shell=heavy?gun:olive,trim=heavy?steel:fde,lamp=heavy?amber:cyan;
 if(viper){shell=M(0x292f40,metal);trim=M(0x534a78,metal);lamp=violet;}
 kit(id,shell,trim,lamp);
 // Vest and collar
 p.o(0,78,109,60,rubber);p.o(0,40,68,42,black);
 for(int i:{-1,1}){
  auto q=p.at(i*85,66,i*.32);
  q.o(0,22,38,49,rubber);q.b(0,4,68,50,ink,18);
  q.b(0,2,64,45,shell,17);q.b(0,18,63,7,trim);
  q.b(0,3,32,19,black);q.ribs(-9,3,3,8,5,12,lamp,.28);
  q=p.at(i*54,60,i*.25);q.b(0,0,30,88,shell,8);
  for(int j=0;j<4;j++)q.b(0,-26+j*17,32,12,rubber);
  q.b(0,15,35,25,gun,4);q.b(0,15,27,16,ink);
  q.b(0,15,20,12,trim);q.screw(0,15);
 }
 p.b(0,91,102,62,shell,17);
 for(int j=0;j<3;j++)for(int i=-2;i<=2;i++)p.b(i*19,79+13*j,17,10,rubber);
 p.b(0,87,54,23,black);p.ribs(-16,87,5,8,5,11,trim,.2);
 p.b(-78,15,6,95,gun,3,-.14);p.b(-84,-34,8,8,black);
 p.b(-69,68,31,52,gun,6,-.16);p.b(-70,59,23,12,ink);p.b(-70,59,15,3,green);
 if(viper){
  p.o(0,-9,68,76,rubber);
  p.poly({{-73,26},{-60,-59},{-21,-87},{21,-87},{60,-59},{73,26},{0,75}},shell,12);
  for(int i:{-1,1}){
   p.b(i*29,55,65,19,gun,6,-i*.36);
   p.b(i*31,54,47,4,i==1?cyan:violet,2,-i*.36);
  }
  p.o(0,64,12,11,steel);p.o(0,64,9,9,ink);p.o(0,64,5,5,cyan);
 }
 // Balaclava, headset and layered mandible guard
 p.o(0,-9,49,65,rubber);
 for(int i:{-1,1}){
  p.b(i*50,-9,24,54,ink,11);p.b(i*53,-7,19,40,shell,9);
  p.b(i*57,-8,10,31,gun);p.screw(i*57,0,4);
  p.b(i*43,10,9,48,trim,4,i*.36);
  auto q=p.at(i*25,20,i*.55);
  q.b(0,0,23,37,gun,7);q.ribs(-6,0,4,4,2,20,ink);
 }
 p.poly({{-31,5},{-8,-12},{9,-12},{31,5},{23,35},{10,46},{-10,46},{-23,35}},heavy?steel:black,7);
 for(int j=0;j<4;j++)for(int i:{-1,1})p.b(i*10,6+7*j,17-j*1.8,4,ink,2,-i*.27);
 p.b(0,11,4,37,gun);
 p.b(-36,29,47,4,gun,2,.6);p.b(-12,42,22,11,black,5);
 // Helmet, ballistic brow, NVG mounting plate
 p.o(0,-39,55,48,shell,39);
 p.b(0,-30,108,25,black,9);
 for(int i:{-1,1}){
  auto q=p.at(i*33,-57,i*.36);
  q.b(0,0,24,33,rubber,8);q.b(0,-2,20,27,shell,6);q.screw(0,-9,3);
  p.b(i*44,-40,24,16,gun,6);p.screw(i*44,-41,3);
 }
 p.b(0,-63,28,34,gun,5);p.b(0,-64,20,24,black);
 p.at(0,-63).studs(10,13);p.b(0,-59,14,8,steel);
 p.b(0,-34,97,12,trim,6);
 if(viper){
  p.poly({{-53,-42},{-29,-72},{0,-81},{29,-72},{53,-42},{41,-7},{0,2},{-41,-7}},shell,6);
  for(int i:{-1,1}){
   Pen q=p.at(22*i,-22,-i*.28);
   q.b(0,0,49,29,ink,6);q.b(0,0,44,23,M(i==1?0x472583:0x105678,glass),5);
   q.b(0,-3,39,4,i==1?violet:cyan);q.b(-2,5,29,3,i==1?cyan:violet);
   p.b(i*21,-54,7,41,gun,3,i*.66);p.b(i*19,-51,2,24,trim,1,i*.66);
   p.b(i*56,-11,8,17,violet,4);
  }
  p.poly({{-9,-12},{0,-20},{9,-12},{5,15},{0,26},{-5,15}},gun,3);
  p.b(0,-52,9,19,ink);p.b(0,-52,3,11,cyan);
 }else if(heavy){
  p.poly({{-49,-32},{49,-32},{41,-3},{26,9},{0,-7},{-26,9},{-41,-3}},gun,6);
  p.b(0,-19,85,14,ink,5);p.b(0,-19,78,6,lamp,3);p.b(0,-20,56,1,ivory);
 }else for(int i:{-1,1}){
  Pen q=p.at(i*21,-19,-i*.13);
  q.b(0,0,46,30,ink,11);q.b(0,0,41,25,steel,9);
  q.b(0,0,38,22,blue,9);
  q.o(-3,1,10,10,gun);q.o(-3,1,8,8,ink);q.o(-3,1,6,6,lamp);
  q.b(8,-3,8,2,cyan);
 }
 if(id=="pyro"){
  for(int i:{-1,1}){
   tank(p.at(i*102,13,i*.18));
   Pen q=p.at(i*40,47,-i*.45);
   q.b(0,0,66,32,black,8);q.b(0,0,60,24,gun,6);q.ribs(-22,0,6,9,5,16,ember,.2);
  }
  p.b(0,-13,119,71,ink,25);p.b(0,-14,111,64,trim,21);
  p.b(0,-14,103,57,black,19);p.b(0,-15,96,49,M(0xdf5807,metal),17,0,15);
  p.b(0,-7,80,3,ember);p.b(-16,-28,43,3,amber,1,-.04);
  p.b(0,24,66,22,gun,8);p.ribs(-24,24,9,6,3,13,ink);
  p.b(0,-63,33,28,shell,7);p.ribs(-9,-63,3,9,5,17,trim,.25);
 }else if(id=="medic"){
  p.o(0,-54,46,32,shell);p.b(0,-60,36,36,teal,10);
  p.b(0,-60,27,9,mint);p.b(0,-60,9,27,mint);
  p.b(0,-16,102,43,teal,17);p.b(0,-16,96,37,M(0x0a826e,glass),15);
  for(int i:{-1,1}){
   p.b(23*i,-15,31,3,mint,1,-i*.15);
   p.o(i*57,-8,13,21,shell);p.o(i*57,-8,10,13,teal);p.o(i*57,-8,6,8,mint);
  }
  p.b(0,22,46,36,shell,13);p.ribs(-12,22,5,6,3,13,teal);
  p.b(74,46,38,25,teal,6);p.b(74,46,33,18,ink);
  for(int j=0;j<7;j++)p.b(62+j*4,46,2,j==3?14:j%2?7:3,mint);
  p.b(-84,65,37,32,teal,5);p.cross(-84,65,24);
 }else if(id=="reaper"){
  p.poly({{-80,52},{-57,-58},{-22,-87},{8,-92},{49,-71},{75,36},{35,57},{0,78}},hood,13);
  p.poly({{-48,-30},{-15,-56},{32,-46},{49,-25},{32,29},{0,53},{-34,26}},ink,9);
  for(int i:{-1,1}){
   p.b(i*55,-4,12,97,hood,6,-i*.23);
   Pen q=p.at(i*49,47,-i*.53);
   q.b(0,0,103,43,trim,15);q.b(0,3,101,38,hood,12);
   q.ribs(-32,4,7,11,5,18,steel,.35*i);
  }
  p.b(-23,-15,31,4,scarlet,2,.26);
  p.poly({{-39,4},{0,-9},{39,4},{19,39},{0,53},{-22,36}},rubber,6);
  for(int j=-2;j<=2;j++)p.b(j*8,24,4,27-5*abs(j),steel,2);
  rangeLens(p.at(24,-17));p.b(44,-40,20,10,gun);p.b(44,-40,12,3,scarlet);
 }
 if(!id.empty()){img.save("portrait_"+id);return;}
 img.save(viper?"portrait_viper":heavy?"portrait_bastion":"portrait_hawk");
}
void topGun(Pen p,string id,bool boss,M trim){
 int end=id=="m9"?67:id=="mp5"?88:id=="m870"?107:id=="sr"?119:100;
 if(boss)end=112;
 int start=id=="m9"?30:11;
 p.b((end+start)/2.f,0,end-start,6,steel);
 p.b(end-6,0,12,9,black);p.ribs(end-10,0,3,3,1,8,gun);
 p.b(36,0,id=="m9"?32:47,16,ink,4);
 p.b(39,0,31,13,id=="m9"?fde:gun,3);p.b(48,4,11,5,black);
 p.b(48,4,8,2,bronze);
 if(id=="m9"){p.ribs(27,0,5,2,1,13,ink);p.b(49,0,16,5,steel);return;}
 int front=end-(id=="m870"?34:18);
 p.b((front+50)/2,0,front-49,14,id=="m870"?fde:gun,5);
 p.ribs(55,0,(front-53)/3,3,1.7,13,black);
 if(id=="m870"){p.b(43,-9,26,6,red);p.ribs(33,-9,4,6,2,6,gold);}
 else if(id=="sr"){p.b(45,0,44,9,black);p.b(62,0,15,16,gun);p.b(69,0,3,15,blue);p.o(42,0,6,6,steel);}
 else if(id=="mp5"){p.b(36,0,7,12,black);p.b(front,0,5,12,steel);}
 else{p.b(34,0,18,16,black);p.b(40,0,5,15,steel);p.b(42,0,2,10,cyan);p.b(67,-6,17,8,trim);}
 if(boss){
  p.o(35,20,16,15,ink);p.o(35,20,12,12,gun);p.screw(35,20,5);
  p.ribs(25,12,6,4,3,11,gold);
 }
}
void operatorArt(string id,string weapon,bool reload=false){
 bool boss=id=="enemy_boss",heavy=id=="op_bastion"||boss,guard=id=="enemy_guard",rival=id=="enemy_rival";
 int size=boss?256:192;
 Studio img(size,size);Pen p{&img,boss?96.f:65.f,size*.5f,0,boss?1.28f:1.f};
 M shell=heavy?gun:guard?M(0xb59768,cloth):rival?rubber:id=="enemy_elite"?black:olive;
 M trim=heavy?steel:guard?fde:rival?olive:gun;
 M lamp=guard||boss||rival?amber:id=="enemy_elite"?M(0xff182a,led):cyan;
 if(id=="op_viper"){shell=M(0x292f40,metal);trim=M(0x57448a,metal);lamp=violet;}
 kit(id.substr(3),shell,trim,lamp);
 // Plate carrier and rear pack
 p.o(-3,0,38,47,rubber);p.b(-22,0,48,71,shell,16);
 p.b(-37,0,rival?42:28,67,rubber,10);
 for(int i=-1;i<=1;i++){
  p.b(-40,i*21,rival?31:21,20,shell,6);p.b(-43,i*21,8,20,trim);
  p.b(-40,i*21,9,7,black);
 }
 for(int i:{-1,1}){
  p.b(0,31*i,52,14,trim,5);p.ribs(-17,i*31,6,7,5,14,rubber);
  Pen arm=p.at(25,i*36,i*(i==1?.35:-.57));
  arm.b(0,0,55,24,shell,11);
  Pen fore=p.at(i==1?34:52,i*20,i==1?-1.61:1.99);
  if(reload&&i<0)fore=p.at(32,-25,1.1);
  fore.b(0,0,44,22,rubber,10);fore.b(0,0,25,21,shell,6);
  fore.ribs(-8,0,4,6,3,20,trim);
  Pen q=p.at(1,i*(heavy?47:43),i*.22);
  q.b(0,0,heavy?55:42,heavy?38:30,black,12);
  q.b(0,0,heavy?49:38,heavy?35:26,shell,10);
  q.b(0,i*5,24,12,trim);q.ribs(-7,i*5,3,7,4,10,lamp,.3);
  q.screw(-13,-6*i);q.screw(13,-6*i);
  if(heavy)q.b(0,i*15,34,6,steel);
  p.b(24,i*15,15,22,black,6);
 }
 Pen rifle=p.at(0,0,reload?-.24:0);
 topGun(rifle,weapon,boss,trim);
 int hand=weapon=="m9"?42:weapon=="mp5"?54:61;
 for(int j=0;j<4;j++)rifle.b(hand-7+j*4,-8,4,12,rubber);
 rifle.b(30,9,15,8,black,4);
 if(reload)p.b(42,-17,22,10,steel,2,.8);
 // Ear cups, crown, faceplate
 p.o(-3,0,29,32,ink);
 for(int i:{-1,1}){
  p.b(-4,i*28,24,12,gun,5);p.b(-6,i*29,15,8,shell);
  p.screw(-9,i*29);
 }
 p.o(-5,0,26,26,shell,23);
 p.b(-6,0,35,21,shell,8);
 p.b(-12,0,17,15,rubber);p.b(-12,0,11,5,trim);
 p.b(17,0,14,44,black,7);p.b(20,0,8,38,heavy?steel:gun,4);
 if(heavy||id=="enemy_elite")p.b(23,0,5,34,lamp);
 else for(int i:{-1,1}){p.b(22,i*10,13,15,ink,5);p.b(26,i*10,5,12,lamp,2);}
 p.b(12,0,14,9,gun);p.screw(12,0);
 if(id=="op_viper"){
  for(int i:{-1,1}){
   p.b(23,11*i,11,24,ink,3,.3*i);p.b(25,11*i,4,20,i==1?violet:cyan,2,.3*i);
   p.b(-5,i*11,38,6,trim,3,-.39*i);p.b(-2,i*10,17,2,cyan,1,-.39*i);
  }
 }
 if(id=="op_pyro"){
  for(int i:{-1,1})tank(p.at(-32,i*41,PI/2,.62));
  p.b(21,0,17,48,trim,8);p.b(25,0,7,39,ember);p.ribs(-20,0,4,7,4,19,gun);
 }else if(id=="op_medic"){
  p.b(-6,0,34,32,teal,10);p.b(-6,0,23,7,mint);p.b(-6,0,7,23,mint);
  p.b(23,0,10,41,teal,5);p.b(26,0,4,36,mint);
 }else if(id=="op_reaper"){
  p.poly({{-49,0},{-24,-33},{20,-25},{26,0},{20,25},{-24,33}},hood,8);
  for(int i:{-1,1})p.b(-14,19*i,48,5,trim,2,-i*.3);
  rangeLens(p.at(20,-13,0,.56));p.b(24,10,4,15,scarlet);
 }
 img.save(id+(weapon=="m4"?"":"_"+weapon)+(reload?"_reload":""));
}
void dial(Pen p,M rim){
 p.o(0,0,41,41,gun);p.o(0,0,39,39,rim,6);p.o(0,0,34,34,ink,4);
 for(int i=0;i<60;i++)p.at(0,0,i*PI/30).b(0,-30,i%5?1:3,i%5?4:7,i%5?steel:gold);
 for(int i:{-1,1}){p.o(i*13,5,11,11,steel);p.o(i*13,5,9,9,black);p.b(i*13,3,1,10,ivory);}
 p.b(-9,-6,25,4,gold,1,.56);p.b(7,-11,31,3,ivory,1,-1);
 p.b(-4,5,2,42,red,1,.68);p.o(0,0,4,4,gold);
}
void casework(Pen p,M body,M frame,bool vault=false){
 p.b(0,5,116,87,ink,10);p.b(0,1,115,86,frame,9);p.b(0,-5,112,81,body,8);
 p.b(0,-5,97,65,ink,6);p.b(0,-5,92,61,body,5);
 for(int i:{-1,1}){
  for(int j:{-1,1}){
   p.b(i*49,j*33-4,19,22,frame,4);p.screw(i*50,j*33-5,3);
  }
  p.b(i*28,-5,10,85,frame);
  p.b(i*28,34,14,21,black);p.b(i*28,34,10,14,steel);
 }
 p.at(0,-5).studs(19,23);
 if(vault){dial(p.at(0,-5,0,.62),gold);p.o(0,-5,12,12,gold);p.screw(0,-5,6);}
}
void treasure(string id){
 Studio img;Pen p{&img,80,80};
 M graphite(0x303d4b,metal),darkGold(0xc48119,metal);
 if(id=="heart"){
  // Open titanium cage, radial retainer jaws and a brilliant-cut core.
  p.o(0,0,68,68,gun,7,.78);p.o(0,0,64,64,gold,5,.85);
  p.o(0,0,59,59,ink,3,.91);
  for(int i=0;i<48;i++){
   Pen q=p.at(0,0,i*PI/24);
   q.b(0,-61,2,6,i%3?bronze:chrome);
   if(i%6)continue;
   q.b(0,-59,19,26,steel,5);q.b(0,-57,14,27,gold,4);q.screw(0,-64,4);
   q.b(0,-50,12,8,ink);q.b(0,-50,8,3,ruby);
  }
  M facets[]={M(0xad0019,metal),M(0xe31628,metal),M(0xff3144,metal),M(0x8d0825,metal)};
  for(int i=0;i<8;i++){
   Pen q=p.at(0,0,i*PI/4);
   q.poly({{0,-44},{31.12f,-31.12f},{10,-23}},facets[i%4],.7);
   q.poly({{0,-44},{10,-23},{-10,-23}},facets[(i+2)%4],1);
   q.poly({{0,0},{10,-23},{-10,-23}},facets[(i+1)%4],1);
   q.b(0,-35,1.4,16,ruby,1,.39);
   q.o(0,-43,2,2,ruby);
  }
  // A shallow octagonal table catches a different softbox on each facet.
  p.draw(22,22,M(0xf31138,metal),[](float x,float y){
   float d=max({abs(x),abs(y),.7071f*(abs(x)+abs(y))});
   return d<20?min(9.f,(20-d)*.72f):-1.f;
  });
  p.o(-2,1,4,4,ruby);
  p.b(-17,-22,2,13,ivory);p.b(-17,-22,12,2,ivory);
 }else if(id=="protocol"){
  p=p.at(0,0,-.24);
  casework(p,graphite,black);
  for(int i:{-1,1}){
   p.b(41*i,-4,14,56,darkGold);p.b(41*i,-6,11,47,gold);
   p.b(41*i,-5,16,22,gun);p.b(41*i,-6,13,16,gold);p.screw(41*i,-6,4);
   p.ribs(-20,32*i-4,11,4,2,5,steel);
  }
  p.o(0,-5,27,27,steel,6);p.o(0,-5,24,24,black);
  p.o(0,-5,19,19,ruby,2,.89);p.o(0,-5,14,14,gun);
  p.b(0,-5,12,21,ink,5);p.b(0,-5,8,16,ruby,3);p.b(0,-5,4,10,black);
  p.b(0,43,38,6,ink);p.ribs(-15,43,11,3,2,5,gold);
 }else if(id=="serum"){
  p=p.at(0,0,.29);
  p.b(0,0,67,128,graphite,14);p.b(0,0,59,111,steel,13);
  p.b(0,0,50,106,blue,12);p.b(0,0,39,92,M(0xbc122f,glass),11);
  for(int j=-16;j<=16;j++){
   float x=13*sinf(.28*j);
   p.o(x,j*2.4f,3,2,cyan);p.o(-x,j*2.4f,5,2.4,ruby);
  }
  for(int i:{-1,1}){
   p.b(i*27,0,5,97,chrome);p.b(0,i*59,51,19,gun,5);
   p.ribs(-21,i*62,11,4,2,10,steel);p.b(0,i*49,71,16,steel,5);
   p.b(0,i*48,65,9,ink);p.ribs(-27,i*48,8,8,4,9,gold,.5);
   p.b(0,i*41,61,3,i>0?cyan:ruby);
  }
 }else if(id=="bar"){
  p=p.at(0,0,-.55);
  p.b(0,8,132,68,darkGold,7,0,7);p.b(0,0,128,65,gold,6,0,6);
  p.b(0,-4,119,55,M(0xffce60,metal),5,0,5);
  p.o(-34,-5,18,18,darkGold,2,.89);p.o(-34,-5,14,14,gold,3);
  for(int i=-1;i<=1;i++)p.b(-34+i*6,-5,4,i?10:21,darkGold,1,.23);
  Pen q=p.at(14,-7);
  q.b(-16,-9,13,3,bronze);q.b(-11,-5,3,10,bronze);q.b(-16,0,13,3,bronze);
  q.b(-21,5,3,10,bronze);q.b(-16,10,13,3,bronze);
  q.b(-2,-5,3,12,bronze);q.b(4,1,14,3,bronze);q.b(9,1,3,21,bronze);
  q.b(18,0,3,21,bronze);for(int i:{-1,1})q.b(24,i*5,3,16,bronze,1,-i*.78);
  p.ribs(-6,14,10,4,2,4,darkGold);p.b(13,21,48,1,gold);
 }else if(id=="sat"){
  p=p.at(0,7,-.27);
  p.b(0,2,130,8,steel);
  for(int i:{-1,1}){
   Pen q=p.at(i*48,0);q.b(0,0,43,78,chrome);
   for(int j=0;j<6;j++)for(int k=-1;k<=1;k++){
    q.b(k*13,j*12-30,12,11,M(0x1c4087,metal));
    q.b(k*13,j*12-30,1,11,steel);
   }
  }
  p.b(0,2,58,72,gun,7);p.b(0,0,53,62,gold,6);
  for(int i=-2;i<=2;i++)p.b(i*9,9,9,43,i%2?gold:darkGold,3,.09*i);
  p.b(0,24,48,8,steel);p.b(0,29,36,10,gun);p.ribs(-12,29,7,4,2,6,gold);
  p.o(0,-24,31,26,steel);p.o(0,-26,30,24,gold);
  p.o(0,-26,26,20,darkGold,5);p.o(0,-26,23,17,gold,4);
  for(int i:{-1,1})p.b(i*12,-37,2,30,steel,1,-i*.81);
  p.b(0,-37,5,26,gun);p.o(0,-49,7,6,chrome);
 }else if(id=="nvg"){
  p=p.at(0,1,-.11);
  p.b(0,-25,115,18,gun,7);p.b(0,-42,31,36,black,5);p.b(0,-48,22,18,steel);
  p.b(0,-26,67,22,fde,6);p.at(0,-26).studs(26,6,3);
  p.b(0,-27,24,11,gun);p.b(0,-28,12,3,cyan);
  for(int i:{-1,1})for(int j:{1,0}){
   Pen q=p.at(i*(18+33*j),j?-4:8,-i*j*.27);
   q.b(0,-1,34,56,black,10);q.b(0,-5,33,42,fde,9);q.b(0,-12,31,7,gun);
   q.b(0,1,31,10,M(0xc9a06d));q.ribs(-12,1,7,4,2,10,fde);
   q.o(0,21,18,20,fde);q.o(0,22,16,18,black);q.o(0,23,13,15,steel);
   q.o(0,23,12,14,ink);q.o(0,23,10,12,blue);q.o(-3,20,4,5,cyan);q.o(4,28,2,2,chrome);
  }
 }else if(id=="plate"){
  p=p.at(0,0,.19);
  p.b(0,-57,51,27,rubber,9);p.b(0,-58,36,14,-1);
  for(int j:{1,0}){
   Pen q=p.at(0,4*j,0,1+j*.055);
   q.poly({{-26,-54},{26,-54},{48,-28},{48,45},{40,56},{-40,56},{-48,45},{-48,-28}},j?gun:black,8);
  }
  p.b(0,4,78,84,rubber,16,0,8);p.b(0,4,70,78,black,15);
  p.poly({{0,-26},{17,-7},{6,-7},{6,5},{-6,5},{-6,-7},{-17,-7}},steel);
  // Stamped STRIKE FACE, three columns by five rows per glyph.
  int stamp[]={074717,072222,075655,072227,055655,074647,0,074644,025755,074447,074647};
  for(int n=0;n<11;n++)for(int j=0;j<5;j++)for(int k=0;k<3;k++)
   if(stamp[n]&(1<<(14-j*3-k)))p.b(-28.5+n*5.4+k*1.35,14+j*1.65,1.43,1.7,ivory,.12);
  p.b(0,25,58,1,steel);
  p.b(0,39,94,12,rubber);p.b(26,39,22,18,gun);p.b(26,39,15,11,ink);
 }else if(id=="stim"||id=="blueprint"){
  bool plan=id=="blueprint";p=p.at(0,0,plan?-.61:-.88);
  p.b(0,0,135,plan?52:25,gun,11);
  p.b(0,0,114,plan?49:22,plan?M(0x10526d,metal):blue,7);
  if(plan){
   for(int i=-6;i<=6;i++)p.b(i*8,0,1,43,M(0x387996));
   for(int j=-2;j<=2;j++)p.b(0,j*8,98,1,M(0x387996));
   p.b(0,-4,76,2,cyan);p.b(0,1,40,2,cyan);p.b(-31,0,27,6,steel,1,-.28);
   p.b(-13,6,4,13,cyan,1,.29);p.b(3,7,7,15,cyan,1,-.25);p.b(-6,-9,18,4,cyan);
   p.b(0,17,64,1,chrome);p.ribs(-31,-17,12,4,2,3,chrome);
  }else{
   p.b(-28,0,59,24,ivory);p.b(-31,0,18,22,red);p.cross(-31,0,13);
   p.b(19,0,35,10,green);p.ribs(4,-7,7,5,1,6,chrome);
   p.b(48,0,19,22,rubber);p.b(-68,0,8,16,green);
  }
  for(int i:{-1,1}){
   p.b(i*58,0,16,plan?56:29,ink,5);p.b(i*60,0,10,plan?57:28,plan?gold:steel,3);
   p.b(i*52,0,3,plan?53:27,plan?bronze:green);
  }
 }else if(id=="frag"){
  p=p.at(-4,6,.22);
  p.o(1,11,47,48,M(0x565e31),37);p.b(0,-38,30,20,gun);p.b(0,-48,36,10,steel);
  p.b(0,-32,39,7,bronze);p.b(-3,-51,45,7,chrome);
  p.b(31,-39,37,8,steel,2,.78);p.b(50,-2,9,68,chrome,3,-.24);
  p.b(49,-2,4,62,gun,2,-.24);p.screw(1,-44,5);
  p.o(-26,-41,22,23,chrome,3,.83);p.o(-5,-43,4,4,steel);
  p.ribs(-21,8,8,6,4,8,darkGold);p.ribs(-15,19,7,5,3,4,darkGold);
 }else if(id=="medbox"){
  p=p.at(0,3,-.23);p.b(0,-46,50,25,gun,7);p.b(0,-48,38,12,-1);
  casework(p,red,ivory);
  p.b(0,-6,44,46,red,6);p.cross(0,-6,36);
  for(int i:{-1,1}){p.b(i*28,34,17,18,steel);p.b(i*28,35,11,8,chrome);p.screw(i*28,34);}
 }else if(id=="thermal"){
  p=p.at(0,0,-.61);
  p.b(-42,0,41,42,rubber,9);p.ribs(-57,0,5,5,3,44,gun);
  p.b(0,0,73,66,graphite,12);p.b(-3,0,50,57,black,8);
  p.b(-6,-32,36,20,gun,4);p.ribs(-20,-37,8,4,2,13,black);
  p.at(-5,0).studs(16,22,3);p.b(-6,-8,21,9,gun);p.b(-6,-8,13,3,green);
  p.ribs(-15,11,6,4,2,15,gun);p.b(31,0,26,73,rubber,8);
  p.ribs(21,0,6,4,2,65,steel);p.o(44,0,24,37,gun);p.o(45,0,22,34,black);
  p.o(46,0,19,31,bronze);p.o(46,0,16,28,ink);p.o(48,0,14,26,M(0xd67532,metal),13);
  p.o(44,-10,3,7,gold);
 }
 img.save("item_"+id);
}
void asset(string id){
 Studio img;Pen p{&img,80,80};
 if(id=="item_black"){
  p=p.at(0,0,-.32);casework(p,gun,gold);
  p.ribs(-13,-10,7,4,2,22,ink);p.b(0,10,34,12,black);p.b(0,10,24,4,amber);
 }else if(id=="item_chip"){
  p=p.at(0,0,-.39);p.b(0,0,94,94,bronze,7);
  for(int j=0;j<4;j++){
   auto q=p.at(0,0,j*PI/2);
   q.ribs(-38,46,20,4,2.8,20,gold);
   for(int i=0;i<5;i++)q.o(i*16-32,54,1,2,amber);
  }
  p.b(0,0,83,83,gold,8);p.b(0,0,72,72,ink,6);p.studs(36,36);
  for(int i:{-1,1})for(int j:{-1,1})p.b(i*14,j*14,26,26,i==j?blue:M(0x823d91,glass));
  p.b(0,0,28,28,gold,4);p.b(0,0,17,17,bronze);p.b(0,0,10,10,amber);
 }else if(id=="item_crest"){
  p.b(0,-42,72,53,red,5);p.b(0,-66,76,7,gold);
  for(int i:{-1,1})p.b(i*24,-43,7,45,gold);
  p=p.at(0,14);
  for(int i=0;i<12;i++)p.at(0,0,i*PI/6).poly({{-14,-30},{0,-57},{14,-30}},gold,7);
  p.o(0,0,43,43,bronze);p.o(0,0,39,39,gold);p.o(0,0,33,33,red);
  for(int j=0;j<5;j++)p.at(0,0,j*2*PI/5).poly({{-10,-5},{0,-31},{10,-5},{0,3}},gold,8);
  p.o(0,0,9,9,gold);
 }else if(id=="item_card"){
  p=p.at(0,0,-.43);p.b(0,3,124,77,steel,7);p.b(0,0,124,77,M(0xba1827,metal),6);
  p.b(0,-21,124,13,black);p.b(-36,5,29,22,gold,4);
  p.ribs(-43,5,3,7,1,21,bronze);p.b(-36,5,28,1,bronze);p.b(-36,5,12,9,gold);
  p.ribs(-49,26,19,5,3,5,chrome);p.ribs(17,4,3,10,6,19,ivory,.45);
 }else if(id=="item_drive"){
  p=p.at(0,0,-.4);p.b(0,4,122,73,ink,10);p.b(0,-2,120,74,gun,8);p.studs(51,27,3);
  p.ribs(-39,-1,12,7,5,56,black);p.b(0,0,63,26,steel);p.b(0,0,59,22,gun);
  p.ribs(-13,0,4,8,5,13,chrome,.4);p.b(51,6,4,18,green);
 }else if(id=="item_watch"){
  p=p.at(0,0,.36);
  for(int i=-5;i<=5;i++){p.b(0,i*12,42,12,gold);p.b(0,i*12,22,12,bronze);}
  p.b(40,0,13,14,gold);dial(p,gold);p.b(-12,-16,21,3,blue,1,-.5);
 }else if(id=="item_fuel"){
  p=p.at(0,0,.16);p.b(0,-48,65,30,olive,8);p.b(0,-47,47,13,-1);
  p.b(0,12,95,102,olive,11);p.b(0,13,84,89,ink,7);p.b(0,13,80,85,olive,7);
  for(int i:{-1,1})p.b(0,13,93,10,olive,5,i*.81);
  p.b(0,13,31,27,olive,6);p.b(-37,-40,25,17,gun,4,-.5);p.b(-40,-46,29,7,red,3,-.5);
 }else if(id=="item_scope")scope(p.at(0,0,-.45,1.1));
 else if(id=="item_radio"){
  p=p.at(0,7,-.23);p.b(-19,-46,7,62,gun);p.b(16,-33,14,23,steel);
  p.b(0,10,65,99,black,9);p.b(0,-10,52,39,gun);p.b(0,-10,43,26,M(0x426441,glass));
  p.ribs(-16,-9,6,5,3,9,green);
  for(int i=0;i<5;i++)p.b(0,20+i*7,47,4,gun);
 }else if(id=="item_tag"){
  for(int j:{-1,1}){
   Pen q=p.at(j*17,14,-j*.44);q.b(0,0,52,84,chrome,16);q.b(0,0,45,77,steel,14);
   q.o(0,-28,5,5,black);for(int i=0;i<4;i++)q.ribs(-14,-10+i*10,7-i%2,5,3,6,chrome);
  }
  for(int j=0;j<=33;j++)p.o(30*cosf(j*PI/33),-13-52*sinf(j*PI/33),3,3,chrome);
 }else if(id=="item_files"){
  p=p.at(0,0,-.27);p.b(0,0,94,111,fde);p.b(0,-3,87,105,ivory,2,.12);
  p.b(0,8,94,94,M(0xc69953),4);
  for(int j=0;j<5;j++)p.b(-5,j*8-18,59-j*4,3,bronze);
  p.o(18,24,23,23,red);p.o(18,24,19,19,M(0x8f1017));p.ribs(10,24,3,8,5,21,red,.3);
 }else if(id=="item_shot"){
  p=p.at(0,0,.45);p.b(0,-53,3,38,chrome);p.b(0,8,31,102,gun,10);
  p.b(0,-4,24,56,M(0x0daa67,glass),8);p.b(-6,-5,3,42,green);
  for(int i=0;i<6;i++)p.b(7,i*7-22,8,2,ivory);
  p.b(0,33,43,6,steel);p.b(0,59,33,13,red);
 }else if(id=="item_ammo"){
  p=p.at(0,0,-.19);casework(p,bronze,olive);
  for(int i=-1;i<=1;i++){p.o(i*13,-13,5,12,chrome);p.b(i*13,0,10,24,gold);}
 }else if(id=="item_cell"){
  p=p.at(0,0,.29);
  for(int i:{-1,1}){
   auto q=p.at(21*i,0);q.b(0,-52,19,12,steel);q.b(0,0,40,98,gun,9);
   q.b(0,-28,40,30,gold,6);q.b(0,40,40,13,steel);
   q.poly({{6,-7},{-10,14},{-2,14},{-7,31},{10,8},{2,8}},gold);
  }
 }else if(id=="item_lens"){
  p.o(0,9,54,54,gun);p.o(0,0,54,54,black);p.o(0,0,48,48,steel);
  p.o(0,0,45,45,ink);p.o(0,0,39,39,blue);p.o(3,4,22,22,M(0x142542,glass));
  for(int i=0;i<36;i++)p.at(0,0,i*PI/18).b(0,-51,2,5,gun);
 }else if(id=="item_knife"){
  p=p.at(0,0,.56);p.poly({{-12,10},{-11,-43},{11,-76},{11,10}},chrome,5);
  p.poly({{-6,10},{-6,-40},{11,-76},{11,10}},gun);
  p.b(0,35,23,62,rubber,6);p.b(0,8,47,9,steel);
  for(int j=0;j<6;j++)p.b(0,19+j*8,24,5,olive,2,.14);
  p.b(0,66,26,8,gun);
 }else if(id=="item_aid"||id=="gear_med"){
  p=p.at(0,0,-.29);p.b(0,4,106,81,black,17);p.b(0,0,106,79,id=="gear_med"?red:olive,16);
  for(int i:{-1,1})p.b(i*36,0,13,82,rubber);
  p.b(0,0,48,48,red,8);p.cross(0,0,35);
 }else if(id=="item_bolt"){
  for(int i:{-1,1}){
   Pen q=p.at(i*24,6,i*.45);q.b(0,8,23,70,steel,6);
   for(int j=0;j<11;j++)q.b(0,j*6-20,27,4,chrome,2,.22);
   q.poly({{-24,-43},{-15,-55},{15,-55},{24,-43},{21,-25},{-21,-25}},steel,6);
   q.o(0,-43,10,7,ink);
  }
 }else if(id=="item_wire"||id=="item_tape"){
  p=p.at(0,0,-.36);bool wire=id=="item_wire";
  for(int j=0;j<8;j++)p.o(0,19-j*5,54,38,wire?M(0xde733e,metal):steel,wire?11:4,wire?.72:.62);
  p.o(0,-16,54,38,wire?bronze:chrome,5,.65);p.o(0,-16,36,25,wire?gold:fde,3,.84);
  if(wire)p.b(45,28,9,58,bronze,3,-.4);
 }else if(id=="gear_armor"||id=="gear_pack"){
  bool vest=id=="gear_armor";p=p.at(0,0,-.18);
  p.b(0,-40,57,43,black,13);p.b(0,-46,37,17,-1);
  for(int i:{-1,1})p.b(i*33,-32,23,59,olive,8);
  p.b(0,11,94,99,rubber,18);p.b(0,7,76,95,olive,14);
  p.b(0,-9,65,45,vest?gun:fde,8);
  for(int j=0;j<3;j++)p.b(0,-21+j*11,52,7,rubber);
  for(int j=-1;j<=1;j++){p.b(j*26,33,24,39,olive,5);p.b(j*26,25,24,14,black);p.screw(j*26,28);}
 }else if(id=="gear_smoke"){
  p=p.at(0,6,.32);p.b(0,-43,30,31,gun);p.o(29,-49,16,16,chrome,2,.8);
  p.b(0,10,55,94,olive,11);p.b(0,8,55,41,steel,8);p.ribs(-11,8,3,11,6,19,ivory,.3);
  p.b(-10,-56,45,8,chrome);p.b(-32,-14,8,87,gun,3,.03);
 }else if(id=="prop_barrel_red"){
  for(int y:{12,5,-4,-13})p.o(0,y,51,49,red,6);
  p.o(0,-13,47,45,M(0x871b17,metal),4);p.o(0,-13,43,41,red,5);
  p.o(-21,-32,10,10,gun);p.screw(-21,-32,7);
  p.b(5,-7,32,32,ivory,2,.785);p.b(5,-12,6,16,red);p.o(5,1,3,3,red);
 }else if(id=="prop_lootbag"){
  p=p.at(0,0,.29);p.b(0,0,130,68,rubber,24);
  p.b(0,0,97,72,olive,17);p.b(0,0,101,7,gun);
  for(int i:{-1,1}){p.b(i*29,0,14,74,rubber);p.b(i*29,-15,17,17,steel);p.b(i*29,-15,11,10,black);}
  p.b(0,13,29,10,ivory);
 }else if(id=="boot"){
  p.b(0,0,104,47,ink,21);p.b(0,0,98,42,rubber,18);p.ribs(-22,0,6,8,4,31,gun,.2);
 }else{
  bool vault=id=="prop_safe"||id=="gear_safe",med=id=="prop_crate_med",arms=id=="prop_crate_weapon";
  casework(p,med?red:vault?gun:arms?black:olive,vault?steel:ink,vault);
  if(med)p.cross(0,0,34);
  else if(!vault){p.ribs(-13,-3,4,9,5,27,arms?gold:ivory,.32);p.b(0,21,22,5,green);}
 }
 img.save(id);
}
void cover(string id){
 Studio img;Pen p{&img,80,80};
 if(id=="timber"){
  p.b(0,5,138,134,bronze,6);
  for(int j=-3;j<=3;j++){
   p.b(j*18,-4,17.8,126,j%2?fde:M(0xb48a5a),2);
   for(int n=-2;n<=2;n++)p.b(j*18+n*3,noise(j,n)*36,1,40+25*noise(n,j),M(0x956941),.4,.02);
  }
  for(int j:{-1,1}){
   p.b(0,j*58-4,134,17,fde);
   p.b(j*58,-4,17,117,fde);
   p.b(j*40,-4,9,132,gun);
   p.b(j*40,48,14,22,steel);p.screw(j*40,47,4);
  }
  p.b(0,0,39,27,ivory);
  p.ribs(-14,0,6,5,3,18,ink);
  p.studs(59,59,4);
 }else if(id=="sandbags"){
  for(int j=0;j<2;j++)for(int i=-1;i<=1;i++){
   auto q=p.at(i*47,19-j*35,noise(i,j)*.15f);
   q.b(0,0,52,39,rubber,10);
   q.b(0,-3,50,36,M(0xbf9d6b,cloth),12,0,11);
   q.b(0,9,37,2,fde);
   q.ribs(-16,10,9,4,1,4,olive,.4);
   q.b(-19,1,4,21,fde,1,.15);
  }
 }else if(id=="hedgehog"){
  for(int i:{-1,1}){
   Pen q=p.at(0,0,i*PI/4);
   q.b(0,4,39,150,ink,4);
   q.b(0,0,35,146,gun,3);
   q.b(0,0,22,137,steel,4);q.b(0,0,15,137,gun,2);
   for(int j:{-1,1}){q.b(0,j*61,34,9,gold);q.screw(0,j*44,5);}
  }
  p.b(0,0,42,42,steel,6);p.studs(13,13,5);p.o(0,0,9,9,black);
 }else if(id=="barrier"){
  p.b(0,3,156,92,gun,7);p.b(0,-7,155,76,M(0xa39f89),8);
  p.b(0,-16,155,43,steel,5);p.b(0,-16,151,35,black,3);
  p.ribs(-60,-16,6,24,12,35,gold,.48);
  for(int i:{-1,1}){p.b(i*54,26,17,32,gun);p.screw(i*54,25,5);}
 }else if(id=="turret"){
  for(int i:{-1,1}){
   p.b(i*53,0,29,138,ink,9);
   for(int j=-7;j<=7;j++)p.b(i*53,j*9,28,7,gun,1);
   p.b(i*36,1,13,116,olive,4);p.ribs(i*37,0,1,1,3,91,steel);
  }
  p.b(0,38,65,48,gun);p.ribs(-27,40,10,6,4,33,black);
  p.o(0,-9,43,41,black);p.b(0,-9,74,71,olive,18);p.at(0,-9).studs(26,23,3);
  p.o(-9,-7,20,20,gun);p.o(-9,-7,16,16,olive);
  p.b(-9,-7,20,7,steel);p.b(21,-5,9,29,black);p.b(21,0,8,5,blue);
  p.b(0,-50,13,44,gun,4);p.b(0,-41,24,24,olive,5);
  p.b(0,-67,16,14,black);p.b(0,-57,14,5,steel);
 }else{
  for(int y:{9,2,-7,-13})p.o(0,y,62,60,gun,5);
  p.o(0,-13,56,54,olive,6);p.o(0,-13,48,46,gun,3,.92);
  p.o(-22,-34,12,12,steel);p.screw(-22,-34,7);
  p.b(5,2,31,13,fde);
 }
 img.save("cover_"+id);
}
void tactical(string id){
 Studio img;Pen p{&img,80,80};
 M titanium(0x8997a2,metal),web(0x434939,cloth),khaki(0x948566,cloth);
 if(id=="gear_helmet"){
  p.o(-7,-7,65,55,olive,40);
  p.b(-34,24,74,44,web,15,-.08);
  p.b(-39,48,56,13,black,5,.16);
  p.b(-43,45,20,37,gun,5,-.21);
  p.o(-46,36,19,25,rubber);p.o(-46,36,15,20,web);p.screw(-45,37,4);
  p.poly({{-60,-23},{-35,-49},{-3,-59},{25,-54},{49,-31},{61,-4},{53,6},{-51,10}},web,7);
  p.o(-9,-16,57,43,olive,25);
  p.b(-33,-26,48,22,web,5,-.29);
  p.ribs(-49,-25,7,5,2,12,rubber,-.21);
  p.b(29,13,82,31,ink,9,-.08);p.b(31,14,75,24,M(0x204553,glass),6,-.08);
  p.b(34,3,83,10,gun,4,-.08);p.b(26,25,64,5,black,2,-.08);
  p.b(-27,1,81,16,gun,6,-.14);p.b(-18,0,45,7,ink,3,-.14);
  p.ribs(-37,2,8,5,3,8,steel,.18);
  p.screw(-59,5,4);p.screw(8,-3,4);
  Pen q=p.at(34,-22,-.14);
  q.b(0,0,33,37,black,6);q.b(0,-1,27,32,titanium,4);
  q.b(0,-3,16,18,ink);q.b(0,7,12,16,gun);q.b(0,12,19,6,steel);q.studs(10,11);
  p.b(-1,39,9,49,web,3,.57);p.b(-8,59,22,9,web,3,.1);p.b(11,60,39,10,rubber,3,-.1);p.screw(0,58,3);
 }else if(id=="gear_rig"){
  for(int side:{-1,1}){
   Pen q=p.at(side*34,-43,side*.21);
   q.b(0,5,29,71,web,8);q.b(0,0,22,54,khaki,6);
   q.b(0,-4,24,20,ink,4);q.b(0,-5,18,12,gun,3);q.b(0,-5,13,6,black);
  }
  p.b(0,19,141,76,rubber,12);p.b(-4,13,111,99,web,10);
  for(int y:{-21,-7,7})p.b(-5,y,101,10,olive);
  p.b(55,-32,5,69,black);p.b(54,-9,16,16,steel);p.b(57,12,25,53,ink,5);
  p.b(57,-1,18,12,blue);p.ribs(50,11,5,3,1,6,steel);p.b(57,38,27,38,khaki,5);
  for(int x:{-38,-6,26}){
   Pen q=p.at(x,27);
   q.b(0,-7,29,73,black,4);q.ribs(-9,-33,4,6,3,18,gun);
   q.b(0,8,31,62,olive,5);q.b(0,11,27,49,khaki,5);q.b(0,13,22,38,web);
   q.b(0,-9,29,31,khaki,4);q.b(0,3,23,5,web);
   q.b(0,9,12,49,olive);q.b(0,6,17,15,black,3);q.b(0,6,12,7,gun);q.screw(0,28);
  }
 }else{
  bool vamp=id=="chip_vampire",run=id=="chip_runner",scan=id=="chip_greed",volt=id=="chip_overclock";
  M light=vamp?ruby:run?green:scan?amber:volt?violet:cyan;
  M shell(vamp?0x902039:run?0x1c685c:scan?0x9a5716:volt?0x563690:0x284987,metal);
  M rim=vamp||scan?gold:titanium;
  p=p.at(0,0,-.14,.94);
  p.b(0,0,132,132,ink,15);
  for(int i=0;i<4;i++){
   Pen q=p.at(0,0,i*PI/2);
   q.ribs(-42,65,13,7,4,13,gold);
   q.b(0,56,119,15,gun,5);q.b(0,57,55,5,ink);q.b(0,57,34,2,light);
  }
  p.b(0,0,110,110,shell,12);p.b(0,0,94,94,black,9);
  for(int i=0;i<4;i++){
   Pen q=p.at(0,0,i*PI/2);
   q.poly({{-60,-40},{-40,-60},{-24,-60},{-24,-48},{-48,-24},{-60,-24}},rim,3);
   q.screw(-44,-44,5);
   for(int j=0;j<3;j++){
    q.b(3+j*7,-37,2,16,j==1?light:rim);
    q.o(3+j*7,-44,2,2,j==1?light:rim);
   }
  }
  if(run){
   for(int i:{-1,1}){
    p.ribs(i*34-6,0,4,4,3,55,titanium);
    for(int y:{-17,0,17}){
     p.b(i*10,y,27,12,gun,2,i*.56);
     p.b(i*10,y,24,6,light,1,i*.56);
    }
   }
  }else if(scan){
   p.o(0,0,39,39,bronze);p.o(0,0,34,34,gold);p.o(0,0,30,30,M(0x51220c,glass));
   for(int r:{11,22,29})p.o(0,0,r,r,amber,1,1-1.f/r);
   for(int i=0;i<4;i++)p.at(0,0,i*PI/2).b(0,14,1,28,light);
   p.b(10,-9,3,27,light,1,.84);p.o(-11,12,3,3,amber);
  }else if(volt){
   for(int x:{-17,17}){
    p.b(x,0,30,71,titanium,6);p.b(x,0,26,59,ink);
    p.b(x,0,13,55,cyan,5);
    for(int j=-3;j<=3;j++){
     p.b(x,7*j,29,6,shell,2,-.18);p.b(x,7*j,23,3,violet,1,-.18);
    }
    p.screw(x,31);p.screw(x,-31);
   }
  }else if(vamp){
   p.o(0,0,39,39,gold,4,.87);p.o(0,0,32,32,shell);
   p.poly({{0,-30},{18,4},{16,17},{0,27},{-16,17},{-18,4}},ruby);
   p.o(0,9,13,14,M(0xb91025,metal));p.o(-5,5,4,8,ruby);
   for(int i:{-1,1})p.b(i*23,1,4,28,amber,2,-i*.28);
  }else{
   for(int i=0;i<6;i++){
    Pen q=p.at(0,0,i*PI/3);
    q.poly({{-22,-37},{22,-37},{12,-20},{-12,-20}},titanium,4);
    q.b(0,-29,18,5,shell);q.b(0,-29,12,2,cyan);
   }
   p.o(0,0,20,20,shell);p.o(0,0,16,16,cyan);p.o(0,0,11,11,blue);p.o(0,0,7,7,cyan);
  }
 }
 img.save(id);
}
void melee(string id){
 Studio img;
 Pen p{&img,80,80,-PI/4};
 M alloy(0x97b1bd,metal),carbon(0x253341,cloth),brass(0xe2a643,metal);
 if(id=="knife"){
  // Clip point, satin grind, recessed fuller and sawback.
  p.poly({{-26,-13},{55,-13},{65,-9},{95,-6},{78,6},{53,14},{-26,14}},gun,3);
  p.poly({{-20,6},{54,6},{78,0},{95,-6},{78,6},{53,14},{-20,14}},steel,2);
  p.poly({{55,-13},{95,-6},{70,-5},{49,-8}},alloy);
  p.b(13,-3,52,7,ink,3);p.b(14,-2,48,3,gun);
  p.b(53,-2,13,6,M(-1));
  p.ribs(-15,-12,11,5,2.5,4,ink,.42);
  p.b(-57,0,65,21,black,5);p.b(-57,0,56,22,olive,5);
  p.ribs(-80,0,9,6,3,22,rubber);p.ribs(-78,0,9,6,2,21,olive);
  p.b(-90,0,10,25,gun);p.screw(-90,0,3);
  p.b(-26,2,8,43,gun);p.o(-26,-23,11,11,steel,3,.65);
  p.b(-29,18,12,7,steel);p.b(-21,0,4,23,black);
 }else if(id=="machete"){
  p=p.at(0,-6,0,.91);
  p.poly({{-32,-10},{4,-13},{33,-9},{61,0},{80,10},{89,19},{93,28},{73,35},{55,36},{35,31},{4,15},{-13,10},{-32,10}},steel,4);
  p.poly({{-28,-10},{4,-13},{33,-9},{61,0},{80,10},{89,19},{65,9},{30,-2},{3,-6},{-28,-4}},gun);
  p.poly({{-25,5},{-7,4},{9,7},{43,21},{65,25},{93,28},{73,35},{55,36},{35,31},{4,15},{-13,10},{-25,10}},chrome,3);
  p.b(10,-4,36,2,gun,1,.13);p.b(43,3,32,2,gun,1,.3);
  p.b(-61,0,65,23,ink,6);
  p.b(-61,0,55,21,M(0x703524),6);
  for(int i=-3;i<=3;i++)p.b(-61,i*2,47,1,M(0x43261e),1,.04*sinf(i));
  for(int x:{-77,-61,-45}){p.o(x,0,4,4,brass);p.screw(x,0);}
  p.b(-89,0,9,29,brass,3,-.17);p.b(-32,0,11,30,brass,3,.12);
  p.b(-26,0,3,23,black);
 }else if(id=="katana"){
  p.poly({{-37,-8},{38,-9},{96,-15},{89,-2},{76,5},{26,9},{-37,9}},alloy);
  p.poly({{-34,-7},{38,-8},{95,-15},{77,-7},{31,-3},{-34,-2}},gun);
  p.poly({{-33,4},{-11,3},{8,5},{20,3},{43,4},{78,0},{95,-14},{89,-2},{76,5},{26,9},{-33,9}},M(0xb7ffff,metal));
  p.b(4,7,64,1,cyan);p.b(53,5,40,1,cyan,1,-.09);
  p.b(-65,0,57,18,black);p.b(-65,0,55,12,blue);
  for(int i:{-1,1})p.ribs(-87,0,5,11,5,20,carbon,.55*i);
  p.b(-94,0,7,21,steel);p.b(-91,0,2,18,brass);
  p.poly({{-47,-14},{-41,-25},{-35,-14},{-35,14},{-41,25},{-47,14}},gun);
  p.b(-41,0,3,41,brass);p.b(-32,0,9,19,brass);p.b(-28,0,2,18,chrome);
 }else{
  M neon(0xff00a8,led);
  p.poly({{-35,-14},{57,-14},{94,-5},{75,10},{59,16},{-35,16}},M(0x85206d,metal));
  p.poly({{-35,-11},{54,-11},{94,-5},{58,11},{-35,11}},carbon);
  p.poly({{-24,7},{49,6},{94,-5},{75,10},{59,16},{-24,16}},neon);
  p.poly({{-18,11},{56,10},{86,1},{60,13},{-18,13}},M(0xffbafa,led));
  p.b(10,-11,77,2,cyan);p.b(19,-3,62,2,neon);
  p.ribs(1,1,7,7,3,7,steel,.55);
  p.b(-63,0,64,21,carbon,5);p.ribs(-88,0,6,6,3,22,gun,.12);
  p.b(-91,0,5,23,steel);p.b(-85,0,2,19,neon);
  for(int i:{-1,1}){
   Pen q=p.at(-32,i*12,-i*.26);
   q.b(0,0,44,14,gun,3);q.b(2,0,35,8,black);
   q.b(4,0,28,3,i>0?neon:cyan);q.screw(-15,0);
  }
  p.o(-34,0,15,15,steel);p.o(-34,0,12,12,ink);p.o(-34,0,9,9,neon,2,.72);p.o(-34,0,4,4,cyan);
 }
 img.save("melee_"+id);
}
int main(){@autoreleasepool{
 for(string id:{"knife","machete","katana","plasma"})melee(id);
 for(string name:{"barrier","timber","sandbags","hedgehog","turret","drum"})cover(name);
 for(string w:{"m9","mp5","m4","m870","sr"}){
  firearm(w);
  for(string op:{"op_hawk","op_bastion"})for(bool reload:{false,true})operatorArt(op,w,reload);
 }
 for(string role:{"guard","rival","elite","boss"})operatorArt("enemy_"+role,"m4");
 for(string w:{"deagle","p90","vector","ak12","scar","saiga","m249","awm","glock18","revolver","mp7","hk416","val","aa12","pkp","vss","barrett"})arsenal(w);
 for(string id:{"gear_helmet","gear_rig","chip_vampire","chip_runner","chip_greed","chip_overclock","chip_juggernaut"})tactical(id);
 for(string id:{"pyro","medic","reaper"}){portrait(false,false,id);operatorArt("op_"+id,"m4");}
 portrait(true);portrait(false);portrait(false,true);operatorArt("op_viper","m4");
 for(string name:{"heart","protocol","serum","bar","sat","nvg","plate","stim","frag","medbox","blueprint","thermal"})treasure(name);
 for(string name:{"black","chip","crest","card","drive","watch","fuel","scope","radio","tag","files","shot","ammo","cell","lens","knife","aid","bolt","wire","tape"})asset("item_"+name);
 for(string name:{"gear_armor","gear_pack","gear_safe","gear_med","gear_smoke","prop_crate_supply","prop_crate_weapon","prop_crate_med","prop_safe","prop_lootbag","prop_barrel_red","boot"})asset(name);
}}
