// What lights each room, written with the helpers in light-shaders.ts. Positions are
// stage px, measured from the room's painting. Each snippet sets:
//   amb     the dim light that is everywhere in the room
//   around  the light on the bare paper round the painting
//   E       light falling on things: add to it
//   A       light seen in the air, or a lamp's own glow: add to it

export interface RoomLights {
  glsl: string;
  /** Still daytime: the labels and the edges of the screen stay light. */
  day?: boolean;
  /** A painted lamp that swings: its x, the y of the top and bottom of what moves, and how far it goes. */
  swing?: [number, number, number, number];
}

/** Closed for the night, but a few small warm things are still going. The window light is in room3d.ts. */
const trattoria = `
void room(inout vec3 E,inout vec3 A,inout vec3 amb,inout vec3 around){
  amb=around=vec3(.084,.105,.231);
  // The lit candles, each with its own flicker
  vec3 fire=vec3(1.,.55,.2);
  vec3 candles[3]=vec3[3](vec3(482,502,166),vec3(133,867,166),vec3(1170,859,166));
  for(int i=0;i<3;i++){
    float f=flameLight(float(i)+1.); vec3 L=candles[i]; vec2 c=vec2(L.x,L.y-L.z-6.);
    E+=lamp(L,400.,fire*1.7*f)*sh(P,L); A+=fire*(.55*flame(float(i)+1.)*halo(c,34.)+.09*f*halo(c,130.)); }
  // Embers in the oven, swelling and fading
  float em=.55+.45*sin(uTime*.9)+.25*noise(vec2(uTime*2.,3.)); vec3 O=vec3(15,632,150);
  E+=lamp(O,470.,vec3(1.,.3,.09)*1.35*em)*sh(P,O)*step(390.,P.y);
  float mouth=rect(S,vec2(4,470),vec2(38,30),14.);
  A+=vec3(1.,.25,.05)*em*(mouth*(.35+.5*noise(S*.09+vec2(0,uTime*.5)))+.1*halo(vec2(4,468),120.));
  // The mall's pink neon through the way out
  float ne=(.9+.1*sin(uTime*2.2))*uNeon; vec3 pink=vec3(1.,.3,.55); vec2 way=vec2(1348,445);
  vec2 q=throughSlant(P,1274.,560.,.36,vec2(1.35,.55)); float d=band(q.x,1290.,1412.,10.)*band(q.y,-20.,245.,14.);
  E+=pink*ne*(d*.62*exp(-max(0.,1400.-P.x)/260.)*sh(P,P+vec3(1.35,-1.,.55)*200.)+rect(S,way,vec2(52,140),16.)*1.6)
    +lamp(vec3(1395,575,130),420.,pink*.5*ne);
  A+=pink*ne*(.07*halo(vec2(1350,440),170.)+rect(S,way,vec2(50,135),20.)*.12);
}`;

