const char* names[]={"icon_a_sand_cube.png","icon_b_hourglass_prism.png","icon_c_wave_tiles.png"};
void icons(const char*id){gen.seed(247);Canvas b(1024,1024);if(*id=='a')cubeIcon(b);else if(*id=='b')prismIcon(b);else waveIcon(b);b.save(names[*id-'a']);}
void compare(){
 UI a(2160,1230);a.shell();
 a.label("SandDrift",102,115,94,paper,4,-1,-3);
 a.label("APP ICONS    /    COASTAL TRAVERTINE",2058,120,27,mist,2,1,5);
 a.line({{102,215},{2058,215}},edge,2);
 for(int i=0;i<3;i++){
 D x=408+672*i;
 a.file(names[i],x-300,284,600,126);
 a.label(vector<S>{"A    Sand Cube","B    Hourglass Prism","C    Wave Tiles"}[i],x,965,44,cream,2);
 a.file(names[i],x-30,1062,60,13);
 a.label("60 px",x,1160,24,mist,1);}
 a.save("icon_comparison_sheet.png");
}
void piece(UI&a,D x,D y,D unit,int type,V c,bool dropping=false,D fall=0,D angle=0){
 Scene s;
 vector<vector<V>> shapes={
 {{-1,-.5},{0,-.5},{1,-.5},{0,.5}},
 {{-1,-.5},{-1,.5},{0,.5},{1,.5}},
 {{-1,.5},{0,.5},{0,-.5},{1,-.5}},
 {{-.5,-.5},{.5,-.5},{-.5,.5},{.5,.5}}};
 D ay=.18,ax=-.19;
 if(angle){ay=.49;ax=-.39;}
 for(V p:shapes[type]){
 V q=V{p.x*unit,p.y*unit,0}.yaw(ay).tilt(ax).rot(angle);
 s.cube(V{x,y,0}+q,unit,c,angle,ay,ax);}
 D w=unit*2.1;
 for(int j=max(0,int(y-w));j<min(a.h,int(y+w));j++)for(int i=max(0,int(x-w));i<min(a.w,int(x+w));i++){
 V bg=a.get(i,j);D shadow=0;
 for(auto&b:s.boxes){
 D d=rounded(i-b.o.x+unit*.39,j-b.o.y+unit*.24,unit,unit,.16*unit);
 shadow=max(shadow,.43*exp(-max(0.,d)/(unit*.13)));}
 D e=y+unit*(.75+.16*sin(i*.093)+.35*(rand2(i,j)-.5));
 if(dropping)shadow*=.48*ss(y+unit,y,j);
 bg=bg*(1-shadow);
 if(dropping&&j>e)continue;
 a.put(i,j,(s.trace(i-.2,j-.26,bg)+s.trace(i+.2,j+.26,bg))*.5);}
 if(dropping){
 for(int i=0;i<6100;i++){
 D t=R(),p=x+G()*unit*(.235+.28*t),q=y+unit*.6+fall*t+G()*unit*.086;
 if(R()<t*.6||q<y+unit*(.49+.16*sin(p*.093)))continue;
 ball(a,p,q,.56+R()*unit*.022,mix(c,gold,R()*.4),.33,.9);}
 for(int i=0;i<259;i++){
 D t=R();ball(a,x+G()*unit*.76,y+unit*.55+fall*t,1+R()*unit*.031,R()<.6?c:gold,.54);}}}
void birds(UI&a,D x,D y,D size){
 for(V p:{V{0,0,1},V{66,-25,.67},V{83,17,.55}}){
 D u=x+p.x*size,v=y+p.y*size,s=p.z*size;
 a.color(slate,.76);CGContextMoveToPoint(a.c,u-s*27,v-s*9);
 CGContextAddQuadCurveToPoint(a.c,u-s*5,v-s*7,u,v+s*7);
 CGContextAddQuadCurveToPoint(a.c,u+9*s,v-9*s,u+s*27,v-9*s);
 CGContextAddQuadCurveToPoint(a.c,u+7*s,v-2*s,u,v+s*14);
 CGContextAddQuadCurveToPoint(a.c,u-10*s,v-2*s,u-s*27,v-s*9);
 CGContextFillPath(a.c);}}
