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