/** After hours the shops do the lighting, and the fountain and the painting are the show. */
const mall = `
// The open shops: La Dolce Notte, Dead Cute, DeKittyLon, BRUSH, JUCE and Koalatronics.
// Each one's x from and to, how tall its opening is, and 1 if it has a glass front with bars.
const vec4 SHOPS[6]=vec4[6](vec4(-1351,-1050,236,1),vec4(-1018,-717,236,0),vec4(-684,-382,236,1),vec4(-16,498,228,1),vec4(830,1348,228,0),vec4(1660,1960,236,0));
// Its light, as strong as the light inside: DeKittyLon's floodlights are the brightest and the restaurant is the dimmest.
// If a room's own lights change, change its light here too.
const vec3 SHOP_LIGHT[6]=vec3[6](vec3(.65,.36,.13),vec3(1.08,.36,.85),vec3(.88,.99,1.02),vec3(.66,.48,.2),vec3(1.35,.51,.32),vec3(.3,.95,.9));
// Which wall each is on: 0 left, 1 back, 2 right. The right wall mirrors the left one.
const int SHOP_WALL[6]=int[6](0,0,0,1,1,2);
// How much of it is on: before the theft only Dead Cute is really going, and at night only JUCE.
const float SHOP_ON[18]=float[18](.5,1.2,.06,.06,.06,.06, 1.,1.,1.,1.,.7,1., .08,.08,.05,.05,1.2,.06);
float shopOn(int i){ return SHOP_ON[i+6*int(uPhase+.5)]; }
float shopFoot(float x,int w){ return w==1?656.:1002.-((w==2?1280.-x:x)+1382.)*.3353; }
/** Straight out from a wall to p: the x it starts from, and how far it is. */
vec2 shopWall(vec3 p,int w){
  if(w==1)return vec2(p.x,p.y-656.);
  float x=w==2?1280.-p.x:p.x,t=(p.y-shopFoot(x,0))*.5; x-=t*2.99;
  return vec2(w==2?1280.-x:x,t*1.41); }
void room(inout vec3 E,inout vec3 A,inout vec3 amb,inout vec3 around){
  amb=vec3(.1,.115,.215);
  // Every open shop lights its own window and sign, and spills out over the floor
  vec2 from[3]=vec2[3](shopWall(P,0),shopWall(P,1),shopWall(P,2));
  int near_=S.x<-350.?0:S.x>1630.?2:1; bool wall=!isSprite&&P.z>2.&&abs(from[near_].y)<8.;
  for(int i=0;i<6;i++){
    vec4 shop=SHOPS[i]; int w=SHOP_WALL[i]; float mid=(shop.x+shop.y)*.5,x=from[w].x,far=from[w].y,sign=w==1?70.:102.; vec3 c=SHOP_LIGHT[i]*shopOn(i);
    if(wall){ if(w==near_)E+=c*(band(S.x,shop.x,shop.y,2.)*band(P.z,2.,shop.z,2.)+1.1*exp(-pow((S.x-mid)/sign,2.)-pow((P.z-270.)/24.,2.))); continue; }
    if(far<1.||far>900.)continue;
    float soft=8.+far*.18,f=band(x,shop.x-far*.25,shop.y+far*.25,soft)*exp(-far/190.); if(f<.004)continue;
    float pane=(shop.y-shop.x)*.25,bl=3.+far*.06;
    if(shop.w>0.)f*=1.-.65*(band(x,mid-pane-3.,mid-pane+3.,bl)+band(x,mid-3.,mid+3.,bl)+band(x,mid+pane-3.,mid+pane+3.,bl));
    float lx=mix(x,mid,.5); E+=c*1.2*f*sh(P,vec3(lx,shopFoot(lx,w)-6.,170.)); }
  // A faint haze in front of each. Toward the player the way from a wall grows evenly, so only the lit stretch is gone through.
  float haze=jit();
  for(int i=0;i<6;i++){
    int w=SHOP_WALL[i]; vec4 shop=SHOPS[i]; vec2 o=from[w],d=w==1?vec2(0,1):vec2(w==0?-1.495:1.495,.705);
    float q0=max(0.,-o.y/d.y),q1=min(260.,235.-P.z),x0=o.x+d.x*q0,x1=o.x+d.x*q1;
    if(q1<=q0||o.y+d.y*q0>400.||max(x0,x1)<shop.x-30.||min(x0,x1)>shop.y+30.)continue;
    float a=0.; for(int k=0;k<5;k++){ float q=mix(q0,q1,(float(k)+haze)/5.); vec2 at=o+d*q; a+=band(P.z+q,-5.,215.-at.y*.62,20.)*exp(-at.y/150.)*band(at.x,shop.x,shop.y,30.); }
    A+=SHOP_LIGHT[i]*shopOn(i)*a/5.*(q1-q0)/260.*.05; }
  // The fountain, lit from under the water
  vec2 mid=vec2(640,1040),size=vec2(606,212); vec3 teal=vec3(.12,.85,.9);
  float water=isSprite?0.:(1.-smoothstep(.9,1.,length((S-mid)/size)))*smoothstep(.12,.25,raw.b-raw.r);
  E+=teal*water*(.9+2.3*caustic(S*vec2(.0042,.0105),uTime*.45+3.));
  float near=exp(-pow(max(0.,length((P.xy-mid)/size)-.75),2.)*3.2);
  if(water<.5&&near>.01) E+=teal*near*(.13+1.05*caustic(vec2(P.x*.0034+P.z*.002,P.y*.007-P.z*.0035),uTime*.38))*(isFloor?.6:1.);
  A+=teal*.05*halo(vec2(640,1010),520.);
  // One dusty beam on the painting's case: off until everyone is called to the fountain
  float beam=uPhase<.5?.1:uPhase<1.5?1.:.45;
  vec3 L=vec3(900,1290,900),to=vec3(645,1050,60),white=vec3(1.,.93,.78);
  float k=cone(P,L,to,.028); if(k>0.)E+=white*.85*beam*k*(isFloor?1.:.8+.5*N.x)*sh(P,L);
  if(abs(S.x-690.)<330.){ float a=0.; AIR(14,560., a+=cone(p,L,to,.03)*dust(p)*(p.z<800.?1.:0.); ) A+=white*beam*a/14.*.13; }
  // The beam misses the people round the fountain, so after the theft each of them has a soft glow of their own
  if(uPhase>.5&&uPhase<1.5){
    vec3 cosy=vec3(1.,.86,.66);
    if(isPerson)E+=cosy*(.5+.5*pow(1.-people(S.x,S.y,2.6),1.5));
    else {
      A+=cosy*.12*mix(people(S.x,S.y,5.),people(S.x,S.y,6.),.45);
      if(isFloor){ float f=0.; for(int i=0;i<4;i++)f+=people(S.x,S.y-14.-float(i)*16.,4.6); E+=cosy*.24*f; } } }
}`;

