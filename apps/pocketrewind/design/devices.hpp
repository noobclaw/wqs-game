// Shared physical assemblies. The origin is on the mounting plane.
void driver(Frame t){
 // Shaft runs from the collet towards -X.
 Frame f=t.yaw(PI/2);
 auto section=[&](float x,float r,float w,float b,Mat m){ring(f.at(0,0,x),r,w,b,m);};
 section(-166,14,300,4,silver);section(-306,13,33,2,dark);
 for(int a=0;a<2;a++)slab(t.spin(0).at(-332,0).pitch(a*PI/2),34,21,7,3,2,dark);
 section(-17,26,58,6,chrome);section(7,36,55,9,gold);
 section(83,49,128,12,gold);section(213,48,180,12,honey);
 for(int j=0;j<16;j++){
  auto a=f.spin(j*tau/16);
  rod(a,V{46,0,146},V{46,0,284},5,gold,3);
 }
 for(int j=0;j<9;j++)section(36+j*11,50,6,2,gold);
 section(131,50,17,3,ink);section(304,51,29,8,gold);
 section(324,39,22,4,black);section(344,55,32,12,gold);
}
void deckBase(Frame t){
 slab(t.at(0,0,66),718,636,125,83,31,ivory);
 slab(t.at(0,0,71),721,639,16,84,5,dark);
 slab(t.at(0,0,82),721,639,7,84,3,gold);
 for(int i=0;i<5;i++){
  Frame q=t.at(-226+i*109,-322,89);
  slab(q,99,54,66,13,9,black);
  slab(q.at(0,-11,5),89,50,65,10,8,i==0?red:(i==1?gold:dark));
 }
 knurl(t.at(356,-128,84).yaw(PI/2),59,34,gold,32);
}
void cassette(Frame t,bool playing=false){
 deckBase(t);
 slab(t.at(0,0,133),718,636,91,83,26,ivory);
 slab(t.at(0,-51,178),650,453,29,60,12,honey);
 slab(t.at(0,-51,189),642,444,24,55,10,Mat(0xf29830,brass));
 slab(t.at(0,-72,201),590,312,26,75,11,gold);
 slab(t.at(0,-72,209),578,300,26,69,10,black);
 slab(t.at(0,-72,221),543,265,9,57,4,ink);
 for(int j:{-1,1}){
  Frame q=t.at(144*j,-72,230);
  ring(q,127,10,4,Mat(0x36271e,vinyl));
  ring(q.at(0,0,7),115,6,2,copper,107);
  ring(q.at(0,0,9),99,8,3,black);
  gear(q.at(0,0,15),80,12,gold,playing?.42f:.12f,6);
  if(playing)for(int k=0;k<3;k++)for(int i=0;i<23;i++){
   Frame g=q.spin(k*tau/3+i*.069f);
   slab(g.at(109,0,21),4+i*.41f,10,3,1,.7,i<8?amber:Mat(0xffdb53,lit));
   if(i>6)slab(g.spin(.26).at(122,0,19),4,10,3,1,.7,amber);
  }
 }
 slab(t.at(0,-72,265),566,288,12,62,5,lens);
 for(int j:{-1,1}){
  screw(t.at(280*j,126,202),14,j*.34);
  screw(t.at(305*j,255,178),13,j*.58);
 }
 for(int i=0;i<12;i++)slab(t.at(-246+i*27,236,179),14,68,5,7,2,black);
 slab(t.at(175,233,181),153,51,12,24,5,ink);
 for(int i=0;i<5;i++)slab(t.at(125+i*25,233,190),13,25,5,6,2,i>2?amber:green);
 for(int i=0;i<3;i++)ring(t.at(-45+i*45,126,202),9,4,1,ink);
}
void clockwork(Frame t){
 auto crown=t.at(0,-349,100).pitch(PI/2);
 ring(crown,52,87,6,honey);knurl(crown.at(0,0,52),95,77,gold,48);
 ring(crown.at(0,0,96),79,22,10,gold);
 for(int j:{-1,1})ring(t.spin(j*.83).at(0,-369,90).pitch(PI/2),41,51,9,gold);
 ring(t.at(0,0,81),384,158,37,honey);
 ring(t.at(0,0,118),386,34,12,gold);
 ring(t.at(0,0,157),378,66,20,gold,302);
 ring(t.at(0,0,182),361,41,14,jade,309);
 ring(t.at(0,0,197),309,24,9,gold,295);
 ring(t.at(0,0,150),303,22,8,Mat(0x19201e,rubber));
 for(int j=0;j<60;j++){
  Frame q=t.spin(j*tau/60);
  if(j%10==0)screw(q.at(0,-336,203),16,.4*j);
  else slab(q.at(0,-336,203),j%5?3:7,j%5?11:23,3,1,1,gold);
 }
 for(int j=0;j<8;j++){
  Frame q=t.spin(j*tau/8);
  ring(q.at(0,-238,166),32,10,3,honey,21);
  slab(q.at(0,-168,165),20,103,6,5,2,dark);
 }
 gear(t.at(-101,76,195),151,20,gold,.05,6);
 gear(t.at(93,-108,195),104,14,Mat(0xd3652d,brass),.13);
 gear(t.at(137,111,195),76,10,gold,.13);
 ring(t.at(-101,76,215),42,13,4,honey);
 screw(t.at(-101,76,223),25,.44,chrome);
 // Amber glass pilot valve with an incandescent coil and ceramic socket.
 auto bulb=t.at(-119,-132,208).spin(.01);
 slab(bulb,116,191,56,51,26,Mat(0xb7460e,gloss));
 slab(bulb.at(0,-9,28),92,161,23,45,11,Mat(0xff7309,lit));
 for(int j:{-1,1})rod(bulb,V{j*22.f,57,42},V{j*22.f,-40,42},4,honey);
 for(int i=0;i<6;i++)rod(bulb,V{-24.f,-40.f+i*14,46},V{24.f,-33.f+i*14,46},5,Mat(0xffef91,lit));
 slab(bulb.at(0,-4,52),115,188,30,51,15,lens);
 for(int j=0;j<3;j++)ring(bulb.at(0,68+j*16,26).pitch(PI/2),63,16,5,j==1?black:gold);
}
void radio(Frame t){
 for(int j:{-1,1}){
  slab(t.at(255*j,295,56),119,50,106,20,12,black);
  slab(t.at(255*j,-313,76),38,171,35,16,12,gold);
  slab(t.at(255*j,-286,72),60,69,61,15,8,honey);
 }
 slab(t.at(0,-387,76),549,38,42,17,12,gold);
 slab(t.at(0,-387,76),417,62,65,22,19,Mat(0x633321,gloss));
 slab(t.at(0,0,113),789,589,222,92,48,Mat(0xc56025,gloss));
 slab(t.at(0,0,155),791,591,17,92,7,gold);
 slab(t.at(0,0,210),779,580,92,90,27,ivory);
 slab(t.at(0,-147,257),661,183,29,45,11,gold);
 slab(t.at(0,-147,271),637,159,26,37,10,ink);
 slab(t.at(0,-147,284),602,121,5,21,2,Mat(0xf4820b,lit));
 for(int i=-25;i<=25;i++){
  int h=i%5?21:48;
  slab(t.at(i*11,-194+h/2,288),i%5?3:5,h,3,1,1,black);
  if(i%5==0)ring(t.at(i*11,-116,288),5,4,1,honey);
 }
 slab(t.at(52,-147,292),13,119,5,3,2,red);
 slab(t.at(52,-194,297),32,21,6,4,2,red);
 slab(t.at(0,-147,302),619,142,16,30,8,lens);
 Frame sp=t.at(-148,103,260);
 ring(sp,156,28,10,gold);ring(sp.at(0,0,14),144,12,4,black);
 for(int i=-9;i<=9;i++){
  int w=sqrtf(sq(141)-sq(i*15))*2;
  slab(sp.at(0,i*15,21),w,8,9,4,3,Mat(0xc3853b,brass));
 }
 auto knob=t.at(182,102,257);
 ring(knob,134,26,10,honey);ring(knob.at(0,0,16),122,29,8,ink);
 for(int j=-10;j<=10;j++)slab(knob.spin(j*.205).at(0,-109,31),4,13,3,2,1,ivory);
 knurl(knob.at(0,0,59),89,67,silver,62);
 ring(knob.at(0,0,92),87,23,9,Mat(0x939a9f,turned));ring(knob.at(0,0,103),67,5,2,silver,63);
 slab(knob.spin(.52).at(0,-63,106),11,34,5,5,2,black);
 for(int x:{-1,1})for(int y:{-1,1})screw(t.at(335*x,231*y,255),14,x*y*.61);
}

