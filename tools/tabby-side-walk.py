"""Draws Tabby walking in side view, from scratch, in the chalky storybook style."""
import sys
from pathlib import Path
import cv2
import numpy as np
S=4; W,H=400,420; CX,FLOOR=200,410
NAVY=(37,42,68); OCHRE=(222,158,50); OSH=(203,138,38); OLINE=(158,98,30); RED=(212,82,45); RSH=(172,56,32)
BOOT=(56,53,52); BSH=(36,34,36); CREAM=(251,245,232); PINK=(214,112,98); INK=(20,22,36); LITE=(104,112,146)
rng=np.random.default_rng(4)
def noise(k,seed):
    r=np.random.default_rng(seed); return cv2.resize(r.normal(0,1,(int(H/k)+2,int(W/k)+2)).astype(np.float32),(W*S,H*S),interpolation=cv2.INTER_CUBIC)
def streaks(seed):
    r=np.random.default_rng(seed); n=r.normal(0,1,(H*2,W*2)).astype(np.float32)
    k=np.zeros((15,15),np.float32); cv2.line(k,(2,13),(12,1),1,1); n=cv2.filter2D(n,-1,k/k.sum()); return cv2.resize(n/n.std(),(W*S,H*S),interpolation=cv2.INTER_CUBIC)
TOOTH=streaks(1)*.6+noise(1.2,2)*.5; SOFT=noise(16,3); ROUGH=noise(2.2,5)
def spline(p,closed=True,n=14):
    p=np.array(p,float); m=len(p); out=[]
    for i in range(m if closed else m-1):
        g=(lambda j:p[j%m]) if closed else (lambda j:p[min(max(j,0),m-1)])
        a,b,c,d=g(i-1),g(i),g(i+1),g(i+2)
        for t in np.linspace(0,1,n,endpoint=False): out.append(.5*((2*b)+(c-a)*t+(2*a-5*b+4*c-d)*t*t+(3*b-a-3*c+d)*t**3))
    if not closed: out.append(p[-1])
    return np.array(out)
def rot(p,o,deg):
    t=np.deg2rad(deg);c,s=np.cos(t),np.sin(t);o=np.array(o,float);return (np.array(p,float)-o)@np.array([[c,s],[-s,c]])+o
def px(p): return np.round((np.array(p)+[CX,FLOOR])*S*16).astype(np.int32)
class Pic:
    def __init__(s,seed):
        s.c=np.zeros((H*S,W*S,3),np.float32); s.a=np.zeros((H*S,W*S),np.float32)
        r=np.random.default_rng(100+seed)
        s.wob=[cv2.resize(r.normal(0,1,(12,12)).astype(np.float32),(W*S,H*S),interpolation=cv2.INTER_CUBIC) for _ in 'xy']
    def mask(s,p,rough=1.0):
        m=np.zeros((H*S,W*S),np.uint8); cv2.fillPoly(m,[px(p)],255,cv2.LINE_AA,4)
        m=cv2.GaussianBlur(m.astype(np.float32)/255,(0,0),2.2); return np.clip((m-.5+np.clip(ROUGH,-2,2)*.09*rough)*3.2+.5,0,1)*(m>.03)
    def put(s,m,col,grain=6,shade=None):
        col=np.array(col,np.float32)+(TOOTH*grain+SOFT*grain*.45)[...,None]
        if shade is not None:
            sm,sc=shade; col=col*(1-sm[...,None])+(np.array(sc,np.float32)+(TOOTH*grain)[...,None])*sm[...,None]
        s.c=s.c*(1-m[...,None])+col*m[...,None]; s.a=np.maximum(s.a,m)
    def fill(s,p,col,edge=None,ew=1.6,**k):
        m=s.mask(p); s.put(m,col,**k)
        if edge is not None: s.line(p,edge,ew,True,inside=m)
        return m
    def line(s,p,col,w=1.8,closed=False,inside=None,grain=5,solid=False):
        m=np.zeros((H*S,W*S),np.uint8); cv2.polylines(m,[px(p)],closed,255,max(1,int(w*S)),cv2.LINE_AA,4)
        m=cv2.GaussianBlur(m.astype(np.float32)/255,(0,0),1.6); m=np.clip((m-.45+np.clip(ROUGH*.13+TOOTH*.05,-.24,.24))*2.6+.5,0,1)*.92*(m>.03)
        if inside is not None: m=m*inside
        s.c=s.c*(1-m[...,None])+(np.array(col,np.float32)+(TOOTH*grain)[...,None])*m[...,None]
        s.a=np.maximum(s.a,m)
    def done(s):
        ys,xs=np.mgrid[0:H*S,0:W*S].astype(np.float32); mx,my=xs+s.wob[0]*S*.45,ys+s.wob[1]*S*.45
        c=cv2.remap(s.c,mx,my,cv2.INTER_LINEAR); a=cv2.remap(s.a,mx,my,cv2.INTER_LINEAR)
        d=cv2.distanceTransform((a<.5).astype(np.uint8),cv2.DIST_L2,5)/S
        e=np.clip((5.2-d)*S/2+.5,0,1)
        n,l,st,_=cv2.connectedComponentsWithStats((e<.5).astype(np.uint8),connectivity=4)
        for i in range(1,n):
            if st[i,4]<70*S*S: e[l==i]=1
        e=cv2.GaussianBlur(e,(0,0),1.5); al=np.maximum(e,a)
        c=c*a[...,None]+np.array(CREAM,np.float32)*(1-a[...,None])
        o=cv2.resize(np.dstack([c*al[...,None],al]),(W,H),interpolation=cv2.INTER_AREA)
        o[...,:3]/=np.maximum(o[...,3:],1e-3); o[...,3]*=255; return o.clip(0,255).round().astype(np.uint8)