/** Gerald's little island of light in a big dark lobby. */
const mallEntrance = `
void room(inout vec3 E,inout vec3 A,inout vec3 amb,inout vec3 around){
  amb=vec3(.13,.14,.26);
  // The corner floor lamp. Its shade keeps the light off the wall straight beside it.
  vec3 warm=vec3(1.,.72,.36),L=vec3(556,388,172); float f=.96+.04*sin(uTime*1.7);
  float open=isFloor||isSprite?1.:.35+.65*smoothstep(.15,.6,abs(P.z-172.)/(1.+length(vec2(P.x-556.,(P.y-388.)*DEEP))));
  E+=lamp(L,760.,warm*2.6*f)*sh(P,L)*open+warm*1.1*f*rect(S,vec2(555,212),vec2(27,27),5.);
  A+=warm*f*(.2*halo(vec2(555,214),60.)+.06*halo(vec2(555,240),190.));
  // Gerald's screen, changing as he types
  float s=.82+.18*step(.5,noise(vec2(uTime*1.1,8.)))+.06*sin(uTime*5.); vec3 blue=vec3(.35,.75,1.);
  E+=lamp(vec3(958,568,112),330.,blue*2.*s); A+=blue*s*(.28*halo(vec2(948,450),38.)+.05*halo(vec2(962,444),120.));
  // The doorway to the mall
  float ne=(.92+.08*sin(uTime*2.2))*uNeon; vec3 pink=vec3(1.,.36,.6);
  #define DOOR(p) vec2 q=throughSlant(p,317.,447.,-.34,vec2(-.75,.62)); float d=band(q.x,324.,404.,6.+max(0.,p.y-430.)*.05)*band(q.y,-20.,196.,10.);
  { DOOR(P) if(d>0.)E+=pink*1.7*ne*d*exp(-max(0.,P.y-440.)/210.)*sh(P,P+vec3(-.75,-1.,.62)*max(1.,P.y-430.)); }
  if(!isSprite)E+=pink*1.5*ne*band(S.x,318.,398.,4.)*band(S.y,232.,425.,8.)*step(P.y,470.);
  float a=0.; AIR(10,220., DOOR(p) a+=d*dust(p); ) A+=pink*ne*(a/10.*.16+.06*halo(vec2(360,330),130.));
  // The door panel's slow red light: still locked
  float r=.25+.75*pow(.5+.5*sin(uTime*1.9),3.); vec3 R=vec3(1328,576,140);
  E+=lamp(R,300.,vec3(1.,.09,.07)*1.8*r); A+=vec3(1.,.1,.12)*r*(.6*halo(vec2(1330,430),12.)+.12*halo(vec2(1330,434),60.));
}`;

/** Dark in the middle, with the mall's light at one end and the grand doors' lamps at the other. */
const hallway = `
void room(inout vec3 E,inout vec3 A,inout vec3 amb,inout vec3 around){
  amb=vec3(.075,.085,.16);
  // The open door to the mall
  vec3 gold=vec3(1.,.7,.32);
  #define DOOR(p) vec2 q=throughSlant(p,173.,572.,-.33,vec2(-1.7,.42)); float d=band(q.x,180.,318.,5.+max(0.,p.x-250.)*.03)*band(q.y,-20.,232.,12.);
  { DOOR(P) if(d>0.)E+=gold*1.6*d*exp(-max(0.,P.x-300.)/330.)*sh(P,P+vec3(-1.7,-1.,.42)*max(1.,P.y-500.)); }
  if(!isSprite)E+=gold*1.05*band(S.x,178.,318.,3.)*band(S.y,300.+(318.-S.x)*.2,566.-(S.x-178.)*.33,4.);
  float a=0.; AIR(10,180., DOOR(p) a+=d*dust(p)*exp(-max(0.,p.x-300.)/260.); ) A+=gold*a/10.*.12;
  // The two wall lamps
  vec3 warm=vec3(1.,.66,.3);
  for(int i=0;i<2;i++){
    vec2 c=i==0?vec2(1281,281):vec2(1566,364); vec3 L=i==0?vec3(1277,518,232):vec3(1552,610,240); float f=flameLight(float(i)+4.);
    E+=lamp(L,430.,warm*2.1*f)*shTabby(P,L); if(!isSprite)E+=vec3(1.,.75,.4)*flame(float(i)+4.)*(1.-smoothstep(14.,24.,length(S-c)));
    A+=warm*(.25*flame(float(i)+4.)*halo(c,34.)+.05*f*halo(c,130.)); }
  // The portrait's eyes, when Tabby is near
  float n=1.-smoothstep(110.,330.,abs(uTabby.x-1113.)); vec2 look=vec2(clamp((uTabby.x-1113.)/300.,-1.,1.)*2.,0.);
  if(!isSprite)A+=vec3(1.,.75,.2)*n*(.9*halo(vec2(1104,241)+look,6.)+.9*halo(vec2(1128,241)+look,6.)+.12*halo(vec2(1116,241),36.));
}`;

const brush = `
void room(inout vec3 E,inout vec3 A,inout vec3 amb,inout vec3 around){
  amb=vec3(.15,.13,.2);
  // Night through the glass doors, with a pink edge
  #define DOOR(p) vec2 q=throughSlant(p,80.,480.,-.66,vec2(-1.5,.95)); float bl=3.+max(0.,p.x-200.)*.02; \\
    float d=band(q.x,84.,266.,bl)*band(q.y,6.,330.,8.)*(1.-.8*band(q.x,132.,139.,bl))*(1.-.8*band(q.x,204.,211.,bl))*(1.-.8*band(q.y,222.,230.,bl));
  vec3 sky=vec3(.42,.58,1.);
  { DOOR(P) if(d>0.)E+=mix(sky,vec3(1.,.35,.65),smoothstep(180.,280.,q.x))*1.25*d*exp(-max(0.,P.x-250.)/520.)*sh(P,P+vec3(-1.5,-1.,.95)*max(1.,P.y-430.)); }
  float a=0.; AIR(12,260., DOOR(p) a+=d*dust(p); ) A+=sky*a/12.*.14;
  if(!isSprite&&!isFloor)E+=sky*.55*band(S.x,86.,268.,4.);
  // Alvin's old computer
  float g=.85+.15*noise(vec2(uTime*2.4,1.)); vec3 green=vec3(.35,1.,.55);
  E+=lamp(vec3(858,470,150),360.,green*.8*g); A+=green*g*(.2*halo(vec2(866,318),34.)+.035*halo(vec2(862,320),130.));
}`;