void flashlight(Frame t){
 t=t.spin(-.69).yaw(1.03);
 auto part=[&](int x,int r,int h,Mat m){ring(t.at(0,0,x),r,h,9,m);};
 part(-32,104,520,gold);part(-267,116,93,honey);
 knurl(t.at(0,0,-262),113,70,gold,44);part(-207,105,21,ink);
 for(int i=0;i<25;i++)part(-185+i*10,106,5,honey);
 part(163,119,38,ink);part(193,135,37,honey);
 knurl(t.at(0,0,280),169,147,gold,48);
 part(354,174,38,gold);part(378,150,21,black);
 part(393,137,12,silver);part(406,83,12,chrome);
 part(417,44,12,honey);part(434,30,22,amber);
 ring(t.at(0,0,450),143,23,8,lens);
 Frame b=t.at(-105,0,80).yaw(-PI/2);
 ring(b,55,21,7,ink);ring(b.at(0,0,15),39,23,10,red);
}
void alarm(Frame t){
 for(int j:{-1,1}){
  auto q=t.spin(j*.68);
  rod(q,V{0,-217,80},V{0,-345,80},18,gold);
  ring(q.at(0,-317,81).pitch(PI/2),148,139,68,gold);
  ring(q.at(0,-394,81).pitch(PI/2),28,22,8,honey);
  rod(q,V{0,224,70},V{0,376,70},30,gold);
 }
 ring(t.at(0,-316,85).pitch(PI/2),38,87,12,gold);
 ring(t.at(0,0,101),296,191,55,jade);
 ring(t.at(0,0,190),274,58,17,gold);
 ring(t.at(0,0,218),249,19,8,ivory);
 for(int k=0;k<60;k++){
  Frame g=t.spin(k*tau/60);
  slab(g.at(0,-209,230),k%5?5:16,k%5?17:43,4,2,1,ink);
 }
 slab(t.spin(-.96).at(0,-49,235),25,166,11,12,4,black);
 slab(t.spin(1.03).at(0,-83,245),18,232,10,9,4,black);
 slab(t.spin(3.9).at(0,-72,254),7,258,5,3,2,red);
 ring(t.at(0,0,259),25,19,7,gold);ring(t.at(0,0,273),252,24,11,lens);
}
void camera(Frame t){
 slab(t.at(0,0,95),819,544,180,65,29,silver);
 slab(t.at(0,45,157),823,375,118,36,23,Mat(0x322923,rubber));
 slab(t.at(0,-188,175),820,154,102,31,21,ivory);
 for(int j:{-1,1})knurl(t.at(278*j,-289,107).pitch(PI/2),89,65,gold,40);
 slab(t.at(197,-183,232),157,80,30,15,8,black);
 slab(t.at(197,-183,252),121,57,19,11,5,Mat(0x244957,gloss));
 ring(t.at(-306,-184,236),27,15,6,red);
 for(int i=0;i<5;i++)slab(t.at(-360+i*22,43,222),9,284,9,4,3,dark);
 Frame q=t.at(20,40,210);
 ring(q,219,52,13,gold);knurl(q.at(0,0,72),200,113,ink,84);
 ring(q.at(0,0,134),195,18,6,chrome);ring(q.at(0,0,151),179,28,9,black);
 ring(q.at(0,0,166),140,13,4,gold);ring(q.at(0,0,180),129,30,14,Mat(0x143748,gloss));
 ring(q.at(0,0,194),85,12,5,black);ring(q.at(-43,-53,203),26,8,4,ivory);
 ring(q.at(0,0,209),137,25,12,lens);
}
void fan(Frame t,int layer=0){
 if(layer<2)slab(t.at(0,334,78),471,89,155,42,33,jade);
 if(layer<2)slab(t.at(0,359,94),490,26,156,12,10,gold);
 if(layer<2)slab(t.at(0,242,70),92,201,79,30,22,jade);
 Frame q=t.at(0,-68,109);
 if(layer<2)ring(q,310,69,20,jade,281);
 if(layer!=1&&layer!=3)for(int j=0;j<4;j++)slab(q.spin(j*PI/2+.46).at(0,-144,12).spin(.28),186,251,51,91,24,copper);
 if(layer==1||layer==2)return;
 for(int j=0;j<24;j++)rod(q.spin(j*PI/12),V{0,0,106},V{0,-301,42},5,gold);
 for(int j=0;j<3;j++)ring(q.at(0,0,65-j*11),193+53*j,12,4,gold,182+53*j);
 ring(q.at(0,0,108),97,37,14,jade);ring(q.at(0,0,131),72,24,10,gold);
}
void padlock(Frame t){
 ring(t.at(0,-14),19,11,4,gold,10);
 slab(t.at(0,9,8),53,42,17,10,5,gold);
 ring(t.at(0,7,17),6,3,1,black);slab(t.at(0,13,17),7,13,3,3,1,black);
}
void backplate(Frame f){
 slab(f,718,636,48,83,20,ivory);
 slab(f.at(0,0,22),665,582,11,68,5,Mat(0xc1b6a2));
 slab(f.at(0,0,30),627,544,12,58,6,ivory);
 for(int i=0;i<14;i++)slab(f.at(-195+30*i,-190,37),13,79,8,6,3,dark);
 for(int i:{-1,1})for(int j:{-1,1}){
  Frame q=f.at(i*292,j*252,39);
  ring(q,30,21,6,ivory);ring(q.at(0,0,11),15,5,1,dark);
 }
 for(int i:{-1,1})slab(f.at(i*184,-44,44),37,183,21,6,3,ivory);
}
void dish(Frame f,int count=4){
 ring(f,165,38,18,Mat(0x91989b,turned));
 ring(f.at(0,0,22),162,37,11,silver,135);
 ring(f.at(0,0,36),166,16,7,chrome,150);
 ring(f.at(0,0,19),125,3,1,Mat(0x78838b,steel),117);
 for(int i=0;i<count;i++){
  Frame q=f.at(i%2?60:-57,i/2?51:-48,45).spin(.42f+1.9f*i).pitch(.87);
  ring(q,12,69,4,honey);
  for(int j=0;j<7;j++)ring(q.at(0,0,j*8-28),15,5,2,gold);
  ring(q.at(0,0,33),29,19,7,gold);screw(q.at(0,0,42),25,.36,gold);
 }
}
void mechanism(Frame f,bool bare=false){
 deckBase(f);
 slab(f.at(0,0,122),671,592,24,61,11,black);
 slab(f.at(0,0,138),632,553,22,46,9,Mat(0x19715b));
 Frame pcb=f.at(0,0,150);
 Mat trace(0x64b085,brass);
 for(int i=0;i<10;i++){
  float y=-244.f+i*11;
  for(float side:{1.f,-1.f}){
   cable(pcb,{V{side*286,y,0},V{side*(220-i*6),y,0},V{side*93,y+69,0},V{side*23,y+69,0}},2,trace);
   ring(pcb.at(side*286,y,1),4,3,1,gold);
  }
 }
 for(int j=0;j<8;j++){
  float x=-282+j*17;
  cable(pcb,{V{x,249,0},V{x,182,0},V{x+41,141,0},V{x+41,81,0}},2,trace);
  ring(pcb.at(x,252),5,5,2,silver);
 }
 for(int k:{-1,1})for(int j:{-1,1}){
  Frame a=pcb.at(k*292,j*252,4);
  ring(a,25,19,5,ivory);ring(a.at(0,0,9),15,7,2,gold);ring(a.at(0,0,13),9,3,1,black);
 }
 for(int side:{-1,1}){
  Frame chip=pcb.at(165*side,-214,11);
  slab(chip,121,53,19,6,3,black);
  ring(chip.at(-45,-12,10),4,2,1,dark);
  for(int i=0;i<9;i++)for(int j:{-1,1})
   slab(chip.at(-49+i*12,j*31,-3),7,16,11,2,2,silver);
 }
 for(int i=0;i<6;i++){
  Frame q=pcb.at(i<3?-264:266,-82+(i%3)*53);
  rod(q,V{0,-24,6},V{0,24,6},4,silver);
  ring(q.at(0,0,10).pitch(PI/2),11,37,5,Mat(0x5d9bb8));
  for(int j=0;j<3;j++)ring(q.at(0,-9+j*9,10).pitch(PI/2),12,4,1,j?red:gold);
 }
 for(int i=0;i<3;i++){
  Frame q=pcb.at(-53+i*53,-218,17);
  ring(q,22,38,5,i==1?ink:Mat(0x224879,gloss));
  ring(q.at(0,0,20),19,6,2,silver);
  for(float a:{.4f,1.97f})slab(q.spin(a).at(0,0,24),28,3,2,1,1,dark);
 }
 cable(pcb,{V{269,56,11},V{296,110,12},V{288,192,14},V{243,238,13},V{173,232,11}},6,red);
 cable(pcb,{V{245,70,11},V{272,110,12},V{265,180,14},V{232,208,13},V{172,211,11}},6,black);
 for(int i=0;i<3;i++){
  Frame q=pcb.at(-243+i*59,191,21);
  ring(q,26,45,4,ink);ring(q.at(0,0,23),21,6,2,silver);
  slab(q.at(0,0,27),29,4,2,1,1,dark);
 }
 slab(pcb.at(0,-31,7),469,244,14,75,6,Mat(0xe0d9bc,brass));
 slab(pcb.at(58,124,8).spin(-.1),303,231,14,50,7,Mat(0xdccdae,brass));
 Frame motor=pcb.at(117,168,29);
 ring(motor,77,39,8,dark);ring(motor.at(0,0,22),68,13,5,silver);
 ring(motor.at(0,0,32),38,17,5,gold);screw(motor.at(0,0,43),19,.78,silver);
 for(int side:{-1,1}){
  Frame hub=pcb.at(116*side,-40,25);
  ring(hub,107,30,7,black);ring(hub.at(0,0,15),96,12,4,silver);
  ring(hub.at(0,0,21),83,9,4,ink);gear(hub.at(0,0,30),64,12,gold,.21,6);
 }
 if(bare)return;
 // Two slack ends expose a real gap on the pale carrier.
 Frame belt=pcb.at(0,0,63);
 cable(belt,{V{216,-49,0},V{208,14,0},V{176,124,0},V{155,181,0},V{143,198,0},V{118,207,0},V{94,202,0},V{73,185,0},V{50,166,0},V{26,175,0}},10,black);
 cable(belt,{V{216,-49,0},V{206,-87,0},V{175,-121,0},V{134,-140,0},V{93,-139,0},V{53,-119,0},V{24,-84,0},V{15,-42,0},V{21,1,0},V{45,40,0},V{56,69,0},V{43,96,0}},10,black);
}
void toolModel(Frame t,int i){
 Frame f=t.spin(-.79).pitch(.2);
 if(i==0)driver(f.scale(.245));
 if(i==1)for(float d:{-1.f,1.f}){
  auto a=f.at(0,13*d).spin(-d*.17f);
  slab(a,148,10,23,5,4,silver);
  slab(a.at(-78,-6*d).spin(.45*d),33,8,11,3,2,chrome);
  for(int j=0;j<6;j++)slab(a.at(j*6,0,12),2,9,2,1,1,dark);
 }
 if(i==2){
  slab(f.at(32,0),102,28,25,13,9,honey);
  slab(f.at(-24,0),41,47,32,8,4,gold);
  for(int j=0;j<10;j++)rod(f,V{-41.f,j*4.f-19,3},V{-82.f,j*5.f-23,4},4,ivory);
 }
 if(i==3){
  rod(f,V{-83,0,0},V{18,0,0},7,chrome);
  rod(f,V{-31,0,0},V{78,0,0},21,red);
  rod(f,V{-44,0,0},V{0,0,0},23,ink);
  for(int j=0;j<5;j++)ring(f.at(-34+j*7,0).yaw(PI/2),24,4,1,dark);
 }
 if(i==4){
  slab(t,145,108,37,22,10,silver);slab(t.at(0,0,19),128,92,7,17,3,dark);
  gear(t.at(-18,0,33),34,10,gold);screw(t.at(39,17,30),14,.2);screw(t.at(40,-18,30),12,.72);
 }
}