def ell(x,y,rx,ry,deg=0,n=40):
    a=np.linspace(0,2*np.pi,n,endpoint=False); return rot(np.column_stack([x+rx*np.cos(a),y+ry*np.sin(a)]),(x,y),deg)
# ---- pose: one foot through a stride; keys at sixths. On the floor for 0..2/6, moving back evenly.
STEP=44
KX=[1,0,-1,-.8,.12,.95]; KH=[0,0,0,17,19,9]; KT=[-20,0,26,46,14,-16]
def foot(f):
    f=f%1*6; i=int(f); t=f-i
    def at(k,tt): 
        a,b,c,d=[k[(i+j)%6] for j in(-1,0,1,2)]; return .5*(2*b+(c-a)*tt+(2*a-5*b+4*c-d)*tt**2+(3*b-a-3*c+d)*tt**3)
    if f<2: return (1-f)*STEP,0,np.interp(f,[0,.5,1.1,2],[-20,0,0,26])
    return at(KX,t)*STEP,max(0,at(KH,t)),at(KT,t)
def leg(g,hip,f,far):
    x,h,toe=foot(f); an=np.array([hip[0]+x,-34.-h]); 
    piv=np.array([an[0]+20,-h]) if toe>0 else np.array([an[0]-14,-h]); an2=rot([an],piv,toe)[0]
    an2=np.array([an[0]+(an2[0]-an[0])*.5,an2[1]])
    knee=(np.array(hip)+an2)/2+[5+h*.55,0]; q=np.array([[(1-t)**2*np.array(hip)[k]+2*t*(1-t)*knee[k]+t*t*an2[k] for k in(0,1)] for t in np.linspace(0,1,14)])
    d=np.gradient(q,axis=0); nrm=np.column_stack([-d[:,1],d[:,0]])/np.linalg.norm(d,axis=1)[:,None]; w=np.linspace(16,13,14)[:,None]
    dim=.8 if far else 1; col=lambda c:tuple(v*dim for v in c)
    g.fill(np.vstack([q+nrm*w,(q-nrm*w)[::-1]]),col(NAVY),grain=4)
    b=np.array([(-16,-10),(-1,-12),(15,-10),(15,4),(17,14),(29,19),(33,28),(30,34),(8,35),(-15,34),(-17,22)],float)
    b=rot(b+an2,an2,toe); s=spline(b)
    m=g.fill(s,col(BOOT),grain=5)
    so=rot(np.array([(-17,31),(8,32.5),(31,31)],float)+an2,an2,toe); g.line(spline(so,False),col(BSH),3,inside=m)
    tp=rot(np.array([(-16,-7),(0,-9),(15,-7)],float)+an2,an2,toe); g.line(spline(tp,False),col(BSH),1.8,inside=m)