/** Nothing here is ever fully switched off. */
const techcrazee = `
void room(inout vec3 E,inout vec3 A,inout vec3 amb,inout vec3 around){
  amb=vec3(.115,.135,.25);
  // The painted circuits, with pulses running out from Tabby
  vec3 mint=vec3(.2,1.,.72); float away=length((S-uTabby.xy)*vec2(1.,DEEP)),pulse=pow(.5+.5*cos(away*.016-uTime*2.6),6.);
  float line=isFloor?smoothstep(.03,.1,raw.g-raw.r)*smoothstep(.0,.05,raw.g-raw.b+.03):0.;
  E+=mint*(line*(.55+3.2*pulse*exp(-away/650.)+.8*exp(-away/160.))+(isFloor?.05:.13*exp(-P.z/70.)*(.6+.8*pulse)));
  A+=mint*line*(.05+.3*pulse*exp(-away/500.));
  // The two old TVs that are still on: one full of static, one with a rolling picture
  float s1=.55+.45*noise(vec2(uTime*3.,1.)),s2=.5+.5*noise(vec2(uTime*2.3,9.)); vec3 c1=vec3(.62,.8,1.),c2=vec3(.45,1.,.75);
  E+=(lamp(vec3(872,424,130),440.,c1*1.5*s1)+lamp(vec3(948,448,130),420.,c2*1.5*s2))*mix(1.,sh(P,vec3(905,428,130)),.8);
  float t1=isSprite?0.:rect(S,vec2(874,294),vec2(19,15),4.),t2=isSprite?0.:rect(S,vec2(945,325),vec2(20,15),4.);
  A+=c1*t1*(.35+.4*hash(floor(S/2.5)+floor(uTime*12.)))*s1+c2*t2*(.25+.3*step(.5,fract(S.y*.1-uTime*.4)))*s2
    +c1*.1*s1*halo(vec2(874,294),62.)+c2*.08*s2*halo(vec2(945,325),62.);
  // The lightning bolt sign, with the odd dip
  float bz=1.-.45*step(.86,noise(vec2(uTime*1.6,4.))); vec3 yellow=vec3(1.,.76,.2);
  float bolt=isSprite?0.:rect(S,vec2(522,260),vec2(45,78),8.)*smoothstep(.15,.4,raw.r-raw.b);
  E+=yellow*bolt*1.3*bz+lamp(vec3(522,420,150),400.,yellow*1.6*bz)*sh(P,vec3(522,408,150)); A+=yellow*bz*(bolt*.25+.12*halo(vec2(522,260),95.));
}`;

/** Still cheerful at midnight, because nobody told the robot to close. */
const juce = `
void room(inout vec3 E,inout vec3 A,inout vec3 amb,inout vec3 around){
  amb=vec3(.185,.15,.235);
  // The orange floor, lit from underneath, slice after slice
  vec3 orange=vec3(1.,.6,.2); vec2 d=(S-vec2(590,428))*vec2(1.,1.9);
  float flesh=isFloor?smoothstep(.22,.34,raw.r-raw.b)*(1.-smoothstep(.5,.66,raw.r-raw.b)):0.;
  float slice=pow(.5+.5*cos(atan(d.y,d.x)*2.-uTime*.8),2.5);
  E+=orange*(flesh*(.18+1.25*slice)+(isFloor?.12+.3*slice:.14*exp(-P.z/120.))); A+=orange*flesh*slice*.05;
  // The strip round the foot of the bar
  vec2 mid=vec2(800,492),size=vec2(172,60),b=(S-mid)/size; vec3 lime=vec3(.75,1.,.25); float li=.92+.08*sin(uTime*1.4);
  bool bar=isSprite&&abs(P.y-490.)<4.;
  if(isFloor)E+=lime*li*1.6*exp(-pow(max(0.,length(b)-.92)*2.6,2.));
  else if(bar)E+=lime*li*1.1*exp(-pow((S.y-(492.+52.*sqrt(max(0.,1.-b.x*b.x))))/16.,2.));
  else if(isSprite)E+=lime*li*.5*exp(-P.z/45.)*exp(-pow((length((P.xy-mid)/size)-1.)*1.6,2.));
  // The tablet's face, brighter when Tabby is close
  float t=.6+.75*exp(-length((uTabby.xy-vec2(780,560))*vec2(1.,2.))/170.); vec3 white=vec3(1.,.95,.82); vec2 face=vec2(824,408);
  E+=lamp(vec3(815,560,140),380.,white*1.5*t)+white*.7*t*rect(S,face,vec2(34,24),5.); A+=white*t*(.12*rect(S,face,vec2(30,20),7.)+.09*halo(face,80.));
}`;