void home(UI&a){
 a.shell();
 a.label("SandDrift",68,184,138,paper,4,-1,-5);
 disk(a,908,187,112);a.label("?",908,189,65,cream,2);
 disk(a,1050,187,112);gear(a,1050,187);
 UI well(1000,678);
 well.fill([](D x,D y){return strata(x,y,0);});
 birds(well,524,107,.8);
 piece(well,316,134,83,0,clay,true,144,-.18);
 carved(a,well,85,347,57,24);
 a.box(317,967,536,97,49,ink,.4);
 a.box(317,961,536,97,49,cream);
 a.label("NO TIMER · ZERO ADS",585,1011,33,slate,3,0,3);
 button(a,63,1153,1044,199,"");
 a.line({{153,1219},{153,1286},{210,1252}},paper,1,1,true);
 a.label("Play Zen Endless",258,1226,60,paper,2,-1,-1);
 a.label("Personal best   12,840",260,1299,35,paper,1,-1);
 a.box(819,1212,222,82,41,ink,.30);
 replay(a,868,1252,true,paper,20);
 a.label("3 Undos",966,1254,31,paper,2);
 a.card(63,1421,1044,410,56);
 a.label("Puzzle Chapters",118,1510,55,paper,2,-1,-1);
 a.label("1 / 60",975,1512,40,warm,2,1);arrow(a,1034,1511,warm);
 V palette[]={clay,jade,blue,gold,plum};
 for(int i=0;i<5;i++){
 D x=192+i*196;
 if(i<4)a.line({{x+60,1674},{x+136,1674}},edge,4);
 // Stone chapter seals use a square silhouette to distinguish the palette.
 UI seal(136,136);
 seal.fill([&](D u,D v){
 D h=68+16*sin(u*.029+i*1.5),k=98+19*cos(u*.032+i);
 V top=mix(palette[i],cream,.32);
 V col=v>k?palette[i]*.62:v>h?palette[i]:top;
 D d=-rounded(u,v,136,136,34);
 D bevel=.35*exp(-abs(d-3)/3)*(v<65?1:-1);
 return mix(col,sand(col,u,v),.57)*((i?.69:.91)+bevel);});
 a.box(x-68,1613,136,136,34,ink,.85);
 stamp(a,seal,x-68,1606,136,136,34);
 if(!i)a.box(x-77,1597,154,154,43,cream,.95,4);
 if(i)lockIcon(a,x,1674);else a.label("1",x,1674,56,paper,3);}
 a.label("SAND PALETTE",72,1981,29,mist,2,-1,4);
 a.label("Coastal Travertine",1035,1980,40,paper,1,1);arrow(a,1083,1980);
 a.card(63,2065,1044,270,96);
 for(int i=0;i<5;i++)stone(a,201+i*192,2199,65,palette[i],i==0);
 a.box(397,2471,376,13,6.5,cream,.78);
 a.save("ui_01_home.png");}
