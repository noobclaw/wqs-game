// Core Graphics vector and typography layer. Text positions denote optical centers.
V paper=rgb(0xfff8f2),mist=rgb(0xa8bdc0),edge=rgb(0x354b54),warm=rgb(0xf1b28b),panel=rgb(0x1f3038);
using S=string;
struct UI:Canvas{
 using Canvas::Canvas;
 void push(){CGContextSaveGState(c);}
 void pop(){CGContextRestoreGState(c);}
 void color(V v,D a=1){CGContextSetRGBFillColor(c,v.x/255,v.y/255,v.z/255,a);CGContextSetRGBStrokeColor(c,v.x/255,v.y/255,v.z/255,a);}
 void path(D x,D y,D w,D h,D r){
 r=min({r,w*.5,h*.5});
 auto p=CGPathCreateWithRoundedRect(CGRectMake(x,y,w,h),r,r,nullptr);
 CGContextAddPath(c,p);CGPathRelease(p);}
 void clip(D x,D y,D w,D h,D r){path(x,y,w,h,r);CGContextClip(c);}
 void box(D x,D y,D w,D h,D r,V v,D a=1,D stroke=0){
 color(v,a);path(x,y,w,h,r);
 if(stroke){CGContextSetLineWidth(c,stroke);CGContextStrokePath(c);}else CGContextFillPath(c);}
 void dot(D x,D y,D r,V v,D a=1){color(v,a);CGContextFillEllipseInRect(c,CGRectMake(x-r,y-r,2*r,2*r));}
 void line(initializer_list<V> pts,V v,D sw=5,D a=1,bool close=false){
 color(v,a);CGContextSetLineWidth(c,sw);CGContextSetLineCap(c,kCGLineCapRound);CGContextSetLineJoin(c,kCGLineJoinRound);
 int n=0;for(auto p:pts){if(n++)CGContextAddLineToPoint(c,p.x,p.y);else CGContextMoveToPoint(c,p.x,p.y);}
 if(close)CGContextFillPath(c);else CGContextStrokePath(c);}
 void gradient(D x,D y,D w,D h,D r,V v,V b){
 push();clip(x,y,w,h,r);
 CGFloat components[]={v.x/255,v.y/255,v.z/255,1,b.x/255,b.y/255,b.z/255,1};
 auto gr=CGGradientCreateWithColorComponents(space,components,nullptr,2);
 CGContextDrawLinearGradient(c,gr,{x,y},{x,y+h},0);CGGradientRelease(gr);pop();}
 void label(S str,D x,D y,D size,V v=paper,int weight=1,int align=0,D tracking=0){
 const char* faces[]={"AvenirNext-Regular","AvenirNext-Medium","AvenirNext-DemiBold","AvenirNext-Bold","Baskerville","Baskerville-Italic","AvenirNext-UltraLight"};
 NSString* text=[NSString stringWithUTF8String:str.c_str()];
 CTFontRef font=CTFontCreateWithName((__bridge CFStringRef)[NSString stringWithUTF8String:faces[weight]],size,NULL);
 NSDictionary* opts=@{(__bridge id)kCTFontAttributeName:(__bridge id)font,(__bridge id)kCTForegroundColorFromContextAttributeName:@YES,(__bridge id)kCTKernAttributeName:@(tracking)};
 NSAttributedString* att=[[NSAttributedString alloc] initWithString:text attributes:opts];
 CTLineRef l=CTLineCreateWithAttributedString((__bridge CFAttributedStringRef)att);
 D width=CTLineGetTypographicBounds(l,NULL,NULL,NULL);D left=x-(1+align)*width*.5;
 if(left<0||left+width>w)fprintf(stderr,"Text overflow %s %.1f %.1f\n",str.c_str(),left,width);
 push();color(v);CGContextTranslateCTM(c,left,y+CTFontGetCapHeight(font)*.5);
 CGContextScaleCTM(c,1,-1);CGContextSetTextMatrix(c,CGAffineTransformIdentity);
 CGContextSetTextPosition(c,0,0);CTLineDraw(l,c);pop();
 CFRelease(font);CFRelease(l);}
 void photo(CGImageRef im,D x,D y,D w,D h,D r){
 push();clip(x,y,w,h,r);CGContextSetInterpolationQuality(c,kCGInterpolationHigh);
 CGContextTranslateCTM(c,x,y+h);CGContextScaleCTM(c,1,-1);CGContextDrawImage(c,CGRectMake(0,0,w,h),im);pop();}
 void file(const char* name,D x,D y,D size,D r){
 auto src=CGImageSourceCreateWithURL((__bridge CFURLRef)[NSURL fileURLWithPath:[NSString stringWithUTF8String:name]],NULL);
 auto im=CGImageSourceCreateImageAtIndex(src,0,NULL);photo(im,x,y,size,size,r);CGImageRelease(im);CFRelease(src);}
 void shell(){
 fill([&](D x,D y){return mix(ink,slate,y/h)+rgb(0x0a1112)*g2((x-139)/730,(y-210)/544)+light((rand2(x,y)-.5)*3.6);});}
 void card(D x,D y,D w,D h,D r=48){
 box(x,y+9,w,h,r,ink,.55);gradient(x,y,w,h,r,rgb(0x263a42),panel);box(x,y,w,h,r,edge,1,2);}
};
D rounded(D x,D y,D w,D h,D r){
 D u=abs(x-w*.5)-w*.5+r,v=abs(y-h*.5)-h*.5+r;
 return hypot(max(0.,u),max(0.,v))+min(0.,max(u,v))-r;
}
void stamp(UI&a,Canvas&b,D x,D y,D w,D h,D r=0){
 CGImageRef im=CGBitmapContextCreateImage(b.c);a.photo(im,x,y,w,h,r);CGImageRelease(im);}
