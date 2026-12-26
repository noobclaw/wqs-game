// Orthographic sphere tracing. Coordinates in output pixels, +z points towards the lens.
D bell(D v){return exp(-v*v);}
D g2(D x,D y){return exp(-x*x-y*y);}
V stage(D x,D y){
 D u=x/1024,v=y/1024;
 V a=mix(ink,slate,v)+rgb(0x204049)*g2((u-.29)/.53,(v-.3)/.55)+rgb(0x173139)*g2((u-.8)/.28,(v-.73)/.35);
 return a*(1-.45*sq(u-.5)-.42*sq(v-.45))+light(4*(rand2(x,y)-.5)+3*(noise(x*.05,y*.05)-.5));
}
V sand(V c,D x,D y,D f=1){
 x=x/f;y=y/f;
 D m=noise(x*.42,y*.42),n=rand2(floor(x),floor(y)),q=rand2(floor(x*1.3),floor(y*1.3),86);
 D t=(m-.5)*.28+(n-.5)*.24+(q-.5)*.16;
 return c*(1+t)+light((m>.85&&n>.78?70:0)+(q>.988?38:0));
}
struct Box{
 V o,b,col;D r,az,ay,ax;
 V local(V p)const{return (p-o).rot(-az).tilt(-ax).yaw(-ay);}
 D sdf(V p)const{
 V q=local(p);
 D x=abs(q.x)-b.x+r,y=abs(q.y)-b.y+r,z=abs(q.z)-b.z+r;
 return sqrt(sq(max(0.,x))+sq(max(0.,y))+sq(max(0.,z)))+min(0.,max(x,max(y,z)))-r;}
};
struct Scene{
 vector<Box> boxes;
 void cube(V p,D s,V c,D az=0,D ay=.59,D ax=.51){boxes.push_back({p,{s*.49,s*.49,s*.49},c,s*.102,az,ay,ax});}
 D dist(V p,int& k)const{D a=1e5;int i=0;for(auto&b:boxes){D d=b.sdf(p);if(d<a){a=d;k=i;}i++;}return a;}
 D dist(V p)const{int i;return dist(p,i);}
 V trace(D x,D y,V bg,D erosion=1e4)const{
 V p{x,y,510};int k=0;
 for(int i=0;i<100;i++){
 D d=dist(p,k);
 if(d<.055){
 auto& b=boxes[k];D h=b.b.x;
 V u{.25,0,0},v{0,.25,0},w{0,0,.25};
 V n=V{b.sdf(p+u)-b.sdf(p-u),b.sdf(p+v)-b.sdf(p-v),b.sdf(p+w)-b.sdf(p-w)}.unit();
 D ao=1,shadow=1;
 V key=V{-.56,-.79,.46}.unit(),rim=V{.63,-.55,-.48}.unit();
 for(D t:{.035,.11,.32,.74,1.38}){
 D d=t*h;
 ao-=.145*sat(1-dist(p+n*d)/d);
 shadow=min(shadow,sat(dist(p+n*(d*.22)+key*d)/(d*.61)));}
 V base=b.col;
 if(y>erosion-60)base=mix(base,rgb(0xf6ac48),ss(erosion-60,erosion,y)*.83);
 D speck=rand2(x,y),m=noise(x*.43,y*.43),fl=noise(x*.086,y*.086);
 D rough=(speck-.5)*.074+(m-.5)*.082+(fl-.5)*.03;
 if(m<.17&&speck<.26)rough-=.2;
 if(m>.87&&speck>.7)rough+=.17;
 V normal=(n+V{m-.5,speck-.5,0}*.045).unit();
 D shine=sat(normal.dot((key+V{0,0,1}).unit()));
 D edge=sat(normal.dot((rim+V{0,0,1}).unit()));
 D fr=pow(1-sat(n.z),3.);
 V c=base*(.47+.15*n.z-.06*n.y+.48*sat(n.dot(key))*shadow+rough)+sun*(.11*sat(n.y))+
 white*(shadow*(.32*pow(shine,34.)+.22*pow(shine,126.))+.023*pow(shine,5.))+
 rgb(0xa2deef)*(.49*pow(edge,12.)+.32*fr+.16*sat(n.dot(rim)));
 return c*ao*ao;}
 p.z-=d;if(p.z< -490)break;
 }return bg;}
};
void ball(Canvas& a,D x,D y,D r,V c,D gloss=.55,D alpha=1){
 for(int j=max(0,int(y-r-1));j<min(a.h,int(y+r+1.5));j++)for(int i=max(0,int(x-r-1));i<min(a.w,int(x+r+1.5));i++){
 D u=(i+.5-x)/r,v=(j+.5-y)/r,s=u*u+v*v;if(s>sq(1+.5/r))continue;
 D z=sqrt(max(0.,1-s)),l=sat(-.52*u-.75*v+.42*z);
 V b=c*(.51+.24*z+.52*l)+white*(gloss*(.87*g2((u+.32)/.24,(v+.41)/.22)+.26*pow(1-z,2.)+.19*g2((u-.4)/.54,(v-.58)/.24)));
 a.over(i,j,b,alpha*sat((1-sqrt(s))*r+.5));}}
