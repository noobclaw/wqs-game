// Export transparent depth-tested model layers without baking the bench into them.
template<class Model> void sprite(string name, int w, int h,float scale,Model build){
 Canvas c(w,h);
 Surface s(w*2,h*2,scale*2); scene=&s;
 build(Frame{}.at(w,h).scale(2*scale)); scene=nullptr;
 auto *src=&s;auto *dst=c.buf.data();
 dispatch_apply(h,dispatch_get_global_queue(QOS_CLASS_USER_INITIATED,0),^(size_t y){
  for(int x=0;x<w;x++){
   V rgbSum={0,0,0},light={0,0,0};int n=0;
   for(int i=0;i<2;i++)for(int j=0;j<2;j++){
    int X=x*2+i,Y=y*2+j;
    if(src->px[X+src->w*Y].z<-9999)continue;
    rgbSum+=src->shade(X,Y,{0,0,0},false,light);n++;
   }
   dst[x+y*w]=n?((pack(rgbSum/float(n))&0xffffff)|((unsigned)(255*n/4)<<24)):0;
  }
 });
 c.save(("../web/assets/"+name+".png").c_str(),true);
}
void exportSprites(){
 const char* names[]={"cassette","torch","clock","camera","radio","fan"};
 for(int i=0;i<6;i++){
  auto model=[&](Frame f,bool shelf){
   auto g=shelf?f.at(19,30,65).pitch(.19).yaw(-.23):f.at(0,0,65);
   if(i==0)cassette(g.scale(.91),!shelf);
   if(i==1)flashlight(f.at(-20,13,480).scale(.97));
   if(i==2)alarm(g.at(-12,44).scale(.9));
   if(i==3)camera(g.scale(.99));
   if(i==4)radio(g.at(0,49).scale(.91));
   if(i==5)fan(g.scale(.92),shelf?0:1);
  };
  sprite(names[i],484,348,.43,[&](Frame f){model(f,true);});
  sprite(string(names[i])+"-front",840,768,.92,[&](Frame f){model(f,false);});
 }
 for(int i=2;i<=3;i++)sprite(i==2?"blades":"guard",840,768,.92,[&](Frame f){fan(f.at(0,0,65).scale(.92),i);});
 const char* tools[]={"screwdriver","tweezers","brush","solder","parts"};
 for(int i=0;i<5;i++){
  sprite(tools[i],184,184,1,[&](Frame f){toolModel(f.at(0,0,38).yaw(-.23).scale(.91),i);});
  sprite("dish"+to_string(i),332,332,.96,[&](Frame t){dish(t.at(0,0,98).pitch(.18),i);});
 }
 sprite("open",800,740,1,[](Frame t){mechanism(t.at(0,0,133),true);});
 sprite("cover",800,740,1,[](Frame t){backplate(t.at(0,0,53));});
 sprite("lock",70,72,.77,[](Frame t){padlock(t.at(0,0,21).pitch(.14).yaw(-.17));});
 sprite("screw",88,88,1,[](Frame t){screw(t.at(0,0,7),40,.4,gold);});
 sprite("gear",200,200,1,[](Frame t){gear(t.at(0,0,55),86,12,gold,.21,6);});
 sprite("emblem",281,284,.273,[](Frame t){clockwork(t.at(0,61,97).spin(.15).pitch(.24).yaw(-.22));});
 Canvas plank(1084,48);wood(plank,0,0,1084,48);plank.save("../web/assets/walnut.png");
}

// Keep the grid spacing while storing the background at one pixel per CSS pixel.
void exportMat(){
 Canvas full(780,1688),base(390,844);mat(full);
 auto image=CGBitmapContextCreateImage(full.ctx);
 CGContextSetInterpolationQuality(base.ctx,kCGInterpolationHigh);
 CGContextTranslateCTM(base.ctx,0,base.h);
 CGContextScaleCTM(base.ctx,1,-1);
 CGContextDrawImage(base.ctx,CGRectMake(0,0,base.w,base.h),image);
 CGImageRelease(image);
 base.save("../web/assets/mat.png");
}

