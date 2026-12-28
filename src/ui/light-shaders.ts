// The shaders behind lighting.ts. A room's own lights (room-lights.ts) are written
// with the helpers in AIR_AND_SHADOW. Every pixel knows where it is in the room:
//   P = (stage x, stage y of the floor under it, height above that floor)
//   N = which way it faces, in the same order
// Light that falls on things is added to E, and light seen in the air to A.

export const SCREEN = `
precision highp float;
precision highp int;
precision highp sampler2D;
in vec2 v;
uniform sampler2D uColor, uFoot;
uniform vec4 uView;   // the stage box on screen: x, y, w, h
uniform vec4 uSwing;  // a painted lamp that swings: x, top y, bottom y, how far
uniform float uTime;
float band(float x,float a,float b,float s){ return smoothstep(a-s,a+s,x)*(1.-smoothstep(b-s,b+s,x)); }
float swingNow(){ return sin(uTime*1.25); }
/** Where to read the painting for stage point s, on the 0 to 1 screen: moves a swinging lamp. */
vec2 readAt(vec2 at){
  if(uSwing.w>0.){ vec2 s=uView.xy+at*uView.zw; float k=smoothstep(60.,30.,abs(s.x-uSwing.x))*band(s.y,uSwing.y,uSwing.z,6.);
    at.x-=swingNow()*uSwing.w*pow(clamp((s.y-uSwing.y)/(uSwing.z-uSwing.y),0.,1.),1.3)*k/uView.z; }
  return vec2(at.x,1.-at.y); }
/** The standing picture at a point: x its foot on the stage, y what kind it is (0 for none). */
vec2 standing(vec2 at){ vec4 f=texture(uFoot,vec2(at.x,1.-at.y)); return vec2((f.r*65280.+f.g*255.)/16.-2000.,f.b); }
float jit(){ return fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584)))); }
`;