void glow(Canvas&a,D x,D y,D r,V c,D strength,bool star=false){
 for(int j=max(0,int(y-r));j<min(a.h,int(y+r+1));j++)for(int i=max(0,int(x-r));i<min(a.w,int(x+r+1));i++){
 D u=(i-x)/r,v=(j-y)/r;
 D l=g2(u*2.6,v*2.6);
 if(star)l+=g2(u*1.9,v*38)+g2(u*38,v*1.9);
 a.put(i,j,a.get(i,j)+c*(l*strength));}}
D dune(D x){return 941-190*bell((x-540)/255)-35*bell((x-232)/186)-18*sin(x*.007);}
void cubeIcon(Canvas&a){
 Scene s;D size=249,ay=.60,ax=.49;
 for(int j=-1;j<=1;j++)s.cube(V{509,333,0}+V{size*j,0,0}.yaw(ay).tilt(ax),size,j==1?jade:clay,0,ay,ax);
 s.cube(V{509,333,0}+V{0,size,0}.tilt(ax),size,jade,0,ay,ax);
 a.fill([&](D x,D y){
 V c=stage(x,y)+rgb(0x6e4211)*g2((x-510)/204,(y-682)/172);
 D d=dune(x)+(noise(x*.25,y*.25)-.5)*4;
 if(y>d){
 D t=y-d,q=x-510-.29*t;
 D shade=.94+.09*bell((q+160)/180)-.31*ss(-15,85,q)+.11*bell((q+20)/46)+.075*sin(t*.024+.8);
 V pigment=mix(rgb(0xf8ba50),cream,ss(60,99,t+36*sin(x*.008+1)+.12*q));
 c=sand(pigment*shade+sun*(.23*exp(-t/16)),x,y,1.28);}
 D e=617+35*sin(x*.033)+64*(noise(x*.031,y*.031)-.5)+50*(rand2(x,y)-.5);
 if(y>e)return c;
 return (s.trace(x-.22,y-.28,c,e)+s.trace(x+.22,y+.28,c,e))*.5;});
 for(int i=0;i<24500;i++){
 D t=R(),x=507+G()*(82-46*t+64*pow(t,6.))+22*sin(t*4),y=548+t*247+G()*21;
 if(y>dune(x)+24||y<559+40*sin(x*.034)+G()*12)continue;
 V c=R()<.22*(1-t)?jade:mix(rgb(0xce7027),rgb(0xffda76),R());
 if(x>547)c=c*.8;
 ball(a,x,y,.6+R()*2.65,c,.55);}
 for(int i=0;i<1320;i++){
 D x=524+G()*154,y=628+G()*110;
 if(y<478||y>dune(x)+3||abs(x-512)>402)continue;
 D r=.6+pow(R(),4.)*6;
 ball(a,x,y,r,R()<.19?jade:mix(clay,sun,R()),.7);
 if(i%72==0)glow(a,x,y,14+R()*31,sun,.46,true);}
}
// Faceted glass. Project the planes of a cut, twelve-sided double funnel,
// shade front and back interfaces, then sample sand at the refracted coordinate.
D radiusAt(D t){return 49+314*smooth((t+48)/351)-39*ss(278,390,t)-18*ss(376,402,t);}
V brass(D u,D v,D x,D y){
 D brush=noise(x*.024,y*1.22)-.5;
 D a=.55+.35*cos(4*u+.7)+.12*cos(12*u)+.14*brush+.07*(rand2(x,y)-.5);
 a+=.69*bell((u+.52)/.14)+.45*bell((u-.86)/.08)-.46*bell((u-.43)/.18);
 a+=.39*bell((v+.82)*11)-.41*ss(.67,.99,v)-.19*bell((v+.57)*21);
 return mix(rgb(0x482411),rgb(0xe7ad57),a)+rgb(0x493c31)*(sat((a-.87)*2)*1.6)+white*(.31*bell((v+.83)*38));}