/** One bulb on a wire. When it swings, the whole room moves. */
const closet = `
void room(inout vec3 E,inout vec3 A,inout vec3 amb,inout vec3 around){
  amb=vec3(.06,.075,.12); around=vec3(.03,.035,.075);
  float sw=swingNow(); vec3 w=vec3(1.,.8,.45),L=vec3(673.+sw*105.,560.+cos(uTime*.62)*8.,322.-abs(sw)*12.);
  E+=lamp(L,820.,w*2.)*sh(P,L);
  // The shelf's shadow on the wall under it
  if(!isSprite&&P.z>1.){ float drop=S.y-(312.+(S.x-805.)*.2); E*=1.-.55*band(S.x,808.-sw*26.,950.-sw*26.,8.)*band(drop,6.,58.+sw*20.,8.); }
  vec2 b=vec2(673.+sw*17.,213.); A+=w*(.5*halo(b,20.)+.1*halo(b,95.)+.02*halo(b,300.));
  // The smudge, the wheel tracks and the wet patch gleam as the light goes over them
  float smudge=isSprite||isFloor?0.:rect(S,vec2(723,350),vec2(38,52),10.)*smoothstep(.0,.07,.72-raw.g);
  float tracks=isFloor?smoothstep(.055,.16,.53-dot(raw,vec3(.33)))*band(S.x,420.,810.,20.)*band(S.y,572.,652.,8.):0.;
  float wet=isFloor?rect(S,vec2(740,533),vec2(55,22),8.)*smoothstep(.02,.08,raw.b-raw.r):0.;
  A+=vec3(1.,.86,.55)*(smudge*(.05+.45*exp(-pow((L.x-735.)/60.,2.)))+tracks*(.06+.8*exp(-pow((P.x-L.x)/90.,2.)))+wet*(.1+.6*exp(-pow((L.x-745.)/45.,2.))));
  // Light under the door, and now and then someone's feet going by
  vec3 cold=vec3(.75,.88,1.); vec2 q=throughSlant(P,260.,593.,-.334,vec2(-.9,.1)); float x=mix(340.,520.,(fract(uTime*.1)-.3)/.35);
  float open=max(0.,1.-band(q.x,x-15.,x+2.,4.)-band(q.x,x+14.,x+31.,4.)),t=P.y-593.+(P.x-260.)*.334;
  if(isFloor)E+=cold*1.7*band(q.x,372.,494.,4.)*open*exp(-max(0.,t)/30.)*smoothstep(0.,7.,t);
  if(!isSprite)A+=cold*band(S.y-(593.-(S.x-260.)*.334),-5.,1.,1.5)*band(S.x,372.,494.,3.)*.55*open;
}`;

/** He has the only moon in the building, and he sits in front of it on purpose. */
const luxe = `
void room(inout vec3 E,inout vec3 A,inout vec3 amb,inout vec3 around){
  amb=vec3(.105,.11,.235);
  // The moon through the round window, dimmed now and then by a cloud
  float cl=.5+.5*smoothstep(.25,.6,noise(vec2(uTime*.16,1.))); vec3 moon=vec3(.62,.76,1.); vec2 s=vec2(.42,1.12);
  #define PANE(q) (1.-smoothstep(108.,118.,length(q-vec2(627,183))))
  if(P.y>440.){ float r=PANE(through(P,436.,s)); if(r>0.)E+=moon*2.3*cl*(isSprite?.22+.5*max(0.,-N.x):1.)*r*sh(P,P+vec3(s.x,-1.,s.y)*(P.y-437.)); }
  float a=0.; AIR(18,330., float r=PANE(through(p,436.,s)); if(r>0.)a+=r*dust(p)*sh(p,p+vec3(s.x,-1.,s.y)*(p.y-437.)); ) A+=moon*cl*a/18.*.85;
  if(!isSprite&&P.y<438.){ float r=1.-smoothstep(112.,120.,length(S-vec2(627,253))); E+=moon*(.25+.5*cl)*r*1.3; A+=moon*cl*.12*halo(vec2(660,215),70.)*r; }
  // The green lamp on his desk: a low pool that lights him from below
  vec3 green=vec3(.55,1.,.5),warm=vec3(1.,.8,.45),L=vec3(690,572,118); float f=.97+.03*sin(uTime*2.),below=smoothstep(26.,-14.,P.z-L.z);
  bool desk=isSprite&&abs(P.y-565.)<4.,him=isSprite&&abs(P.y-492.)<4.;
  E+=lamp(L,430.,mix(warm,green,.25)*2.6*f)*(isSprite&&!desk?mix(.25,1.25,below):.35+.65*below)*shTabby(P,L);
  if(him)E+=warm*f*.75*exp(-P.z/85.)*exp(-pow((S.x-670.)/60.,2.))+green*f*.12;
  if(isSprite)E+=green*1.5*f*rect(S,vec2(690,430),vec2(30,16),5.); A+=green*f*.14*halo(vec2(690,432),34.)+warm*f*.07*halo(vec2(690,460),90.);
  // A warm light on the wall behind the model boats
  if(!isSprite&&!isFloor)E+=vec3(1.,.66,.36)*1.05*smoothstep(802.,810.,S.x)*exp(-pow(length((S-vec2(970,290))*vec2(1.,1.35))/190.,2.));
}`;