void disk(UI&a,D x,D y,D d){a.card(x-d/2,y-d/2,d,d,d/2);}
void arrow(UI&a,D x,D y,V c=mist,D s=15){a.line({{x-s*.5,y-s},{x+s*.5,y},{x-s*.5,y+s}},c,5);}
void tick(UI&a,D x,D y,V c=warm,D s=17){a.line({{x-s,y},{x-s*.22,y+s*.72},{x+s,y-s*.72}},c,5.5);}
void lockIcon(UI&a,D x,D y,V c=paper){
 a.box(x-11,y-20,22,32,11,c,1,4);a.box(x-17,y-6,34,26,6,c);a.dot(x,y+5,3.7,slate);}
void gear(UI&a,D x,D y){
 for(int j=0;j<8;j++){a.push();CGContextTranslateCTM(a.c,x,y);CGContextRotateCTM(a.c,j*M_PI/4);a.box(-6,-30,12,16,4,cream);a.pop();}
 a.box(x-21,y-21,42,42,21,cream,1,6);a.box(x-10,y-10,20,20,10,cream,1,5);}
void replay(UI&a,D x,D y,bool undo=false,V c=cream,D r=26){
 a.color(c);CGContextSetLineWidth(a.c,5.6);CGContextSetLineCap(a.c,kCGLineCapRound);
 if(undo){
 CGContextMoveToPoint(a.c,x-r,y-r*.44);CGContextAddCurveToPoint(a.c,x+r*.95,y-r*.64,x+r*1.45,y-r*.16,x+r*.9,y+r*.92);CGContextStrokePath(a.c);
 a.line({{x-r*.38,y-r*1.09},{x-r,y-r*.44},{x-r*.32,y+r*.21}},c,5.6);
 }else{
 CGContextAddArc(a.c,x,y,r,-2.65,2.46,false);CGContextStrokePath(a.c);
 a.line({{x-r*.94,y-r*1.1},{x-r*.94,y-r*.33},{x-r*.16,y-r*.33}},c,5.6);}}
void homeGlyph(UI&a,D x,D y){
 a.line({{x-28,y-2},{x,y-27},{x+28,y-2},{x+23,y-6},{x+23,y+23},{x+7,y+23},{x+7,y+6},{x-7,y+6},{x-7,y+23},{x-23,y+23},{x-23,y-6}},cream,5);}
void toggle(UI&a,D x,D y,bool on){
 a.box(x-55,y-32,110,64,32,on?jade:rgb(0x52666c));
 a.dot(x+(on?23:-23),y+3,26,ink,.38);a.dot(x+(on?23:-23),y,26,paper);}
void button(UI&a,D x,D y,D w,D h,S text){
 a.box(x,y+12,w,h,44,ink,.7);
 a.box(x,y+6,w,h,44,rgb(0x763822));
 a.gradient(x,y,w,h,44,rgb(0xb94e2d),rgb(0xa74125));
 a.box(x+1,y+1,w-2,h-2,43,clay,1,4);
 a.box(x+4,y+3,w-8,h-8,40,warm,.52,2);
 if(text.size())a.label(text,x+w/2,y+h/2,50,paper,2);}
void stone(UI&a,D x,D y,D r,V col,bool active=false){
 if(active)a.box(x-r-12,y-r-12,2*r+24,2*r+24,r+12,cream,1,4);
 for(int j=y-r-3;j<=y+r+10;j++)for(int i=x-r-3;i<=x+r+3;i++){
 D u=(i-x)/r,v=(j-y)/r,d=hypot(u,v);
 a.over(i,j,ink,.73*ss(1.1,.94,hypot(u,v-.15)));
 if(d>1.02)continue;
 D z=sqrt(max(0.,1-d*d)),l=sat(-u*.53-v*.67+z*.48);
 D band=.06*bell((v+.3*u+.12*sin(u*5)-.29)*16);
 V c=col*(.5+.69*l+.17*z+band)+white*(.28*g2((u+.39)/.37,(v+.57)/.19)+.12*pow(1-z,3.));
 a.over(i,j,mix(c,sand(c,i,j,.76),.53),sat((1-d)*r+.5));}}