export const AIR_AND_SHADOW = `
layout(location=0) out vec4 outLight;
layout(location=1) out vec4 outAir;
uniform sampler2D uCast, uWall, uMask;
uniform vec4 uBounds, uCastView, uTabby;
uniform vec2 uWallX;
uniform vec4 uBox[14];
uniform float uBoxFoot[14];
uniform int uBoxes;
uniform float uTabbyLit, uNeon, uFlash;
uniform float uPhase; // 0 before the theft, 1 the investigation, 2 the night
vec3 P, N, raw;
vec2 S;
bool isFloor, isSprite, isPerson;
uniform float uLook; uniform vec4 uSpeaker;
const float DEEP=2.6; // the floor is drawn foreshortened by this much

float hash(vec2 p){ p=fract(p*vec2(123.34,456.21)); p+=dot(p,p+45.32); return fract(p.x*p.y); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
/** How bright a small flame is itself: a gentle flicker. */
float flame(float s){ return .8+.3*noise(vec2(uTime*1.2,s*7.)); }
/** How bright the light it throws on the room is: a swell too slow to notice, or whole walls seem to flash. */
float flameLight(float s){ return .92+.06*sin(uTime*.3+s*2.); }
float rect(vec2 p,vec2 c,vec2 h,float s){ return band(p.x,c.x-h.x,c.x+h.x,s)*band(p.y,c.y-h.y,c.y+h.y,s); }
/** A soft glow on the screen round c. */
float halo(vec2 c,float r){ float d=length(S-c)/r; return exp(-d*d*2.)*.7+.3*exp(-d*3.); }
float dust(vec3 p){ return .65+.7*noise(vec2(p.x*.02+uTime*.12,(p.y-p.z)*.02-uTime*.08)); }

/** The shapes that cast shadows, at a stage point: x everything but Tabby, y Tabby. A higher blur is softer. */
vec2 shape(float x,float y,float blur){ vec2 q=(vec2(x,y)-uCastView.xy)/uCastView.zw; return textureLod(uCast,vec2(q.x,1.-q.y),blur).rg; }
/** How much of the people drawn round a stage point there is. */
float people(float x,float y,float blur){ vec2 q=(vec2(x,y)-uCastView.xy)/uCastView.zw; return textureLod(uCast,vec2(q.x,1.-q.y),blur).b; }
/** How much light from L reaches p past Tabby: 1 is all of it. */
float shTabby(vec3 p,vec3 L){
  float d=L.y-p.y; if(uTabby.z<1.||abs(d)<.01||abs(uTabby.y-p.y)<1.5)return 1.;
  float t=(uTabby.y-p.y)/d; if(t<=0.||t>=1.)return 1.;
  float x=mix(p.x,L.x,t),h=mix(p.z,L.z,t); if(abs(x-uTabby.x)>uTabby.z*.6||h<0.||h>uTabby.z*1.15)return 1.;
  return 1.-shape(x,uTabby.y-h,t*2.6).y; }
/** The same past Tabby and everything standing in the room. Shadows soften with distance. */
float sh(vec3 p,vec3 L){
  float s=shTabby(p,L),d=L.y-p.y; if(abs(d)<.01)return s;
  for(int i=0;i<uBoxes;i++){
    float f=uBoxFoot[i],t=(f-p.y)/d; if(t<=0.||t>=1.||abs(f-p.y)<2.5)continue;
    float x=mix(p.x,L.x,t),h=mix(p.z,L.z,t); vec4 b=uBox[i];
    if(x<b.x||x>b.z||f-h<b.y||h<-4.)continue;
    s*=1.-shape(x,min(f-h,b.w),t*2.6).x*.92; }
  return s; }
/** A lamp at L that reaches R. */
vec3 lamp(vec3 L,float R,vec3 c){
  vec3 d=L-P; d.y*=DEEP; float q=length(d); if(q>R)return vec3(0);
  float a=1./(1.+q*q/(R*R*.07)); a*=1.-smoothstep(R*.45,R,q);
  float n=dot(N,d/max(q,1.)); n=isFloor?max(0.,n*.8+.2):max(0.,(n+.6)/1.6);
  return c*a*n*2.; }
/** 1 inside a beam from L, w wide, to the middle of its pool. */
float cone(vec3 p,vec3 L,vec3 to,float w){
  vec3 a=to-L,b=p-L; a.y*=DEEP; b.y*=DEEP;
  return smoothstep(1.-w,1.-w*.55,dot(normalize(a),normalize(b))); }
/** Where light falling at slope s came through a wall whose foot is at g0: x and height. */
vec2 through(vec3 p,float g0,vec2 s){ float t=p.y-g0; return t<0.?vec2(1e5):vec2(p.x+t*s.x,p.z+t*s.y); }
/** The same for a slanting wall, whose foot is g0 at x0 and drops by k for each px across. */
vec2 throughSlant(vec3 p,float x0,float g0,float k,vec2 s){
  float t=(p.y-g0-(p.x-x0)*k)/(1.+s.x*k); return t<4.?vec2(1e5):vec2(p.x+t*s.x,p.z+t*s.y); }
/** Runs BODY at COUNT points p in the air between this pixel and the player, over REACH stage px. */
#define AIR(COUNT,REACH,BODY) { float j_=jit(); for(int i_=0;i_<COUNT;i_++){ float q_=(float(i_)+j_)/float(COUNT)*REACH; vec3 p=P+vec3(0,q_,q_); BODY } }
/** Rippling light, as from water. */
float caustic(vec2 p,float t){ p=mod(p*6.283,6.283)-250.; vec2 i=p; float c=1.;
  for(int n=0;n<4;n++){ float q=t*(1.-3.5/float(n+1)); i=p+vec2(cos(q-i.x)+sin(q+i.y),sin(q-i.y)+cos(q+i.x));
    c+=1./length(vec2(p.x/(sin(i.x+q)/.005),p.y/(cos(i.y+q)/.005))); }
  c=1.17-pow(c/4.,1.4); return pow(abs(c),8.); }
`;

