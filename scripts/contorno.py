"""Refaz o contorno do símbolo (src/logo.json) a partir do logo oficial em PNG, com quinas
arredondadas e curvas lisas. Uso: python contorno.py logo.png. Precisa de numpy, scipy,
scikit-image, Pillow e shapely."""
import sys
import numpy as np, json
from PIL import Image
from skimage import measure
from scipy.interpolate import splprep, splev
from shapely.geometry import Polygon, LineString, Point
a=np.asarray(Image.open(sys.argv[1]).convert('RGBA')).astype(float)[:345]; al=a[...,3]/255; rgb=a[...,:3]
cols={'cloud':(0x13,0xa3,0xdd),'ribbon':(0x3e,0x40,0x95),'squares':(0xf5,0x86,0x34)}
d=np.stack([np.linalg.norm(rgb-np.array(c),axis=2) for c in cols.values()],2); who=np.where(al>0.02,d.argmin(2),-1)
# quinas de verdade do logo, em pixels do arquivo oficial, na ordem do contorno
CORN={'cloud':[[(258,291.5),(384.5,135.5),(652,60),(604.5,60),(427,192.5),(295,283.5)],[(648.5,143.5),(683,143.5),(683,162),(769,255.5),(738.5,249.5),(625.5,220.5)]],'ribbon':[[(244.5,306),(512,328)]]}
KX,BX,KY,BY=0.01785697,-9.13385402,-0.01785707,5.90177397
def piece(p,tol=.13):
    seg=np.hypot(*np.diff(p,axis=0).T); s=np.r_[0,np.cumsum(seg)]; L=s[-1]; m=(s>2.2)&(s<L-2.2); q=p[m]
    if len(q)<6: q=p
    t=np.r_[0,np.cumsum(np.hypot(*np.diff(q,axis=0).T))]
    # reta?
    u=q[-1]-q[0]; n=np.array([-u[1],u[0]])/np.hypot(*u); 
    if np.abs((q-q[0])@n).max()<.3 and L<60:
        c=q.mean(0); v=np.linalg.svd(q-c)[2][0]; v*=np.sign(v@u); r=np.hypot(*u)/2; g=np.linspace(-r-6,r+6,60); return c+g[:,None]*v
    tck,uu=splprep(q.T,u=t,s=len(q)*tol**2,k=5); T=np.linspace(0,t[-1],int(t[-1]*2)); c=np.c_[splev(T,tck)]
    c=np.array(splev(T,tck)).T
    out=[]
    for e,sg in ((0,-1),(t[-1],1)): # segue a curvatura por mais 7 px além da quina
        P=np.array(splev(e,tck)); D=np.array(splev(e,tck,der=1)); 
        e2=e-sg*6; D2=np.array(splev(e2,tck,der=1)); D/=np.hypot(*D); D2/=np.hypot(*D2); k=np.arctan2(D2[0]*D[1]-D2[1]*D[0],D2@D)/6
        E=[]; ang=np.arctan2(D[1],D[0]); x=P.copy()
        if sg<0: k=-k; ang+=np.pi   # D2 está à frente
        for i in range(28): ang+=k*.25*(1 if sg>0 else 1); x=x+.25*np.array([np.cos(ang),np.sin(ang)]); E.append(x.copy())
        out.append(np.array(E))
    return np.vstack([out[0][::-1],c,out[1]])
def cut(A,B,c): # A termina e B começa perto da quina c
    X=LineString(A).intersection(LineString(B)); pts=[X] if X.geom_type=='Point' else list(getattr(X,'geoms',[]))
    pts=[np.array(p.coords[0]) for p in pts]; 
    if not pts: print('sem cruzamento',c); return np.array(c)
    return min(pts,key=lambda p:np.hypot(*(p-c)))