void carved(UI&a,UI&b,D x,D y,D radius,D border){
 D w=b.w,h=b.h;
 for(int j=y-border-64;j<y+h+border+64;j++)for(int i=x-border-64;i<x+w+border+64;i++){
 D u=i-x+.5,v=j-y+.5,d=rounded(u,v,w,h,radius);
 if(d>border+1){a.over(i,j,ink,.76*bell((d-border)/24));continue;}
 if(d<0)continue;
 D side=(rounded(u+1,v+1,w,h,radius)-d)*.7;
 D t=d/border;
 D l=.93-.09*side-.32*ss(.48,0,t)+.24*side*ss(.51,.16,t)-.16*side*ss(.65,1,t)+.16*bell((t-.62)/.15)-.16*ss(.84,1,t);
 D n=(noise(i*.33,j*.33)-.5)*.07+.034*(noise(i*.033,j*.092)-.5);
 a.over(i,j,cream*(l+n),sat(border-d+.5));}
 for(int j=0;j<h;j++)for(int i=0;i<w;i++){
 D d=-rounded(i+.5,j+.5,w,h,radius),shade=.14*exp(-max(0.,d)/9)+.20*exp(-j/31.)+.12*exp(-i/29.);
 b.put(i,j,b.get(i,j)*(1-shade));}
 stamp(a,b,x,y,w,h,radius);}
V rock(D x,D y){
 D v=y+8*sin(x*.011+y*.005)+4*noise(x/55,y/19);
 D n=(noise(x*.32,v*.36)-.5)*.039+(noise(x*.018,v*.051)-.5)*.032+(rand2(x,y)-.5)*.036;
 if(noise(x*.26,v*.42)>.87&&rand2(x,y,2)<.49)n-=.1;
 return cream*(1+n);}
D ridge(D x,int i,int mode){
 D t=x*.001;
 if(mode==1){
 switch(i){
 case 0:return 988-206*bell((x-32)/214)-110*bell((x-830)/176)-82*bell((x-1030)/130);
 case 1:return 1025-105*bell((x-161)/213)-128*bell((x-1020)/221);
 case 2:return 1090-156*bell((x-440)/187)-43*bell((x-952)/230);
 case 3:return 1090+21*sin(t*9)-36*bell((x-90)/150);
 case 4:return 1170+21*sin(t*9)-36*bell((x-90)/150);
 case 5:return 1400-199*bell(x/312)-122*bell((x-905)/196);
 case 6:return 1475-212*bell((x-582)/267);
 default:return 1510-114*bell((x-135)/205)-133*bell((x-1053)/220);}}
 if(mode==2)t=1-t;
 switch(i){
 case 0:return 393-151*bell((t-.83)/.219)-78*bell((t-.07)/.18);
 case 1:return 446-142*bell((t-.21)/.22)+33*sin(t*6+1);
 case 2:return 477-113*bell((t-.57)/.21)+15*sin(t*8);
 case 3:return 539-151*bell((t-.98)/.29)-96*bell(t/.27);
 case 4:return 627-103*bell((t-.47)/.28)-76*bell((t-.03)/.28);
 case 5:return 671+65*sin(t*5-.96);
 case 6:return 774-140*bell((t-.36)/.28)-122*bell((t-.91)/.12);
 default:return 854-131*bell((t-.04)/.27)-140*bell((t-.67)/.31);}}
V strata(D x,D y,int mode){
 D xx=x,yy=y;bool play=mode==1;
 D f=play?1.:mode==2?1.22:.84;
 y/=f;
 if(mode==2)x/=1.08;
 V colors[]={jade,clay,gold,blue,jade,clay,gold,blue};
 if(play){colors[0]=blue;colors[1]=jade;colors[2]=clay;colors[3]=gold;colors[4]=blue;colors[5]=clay;colors[6]=jade;colors[7]=gold;}
 D jit=play?(noise(floor(x/5),floor(y/5))-.5)*9:0.;
 D depth=0,above=1000,slope=0;
 int layer=-1;
 for(int i=7;i>=0;i--){
 D d=y-ridge(x,i,mode)+jit+(noise(x*.35,y*.35)-.5)*5;
 if(d>=0){depth=d;layer=i;slope=(ridge(x+2,i,mode)-ridge(x-2,i,mode))*.25;break;}
 above=min(above,-d);}
 if(layer==-1){
 V c=rock(xx,yy);
 if(!play){
 D r=hypot(x-(mode==2?278:742),y-213);
 c=c+rgb(0x100700)*bell(r/193);
 if(r<111)c=sand(mix(rgb(0xffcb64),clay,y/445),xx,yy,.8);
 else if(r<195&&fmod(r-111,14)<2.2)c=c*.87;}
 return c*(1-.19*exp(-above/16));}
 D l=.98+.21*slope-.13*exp(-above/24)+.13*exp(-depth/13)-.10*ss(28,122,depth);
 D ripple=sin(depth*.46+12*sin(y*.023+x*.004)+sin(x*.012));
 V base=colors[layer]*(l+.025*ripple)+sun*(.11*exp(-depth/6));
 if(play&&layer==3)base=mix(rgb(0xffad26),rgb(0xfffbc2),.16+.66*bell((depth-36)/15));
 V c=sand(base,xx,yy,play?1.6:1.06);
 if(play)c=c+sun*(.27*bell((y-ridge(x,3,mode)-39)/78));
 return c;}
