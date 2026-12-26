import sys;sys.path.insert(0,'/tmp/w')
from cut import *
from pathlib import Path
CREAM=np.array([251,245,232],np.float32); K=2; W,H=400,420; SC=.552; DIP={1:5,2:8,3:0,4:-0,5:0,6:5}
N=[c for c in cells('notebook-6-poses.jpeg')]; A=[c for c in cells('arms-6-poses.jpeg')]; ref=N[0]
def shift(c,dx,dy): return cv2.warpAffine(c,np.float32([[1,0,dx],[0,1,dy]]),(c.shape[1],c.shape[0]))
def norm(cs):
    return [shift(c,-dx,-dy) for c,(dx,dy,_) in zip(cs,align(cs,ref))]
N,A=norm(N),norm(A)
def pm(c): o=c.copy(); o[...,:3]*=o[...,3:]/255; return o
def split(c):
    ys,xs=np.mgrid[0:c.shape[0],0:c.shape[1]]; r,g,b=c[...,0],c[...,1],c[...,2]
    ochre=(r>120)&(r>b*1.5); lower=(ys>556)&(xs>322)&~ochre
    lower|=(ys>585)&~ochre
    lower=cv2.morphologyEx((lower&(c[...,3]>8)).astype(np.uint8),cv2.MORPH_OPEN,np.ones((5,5),np.uint8)).astype(np.float32)
    n,l,_,_=cv2.connectedComponentsWithStats((lower>0).astype(np.uint8),connectivity=4); legs=np.setdiff1d(np.unique(l[640:]),[0]); lower=np.isin(l,legs).astype(np.float32)
    lower=np.where(ys>612,1.,lower)
    m=cv2.GaussianBlur(lower,(0,0),1)[...,None]; p=pm(c); return p*(1-m),p*m
def blink(c):
    c=c.copy(); a=c[...,3]; ys,xs=np.mgrid[0:c.shape[0],0:c.shape[1]]
    w=((c[...,:3].min(-1)>195)&(a>200)&(ys<270)).astype(np.uint8); n,l,s,ce=cv2.connectedComponentsWithStats(w)
    cand=[i for i in range(1,n) if s[i,4]>300]; i=min(cand,key=lambda i:ce[i][0]); x,y,ww,hh=s[i,:4]; cx,cy=x+ww/2,y+hh/2
    m=cv2.GaussianBlur((((xs-cx)/(ww/2+7))**2+((ys-cy)/(hh/2+7))**2<1).astype(np.float32),(0,0),1.5)[...,None]
    src=np.roll(c,(0,int(ww+30)),(0,1)); c[...,:3]=c[...,:3]*(1-m)+src[...,:3]*m
    t=np.linspace(0,np.pi,30); p=np.column_stack([cx+np.cos(t)*ww*.46,cy+5+np.sin(t)*hh*.2]); ln=np.zeros(a.shape,np.uint8)
    cv2.polylines(ln,[np.round(p*16).astype(np.int32)],False,255,6,cv2.LINE_AA,4); ln=cv2.GaussianBlur(ln.astype(np.float32)/255,(0,0),1)[...,None]
    c[...,:3]=c[...,:3]*(1-ln)+np.array([12,13,24])*ln; return c
def over(b,t): return t+b*(1-t[...,3:]/255)
def make(up,lo,blinking):
    U,L=up if not blinking else up,lo
    u,_=split(blink(U) if blinking else U); k=lo[1]; _,l=split(lo[0])
    p=over(l,shift(u,0,DIP[k])); a=p[...,3]>128; bot=np.where(a.any(1))[0][-1]
    s=SC*K; M=np.float32([[s,0,200*K-430*s],[0,s,(H-7)*K-(bot+1)*s]])
    big=cv2.warpAffine(cv2.GaussianBlur(p,(0,0),.5),M,(W*K,H*K),flags=cv2.INTER_LINEAR)
    al=big[...,3]/255; d=cv2.distanceTransform((al<.5).astype(np.uint8),cv2.DIST_L2,5)/K; e=np.clip((5.2-d)*K/2+.5,0,1)
    n,l_,st,_=cv2.connectedComponentsWithStats((e<.5).astype(np.uint8),connectivity=4)
    for i in range(1,n):
        if st[i,4]<80*K*K:e[l_==i]=1
    e=np.maximum(cv2.GaussianBlur(e,(0,0),.8),al); rgb=big[...,:3]+CREAM*(1-al[...,None])
    o=cv2.resize(np.dstack([rgb*e[...,None],e]),(W,H),interpolation=cv2.INTER_AREA); o[...,:3]/=np.maximum(o[...,3:],1e-3); o[...,3]*=255; return o.clip(0,255).round().astype(np.uint8)
n=lambda i:(N[i-1],(N[i-1],i)); a=lambda i,u=None:(A[(u or i)-1],(A[i-1],i))
SETS={'gem-note':[n(1),n(2),n(3),n(5),n(6),n(2),n(3),n(5)],
 'gem-arms':[a(1),a(2,3),a(3),a(5),a(6),a(2),a(3),a(5)],
 'gem-arms-smooth':[a(1),a(2,3),a(3),a(4),a(5),a(6),a(2),a(3),a(4),a(5)]}
if __name__=='__main__':
    root=Path(sys.argv[1]); rows=[]
    for s,fr in SETS.items():
        d=root/('walk-'+s); d.mkdir(parents=True,exist_ok=True); row=[]
        for i,(u,l) in enumerate(fr):
            for bl in(False,True):
                im=make(u,l,bl); cv2.imwrite(str(d/f'tabby-walk-{i+1:02d}{"-blink" if bl else ""}.webp'),cv2.cvtColor(im,cv2.COLOR_RGBA2BGRA),[cv2.IMWRITE_WEBP_QUALITY,93])
                if bl==(i==7): row.append(im)
        rows.append(row[:8])
    S=np.zeros((3*420,8*400,3),np.float32); S[:]=(120,150,120)
    for y,r in enumerate(rows):
        for x,im in enumerate(r): al=im[...,3:]/255.; S[y*420:y*420+420,x*400:x*400+400]=S[y*420:y*420+420,x*400:x*400+400]*(1-al)+im[...,:3]*al
    cv2.imwrite('/tmp/w/g.png',cv2.resize(S,None,fx=.625,fy=.625,interpolation=cv2.INTER_AREA)[...,::-1])
