import cv2,numpy as np
G='/mnt/project-files/tabby-walk/gemini/'
def key(im):
    a=im[...,::-1].astype(np.float32); r,g,b=a[...,0],a[...,1],a[...,2]; ex=g-np.maximum(r,b)
    al=np.clip(1-(ex-30)/110,0,1); out=a.copy(); out[...,1]=np.where(ex>0,np.minimum(g,np.maximum(r,b)*1.0+np.minimum(ex,12)*0),g)
    # unmix green from edge pixels
    m=(al>.02)&(al<.98); bg=np.array([10,254,8],np.float32); u=(a-bg*(1-al[...,None]))/np.maximum(al[...,None],.05); u[...,1]=np.minimum(u[...,1],np.maximum(u[...,0],u[...,2])); out=np.where(m[...,None],u,out).clip(0,255)
    solid=(al>.5).astype(np.uint8); n,l,s,_=cv2.connectedComponentsWithStats(solid); 
    k=np.zeros_like(solid)
    for i in range(1,n):
        if s[i,4]>400:k[l==i]=1
    al=al*cv2.dilate(k,np.ones((5,5),np.uint8)); return np.dstack([out,al*255])
def cells(f):
    im=cv2.imread(G+f); H,W=im.shape[:2]; o=[]
    for i in range(6):
        y,x=divmod(i,3); o.append(key(im[y*H//2:(y+1)*H//2,x*W//3:(x+1)*W//3]))
    return o
def headbox(c):
    a=c[...,3]>128; ys=np.where(a.any(1))[0]; t=ys[0]; return t
def align(cs,ref=None):
    ref=cs[0] if ref is None else ref
    t=headbox(ref); a=ref[t:t+270,...,3]>128; xs=np.where(a.any(0))[0]; x0,x1=xs[0],xs[-1]
    T=(ref[t:t+270,x0:x1+1,:3]*(ref[t:t+270,x0:x1+1,3:]/255)).astype(np.uint8); out=[]
    for c in cs:
        I=(c[...,:3]*(c[...,3:]/255)).astype(np.uint8); r=cv2.matchTemplate(I,T,cv2.TM_CCOEFF_NORMED); _,v,_,p=cv2.minMaxLoc(r); out.append((p[0]-x0,p[1]-t,round(v,3)))
    return out
if __name__=='__main__':
    ref=cells('notebook-6-poses.jpeg')[0]
    for f in('notebook-6-poses.jpeg','arms-6-poses.jpeg'):
        cs=cells(f); al=align(cs,ref)
        for c,(dx,dy,v) in zip(cs,al):
            ys,xs=np.where(c[...,3]>128); bot=ys.max(); print(f[:5],(dx,dy,v),'top',ys.min()-dy,'bottom',bot-dy,'height',bot-ys.min(), 'foot x',xs[ys>bot-25].min()-dx,xs[ys>bot-25].max()-dx)
        s=np.zeros((560,6*600,3),np.uint8); s[:]=(120,150,120)
        for i,(c,(dx,dy,v)) in enumerate(zip(cs,al)):
            M=np.float32([[1,0,-dx-120],[0,1,-dy-240]]); w=cv2.warpAffine(c,M,(600,560)); a=w[...,3:]/255; s[:,i*600:(i+1)*600]=s[:,i*600:(i+1)*600]*(1-a)+w[...,:3]*a
        cv2.imwrite('/tmp/w/legs-'+f[:4]+'.png',cv2.resize(s,None,fx=.55,fy=.55,interpolation=cv2.INTER_AREA)[...,::-1])