def head(g,o,tilt,blink):
    T=lambda p:rot(np.array(p,float)*[1.07,1.03],(0,40),tilt)+o
    for outer,inner in(([(20,-50),(34,-74),(50,-97),(56,-92),(61,-62),(62,-30),(40,-30)],[(36,-58),(50,-84),(54,-60),(53,-46)]),):
        g.fill(spline(T(outer)),NAVY,grain=5); g.fill(spline(T(inner)),PINK,grain=7)
    g.fill(spline(T([(-62,-14),(-61,-54),(-52,-92),(-45,-96),(-24,-78),(-4,-52),(-20,-30)])),NAVY,grain=5)
    g.fill(spline(T([(-46,-50),(-44,-83),(-28,-66),(-18,-52),(-32,-44)])),PINK,grain=7)
    g.fill(spline(T([(-71,8),(-68,-26),(-46,-50),(-6,-58),(34,-53),(61,-33),(70,-6),(70,18),(58,43),(16,56),(-36,53),(-64,34)])),NAVY,grain=6)
    r=np.random.default_rng(8)
    for _ in range(46):
        x,y=r.uniform(-60,55),r.uniform(-48,48); 
        if x*x/3600+y*y/2300<1: g.line(T([(x,y),(x+r.uniform(1,3),y-r.uniform(.5,2))]),(82,90,122),.7)
    g.fill(spline(T(ell(50,25,20.5,16.5,-6,12))),(246,234,208),grain=5)
    g.fill(spline(T([(55,11),(66,10),(70,13),(65,18.5),(60,18.5)])),INK,grain=2)
    g.line(spline(T([(63,18),(62,25),(56,30),(49,28)]),False),INK,2)
    g.line(spline(T([(62,25),(65,29),(69,28)]),False),INK,2)
    if blink:
        g.line(spline(T([(4,0),(17,7),(31,1)]),False),INK,2.6); g.line(spline(T([(46,-3),(54,3),(61,-2)]),False),INK,2.6)
    else:
        for x,y,a,b,px_ in((15,-5,17,18,3.6),(52,-8,10,16,2.2)):
            g.fill(T(ell(x,y,a,b)),CREAM,grain=3); g.fill(T(ell(x+px_,y+1,a*.72,b*.74)),INK,grain=2); g.fill(T(ell(x+px_+a*.2,y-4,a*.15+.6,2.8)),CREAM,grain=0)
    for p in([(-8,24),(-32,19)],[(-6,32),(-30,35)]): g.line(T(p),LITE,1.3)
    for p in([(70,24),(87,19)],[(68,33),(85,36)]): g.line(T(p),INK,1.5)
def frame(f,blink,arms,seed):
    g=Pic(seed); one=lambda l=0:np.cos(2*np.pi*(f-l)); two=lambda l=0:np.cos(4*np.pi*(f-l))
    dy=3.2*two(.05); lean=2.5
    B=lambda p,l=0.:rot(np.array(p,float),(0,-70),lean+l)+[0,dy]
    # tail
    w=6*one(.2); tl=spline(B([(-44,-92),(-74,-86),(-98,-104+w*.4),(-104,-136+w),(-112+w*.5,-166+w),(-128+w,-176+w)]),False)
    d=np.gradient(tl,axis=0);n=np.column_stack([-d[:,1],d[:,0]])/np.linalg.norm(d,axis=1)[:,None];hw=np.full((len(tl),1),9.);
    g.fill(np.vstack([tl+n*hw,(tl-n*hw)[::-1]]),NAVY,grain=5); g.fill(ell(*tl[-1],9,9),NAVY,grain=5)
    if arms=='swing':  # far arm, peeking out in front
        a=-20-20*one(.02)*-1; sh=(18,-172)
        arm(g,B,sh,-8+22*one(.02),far=True)
    leg(g,(8,-82+dy),f+.5,True); leg(g,(-6,-82+dy),f,False)
    # coat: one simple bell, the hem following a little late
    h=5*one(.14)
    coat=B([(-32,-204),(-48,-172),(-59,-130),(-68+h*.5,-92),(-75+h,-62),(-30+h,-54),(20+h,-53),(64+h,-59),(61+h*.5,-96),(54,-136),(45,-176),(32,-204)])
    s=spline(coat); m=g.mask(s)
    sh=cv2.GaussianBlur(g.mask(spline(B([(-60,-200),(-34,-190),(-38,-130),(-44+h,-52),(-90,-50),(-90,-150)]))),(0,0),14)*.75
    g.put(m,OCHRE,grain=7,shade=(sh*m,OSH)); g.line(s,OLINE,1.7,True,inside=m)
    g.line(spline(B([(24,-192),(33,-140),(38+h*.5,-98),(40+h,-56)]),False),OLINE,1.8,inside=m)
    for x,y in((17,-168),(23,-136),(27+h*.4,-104)): g.fill(ell(*B([(x,y)])[0],3.4,3.6),OLINE,grain=3)
    # scarf end, streaming behind
    k=5*two(.2); se=spline(B([(-26,-202),(-50,-196+k*.3),(-74,-184+k),(-82,-166+k),(-66,-168+k),(-46,-178+k*.4),(-22,-188)])); mm=g.fill(se,RED,edge=RSH,ew=1.8,grain=7)
    for t in(0,6): g.line(B([(-80+t*1.2,-168+k-t),(-68+t,-178+k-t*.6)]),RSH,1.3,inside=mm)
    if arms=='swing': arm(g,B,(-8,-178),4-26*one(.02),far=False)
    else: notebook(g,B,two(.1))
    s=spline(B([(-40,-206),(-36,-216),(0,-212),(38,-216),(43,-206),(38,-192),(4,-185),(-34,-191)])); mm=g.fill(s,RED,edge=RSH,ew=1.8,grain=7)
    g.line(spline(B([(-34,-203),(0,-197),(38,-204)]),False),RSH,1.6,inside=mm)
    head(g,np.array(B([(4,-262)])[0])+[0,1.4*two(.13)],1.6*two(.13)+1,blink)
    return g.done()