export const LIGHT_MAIN = `
const vec3 IN_WINDOW_LIGHT=vec3(.456,.521,.791); // Tabby's colour in the restaurant's window light
void main(){
  S=uView.xy+v*uView.zw;
  raw=texture(uColor,readAt(v)).rgb;
  vec2 st=standing(v); isSprite=st.y>.1; isPerson=st.y>.3&&st.y<.6; bool isTabby=st.y>.4&&st.y<.6;
  if(st.y>.9){ outLight=vec4(vec3(.5),1.); outAir=vec4(0); return; } // lit by itself
  float wx=(S.x-uWallX.x)/uWallX.y; int i=int(floor(wx));
  float wall=mix(texelFetch(uWall,ivec2(i,0),0).r,texelFetch(uWall,ivec2(i+1,0),0).r,fract(wx));
  float foot=isSprite?st.x:max(S.y,wall);
  vec2 m=(S-uBounds.xy)/uBounds.zw;
  float room_=isSprite?1.:texture(uMask,m).r*step(0.,m.x)*step(m.x,1.)*step(0.,m.y)*step(m.y,1.);
  P=vec3(S.x,foot,max(0.,foot-S.y)); isFloor=!isSprite&&P.z<1.5;
  N=isFloor?vec3(0,0,1):vec3(0,1,0);
  if(isSprite){ // rounded, from how its shape falls away
    vec2 a=shape(S.x-9.,S.y,1.9)-shape(S.x+9.,S.y,1.9),b=shape(S.x,S.y+9.,1.9)-shape(S.x,S.y-9.,1.9);
    N=normalize(isTabby?vec3(-a.y,.75,b.y):vec3(-a.x,.75,b.x)); }
  vec3 E=vec3(0),A=vec3(0),amb=vec3(.2),around=vec3(.03,.035,.08);
  room(E,A,amb,around);
  E+=amb*(isSprite?1.3:1.);
  if(isTabby)E=max(E,mix(amb,IN_WINDOW_LIGHT,uTabbyLit));
  E=mix(around,E,room_); A*=mix(.22,1.,room_);
  float d=(jit()-.5)/255.;
  outLight=vec4(sqrt(clamp(E/4.,0.,1.))+d,1.);
  outAir=vec4(sqrt(clamp(A/1.5,0.,1.))+d*step(1e-5,A),1.);
}`;

export const MIX = `
out vec4 frag;
uniform sampler2D uLight, uAir, uOver;
void main(){
  vec2 me=standing(v); float mine=me.y>.1?me.x:-9999.;
  // The light is coarser than the picture. Near the edge of something, only use light worked out for the same thing.
  vec2 size=vec2(textureSize(uLight,0)),p=v*size-.5,i=floor(p),f=p-i;
  vec3 l=vec3(0),a=vec3(0); float sum=0.; float same=0.;
  vec4 w=vec4((1.-f.x)*(1.-f.y),f.x*(1.-f.y),(1.-f.x)*f.y,f.x*f.y);
  vec2 at[4]; float k[4];
  for(int n=0;n<4;n++){ at[n]=(i+vec2(n&1,n>>1)+.5)/size; vec2 o=standing(at[n]); float theirs=o.y>.1?o.x:-9999.; k[n]=abs(theirs-mine)<1.5&&abs(o.y-me.y)<.1?1.:0.; same+=k[n]; }
  if(same>3.5){ vec2 q=vec2(v.x,1.-v.y); l=texture(uLight,q).rgb; a=texture(uAir,q).rgb; }
  else { for(int n=0;n<4;n++){ float g=w[n]*(k[n]+.0005)+1e-6; vec2 q=vec2(at[n].x,1.-at[n].y); l+=texture(uLight,q).rgb*g; a+=texture(uAir,q).rgb*g; sum+=g; } l/=sum; a/=sum; }
  vec3 c=pow(texture(uColor,readAt(v)).rgb,vec3(2.2))*l*l*4.+a*a*1.5;
  if(me.y<.9)c=c/(1.+max(vec3(0),c-.7)*.6);
  c=pow(c,vec3(1./2.2))+(jit()-.5)/300.;
  vec4 o=texture(uOver,vec2(v.x,1.-v.y));
  frag=vec4(c*(1.-o.a)+o.rgb,1.);
}`;