V glass(D x,D y){
 D X=x-512,Y=y-511,t=abs(Y),k=abs(X),r=radiusAt(t);
 V bg=stage(x,y)* (1-.8*g2(X/354,(y-923)/45))+rgb(0x62432a)*g2(X/289,(y-939)/40);
 D u=X/r,q=abs(u);
 V c=bg;
 if(q<1&&t<402){
 D z=sqrt(max(0.,1-q*q)),a=asin(u),step=M_PI/7,facet=round(a/step)*step,df=abs((a-facet)/step);
 D slope=(radiusAt(t+.5)-radiusAt(t-.5))*(Y>0?1:-1);
 D normal=sin(facet),rim=1-ss(.0,.145,1-q);
 D offset=(a-facet)*r*.17;
 D m=X*.966-offset,n=Y+11*slope*z-8*sin(a*2+.8);
 D edge=r-k,inner=22+13*abs(slope);
 D trans=ss(inner-2,inner+2,edge);
 c=bg*.58+rgb(0x29424a)*(.51+.42*cos(facet*6+.4)+.34*cos(t*.038));
 c=c+rgb(0x8cbdc8)*(.32*bell((edge-11)*.17)+.24*bell((edge-inner+5)*.22));
 D grain=(noise(x*.37,y*.37)-.5)*4;
 D h=-313+23*sin(m*.009+.62)+.0003*m*m+grain;
 D floorLine=218-99*bell(m/153)+26*sin(m*.008)+grain;
 D d=n<0?n-h:n-floorLine;
 if(d>0||(n>0&&abs(m)<13+3*sin(n*.09)+grain)){
 D b1=-222+38*sin(m*.009+.77),b2=-148+38*sin(m*.009+1.6),b3=-99+13*cos(m*.017);
 V base=n<b1+grain?clay:n<b2+grain?gold:n<b3+grain?jade:blue;
 if(n>0)base=n<252+44*sin(m*.009+.75)+grain?gold:n<290+47*sin(m*.009+.23)+grain?clay:n<326+26*sin(m*.011-.9)+grain?jade:blue;
 D band=min({abs(n-b1),abs(n-b2),abs(n-b3)});
 D sh=.96-.19*u-.28*pow(q,3.)+.09*cos(a*3)-.23*exp(-abs(n)*.025)+.08*bell((d-6)/14)-.12*exp(-band/11);
 if(d<0)base=mix(sun,gold,rand2(x,y));
 V b=sand(base*sh,x+offset,y,1.18);
 if(d>0)b=b+sun*(.35*exp(-d/9));
 c=mix(c,b,trans);}
 D w=ss(0.,.05,df-.45);
 D reflected=.29*bell((normal+.79)*6)+.07*(1+cos(facet*8+1))+.22*rim;
 reflected*=.68+.32*cos(t*.019+1.6);
 c=mix(c,rgb(0xddfaff),reflected);
 c=c+rgb(0xcaecff)*(.52*bell((edge-3)*.51)+.34*bell((edge-inner+1)*.86)+.18*w+
 .61*bell((u+.79)*36)*bell((t-275)/148)+.35*bell((u-.86)*61)+.36*bell((u+.43)*92)*bell((t-257)/97));
 if(t>376)c=mix(c,rgb(0xb3d3d6),.28+.18*cos(facet*7));
 c=c+white*(.56*bell((t-394)/2.6)+.29*bell((t-382)/1.75));}
 // polished polygonal end faces
 D end=(t-392)/34,ux=X/310;
 D cap=max({abs(ux),abs(end),.84*abs(ux)+.49*abs(end),.46*abs(ux)+.84*abs(end)});
 if(cap<1){
 V b=rgb(0x38515d)+rgb(0x61878a)*(.55+.32*cos(ux*10)+.22*end);
 c=mix(c,b,.78)+white*(.59*bell((cap-.96)*42)+.38*bell((cap-.79)*53)+.24*bell((ux+.56)*17));}
 for(int i=-1;i<=1;i++){
 D width=i?111:120,height=i?9:30,dx=X/width,dy=(Y-39*i-7*(1-sq(dx)))/height;
 if(abs(dx)<1&&abs(dy)<1&&sq(max(0.,abs(dx)-.92)/.08)+sq(max(0.,abs(dy)-.72)/.28)<1)
 c=brass(dx,dy,x,y)*(i?.91:1);}
 return c;
}
void prismIcon(Canvas&a){
 a.fill([](D x,D y){return (glass(x-.22,y-.27)+glass(x+.22,y+.27))*.5;});
 for(int i=0;i<500;i++){D t=R();ball(a,512+G()*(5+t*15),566+93*t,.6+R()*1.62,mix(sun,gold,R()));}
 for(V p:{V{245,221},V{798,771},V{450,491},V{594,547},V{218,885}})glow(a,p.x,p.y,44,white,.53,true);
}
void waveIcon(Canvas&a){
 Scene s;
 auto tile=[&](D x,D y,D size,D angle,V c,D z=0){
 s.boxes.push_back({{x,y,z},{size*.509,size*.509,size*.41},c,size*.144,angle,.33,-.43});};
 tile(175,703,171,-.12,blue);
 tile(345,660,174,-.35,blue);
 tile(481,550,171,-.77,blue);
 tile(555,400,159,-1.08,jade);
 tile(672,316,125,-.07,jade);
 tile(785,364,99,.69,jade);
 tile(816,453,74,1.38,cream);
 tile(801,519,48,2.1,gold);
 tile(145,531,127,-.17,jade,-100);
 tile(281,465,159,-.62,jade,-100);
 tile(391,322,171,-.91,jade,-80);
 tile(531,202,159,-.39,cream*.88,-94);
 tile(690,174,122,.04,cream*.88,-102);
 tile(812,218,97,.62,clay,-118);
 tile(885,301,70,1.0,gold,-100);
 tile(916,379,46,1.32,gold,-100);
 tile(325,830,123,-.24,blue,95);
 tile(471,781,153,-.45,blue,111);
 tile(603,671,147,-.93,blue,116);
 tile(642,528,111,-1.23,jade,91);
 tile(699,445,71,-.47,cream,80);
 tile(746,450,46,.66,gold,70);
 tile(603,854,107,-.3,jade,164);
 tile(721,802,113,-.37,jade,149);
 tile(834,762,88,-.26,cream,129);
 
 a.fill([&](D x,D y){
 V bg=stage(x,y)*(1-.68*g2((x-470)/360,(y-922)/41));
 return (s.trace(x-.23,y-.19,bg)+s.trace(x+.23,y+.19,bg))*.5;});
 auto spray=[&](V start,V vel,V accel,int count,D rad){
 for(int i=0;i<count;i++){
 D t=R(),scale=1-t*.72;
 V p=start+vel*t+accel*(t*t)+V{G(),G(),0}*(9+t*16);
 if(p.x>975||p.y>960||p.y<52)continue;
 D r=.62+pow(R(),5)*rad*.85*scale;
 ball(a,p.x,p.y,r,R()<.15?cream:R()<.12?clay:mix(gold,sun,R()),.91);
 if(i%129==0)glow(a,p.x,p.y,32,sun,.56,true);}};
 spray({916,382},{26,180},{-135,5},680,14);
 spray({801,520},{-48,70},{-16,-125},565,13);
 spray({875,750},{129,-105},{-64,33},400,12);
 spray({823,223},{-204,-243},{-239,166},440,10);
 for(V p:{V{761,583,15},V{862,504,19},V{748,93,15},V{840,162,22},V{927,244,12},V{909,628,19}})ball(a,p.x,p.y,p.z,gold,.92);
}