def arm(g,B,sh,a,far):
    c=.88 if far else 1; col=lambda x:tuple(v*c for v in x); sh=np.array(sh,float)
    R=lambda p:B(rot(np.array(p,float)+sh,sh,-a))
    g.fill(spline(R([(-9,60),(0,57),(10,60),(13,70),(7,80),(-5,80),(-11,71)])),col(NAVY),grain=4)
    s=spline(R([(-13,2),(0,-7),(13,3),(16,30),(15,62),(0,65),(-15,62),(-17,30)])); m=g.fill(s,col(OCHRE),grain=7)
    top=g.mask(spline(R([(-40,16),(40,16),(40,90),(-40,90)])))
    g.line(s,col(OLINE),1.8,True,inside=m*top); g.line(spline(R([(-15,51),(0,54),(15,51)]),False),col(OLINE),1.6,inside=m)
def notebook(g,B,k):
    o=np.array([0,k*1.2]); R=lambda p:B(np.array(p,float)+o)
    nb=R([(46,-160),(80,-154),(72,-108),(39,-114)]); g.fill(nb,(248,240,220),edge=(120,96,84),ew=2.2,grain=4)
    for t in np.linspace(.14,.86,4):
        x,y=nb[0]*(1-t)+nb[1]*t; g.line(ell(x,y-2,2.6,4.6),(84,72,78),1.4,True)
    for i in range(3): g.line(R([(51-i*1.6,-143+i*9),(70-i*1.6,-139.6+i*9)]),(168,160,164),1.2)
    s=spline(R([(-20,-180),(-4,-186),(10,-174),(16,-150),(38,-140),(40,-120),(20,-117),(-6,-126),(-18,-146)])); m=g.fill(s,OCHRE,grain=7)
    top=g.mask(R([(-60,-164),(60,-164),(60,-90),(-60,-90)])); g.line(s,OLINE,1.8,True,inside=m*top); g.line(spline(R([(29,-144),(33,-130),(30,-118)]),False),OLINE,1.6,inside=m)
    g.fill(spline(R([(36,-141),(50,-141),(57,-132),(52,-120),(38,-119)])),NAVY,grain=4)
if __name__=='__main__':
    out,arms,n=Path(sys.argv[1]),sys.argv[2],int(sys.argv[3]); out.mkdir(parents=True,exist_ok=True)
    for i in range(n): cv2.imwrite(str(out/f'tabby-walk-{i+1:02d}.webp'),cv2.cvtColor(frame(i/n,False,arms,i),cv2.COLOR_RGBA2BGRA),[cv2.IMWRITE_WEBP_QUALITY,92])