/** Nobody is watching the screens, so they watch the room. */
const securityRoom = `
void room(inout vec3 E,inout vec3 A,inout vec3 amb,inout vec3 around){
  amb=vec3(.06,.08,.15);
  // Eight screens. One at a time cuts to its next view, and the light in the room goes with it.
  vec2 c[8]=vec2[8](vec2(256,253),vec2(387,227),vec2(527,217),vec2(669,213),vec2(256,368),vec2(385,340),vec2(527,325),vec2(669,323));
  vec3 cyan=vec3(.45,.88,1.); float l=0.,r=0.,st=uTime*.7;
  for(int i=0;i<8;i++){
    float turn=mod(float(i)*5.,8.),cut=(1.-smoothstep(.0,.16,abs(mod(st,8.)-turn-.2)))*.9;
    float b=(.8+.25*noise(vec2(uTime*.8,float(i)*3.)))*(1.-cut); if(i%4<2)l+=b/4.; else r+=b/4.;
    if(length(S-c[i])>260.)continue;
    vec3 k=mix(cyan,vec3(.62,1.,.72),.8*step(.5,hash(vec2(float(i),floor((st-turn-.2)/8.)))));
    float m=isSprite?0.:rect(S,c[i],vec2(43,37),6.),lines=.88+.12*sin(S.y*2.2-uTime*3.);
    float roll=1.+.5*exp(-pow((fract(uTime*.13+float(i)*.31)-(S.y-c[i].y+45.)/90.)*9.,2.));
    E+=k*m*1.25*b*lines*roll; A+=k*b*(m*.1+.05*halo(c[i],72.)); if(i==5)A+=m*.22*hash(floor(S/2.)+floor(uTime*14.)); }
  vec3 L1=vec3(320,470,170),L2=vec3(600,452,180); E+=lamp(L1,760.,cyan*2.*l)*sh(P,L1)+lamp(L2,820.,cyan*2.*r)*sh(P,L2);
  float a=0.; AIR(8,240., a+=band(p.x,200.,730.,60.)*band(p.z,40.,270.,40.)*exp(-max(0.,p.y-470.)/110.)*dust(p); ) A+=cyan*a/8.*.05*(l+r)*.5;
  // The red phone has a message
  float bl=pow(.5+.5*sin(uTime*2.4),4.); vec3 red=vec3(1.,.08,.06);
  E+=lamp(vec3(430,590,232),150.,red*3.4*bl); A+=red*bl*(.5*halo(vec2(438,352),14.)+.12*halo(vec2(434,360),62.));
  // Light from the hallway, under the door and down one side of it
  vec3 w=vec3(1.,.74,.38); float t=P.y-478.-(S.x-960.)*.33;
  if(!isSprite){
    A+=w*(band(S.x,966.,1082.,3.)*band(t+S.y-P.y,-7.,0.,1.5)*.8+band(S.x,1082.,1087.,1.5)*band(S.y,262.,512.,4.)*.55);
    if(isFloor)E+=w*1.7*band(P.x+t*.9,966.,1082.,5.+max(0.,t)*.15)*step(0.,t)*exp(-t/34.);
    E+=w*.45*exp(-pow((S.x-1086.)/22.,2.))*band(S.y,250.,520.,20.); }
}`;

/** Zoe has turned everything off except the good bits. */
const deadCute = `
void room(inout vec3 E,inout vec3 A,inout vec3 amb,inout vec3 around){
  amb=vec3(.2,.16,.36); vec3 pink=vec3(1.,.28,.6),violet=vec3(.5,.25,1.);
  // The dance floor: each square throws its colour up at whatever is near
  for(int r=0;r<3;r++)for(int c=0;c<4;c++){
    float fc=float(c)-1.5,fr=float(r); vec2 m=vec2(596.+fc*(76.+fr*9.),411.+fr*(41.+fr*4.)),half_=vec2(37.+fr*4.5,17.+fr*4.);
    float o=mix(.25+.75*pow(.5+.5*sin(uTime*1.5+float((r*5+c*3)%7)*.9),2.),1.7,uFlash); vec3 k=(r+c)%2==1?pink:violet;
    vec2 e=(S-m)*vec2(1.,DEEP); vec3 d=vec3(m,2.)-P; d.y*=DEEP; float q=length(d);
    if(isFloor){ float sq=rect(S,m,half_,4.); E+=k*o*(2.4*sq+.32*exp(-dot(e,e)/16000.)); A+=k*o*.035*sq; }
    else E+=k*o*.62/(1.+q*q/9000.)*(isSprite?1.25:1.)*smoothstep(420.,120.,q); }
  A+=mix(pink,violet,.5+.5*sin(uTime*.7))*(.035+.05*uFlash)*halo(vec2(600,430),260.);
  // The neon heart: two beats and a rest
  float p1=fract(uTime*.55),beat=.45+.85*(exp(-pow((p1-.12)*13.,2.))+.75*exp(-pow((p1-.36)*11.,2.))); vec3 H=vec3(604,345,150);
  E+=lamp(H,430.,pink*2.*beat)*mix(1.,sh(P,H),.7); if(!isSprite)A+=pink*beat*(.25*halo(vec2(604,178),30.)+.16*halo(vec2(604,178),95.));
  // Two beams crossing over the floor
  for(int i=0;i<2;i++){
    float side=i==0?1.:-1.; vec3 L=vec3(600.+side*290.,470.,520.),to=vec3(600.+sin(uTime*.7+side)*120.,470.+cos(uTime*.5+side)*50.,0.),k=i==0?pink:violet;
    float in_=cone(P,L,to,.014); if(in_>0.)E+=k*2.3*in_*sh(P,L);
    float a=0.; AIR(14,430., a+=cone(p,L,to,.014)*dust(p)*(p.z<460.?1.:0.); ) A+=k*a/14.*.42; }
}`;