void game(UI&a){
 a.shell();
 disk(a,125,190,118);homeGlyph(a,125,190);
 a.label("SCORE",263,140,28,mist,2,-1,4);
 a.label("8,640",257,226,92,paper,2,-1,-3);
 a.label("BEST",586,153,26,mist,2,-1,3);
 a.label("12,840",584,222,49,cream,2,-1);
 disk(a,881,190,118);replay(a,879,190,true);
 a.dot(925,145,30,rgb(0xffbe92));a.label("3",925,146,34,ink,3);
 disk(a,1043,190,118);replay(a,1043,190);
 UI well(1020,1530);
 well.fill([](D x,D y){
 V c=strata(x,y,1);
 if(y<830&&x>349&&x<616)c=mix(c,clay,.074*ss(70,350,y)*ss(830,730,y));
 return c;});
 for(int i=35;i<990;i+=38)well.line({{D(i),170},{D(i+18),170}},rgb(0xc9684b),4,.45);
 piece(well,483,514,93,0,clay,true,396);
 for(int i=0;i<1900;i++){
 D x=R()*1019,y=ridge(x,3,1)+33+G()*42;
 ball(well,x,y,.7+R()*2.8,R()<.6?white:sun,.7);
 if(i%58==0)glow(well,x,y,21+R()*38,sun,.79,true);}
 well.box(254,972,512,95,47,ink,.31);
 well.box(254,965,512,95,47,slate);
 well.box(254,965,512,95,47,sun,.88,3);
 well.label("×2 COMBO",429,1015,43,paper,3);
 well.label("+240",669,1015,49,sun,3);
 for(D x:{12.,1008.}){
 D y=ridge(x,3,1)+40;
 glow(well,x,y,155,sun,.7);
 well.box(x-10,y-63,20,126,10,paper);
 for(D j:{350.,545.,740.,935.,1285.,1450.})well.box(x-5,j-16,10,32,5,slate,.34);}
 carved(a,well,75,349,47,26);
 a.card(50,1983,1070,372,57);
 for(int i=0;i<3;i++){
 D x=243+342*i;
 a.box(x-154,2016,308,304,42,edge);
 a.gradient(x-154,2013,308,304,42,ink,rgb(0x19292f));
 a.box(x-151,2016,302,298,40,ink,.8,5);
 piece(a,x,2155,74,i+1,i==0?jade:i==1?blue:gold);}
 a.box(397,2471,376,13,6.5,cream,.78);
 a.save("ui_02_gameplay.png");}
void summary(UI&a){
 // Soft, defocused light through a slate glass sheet.
 a.fill([](D x,D y){
 V col=mix(ink,slate,y/2532)+clay*(.42*g2((x-180)/605,(y-706)/452))+gold*(.34*g2((x-990)/430,(y-1221)/514))+jade*(.58*g2((x-287)/522,(y-1460)/465))+blue*(.52*g2((x-826)/966,(y-1870)/477));
 D d=rounded(x-49,y-128,1072,2270,90);
 V frost=mix(col,rgb(0x243941),.77)+light(4.-y/255);
 return mix(col*.67,frost,ss(1,-1,d))+light(5*(rand2(x,y)-.5));});
 a.box(49,128,1072,2270,90,cream,.26,2);
 a.box(497,164,176,12,6,cream,.38);
 a.label("ZEN ENDLESS   ·   SCORE",585,277,31,cream,2,0,6);
 a.label("14,260",585,432,164,paper,4,0,-4);
 a.box(442,544,286,65,33,sun);
 a.label("NEW BEST",585,578,30,ink,3,0,3);
 for(int i=0;i<3;i++){
 D x=265+320*i;
 a.label(vector<S>{"Previous Best","Bridges","Max Chain"}[i],x,714,33,rgb(0xc3d1d0),1);
 a.label(vector<S>{"12,840","38","×4"}[i],x,789,51,paper,2);
 if(i)a.line({{x-160,708},{x-160,808}},mist,2,.28);}
 UI art(1080,1350);
 art.fill([](D x,D y){if(y<1020)return strata(x,y,2);return rock(x,y);});
 birds(art,600,195,1.4);
 art.label("SandDrift",69,1155,108,ink,4,-1,-4);
 art.label("ZEN ENDLESS",73,1266,34,slate,2,-1,6);
 art.label("14,260",1007,1192,94,ink,2,1,-3);
 a.box(250,912,670,838,36,ink,.66);
 stamp(a,art,249,891,672,840,36);
 a.box(249,891,672,840,36,white,.63,2);
 a.label("Share Card",138,1835,46,paper,2,-1);
 a.label("1080 × 1350",140,1901,33,mist,1,-1);
 a.label("Show Name",879,1866,40,paper,1,1);
 toggle(a,970,1866,false);
 button(a,126,2003,918,149,"Play Again");
 a.box(126,2199,334,125,40,mist,.58,2);
 a.label("Home",293,2261,43,paper,2);
 a.box(491,2199,553,125,40,mist,.58,2);
 a.box(592,2246,46,41,8,paper,1,4);
 a.box(599,2237,32,17,1,rgb(0x263b43));
 a.line({{615,2265},{615,2228},{599,2243},{615,2228},{631,2243}},paper,4.5);
 a.label("Share Card",826,2261,43,paper,2);
 a.box(397,2471,376,13,6.5,cream,.78);
 a.save("ui_03_summary_share.png");}
