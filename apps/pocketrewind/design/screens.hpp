void repair(){
 Canvas c(1170,2532);c.use();mat(c);
 insetButton(105,157,@"chevron.left");
 label(@"Cassette · Job 1/3",195,157,58,serif,cream,-1,635);
 insetButton(929,157,@"info",cream);
 insetButton(1063,157,@"arrow.counterclockwise",cream);
 fill(64,268,325,79,37,ochre);
 label(@"2/4 REPAIR",226,308,37,mono,graphite,0,0,1);
 for(int i=0;i<4;i++)fill(433+92*i,301,76,12,6,i<2?ochre:0x627a68);
 sf(@"lightbulb.fill",939,307,42,ochre);
 label(@"Hint",1041,307,39,heavy,ochre);
 for(int j=0;j<143;j++){
  int y=370+j*10;
  fill(0,y,j%10==0?30:j%5==0?18:9,2,0,0x9ab193,.56);
 }
 product(c,585,1080,1170,1440,1,[&](Frame t){
  backplate(t.at(-218,-181,53).spin(-.205).scale(1.25));
  dish(t.at(333,-482,98).scale(1.16).pitch(.18));
  mechanism(t.at(19,170,133).scale(1.29).pitch(.115).yaw(-.075).spin(.041));
 },2);
 // Service callout points to the two visible ends of the belt.
 int X=621,Y=1388;
 shine(X,Y,98,0xff5f2b,.19);
 border(X-57,Y-57,114,114,57,0xff6543,7);
 border(X-67,Y-67,134,134,67,0xffc385,2);
 fill(55,1819,1060,267,44,0x0c140f,.6);
 grad(55,1809,1060,267,44,0xfffaef,0xebe2cd);
 sf(@"info.circle.fill",126,1872,51,pine);
 label(@"COMPONENT INSPECTOR",176,1873,30,mono,0x496154,-1,0,2);
 fill(854,1840,212,64,31,0xf5d4bf);
 label(@"SNAPPED",960,1872,29,heavy,0x983622,0,0,2);
 label(@"Rubber Drive Belt",102,1948,54,serif,graphite,-1);
 label(@"Transfers motor torque to tape reels.",102,2021,40,book,graphite,-1,965);
 wood(c,0,2141,1170,391);
 grad(0,2174,1170,358,0,0x192b23,0x0d1914);
 NSArray *tools=@[@"Screwdriver",@"Tweezers",@"Brush",@"Solder",@"Parts"];
 for(int i=0;i<5;i++){
  int x=133+226*i,y=2287;
  if(i==1)shine(x,y,146,0xffb341,.48);
  grad(x-94,y-94,188,188,94,i==1?0x674d26:0x33473d,0x142219);
  border(x-94,y-94,188,188,94,i==1?ochre:0x51675a,i==1?7:3);
  product(c,x,y,184,184,1,[&](Frame f){toolModel(f.at(0,0,38).yaw(-.23).scale(.91),i);},2,false);
  label(tools[i],x,2425,34,demi,i==1?ochre:cream,0,215);
 }
 c.save("ui_02_workbench_repair.png");
}
void certificate(Canvas& card){
 card.use();
 const int paper=0xf5ecd6,forest=0x194436,stamp=0x9f452a;
 for(int y=0;y<card.h;y++)for(int x=0;x<card.w;x++){
  float u=float(x)/card.w,v=float(y)/card.h;
  card.buf[y*card.w+x]=pack(rgb(paper)+.036f*noise(x,y)-.047f*(sq(u-.37f)+sq(v-.29f)));
 }
 border(25,25,1030,1300,28,forest,4);
 border(37,37,1006,1276,18,forest,1.6);
 logo(84,108,.52,forest);
 label(@"WORKSHOP   /   002",990,111,29,mono,forest,1,0,2);
 fill(84,180,912,3,0,forest);
 label(@"Repair Certificate",540,262,88,serif,forest,0,967,-2);
 label(@"POCKET CASSETTE PLAYER",540,358,33,heavy,0x80512c,0,0,5);
 // Rosette and printed calibration marks.
 for(int i=0;i<108;i++){
  [NSGraphicsContext saveGraphicsState];
  CGContextTranslateCTM(card.ctx,540,694);CGContextRotateCTM(card.ctx,tau*i/108);
  fill(-1.5,-301,3,i%3?24:50,1,0xb98131,.56);
  [NSGraphicsContext restoreGraphicsState];
 }
 shine(540,667,363,0xf6bc54,.67);
 product(card,540,694,945,668,.767,[](Frame f){
  cassette(f.at(15,39,119).spin(-.125).pitch(.27).yaw(-.19),true);
 });
 for(int j:{-1,1})shine(517+j*109,630-j*14,115,0xffb120,.27);
 shine(696,858,58,led,.59);
 [NSGraphicsContext saveGraphicsState];
 CGContextTranslateCTM(card.ctx,867,879);CGContextRotateCTM(card.ctx,-.26);
 fill(-122,-122,244,244,122,paper,1);
 border(-116,-116,232,232,116,stamp,7);
 border(-104,-104,208,208,104,stamp,2);
 sf(@"checkmark.seal.fill",0,-42,68,stamp);
 label(@"TESTED",0,22,39,heavy,stamp,0,186,2);
 label(@"& FIXED",0,62,23,mono,stamp,0,170,2);
 [NSGraphicsContext restoreGraphicsState];
 fill(84,1041,912,3,0,forest);fill(539,1070,2,193,0,forest,.35);
 label(@"Faults Fixed",303,1106,39,demi,forest);
 label(@"Parts Learned",777,1106,39,demi,forest);
 label(@"2/2",303,1183,75,serif,forest);label(@"4",777,1183,75,serif,forest);
 label(@"TIME  03:42",303,1260,29,mono,0x754628,0,0,2);
 label(@"14 STEPS",777,1260,29,mono,0x754628,0,0,2);
}
void result(){
 Canvas c(1170,2532),card(1080,1350);mat(c);certificate(card);c.use();
 insetButton(103,161,@"chevron.left");
 label(@"Back to life!",194,156,74,serif,cream,-1,562);
 fill(777,110,338,107,53,0x103327);
 border(777,110,338,107,53,led,2);
 shine(839,164,55,led,.84);
 fill(819,144,40,40,20,led);fill(824,147,27,26,13,0x90ffc7);
 label(@"POWER OK",982,165,41,mono,0x96ffbb,0,0,1);
 fill(45,306,1080,1350,8,0x090f0b,.6);
 // 1:1 certificate placement without resizing, cropping or flattening text first.
 for(int y=0;y<1350;y++)copy_n(card.buf.begin()+y*1080,1080,c.buf.begin()+(y+286)*1170+45);
 sf(@"eye.slash",111,1761,56,muted);
 label(@"Hide Name",171,1761,46,demi,cream,-1);
 toggle(1041,1760);
 action(60,1874,1050,142,@"Share Repair Certificate",@"square.and.arrow.up",false,47);
 action(60,2060,1050,142,@"Re-Disassemble",@"arrow.counterclockwise",false,47);
 action(60,2246,1050,161,@"Next Job");
 c.save("ui_03_resurrection_share.png");
}
void settings(){
 Canvas c(1170,2532);c.use();mat(c);
 insetButton(106,143,@"chevron.left");
 label(@"Settings",201,142,73,serif,cream,-1);
 fill(52,248,1066,1037,46,0x10251d,.95);
 border(52,248,1066,1037,46,0x607365,2);
 sf(@"globe",125,325,56,ochre);
 label(@"Language",190,325,46,heavy,cream,-1);
 sf(@"chevron.up",1044,323,39,muted);
 NSArray *langs=@[@"English",@"简体中文",@"繁體中文",@"日本語",@"한국어",@"Deutsch",@"Français",@"Español",@"Português (Brasil)",@"Italiano"];
 // Three rows keep longer native names legible.
 int xs[]={93,341,589,837,93,341,589,837,93,591};
 for(int i=0;i<10;i++){
  int x=xs[i],y=387+83*(i/4),w=i<8?230:478;
  fill(x,y,w,68,23,i?0x283f34:ochre);
  label(langs[i],x+w/2,y+34,34,demi,i?cream:graphite,0,w-22);
 }
 NSArray *rows=@[@"Privacy Policy",@"Workshop Audio",@"Haptics",@"Cutting Mat",@"Replay Tutorial",@"Restore Purchases"];
 NSArray *glyphs=@[@"hand.raised.fill",@"speaker.wave.2.fill",@"waveform",@"square.grid.3x3.fill",@"questionmark.circle",@"arrow.clockwise"];
 for(int i=0;i<6;i++){
  int y=692+i*106;
  fill(93,y-53,981,2,0,0x41554a);
  sf(glyphs[i],125,y,48,ochre);
  label(rows[i],190,y,40,demi,cream,-1,460);
  if(!i)label(@"https://bigpump.cc/privacy/",1009,y,34,demi,0xb7d9c6,1,512);
  if(i==1||i==2)toggle(1012,y);
  else sf(i==0?@"arrow.up.right":@"chevron.right",1052,y,36,muted);
  if(i==3){
   for(int j=0;j<3;j++){
    int x=740+j*96;
    int colors[]={0x376349,0x374657,0x91532d};
    fill(x-33,y-33,66,66,19,colors[j]);border(x-33,y-33,66,66,19,j?0x788981:ochre,j?2:4);
    sf(j?@"lock.fill":@"checkmark",x,y,32,j?cream:ochre);
   }
  }
 }
 wood(c,0,1349,1170,56);
 grad(0,1387,1170,1145,0,0x294435,0x0e211a);
 shine(191,1565,291,0xffbd53,.16);
 product(c,190,1550,281,284,.273,[](Frame t){
  clockwork(t.at(0,61,97).spin(.15).pitch(.24).yaw(-.22));
 });
 label(@"Unlock Full Workshop",347,1507,60,serif,cream,-1,768,-1);
 label(@"One payment. No subscription.",349,1592,40,book,muted,-1,766);
 NSArray *benefits=@[@"4 More Retro Devices · 12 Extra Jobs",@"Free Teardown Replay Mode",@"3 Vintage Cutting Mats",@"One-Time Purchase · Zero Ads"];
 for(int i=0;i<4;i++){
  int y=1715+i*83;
  sf(@"checkmark.circle.fill",112,y,45,ochre);
  label(benefits[i],166,y,41,demi,cream,-1,938);
 }
 fill(62,2039,1046,110,30,0x492c25);
 border(62,2039,1046,110,30,0xab6150,2);
 sf(@"wifi.slash",127,2094,54,0xffb49d);
 label(@"Offline. Unable to reach the store.",183,2094,37,demi,0xffe0d4,-1,706);
 fill(908,2056,177,76,22,0x774134);
 label(@"Retry",996,2094,37,heavy,cream);
 action(62,2196,1046,143,@"Unlock Forever · $3.99",nil,true,53);
 label(@"Restore Purchases",585,2421,38,demi,ochre);
 c.save("ui_04_paywall_settings.png");
}