/** A stadium after the match, with two big lights left on. */
const sportsStore = `
void room(inout vec3 E,inout vec3 A,inout vec3 amb,inout vec3 around){
  amb=vec3(.12,.135,.24); vec3 w=vec3(1.,.95,.84);
  for(int i=0;i<2;i++){
    vec3 L=i==0?vec3(170,560,640):vec3(980,640,660),to=i==0?vec3(610,455,30):vec3(600,440,30); float k=cone(P,L,to,.062);
    E+=w*.03; if(k>0.)E+=w*k*.62*sh(P,L);
    float a=0.; AIR(10,420., a+=cone(p,L,to,.062)*dust(p)*smoothstep(560.,300.,p.z); ) A+=w*a/10.*.075; }
  // Night through the glass doors
  #define DOOR(p) vec2 q=throughSlant(p,723.,346.,.345,vec2(1.05,.95)); float bl=2.+max(0.,p.y-400.)*.02; \\
    float d=band(q.x,872.,1146.,bl)*band(q.y,4.,240.,6.)*(1.-.8*band(q.x,930.,937.,bl))*(1.-.8*band(q.x,984.,991.,bl))*(1.-.8*band(q.x,1072.,1079.,bl));
  vec3 sky=vec3(.4,.58,1.); { DOOR(P) if(d>0.)E+=sky*1.35*d*sh(P,P+vec3(1.05,-1.,.95)*120.); }
  float a=0.; AIR(12,250., DOOR(p) a+=d*dust(p); ) A+=sky*a/12.*.13;
  if(!isSprite&&!isFloor)E+=sky*.5*band(S.x,866.,1152.,4.)*band(S.y-(S.x-868.)*.26,218.,430.,4.);
  // A glint on the cups every few seconds
  for(int i=0;i<2;i++){
    vec2 c=i==0?vec2(606,146):vec2(633,156),k=abs(S-c); float g=pow(max(0.,sin(uTime*.9-float(i)*.7)),24.);
    A+=vec3(1.,.9,.6)*g*((exp(-k.x/1.6-k.y/9.)+exp(-k.y/1.6-k.x/9.))*1.4+.25*halo(c,18.)); }
}`;

/** Lamplight for the accusation. Later, only the moon through the big window and the light in the meeting room door. */
const library = `
/** The panes of the window, at x and height q on the back wall. */
float panes(vec2 q,float s){
  float x=(q.x-638.)/110.,top=225.+108.*sqrt(max(0.,1.-x*x));
  return band(q.x,530.,746.,s)*band(q.y,72.,top,s)*(1.-.75*band(q.x,582.,592.,s*.6))*(1.-.75*band(q.x,692.,702.,s*.6))*(1.-.75*band(q.y,234.,246.,s*.6)); }
void room(inout vec3 E,inout vec3 A,inout vec3 amb,inout vec3 around){
  bool late=uPhase>1.5; float on=late?0.:1.;
  amb=late?vec3(.15,.175,.33):vec3(.33,.29,.33);
  // The moon, dimmed now and then by a cloud, lying across the rug
  float cl=.6+.4*smoothstep(.25,.6,noise(vec2(uTime*.14,3.))); vec3 moon=vec3(.55,.7,1.)*cl*mix(.95,.4,on); vec2 s=vec2(.42,1.15);
  #define PANE(p,b) panes(through(p,575.,s),b)
  if(isFloor||isSprite){ float k=PANE(P,5.+max(0.,P.y-575.)*.025); if(k>0.)E+=moon*1.5*(isSprite?.75:1.)*k*shTabby(P,P+vec3(s.x,-1.,s.y)*max(1.,P.y-576.)); }
  float a=0.; AIR(14,300., a+=PANE(p,12.)*dust(p); ) A+=moon*a/14.*.2;
  if(!isSprite){ E+=moon*.9*panes(vec2(S.x,575.-S.y),4.); A+=moon*(.1*halo(vec2(659,292),46.)+.05*halo(vec2(638,370),230.)); }
  // The reading lamp, the standing lamp by the armchair, and the ceiling light: all off by the time everyone's asleep
  if(on>.5){
    vec3 warm=vec3(1.,.72,.4); float f=.97+.03*sin(uTime*1.3);
    vec3 T=vec3(640,700,520),L=vec3(103,872,152),F=vec3(1544,806,222);
    E+=lamp(T,1250.,warm*1.75*f)*sh(P,T);
    E+=lamp(L,420.,warm*1.7*f)*shTabby(P,L); A+=warm*(.2*halo(vec2(106,752),40.)+.07*halo(vec2(106,752),130.));
    E+=lamp(F,520.,warm*1.6*f)*shTabby(P,F); if(!isSprite)E+=warm*1.1*rect(S,vec2(1546,578),vec2(33,32),6.); A+=warm*(.16*halo(vec2(1546,580),60.)+.07*halo(vec2(1546,580),190.));
  }
  // Somebody has left the light on for Alvin, and now and then he paces past it
  float by=1.-.4*smoothstep(.75,.95,sin(uTime*.4))*(1.-on); vec3 gold=vec3(1.,.74,.36)*by; vec3 D=vec3(1290,690,150);
  E+=lamp(D,430.,gold*mix(1.5,.5,on))*sh(P,D);
  if(!isSprite){ E+=gold*1.1*rect(S,vec2(1282,434),vec2(37,66),5.); A+=gold*(.1*rect(S,vec2(1282,434),vec2(36,64),6.)+mix(.1,.05,on)*halo(vec2(1282,434),150.)); }
  if(isFloor){ float t=P.y-645.-(P.x-1280.)*.24; E+=gold*mix(.9,.35,on)*band(P.x,1228.-t*.35,1345.+t*.1,6.+max(0.,t)*.2)*step(0.,t)*exp(-t/75.); }
  // What stands on the carpet darkens it
  if(isFloor){ vec2 q=(P.xy-uTabby.xy)/vec2(44.,13.); float d=max(.4*rect(P.xy,vec2(120,872),vec2(120,18),14.),uTabby.z>1.?.42*exp(-dot(q,q)):0.);
    if(late)for(int i=0;i<5;i++){ vec2 b=i==0?vec2(325,751):i==1?vec2(482,701):i==2?vec2(645,683):i==3?vec2(808,701):vec2(965,751); q=(P.xy-b)/vec2(92.,24.); d=max(d,.6*exp(-pow(dot(q,q),2.))); }
    E*=1.-d; amb*=1.-d; }
}`;