// Distinct removable service panels and chassis. Mounts use the same 800×740
// coordinate space as the live component layer.
void housings(){
 const char* names[]={"torch","clock","camera","radio","fan"};
 for(int n=0;n<5;n++)for(bool open:{false,true}){
  sprite(string(names[n])+(open?"-inside":"-lid"),800,740,1,[&](Frame t){
   Mat enamel=n==0?gold:n==2?silver:n==3?Mat(0x9d461e,gloss):jade;
   Mat pcb=n==1?Mat(0xbe8535,brass):Mat(n==2?0x20535a:0x156448);
   bool round=n==1||n==4;
   int X=round?201:n==0?264:295,Y=round?201:n==0?160:211;
   if(round){
    if(n==1){
     for(int k:{-1,1}){
      Frame q=t.spin(.72*k);
      ring(q.at(0,-307,-70).pitch(PI/2),129,121,53,gold);
      rod(q,V{0,222,20},V{0,377,20},27,gold);
     }
    }else{
     slab(t.at(0,318,18),442,84,75,39,28,jade);
     slab(t.at(0,338,45),443,22,22,10,8,gold);
    }
    ring(t.at(0,0,54),317,88,34,enamel);
    ring(t.at(0,0,96),299,24,9,gold,277);
    ring(t.at(0,0,98),275,23,8,open?pcb:enamel);
    if(!open&&n==1){
     for(int k:{-1,1}){
      ring(t.at(105*k,-16,114),46,19,7,gold);
      slab(t.at(105*k,-16,136).spin(.45*k),111,27,36,9,6,gold);
     }
     knurl(t.at(0,135,131),37,49,gold,28);
    }
    if(!open&&n==4){
     for(int i=0;i<36;i++)slab(t.spin(i*tau/36).at(0,-172,111),16,128,9,7,3,black);
     ring(t.at(0,0,126),89,43,19,gold);
     ring(t.at(0,0,143),65,22,8,jade);
    }
    if(open){
     for(int i=0;i<40;i++){
      auto g=t.spin(i*tau/40);
      ring(g.at(0,-248,110),6,7,2,honey);
      if(n==4)slab(g.at(0,-213,111),4,59,5,1,1,gold);
     }
    }
   }else{
    if(n==0){
     knurl(t.at(-303,0,-162).yaw(PI/2),243,151,gold,64);
     ring(t.at(-212,0,-146).yaw(PI/2),213,29,10,black);
     knurl(t.at(321,0,-111).yaw(PI/2),191,87,honey,48);
    }
    if(n==2)for(int k:{-1,1})knurl(t.at(248*k,-265,56).pitch(PI/2),74,66,gold,48);
    if(n==3){
     for(int k:{-1,1})slab(t.at(k*224,-283,42),29,138,32,11,8,gold);
     slab(t.at(0,-331,46),487,56,45,22,12,Mat(0x623320));
    }
    int w=n==0?622:717,h=n==0?404:535;
    slab(t.at(0,0,79),w,h,73,56,22,enamel);
    slab(t.at(0,0,112),w-33,h-32,18,43,8,black);
    slab(t.at(0,0,118),w-48,h-46,14,39,6,open?pcb:n==2?black:n==3?ivory:gold);
    if(!open){
     if(n==0){
      for(int i=0;i<30;i++)slab(t.at(-186+i*13,0,127),7,293,9,3,2,honey);
     }else if(n==2){
      slab(t.at(-71,-69,131),342,185,29,19,8,gold);
      slab(t.at(-71,-69,148),312,153,15,12,6,ink);
      for(int k=0;k<12;k++)slab(t.at(206+9*k,0,133),6,310,16,3,2,dark);
     }else{
      for(int i=0;i<26;i++)slab(t.at(-222+18*i,-78,130),9,151,12,4,2,black);
      slab(t.at(0,118,130),464,133,12,12,5,ink);
      slab(t.at(0,118,136),452,122,12,10,4,ivory);
     }
    }else for(int s:{-1,1})for(int k=0;k<10;k++){
     float y=s*(Y-18-k*14);
     cable(t,{V{-219,y,126},V{-128+k*6.f,y,126},V{-95+k*6.f,y-s*43,126},V{132,y-s*43,126},V{175,y,126},V{219,y,126}},2,Mat(0x7dbd8f,brass));
     for(int j:{-1,1})ring(t.at(j*219,y,128),6,5,2,gold);
    }
   }
   for(int i:{-1,1})for(int j:{-1,1}){
    auto m=t.at(i*X,j*Y,137);
    ring(m,32,18,6,n==0?silver:gold);ring(m.at(0,0,10),18,7,2,black);
   }
  });
 }
}

// Four matched views per machine. Straight-on front coordinates are also
// animation anchors, so there is deliberately no additional camera scale.
void expansionSprites(bool onlyBare){
 const char* names[]={"handheld","turntable","musicbox","pager"};
 void (*build[])(Frame)={bench::handheld,bench::turntable,bench::musicbox,bench::pager};
 for(int i=0;i<4;i++){
  string name=names[i];
  sprite(name+"-bare",800,740,1,[&](Frame t){bench::service(t,i,true,true);});
  if(onlyBare)continue;
  sprite(name,484,348,.43,[&](Frame t){
   build[i](t.at(i==3?42:28,22,65).pitch(.23f).yaw(-.26f));
  });
  sprite(name+"-front",840,768,1,[&](Frame t){build[i](t);});
  for(bool open:{false,true})
   sprite(name+(open?"-inside":"-lid"),800,740,1,[&](Frame t){bench::service(t,i,open);});
 }
 if(onlyBare)return;
 sprite("cassette-inside",800,740,1,[](Frame t){mechanism(t.at(0,0,133),true);});
 sprite("cassette-lid",800,740,1,[](Frame t){backplate(t.at(0,0,53));});
}
