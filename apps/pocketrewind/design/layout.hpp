// AppKit typography and controls. All layout coordinates in physical pixels.
const int cream=0xf6f1e5,muted=0xbccbbd,ochre=0xf1bc62,pine=0x14291f,
 graphite=0x1e2421,night=0x0f211b,led=0x2ec27e,warm=0xe0962d;
NSString *heavy=@"AvenirNext-Bold",*demi=@"AvenirNext-DemiBold",*book=@"AvenirNext-Medium",
 *serif=@"Georgia-Bold",*scriptFace=@"Georgia-BoldItalic",*mono=@"Menlo-Bold";
NSColor *color(int hex,float alpha=1){
 V p=rgb(hex);return [NSColor colorWithSRGBRed:p.x green:p.y blue:p.z alpha:alpha];
}
NSBezierPath *rect(float x,float y,float w,float h,float r){
 return [NSBezierPath bezierPathWithRoundedRect:NSMakeRect(x,y,w,h) xRadius:r yRadius:r];
}
void fill(float x,float y,float w,float h,float r,int col,float a=1){
 [color(col,a) setFill];[rect(x,y,w,h,r) fill];
}
void border(float x,float y,float w,float h,float r,int col,float width=2,float a=1){
 NSBezierPath *p=rect(x,y,w,h,r);p.lineWidth=width;[color(col,a) setStroke];[p stroke];
}
void grad(float x,float y,float w,float h,float r,int first,int last,float angle=90){
 NSGradient *g=[[NSGradient alloc] initWithStartingColor:color(first) endingColor:color(last)];
 [g drawInBezierPath:rect(x,y,w,h,r) angle:angle];[g release];
}
void shine(float x,float y,float r,int col,float alpha){
 NSGradient *g=[[NSGradient alloc] initWithStartingColor:color(col,alpha) endingColor:color(col,0)];
 [g drawFromCenter:NSMakePoint(x,y) radius:0 toCenter:NSMakePoint(x,y) radius:r options:0];[g release];
}
void label(NSString* str,float x,float y,float size,NSString *font=demi,int col=cream,int align=0,float limit=0,float tracking=0){
 NSFont *f=[NSFont fontWithName:font size:size]?:[NSFont systemFontOfSize:size];
 NSDictionary *attrs=@{NSFontAttributeName:f,NSForegroundColorAttributeName:color(col),NSKernAttributeName:@(tracking)};
 NSSize d=[str sizeWithAttributes:attrs];
 if(limit&&d.width>limit+.1){
  label(str,x,y,size*.998*limit/d.width,font,col,align,limit,tracking*.96);return;
 }
 [str drawAtPoint:NSMakePoint(round(x-(align+1)*.5*d.width),round(y-d.height*.5)) withAttributes:attrs];
}
void sf(NSString *name,float cx,float cy,float size,int col=cream){
 NSImage *symbol=[NSImage imageWithSystemSymbolName:name accessibilityDescription:nil];
 if(!symbol){fprintf(stderr,"Missing symbol %s\n",name.UTF8String);return;}
 symbol=[symbol imageWithSymbolConfiguration:[NSImageSymbolConfiguration configurationWithPointSize:size weight:NSFontWeightSemibold]];
 CGFloat ratio=symbol.size.width/symbol.size.height;
 NSSize d=NSMakeSize(size*min(1.,ratio),size*min(1.,1/ratio));
 NSImage *img=[NSImage imageWithSize:d flipped:NO drawingHandler:^BOOL(NSRect area){
  [symbol drawInRect:area];[color(col) setFill];NSRectFillUsingOperation(area,NSCompositingOperationSourceIn);return YES;
 }];
 [img drawInRect:NSMakeRect(cx-d.width/2,cy-d.height/2,d.width,d.height) fromRect:NSZeroRect operation:NSCompositingOperationSourceOver fraction:1 respectFlipped:YES hints:nil];
}
void insetButton(float x,float y,NSString *symbol,int tint=cream,float d=102){
 fill(x-d/2,y-d/2+6,d,d,d/2,0x090e0a,.6);
 grad(x-d/2,y-d/2,d,d,d/2,0x395045,0x172e25);
 border(x-d/2,y-d/2,d,d,d/2,0x789080,2,.68);
 sf(symbol,x,y,d*.51,tint);
}
void action(float x,float y,float w,float h,NSString *str,NSString *symbol=@"arrow.right",bool primary=true,float size=49){
 fill(x,y+10,w,h,38,0x080e09,.65);
 grad(x,y,w,h,38,primary?0xf7c767:0x334e40,primary?warm:0x20382e);
 border(x+2,y+2,w-4,h-5,36,primary?0xffdc92:0x6a8577,3);
 label(str,x+w*.5-(symbol?22:0),y+h*.5,size,heavy,primary?0x1a140c:cream,0,w-(symbol?164:40));
 if(symbol)sf(symbol,x+w-80,y+h*.5,51,primary?0x251b0c:ochre);
}
void toggle(int x,int y,bool on=true){
 fill(x-57,y-33,114,66,33,on?led:0x536658);
 fill(x+(on?-4:-50),y-25,53,53,27,night,.4);fill(x+(on?-3:-50),y-27,53,53,27,cream);
}
void logo(int x,int y,float scale=1,int col=cream){
 float s=scale;
 grad(x,y-53*s,122*s,106*s,28*s,0xffdb8b,0xcc8129);
 border(x+6*s,y-47*s,110*s,94*s,23*s,graphite,3*s);
 sf(@"backward.fill",x+61*s,y,77*s,graphite);
 label(@"Pocket Rewind",x+149*s,y-2*s,79*s,scriptFace,col,-1,621*s,-2*s);
}
void iconTile(const char *file,int x,int y,int d){
 NSImage *im=[[NSImage alloc] initWithContentsOfFile:[NSString stringWithUTF8String:file]];
 if(!im)abort();
 [NSGraphicsContext saveGraphicsState];
 NSGraphicsContext.currentContext.imageInterpolation=NSImageInterpolationHigh;
 [rect(x,y,d,d,d*.224) addClip];
 [im drawInRect:NSMakeRect(x,y,d,d) fromRect:NSZeroRect operation:NSCompositingOperationCopy fraction:1 respectFlipped:YES hints:nil];
 [NSGraphicsContext restoreGraphicsState];[im release];
}
void sheet(){
 Canvas c(2100,1200);c.use();mat(c);
 fill(0,0,2100,1200,0,0x0e201a,.58);
 logo(112,119,.94);label(@"APP ICONS   /   G25",1988,119,34,mono,ochre,1,0,3);
 fill(110,218,1880,2,0,ochre,.57);
 NSArray *names=@[@"Cassette & Driver",@"Clockwork Heart",@"Retro Dial"];
 for(int i=0;i<3;i++){
  int x=400+i*650;
  iconTile(icons[i],x-285,280,570);
  label([NSString stringWithFormat:@"%c   /   %@",'A'+i,names[i]],x,921,45,heavy);
  fill(x-174,1000,348,111,29,0x384c41);border(x-174,1000,348,111,29,0x617267);
  iconTile(icons[i],x-133,1025,60);label(@"60 × 60 px",x+46,1055,30,mono,cream);
 }
 c.save("icon_comparison_sheet.png");
}
void wood(Canvas&c,int x,int y,int w,int h,bool vertical=false){
 for(int j=0;j<h;j++)for(int i=0;i<w;i++){
  float a=vertical?j:i,b=vertical?i:j;
  float v=b+2.5f*sinf(.013f*a+b*.067f)+1.6f*cosf(.042f*a+b*.18f);
  float tone=.23f*cosf(v*.25f)+.17f*noise(int(v*1.7f),0)+.09f*sinf(1.2f*v)+.14f*noise(i,j);
  float t=b/float(vertical?w:h);
  V p=rgb(0x79482b)*(.98f+tone+.3f*gauss(t*4)-t*.4f)+.16f*gauss((t-.07f)*28);
  c.buf[(y+j)*c.w+x+i]=pack(p);
 }
}
void shelf(){
 Canvas c(1170,2532);c.use();mat(c);
 logo(59,164,.92);insetButton(912,164,@"questionmark",ochre);insetButton(1056,164,@"gearshape.fill");
 label(@"Workshop shelf",62,338,76,serif,cream,-1);
 label(@"06 DEVICES",1102,349,32,mono,ochre,1,0,2);
 fill(26,447,1118,1628,48,0x090d09,.79);
 fill(34,430,1102,1618,37,0x472819);
 wood(c,38,440,42,1591,true);wood(c,1090,440,42,1591,true);
 NSArray *names=@[@"Cassette Player",@"Brass Flashlight",@"Alarm Clock",@"35mm Camera",@"Transistor Radio",@"Mini Desk Fan"];
 for(int row=0;row<3;row++){
  int top=463+row*521;
  grad(80,top,1010,481,0,0x101b15,0x394335);
  fill(584,top,2,482,0,0xd0b779,.14);
  for(int col=0;col<2;col++){
   int i=row*2+col,x=332+col*506;
   shine(x,top+169,270,0xffc478,.19);
   [NSGraphicsContext saveGraphicsState];
   CGContextTranslateCTM(c.ctx,x,top+312);CGContextScaleCTM(c.ctx,1,.17);
   shine(0,0,208,0x090d09,.58);[NSGraphicsContext restoreGraphicsState];
   product(c,x,top+167,484,347,.43,[&](Frame f){
    auto g=f.at(19,30,65).pitch(.19).yaw(-.23);
    if(i==0)cassette(g.scale(.91));
    if(i==1)flashlight(f.at(-20,13,480).scale(.97));
    if(i==2)alarm(g.at(-12,44).scale(.9));
    if(i==3)camera(g.scale(.99));
    if(i==4)radio(g.at(0,49).scale(.91));
    if(i==5)fan(g.scale(.92));
   },2,false);
   label(names[i],x,top+371,42,heavy,cream,0,450);
   if(!row){
    fill(x-174,top+411,348,60,27,0x163c2e);
    border(x-174,top+411,348,60,27,0x7ab38e,2);
    label(@"FREE · 3 JOBS",x,top+440,30,heavy,0xacffcf,0,315,2);
   }else{
    product(c,x-55,top+440,70,72,.77,[](Frame g){padlock(g.at(0,0,21).pitch(.14).yaw(-.17));},2,false);
    label(@"0/3",x+32,top+441,36,mono,ochre);
   }
  }
  wood(c,43,top+483,1084,41);
 }
 wood(c,43,426,1084,41);
 for(int row=0;row<4;row++)for(int x:{61,1109})
  product(c,x,446+row*521,39,39,1,[&](Frame f){screw(f.at(0,0,7),11,row*.4);});
 label(@"ON THE BENCH",65,2164,32,mono,ochre,-1,0,3);
 label(@"Cassette  ·  Snapped belt",1104,2164,36,demi,cream,1);
 action(61,2243,1048,163,@"Next Workbench Ticket");
 c.save("ui_01_workshop_shelf.png");
}
#include "screens.hpp"
void pages(string target){
 if(target=="3"||target=="ui"||target=="all")result();
 if(target=="4"||target=="ui"||target=="all")settings();
 if(target=="2"||target=="ui"||target=="all")repair();
 if(target=="sheet"||target=="icons"||target=="all")sheet();
 if(target=="1"||target=="ui"||target=="all")shelf();
}