def ring(c,corn,r,rt,r2):
    p=c[:-1,::-1].copy(); ar=.5*np.sum(p[:,0]*np.roll(p[:,1],-1)-np.roll(p[:,0],-1)*p[:,1])
    I=[int(np.argmin(np.hypot(*(p-np.array(k)).T))) for k in corn]; n=len(p); fwd=((I[1]-I[0])%n)+((I[2]-I[1])%n if len(I)>2 else 0)<n
    if len(I)>2 and sum((I[(j+1)%len(I)]-I[j])%n for j in range(len(I)))!=n: p=p[::-1]; I=[n-1-i for i in I]
    S=[]
    for j in range(len(I)):
        b=(I[(j+1)%len(I)]-I[j])%n; S.append(piece(p[(I[j]+np.arange(b+1))%n]))
    Q=[cut(S[j-1],S[j],corn[j]) for j in range(len(S))]; out=[]
    for j,s in enumerate(S):
        A,B=Q[j],Q[(j+1)%len(Q)]; i0=np.argmin(np.hypot(*(s-A).T)); i1=np.argmin(np.hypot(*(s-B).T)); out+= [A[None],s[i0+1:i1]]
        print('  quina',corn[j],'->',A.round(1))
    P=np.vstack(out); P=np.c_[P[:,0]*KX+BX,P[:,1]*KY+BY]; g=Polygon(P); assert g.is_valid, shapely_why(g)
    op=lambda r: g.buffer(-r,quad_segs=40).buffer(r,quad_segs=40)
    h=op(r)
    for q in Q: # ponta fina: quina menor, para não encurtar o desenho
        x=Point(q[0]*KX+BX,q[1]*KY+BY)
        if h.distance(x)>r*.9: h=h.union(op(rt).intersection(x.buffer(1.1)))
    h=h.buffer(r2,quad_segs=40).buffer(-r2,quad_segs=40); assert h.geom_type=='Polygon',h.geom_type; print('  área',round(g.area,3),'->',round(h.area,3))
    return sample(np.array(h.exterior.coords)[:-1])
def shapely_why(g):
    from shapely.validation import explain_validity; return explain_validity(g)
def sample(P,step=.15,turn=.15):
    # reamostra fino e igual; depois, mais pontos só onde a curva aperta
    from scipy.ndimage import gaussian_filter1d as G
    Z=np.vstack([P,P[:1]]); s=np.r_[0,np.cumsum(np.hypot(*np.diff(Z,axis=0).T))]; n=int(s[-1]/.002); t=np.linspace(0,s[-1],n,endpoint=False); p=np.c_[np.interp(t,s,Z[:,0]),np.interp(t,s,Z[:,1])]
    q=np.c_[G(p[:,0],3,mode='wrap'),G(p[:,1],3,mode='wrap')]; v=np.roll(q,-1,0)-np.roll(q,1,0); an=np.unwrap(np.arctan2(v[:,1],v[:,0])); k=np.abs(np.roll(an,-3)-np.roll(an,3)); k=np.minimum(k,2*np.pi-k)/6
    w=np.maximum(.002/step,k/turn); w=G(w,14,mode='wrap'); c=np.r_[0,np.cumsum(w)]; N=2*int(np.ceil(c[-1]/2)); i=np.searchsorted(c,np.arange(N)*c[-1]/N); return q[np.minimum(i,n-1)]
old=json.load(open('src/logo.json')); out={'cloud':[],'ribbon':None,'squares':old['squares']}
for i,name in enumerate(('cloud','ribbon')):
    m=np.where(who==i,al,0); C=[c-2 for c in measure.find_contours(np.pad(m,2),.5) if len(c)>60]; C.sort(key=lambda c:-len(c))
    for c,k in zip(C,CORN[name]):
        print(name,len(c)); R=ring(c,k,.1 if name=='cloud' else .014,.042 if name=='cloud' else .014,.07 if name=='cloud' else .04); print('  pontos',len(R)); R=np.round(R,4).tolist()
        if name=='cloud': out['cloud'].append(R)
        else: out['ribbon']=R
json.dump(out,open('src/logo.json','w'),separators=(',',':'))