// The service view shares a 1:1 mounting plane with the browser. New machines
// use their own surface finishes and full-depth assemblies on both sides.
namespace bench {
const Mat lagoon(0x008779,gloss),pine(0x0c524d,gloss),melon(0xff6738,gloss),
 walnutCase(0x884328,walnut),hide(0xb35d2c,leather),vellum(0xffe0a6),
 lcd(0x829f77),pcb(0x116452),traces(0x68b282,brass);

void perforations(Frame g,int n,int pitch,float r,Mat m){
 for(int j=-n;j<=n;j++)for(int i=-n;i<=n;i++)
  if(i*i+j*j<=n*n)ring(g.at(pitch*i,pitch*j),r,3,1,m);
}
void display(Frame t,int w,int h,Mat color){
 slab(t,w+24,h+24,12,23,6,black);
 slab(t.at(0,0,5),w+12,h+12,9,18,4,dark);
 slab(t.at(0,0,10),w,h,8,11,3,color);
 slab(t.at(0,0,16),w+3,h+3,8,13,4,lens);
}
void handheld(Frame t){
 slab(t.at(0,0,32),516,672,80,100,32,lagoon);
 slab(t.at(0,0,61),519,675,14,100,5,pine);
 slab(t.at(0,0,86),517,673,57,100,22,ivory);
 for(int k:{-1,1})slab(t.at(137*k,-326,40),136,45,54,21,13,melon);
 slab(t.at(0,-129,111),470,357,34,75,15,lagoon);
 slab(t.at(0,-128,127),427,305,17,53,8,pine);
 display(t.at(0,-128,136),312,176,lcd);
 for(int i=-1;i<=1;i++)ring(t.at(17*i,0,137),5,5,2,i?lagoon:amber);
 for(int k:{-1,1})slab(t.at(138*k,-254,136),79,5,4,2,2,lagoon);
 Frame pad=t.at(-133,149,114);
 ring(pad,97,12,5,Mat(0xcbbca4));
 ring(pad.at(0,0,6),90,8,4,pine);
 for(int i=0;i<2;i++)slab(pad.spin(i*PI/2).at(0,0,17),58,163,30,12,8,ink);
 ring(pad.at(0,0,32),21,5,2,black);
 for(int i=0;i<4;i++){
  auto q=pad.spin(i*PI/2);
  cable(q,{V{-11,-51,33},V{0,-64,33},V{11,-51,33}},3,silver);
 }
 Frame pair=t.at(128,144,115).spin(-.45f);
 slab(pair,222,116,15,57,7,Mat(0xd3c3aa));
 for(int k:{-1,1}){
  auto q=pair.at(k*52,0,9).spin(.45f);
  ring(q,49,11,5,black);
  ring(q.at(0,0,12),44,31,13,k==1?melon:lagoon);
  auto face=q.at(0,0,27);
  if(k==1){
   cable(face,{V{-14,17,0},V{0,-17,0},V{14,17,0}},4,ivory);
   slab(face.at(0,4),18,7,7,3,2,ivory);
  }else{
   slab(face.at(-10,0),7,40,7,3,2,ivory);
   for(int j:{-1,1})ring(face.at(1,9*j),12,6,1,ivory,6);
  }
 }
 for(int k:{-1,1}){
  auto q=t.at(-6+k*37,263,115).spin(-.29f);
  slab(q,64,26,9,13,4,black);
  slab(q.at(0,0,5),57,20,15,9,6,lagoon);
 }
 for(int i=-2;i<=2;i++)slab(t.at(153+i*18,262-i*4,115).spin(-.22f),10,64-5*i*i,5,5,2,pine);
}
void luggage(Frame t,int X,int Y){
 // Corner caps, saddlery stitching, folded handle and paired latches.
 slab(t.at(0,0,44),X*2,Y*2,100,64,31,hide);
 slab(t.at(0,0,27),X*2+2,Y*2+2,10,64,4,Mat(0x5d2819,leather));
 for(int i:{-1,1}){
  for(int j:{-1,1}){
   auto q=t.at(i*(X-46),j*(Y-46),83);
   slab(q,75,75,23,33,11,gold);screw(q.at(0,0,13),9,.32f);
  }
  for(int j=-15;j<=15;j++)slab(t.at(j*18,i*(Y-27),94),11,3,3,1,1,vellum);
  for(int j=-9;j<=9;j++)slab(t.at(i*(X-27),j*18,94),3,11,3,1,1,vellum);
  slab(t.at(124*i,Y+15,49),32,95,32,13,9,gold);
  slab(t.at(214*i,Y,69),82,52,58,11,8,gold);
  slab(t.at(214*i,Y+1,98),42,52,17,6,4,honey);
  slab(t.at(214*i,Y+6,111),36,41,11,4,3,gold);
  knurl(t.at(194*i,-Y,56).yaw(PI/2),18,141,gold,12);
 }
 slab(t.at(0,Y+55,48),281,40,43,19,12,gold);
 slab(t.at(0,Y+55,48),221,56,57,21,16,Mat(0x60321f,leather));
}
void pickup(Frame t,bool bare=false){
 ring(t,65,31,8,gold);ring(t.at(0,0,15),55,26,6,black);
 knurl(t.at(0,0,35),45,42,silver,36);
 cable(t,{V{0,-47,56},V{0,174,56},V{-58,246,56}},14,gold);
 ring(t.at(0,0,58),31,14,5,gold);screw(t.at(0,0,65),14,.75f);
 Frame needle=t.at(-58,246,60).spin(.68f);
 if(bare){
  slab(needle.at(0,-26),38,44,21,8,4,black);
  for(int j=-1;j<=1;j++)slab(needle.at(j*11,-9,13),6,24,6,2,1,gold);
  return;
 }
 slab(needle,50,96,41,12,7,ink);
 slab(needle.at(0,22,17),48,61,21,8,6,melon);
 slab(needle.at(0,9,29),31,8,3,1,1,vellum);
 slab(needle.at(44,6,14),42,12,15,4,3,gold);
}
void turntable(Frame t){
 luggage(t.at(0,-19),378,281);
 slab(t.at(0,-19,97),661,468,19,40,9,gold);
 slab(t.at(0,-19,108),644,452,13,37,6,Mat(0x6d2e1f,leather));
 Frame disc=t.at(-98,-12,119);
 knurl(disc,219,22,silver,132);
 ring(disc.at(0,0,14),211,9,3,Mat(0x10121c,recordGroove));
 for(int i:{94,144,189,205})ring(disc.at(0,0,19),i,2,1,ink,i-3);
 ring(disc.at(0,0,20),76,5,2,Mat(0xcd4d31));
 ring(disc.at(0,0,23),68,2,1,vellum,65);
 ring(disc.at(0,0,24),40,2,1,vellum,37);
 for(int i=-4;i<=4;i++)slab(disc.spin(i*.22f).at(0,-51,24),5,16-abs(i)*2,2,2,1,vellum);
 ring(disc.at(0,0,25),26,4,1,pine);
 ring(disc.at(0,0,33),12,18,4,chrome);
 for(int k=0;k<7;k++)slab(t.at(250,19+k*14,115),69,7,4,3,2,black);
 knurl(t.at(257,157,135),40,37,gold,36);
 ring(t.at(257,157,156),30,7,3,ink);
 slab(t.at(269,145,161).spin(.79f),6,21,4,2,2,ivory);
 pickup(t.at(186,-145,125).spin(.31f));
}
void cylinderUnit(Frame t){
 auto axle=t.yaw(PI/2);
 ring(axle,60,260,5,gold);
 for(int j:{-1,1}){
  ring(axle.at(0,0,j*131),64,9,2,honey);
  ring(axle.at(0,0,j*141),62,11,3,gold);
  ring(axle.at(0,0,j*164),20,48,3,silver);
  slab(t.at(183*j,0),22,172,88,11,6,gold);
  screw(t.at(183*j,0,45),10,.61f,silver);
 }
 for(int i=0;i<18;i++)for(int j=0;j<5;j++){
  float a=(j*3+(7*i+2*j)%5)*.20f-1.52f;
  ring(t.at(i*14-119,0).pitch(a).at(0,0,63),4,10,1,Mat(0x5e2d15,brass));
 }
}
void combUnit(Frame t){
 slab(t.at(0,22),290,79,26,13,6,gold);
 for(int i=0;i<18;i++){
  int h=169-i*3;
  slab(t.at(i*14-119,30-h/2,19),12,h,10,2,2,Mat(0xc9d1db,brass));
 }
 slab(t.at(0,36,29),273,46,19,8,5,Mat(0x6a3e24,brass));
 for(int i=-2;i<=2;i++)screw(t.at(i*54,36,39),13,.32f*i,gold);
}
void motorBarrel(Frame t){
 gear(t,82,25,honey,.12f);
 ring(t.at(0,0,20),77,33,6,Mat(0xc08b32,turned));
 ring(t.at(0,0,39),62,7,3,gold,56);
 for(int i=0;i<6;i++)ring(t.spin(i*tau/6).at(0,42,38),9,5,2,black);
 ring(t.at(0,0,42),25,12,3,honey);
 screw(t.at(0,0,50),16,.24f,silver);
}
void flywheel(Frame t){
 gear(t,62,19,gold,.47f);
 Frame q=t.spin(.62f);
 slab(q.at(0,0,23),22,156,21,8,4,honey);
 for(int i:{-1,1})slab(q.at(0,67*i,34),86,29,22,10,5,silver);
 ring(t.at(0,0,39),25,30,5,gold);
 screw(t.at(0,0,56),15,.3f,silver);
}
void key(Frame q){
 slab(q.at(0,-52),22,94,23,8,5,gold);
 for(int i:{-1,1})ring(q.at(i*35,0),41,23,6,gold,22);
 ring(q.at(0,0,5),17,21,4,honey);
}
void casework(Frame t,int X,int Y){
 slab(t.at(0,0,49),2*X,2*Y,118,59,19,walnutCase);
 slab(t.at(0,0,32),2*X+5,2*Y+5,15,59,6,gold);
 slab(t.at(0,0,105),2*X-29,2*Y-29,19,45,9,Mat(0x572417,walnut));
 slab(t.at(0,0,114),2*X-51,2*Y-51,12,41,5,gold);
 slab(t.at(0,0,120),2*X-65,2*Y-65,12,35,5,walnutCase);
 for(int k:{-1,1}){
  knurl(t.at(k*194,-Y,82).yaw(PI/2),21,119,gold,16);
  slab(t.at(k*194,-Y+22,126),122,46,17,8,4,gold);
  for(int j:{-1,1})screw(t.at(k*194+38*j,-Y+24,136),9,.52f,honey);
 }
}
void musicbox(Frame t){
 casework(t,368,288);
 slab(t.at(0,0,129),635,460,27,24,12,honey);
 slab(t.at(0,0,141),614,442,17,23,8,Mat(0x52291b,walnut));
 for(int s:{-1,1})for(int j:{-1,1})screw(t.at(291*s,j*207,150),11,.49f);
 cylinderUnit(t.at(-78,-110,197));
 combUnit(t.at(-78,78,184));
 motorBarrel(t.at(175,63,171));
 flywheel(t.at(166,-136,169));
 gear(t.at(234,-53,162),38,13,copper,.24f);
 key(t.at(-10,270,159));
}
void fold(Frame q){
 for(int k:{-1,1})ring(q.at(167*k,0).yaw(PI/2),36,95,8,melon);
 ring(q.yaw(PI/2),31,246,6,silver);
 for(int i:{-1,1})ring(q.at(107*i,0).yaw(PI/2),32,16,4,gold);
}
void dialKey(Frame q,int n){
 Mat bulb(0xffc570,lit);
 // Backlit seven-segment keycaps, engraved in model space.
 const int glyph[]={0x3f,6,0x5b,0x4f,0x66,0x6d,0x7d,7,0x7f,0x6f};
 if(n==10 || n==12){
  for(int i=0;i<3;i++)slab(q.spin(i*PI/3),4,22,3,2,1,bulb);
  if(n==12)ring(q,12,3,1,bulb,9);
  return;
 }
 int litBars=glyph[n==11?0:n];
 const int x[]={0,7,7,0,-7,-7,0},y[]={-10,-5,5,10,5,-5,0};
 for(int i=0;i<7;i++)if(litBars&(1<<i))
   slab(q.at(x[i],y[i]),x[i]?4:12,x[i]?9:4,3,2,1,bulb);
}
void aerial(Frame t){
 slab(t.at(-236,-173,48),54,319,58,26,20,ink);
 for(int i=0;i<5;i++)ring(t.at(-236,-117+i*9,48).pitch(PI/2),31,6,2,black);
 slab(t.at(-211,-50,46),93,70,66,16,11,melon);
}
void pager(Frame t){
 for(int i:{-1,1}){
  auto q=t.at(0,168*i);
  slab(q.at(0,0,42),431,341,86,83,30,melon);
  slab(q.at(0,0,82),394,311,45,70,21,Mat(0xc3cbd0,gloss));
  slab(q.at(0,0,99),369,286,31,61,14,melon);
 }
 aerial(t);
 fold(t.at(0,0,109));
 slab(t.at(0,-245,114),137,51,13,25,6,ink);
 for(int i=-3;i<=3;i++)slab(t.at(i*16,-245,122),7,31,5,3,2,silver);
 display(t.at(0,-113,118),270,115,Mat(0x9dcaaa));
 for(int i=-1;i<=1;i++)for(int j=0;j<4;j++){
  auto q=t.at(i*97,113+j*47,115);
  slab(q,83,41,9,20,4,black);
  slab(q.at(0,0,6),77,36,15,17,7,i&&j==0?i==1?red:lagoon:ink);
  dialKey(q.at(0,0,15),2+i+j*3);
 }
 for(int k=-2;k<=2;k++)ring(t.at(k*13,287,114),4,4,1,black);
}

void vias(Frame g,int n){
 for(int i=0;i<n;i++){
  float x=i*11;
  cable(g,{V{x,0,0},V{x,43,0},V{x+37,80,0},V{x+37,133,0}},2,traces);
  ring(g.at(x,0,3),5,6,2,gold);ring(g.at(x+37,133,3),5,6,2,gold);
 }
}
void chip(Frame t,int n){
 slab(t,n*12+4,60,23,7,3,black);
 for(int j=0;j<n;j++)for(int s:{-1,1})slab(t.at((2*j-n+1)*6,34*s),7,18,7,2,1,silver);
 ring(t.at(15-6*n,-17,12),5,3,1,dark);
 for(int i=0;i<3;i++)slab(t.at(6,12*i-12,12),i==2?30:46,3,2,1,1,dark);
}
void flex(Frame t,int w,int h,bool bare){
 if(!bare){
  slab(t,w,h,11,3,2,Mat(0xd76c22,gloss));
  for(int i=-w/2+8;i<=w/2-8;i+=9)slab(t.at(i,0,6),4,h,3,1,1,gold);
 }
 for(int j:{-1,1}){
  auto q=t.at(0,j*(h/2-7),9);
  slab(q,w+27,33,19,5,4,black);
  slab(q.at(0,0,12),w+7,19,9,4,4,ivory);
 }
}
void contacts(Frame q){
 slab(q,129,76,13,8,6,black);
 for(int i=-2;i<=2;i++){
  auto g=q.at(i*22,0,7);
  slab(g,17,60,17,5,4,gold);
  slab(g.at(0,0,12).pitch(.29f),16,41,7,4,2,honey);
 }
}
void speaker(Frame q,float r){
 q=q.scale(r/80);
 ring(q,80,32,5,silver);
 ring(q.at(0,0,16),71,17,6,black);
 for(int j=0;j<5;j++)ring(q.at(0,0,24),36+7*j,6,2,dark,33+7*j);
 ring(q.at(0,0,31),29,17,8,chrome);
}
void handCircuit(Frame t,bool bare){
 vias(t.at(-150,-144),11);
 vias(t.at(33,-173),11);
 vias(t.at(100,223,0).spin(PI),10);
 for(int j:{-1,1})vias(t.at(151*j,78).spin(j*PI/2),8);
 chip(t.at(-115,57,11),11);
 chip(t.at(131,-48,11),8);
 screw(t.at(-164,-89,3),10);
 flex(t.at(0,-56,20),102,147,bare);
 contacts(t.at(-74,201,11));
 speaker(t.at(122,98,21),75);
 for(float j:{0.f,1.f})cable(t,{V{-3,186+j*14,11},V{45,186+j*14,11},V{60+j*28,144+j*16,11},V{101,133,11}},5,j?black:red);
 auto q=t.at(0,-195,17);
 if(bare){
  slab(q,243,77,9,8,4,black);
  for(int i=-10;i<=10;i++)ring(q.at(10*i,-21,6),4,4,1,gold);
  return;
 }
 slab(q,258,98,32,13,6,ink);
 slab(q.at(0,-3,17),229,66,8,6,3,black);
 for(int i=-10;i<=10;i++)slab(q.at(i*10,2,23),6,48,6,2,1,gold);
 slab(q.at(0,-35,29),214,27,21,5,2,silver);
 for(int i:{-1,1})screw(q.at(i*116,0,18),10,.1f,silver);
}
void musicCircuit(Frame t,bool bare){
 cylinderUnit(t.at(-78,-110,53));
 combUnit(t.at(-77,78,39));
 if(bare){
  auto axle=t.at(165,71,8);
  ring(axle,78,12,4,black);
  ring(axle.at(0,0,8),31,8,3,honey,25);
  ring(axle.at(0,0,24),13,49,3,silver);
 }else motorBarrel(t.at(165,71,25));
 flywheel(t.at(166,-136,29));
 gear(t.at(234,-53,19),38,13,copper,.24f);
 key(t.at(-10,189,42));
}
void recordCircuit(Frame t,bool bare){
 vias(t.at(-240,109).spin(-PI/2),8);
 vias(t.at(81,-147).spin(.08f),7);
 vias(t.at(59,163).spin(PI),7);
 chip(t.at(17,-50,12),10);
 // The belt runs along the common outer tangents to the two pulleys.
 Frame pulley=t.at(-146,-36,28);
 if(bare){
  ring(pulley,91,18,5,ink);
  ring(pulley.at(0,0,13),47,12,4,silver,41);
  ring(pulley.at(0,0,24),11,48,3,gold);
  ring(t.at(0,49,28),39,15,4,honey);
  ring(t.at(0,49,36),13,26,4,silver);
 }else{
  knurl(pulley,103,24,silver,68);
  ring(pulley.at(0,0,14),87,12,5,ink);
  gear(pulley.at(0,0,25),68,16,gold,.16f);
  knurl(t.at(0,49,27),43,28,gold,24);
  screw(t.at(0,49,44),17,.2f,silver);
  for(float a:{-.66f,1.73f}){
   V d=radial(a);
   rod(t,V{-146,-36,42}+d*104,V{0,49,42}+d*44,6,black);
  }
  for(int i=0;i<2;i++)ring(t.at(i?0:-146,i?49:-36,42),i?49:109,10,3,black,i?40:100);
 }
 auto amp=t.at(-146,158,10);
 slab(amp,183,93,13,9,5,Mat(0x286167));
 chip(amp.at(24,0,18),9);
 for(int i:{-1,1}){
  ring(amp.at(-56,i*22,19),19,24,4,ink);ring(amp.at(-56,i*22,31),15,4,1,silver);
 }
 contacts(t.at(8,161,14));
 pickup(t.at(190,-117,34).spin(-.20f),bare);
}
void pagerCircuit(Frame t,bool bare){
 vias(t.at(123,-37).spin(PI),9);
 vias(t.at(108,167).spin(PI),7);
 vias(t.at(-99,58),7);
 chip(t.at(70,-113,9),9);
 speaker(t.at(0,-210,18),56);
 flex(t.at(0,0,36),117,103,bare);
 Frame aerial=t.at(-122,-115,38);
 if(bare){
  slab(aerial,47,153,9,12,4,black);
 }else{
  ring(aerial.pitch(PI/2),17,172,6,ink);
  for(int i=-6;i<=6;i++)ring(aerial.at(0,i*11).pitch(PI/2),23,8,3,copper);
 }
 for(int i:{-1,1})ring(aerial.at(0,i*78).pitch(PI/2),22,13,3,gold);
 for(int i=-1;i<=1;i++)for(int k=-1;k<=1;k++){
  auto q=t.at(i*68,108+k*32,19);
  slab(q,57,27,14,11,5,gold);
  slab(q.at(0,0,8),42,18,8,8,3,Mat(0x8d551f,brass));
 }
 auto battery=t.at(0,222,22);
 if(bare){
  slab(battery,214,94,15,12,5,black);
  for(int i=-2;i<=2;i++)slab(battery.at(i*17,-29,13),10,28,6,2,1,gold);
  return;
 }
 slab(battery,229,102,48,12,8,black);
 slab(battery.at(0,0,24),213,89,14,7,5,dark);
 for(int j:{-1,1}){
  slab(battery.at(j*75,0,32),27,6,3,2,1,vellum);
  if(j==1)slab(battery.at(j*75,0,32),6,27,3,2,1,vellum);
 }
 for(int i=-2;i<=2;i++)slab(battery.at(i*17,-41,31),12,18,7,2,1,gold);
}
void service(Frame t,int model,bool open,bool bare=false){
 const int X[]={196,301,294,155},Y[]={272,211,225,270};
 int u=X[model],v=Y[model];
 if(model==0){
  slab(t.at(0,0,78),516,672,124,100,41,ivory);
  slab(t.at(0,0,129),477,636,39,80,18,lagoon);
  if(!open){
   slab(t.at(0,175,149),338,198,18,34,7,pine);
   slab(t.at(0,175,157),325,185,13,28,6,ivory);
   for(int i=0;i<5;i++)slab(t.at(0,112+10*i,164),93,5,5,2,2,Mat(0xb8a588));
   slab(t.at(0,-136,147),307,124,17,18,8,black);
   slab(t.at(0,-164,157),282,65,15,11,6,ivory);
   for(int i=-5;i<=5;i++)slab(t.at(i*22,-35,149),10,66,9,5,4,pine);
  }
 }else if(model==1){
  luggage(t,378,281);
  slab(t.at(0,0,111),663,475,44,31,11,honey);
  slab(t.at(0,0,132),649,463,23,28,10,hide);
  if(!open){
   for(int j:{-1,1}){
    auto q=t.at(j*162,-44,145);
    ring(q,108,11,4,gold);ring(q.at(0,0,6),99,11,4,black);
    for(int i=-9;i<=9;i++)slab(q.at(0,i*10,14),2*sqrtf(9500-i*i*100),5,5,2,2,gold);
   }
   slab(t.at(0,140,149),231,61,18,12,7,honey);
   for(int j:{-1,1})screw(t.at(j*87,140,161),10,.26f);
  }
 }else if(model==2){
  casework(t,368,288);
  if(!open){
   for(int i:{-1,1})for(int j:{-1,1})
    ring(t.at(206*i,135*j,129),35,6,2,gold,30);
   ring(t.at(0,-33,130),102,14,6,gold);
   ring(t.at(0,-33,137),91,12,6,Mat(0x4a2114,walnut));
   for(int i=0;i<12;i++)slab(t.at(0,-33,144).spin(i*PI/6).at(0,-73),6,17,4,2,1,gold);
   gear(t.at(0,-33,160),48,12,gold);
   key(t.at(0,156,147));
  }
 }else{
  for(int i:{-1,1}){
   auto q=t.at(0,i*168);
   slab(q.at(0,0,82),431,341,110,83,30,melon);
   slab(q.at(0,0,132),395,309,35,65,12,Mat(0xc3cbd0,gloss));
   if(!open){
    slab(q.at(0,0,147),364,275,26,61,11,melon);
    if(i==1){
     slab(q.at(0,-3,162),247,202,18,34,7,ink);
     slab(q.at(0,-5,175),237,190,29,28,9,silver);
     for(int j=-3;j<=3;j++)slab(q.at(j*16,32,191),7,49,6,3,2,dark);
    }else{
     ring(q.at(0,0,162),92,18,8,silver);
     perforations(q.at(0,0,172),5,14,5,black);
    }
   }
  }
  aerial(t);
  fold(t.at(0,0,open?86:142));
 }
 if(open){
  auto q=t.at(0,0,152);
  slab(q,2*u+44,2*v+53,21,42,8,black);
  slab(q.at(0,0,12),2*u+26,2*v+35,14,34,5,model==2?Mat(0x6a3519,walnut):pcb);
  auto parts=q.at(0,0,21);
  if(model==0)handCircuit(parts,bare);
  if(model==1)recordCircuit(parts,bare);
  if(model==2)musicCircuit(parts,bare);
  if(model==3)pagerCircuit(parts,bare);
 }
 for(int i:{-1,1})for(int j:{-1,1}){
  Frame mount=t.at(i*u,j*v,open?177:155);
  ring(mount,32,33,6,gold);ring(mount.at(0,0,18),18,6,2,black);
 }
}
} // namespace bench