/** Two minutes to six: the only room still in daylight. A low sun through the big arched window, and Mr Owlgilvy still at it. */
const owlgilvy = `
/** The panes of the window, at x and height q on its wall. */
float panes(vec2 q,float s){
  float x=(q.x+126.)/114.,top=375.+110.*sqrt(max(0.,1.-x*x));
  return band(q.x,-240.,-12.,s)*band(q.y,185.,top,s)*(1.-.75*band(q.x,-212.,-200.,s*.6))*(1.-.75*band(q.x,-82.,-70.,s*.6))*(1.-.75*band(q.y,382.,396.,s*.6)); }
void room(inout vec3 E,inout vec3 A,inout vec3 amb,inout vec3 around){
  amb=vec3(.7,.71,.79); around=vec3(1.);
  // Thin clouds go over the sun now and then
  float cl=.8+.2*smoothstep(.25,.65,noise(vec2(uTime*.13,2.))); vec3 sun=vec3(1.,.62,.36)*cl; vec2 s=vec2(-2.9,2.2);
  #define PANE(p,b) panes(throughSlant(p,-242.,800.,-.51,s),b)
  if(isFloor||isSprite){ float far=max(0.,P.x+126.)/2.9,k=PANE(P,8.+far*.03);
    if(k>0.){ k*=sh(P,P+vec3(s.x,-1.,s.y)*max(1.,far)); E+=sun*(isSprite?.45+.4*max(0.,-N.x):.8)*k; if(isFloor)A+=vec3(1.,.36,.2)*cl*k*.085; } }
  // The glow it gives the room, less and less toward the way out
  E+=sun*.36*exp(-max(0.,P.x+40.)/620.)*(isSprite?.7+.5*max(0.,-N.x):1.);
  // Dust in the sunbeams
  float a=0.; AIR(12,300., a+=PANE(p,14.)*dust(p); ) A+=sun*a/12.*.13;
  if(!isSprite)A+=sun*.06*halo(vec2(-126,410),260.);
  // The lamp on Tabby's desk
  vec3 warm=vec3(1.,.8,.48),L=vec3(812,874,214);
  E+=lamp(L,300.,warm*.85)*shTabby(P,L); A+=warm*.1*halo(vec2(814,682),60.);
  // The lamp behind his office door, on the glass and on the carpet, and now and then someone walking past it
  float by=1.-.35*smoothstep(.8,.95,sin(uTime*.35)); vec3 gold=vec3(1.,.76,.34);
  if(!isSprite)A+=gold*by*(.1*rect(S,vec2(1094,370),vec2(42,56),6.)+.07*halo(vec2(1094,370),150.))*smoothstep(.2,.6,raw.r); // not over the owl on the glass
  if(isFloor||isSprite&&P.y<760.){ float t=P.y-566.; E+=gold*by*.6*band(P.x+t*.1,1050.-t*.2,1138.+t*.2,8.+max(0.,t)*.2)*step(0.,t)*exp(-t/90.)*(isFloor?1.:.6); if(isFloor)A+=gold*by*.07*band(P.x,1045.-t*.3,1143.+t*.3,10.+max(0.,t)*.25)*step(0.,t)*exp(-t/80.); }
  // What stands on the carpet darkens it: the desk, its chair, the drawing table, its stool and Tabby
  if(isFloor){ float d=.5*rect(P.xy,vec2(880,862),vec2(136,24),16.)+.3*rect(P.xy,vec2(925,902),vec2(46,14),12.)+.42*rect(P.xy,vec2(1105,738),vec2(66,18),14.)+.4*rect(P.xy,vec2(1206,745),vec2(24,9),9.);
    vec2 q=(P.xy-uTabby.xy)/vec2(44.,13.); d=max(d,uTabby.z>1.?.42*exp(-dot(q,q)):0.); E*=1.-d; amb*=1.-d; A*=1.-d; }
}`;

export const roomLights: Record<string, RoomLights> = {
  owlgilvy: { glsl: owlgilvy, day: true },
  trattoria: { glsl: trattoria },
  mall: { glsl: mall },
  'mall-entrance': { glsl: mallEntrance },
  library: { glsl: library },
  'luxe-hallway': { glsl: hallway },
  brush: { glsl: brush },
  techcrazee: { glsl: techcrazee },
  juce: { glsl: juce },
  'janitor-closet': { glsl: closet, swing: [670, 90, 240, 20] },
  luxe: { glsl: luxe },
  'security-room': { glsl: securityRoom },
  'dead-cute': { glsl: deadCute },
  'sports-store': { glsl: sportsStore },
};