void settings(UI&a){
 a.shell();
 a.label("Settings",72,149,101,paper,4,-1,-3);
 disk(a,1043,151,100);a.line({{1025,133},{1061,169}},cream,5);a.line({{1025,169},{1061,133}},cream,5);
 a.card(62,262,1046,1022,50);
 a.label("Language",112,343,45,paper,2,-1);
 a.label("10 languages",1047,343,34,mist,1,1);
 vector<S> langs={"English","简体中文","繁體中文","日本語","한국어","Deutsch","Français","Español","Português (BR)","Italiano"};
 for(int i=0;i<10;i++){
 D w=i==8?232:i==9?158:i>=5?167:180;
 D x=110+(i%5)*(i<5?192:179)+(i==9?65:0),y=407+(i/5)*86;
 a.box(x,y,w,70,35,i==0?cream:ink,i==0?1:.75);
 a.label(langs[i],x+w/2,y+36,i==8?28:32,i?paper:ink,i?1:2);}
 vector<S> rows={"Privacy Policy","ASMR Sound","Haptics","Palette","Replay Tutorial","Restore Purchases"};
 for(int i=0;i<6;i++){
 D y=642+116*i;
 a.line({{112,y-58},{1058,y-58}},edge,2);
 a.label(rows[i],112,y,42,paper,1,-1);
 if(i==0)a.label("https://bigpump.cc/privacy/",980,y,36,warm,1,1);
 if(i==3){stone(a,579,y,27,clay);a.label("Coastal Travertine",980,y,37,mist,1,1);}
 if(i==1||i==2)toggle(a,997,y,true);else arrow(a,1035,y);}
 a.gradient(0,1342,1170,1300,84,rgb(0x30454d),ink);
 a.box(1,1342,1168,1298,84,mist,.30,2);
 a.box(500,1372,170,11,6,cream,.38);
 piece(a,585,1469,53,0,clay,true,47,-.17);
 for(int i=0;i<440;i++){
 D x=G()*41;
 ball(a,585+x,1563-21*bell(x/44)+G()*3,1+R()*2.2,mix(gold,sun,R()));}
 a.label("Unlock Full SandDrift",585,1631,87,paper,4,0,-2);
 vector<S> list={"48 more handcrafted puzzles","Unlimited Undo","3 artisan sand palettes","Pay once · No subscription"};
 for(int i=0;i<4;i++){
 D y=1756+79*i;
 a.dot(163,y,25,jade,.31);tick(a,163,y,rgb(0x96e0bc),13);
 a.label(list[i],224,y,43,paper,1,-1);}
 a.box(87,2074,996,94,30,rgb(0x463636));
 a.label("Store unavailable. No charge made.",128,2122,36,rgb(0xffd3bc),1,-1);
 a.label("Retry",1038,2122,39,warm,2,1);
 button(a,87,2207,996,141,"Unlock Forever · $3.99");
 a.label("Restore Purchases",585,2410,39,cream,2);
 a.box(397,2486,376,13,6.5,cream,.78);
 a.save("ui_04_paywall_settings.png");}
void render(const char*id){
 gen.seed(247);
 if(*id=='s')compare();
 else if(*id>='1'&&*id<='4'){
 UI a(1170,2532);
 void (*ui[])(UI&)={home,game,summary,settings};
 ui[*id-'1'](a);}
 else if(*id>='a'&&*id<='c')icons(id);
}
