// SandDrift offline design renderer. Run from the design directory on macOS.
// clang++ -O3 -ffast-math -std=c++17 -fno-modules -framework Cocoa -framework ImageIO -framework CoreGraphics studio.mm -o studio
// ./studio a b c s 1 2 3 4
// Each argument renders one PNG. The comparison (s) reads the three finished icons.
// Coordinates, radii, text sizes and bevel dimensions are in output pixels.
#import <Cocoa/Cocoa.h>
#include <algorithm>
#include <vector>
#include <array>
#include <functional>
#include <random>
#include <thread>
#include <atomic>
using namespace std;
using D=double;
D sat(D t){return max(0.,min(1.,t));}
D smooth(D x){x=sat(x);return x*x*(3-2*x);}
D ss(D a,D b,D x){return smooth((x-a)/(b-a));}
D sq(D x){return x*x;}
struct V {
 D x=0,y=0,z=0;
 V operator+(V b)const{return{x+b.x,y+b.y,z+b.z};}
 V operator-(V b)const{return{x-b.x,y-b.y,z-b.z};}
 V operator*(V b)const{return{x*b.x,y*b.y,z*b.z};}
 V operator*(D t)const{return{x*t,y*t,z*t};}
 V operator/(D t)const{return *this*(1./t);}
 D dot(V b)const{return x*b.x+y*b.y+z*b.z;}
 D len()const{return sqrt(dot(*this));}
 V unit()const{return *this/(len()+1e-14);}
 V rot(D a)const{return {x*cos(a)-y*sin(a),x*sin(a)+y*cos(a),z};}
 V yaw(D a)const{return {x*cos(a)-z*sin(a),y,x*sin(a)+z*cos(a)};}
 V tilt(D a)const{return {x,y*cos(a)-z*sin(a),y*sin(a)+z*cos(a)};}
};
V rgb(int c){return {D(c>>16&255),D(c>>8&255),D(c&255)};}
V white=rgb(0xfff8ed),cream=rgb(0xefe9dd),ink=rgb(0x152026),slate=rgb(0x1e2e36),clay=rgb(0xd96b43),jade=rgb(0x4c9a78),blue=rgb(0x3a75a8),gold=rgb(0xdfa636),plum=rgb(0x965b84),sun=rgb(0xffd483);
V mix(V a,V b,D f){return a+(b-a)*sat(f);}
V light(D l){return {l,l,l};}
unsigned hash32(unsigned x){x^=x>>16;x*=0x7feb352d;x^=x>>15;x*=0x846ca68b;x^=x>>16;return x;}
D rand2(int x,int y,int s=0){return hash32(0xabc123u*x+0xe8115u*y+981301u*s)/4294967296.;}
D noise(D x,D y){
 int a=floor(x),b=floor(y);D u=smooth(x-a),v=smooth(y-b);
 return (1-v)*((1-u)*rand2(a,b)+u*rand2(a+1,b))+v*((1-u)*rand2(a,b+1)+u*rand2(a+1,b+1));}
mt19937 gen(247);
D R(){return gen()/4294967296.;}
D G(){return (R()+R()+R()+R()-2)*1.72;}
template<class F>void rows(int n,F f){
 atomic<int> i{0};vector<thread> a;
 for(int j=0;j<8;j++)a.emplace_back([&]{for(;;){int y=i++;if(y>=n)return; f(y);}});
 for(auto&t:a)t.join();
}
struct Canvas {
 int w,h;vector<uint8_t> p;CGContextRef c;CGColorSpaceRef space;
 Canvas(int w,int h):w(w),h(h),p(w*h*4,255){
 space=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
 c=CGBitmapContextCreate(p.data(),w,h,8,w*4,space,kCGImageAlphaNoneSkipLast|kCGBitmapByteOrder32Big);
 CGContextTranslateCTM(c,0,h);CGContextScaleCTM(c,1,-1);}
 ~Canvas(){CGContextRelease(c);CGColorSpaceRelease(space);}
 V get(int x,int y)const{auto q=&p[4*(y*w+x)];return {D(q[0]),D(q[1]),D(q[2])};}
 void put(int x,int y,V v){auto q=&p[4*(y*w+x)];q[0]=clamp(v.x+.5,0.,255.);q[1]=clamp(v.y+.5,0.,255.);q[2]=clamp(v.z+.5,0.,255.);}
 void over(int x,int y,V v,D a){if(x>=0&&x<w&&y>=0&&y<h)put(x,y,mix(get(x,y),v,a));}
 template<class F>void fill(F f){rows(h,[&](int y){for(int x=0;x<w;x++)put(x,y,f(x+.5,y+.5));});}
 void save(const char*path){
 CGImageRef im=CGBitmapContextCreateImage(c);
 auto dst=CGImageDestinationCreateWithURL((__bridge CFURLRef)[NSURL fileURLWithPath:[NSString stringWithUTF8String:path]],CFSTR("public.png"),1,nullptr);
 CGImageDestinationAddImage(dst,im,nullptr);if(!CGImageDestinationFinalize(dst))abort();
 CFRelease(dst);CGImageRelease(im);fprintf(stderr,"%s\n",path);}
};
#include "sculpt.h"
#include "interface.h"
#include "screens.h"
int main(int argc,char**argv){@autoreleasepool{for(int i=1;i<argc;i++)render(argv[i]);}}
