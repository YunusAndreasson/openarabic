# Lays the rescanned pieces back on the original: aligned by optical flow, given its large-scale light, feathered at the seams.
import sys,cv2,numpy as np
from pathlib import Path
S=Path(__file__).parent;sys.path.insert(0,str(S))
from fine import PICK,pieces
Z=1672/900;W,H=round(1672*Z),round(941*Z)
def one(k):
  base=cv2.imread(str(S/f'hold/{PICK[k]}.png')).astype(np.float32);big=cv2.resize(base,(W,H),interpolation=cv2.INTER_LANCZOS4)
  acc=np.zeros((H,W,3),np.float32);wt=np.zeros((H,W,1),np.float32);result=None;rep=[]
  P=pieces(k)
  for n,(x,y) in enumerate(P):
    f=S/f'fine/out/{k}-{n}.png'
    if not f.exists(): rep.append(f'{n}:missing');continue
    im=cv2.resize(cv2.imread(str(f)),(1672,941),interpolation=cv2.INTER_LANCZOS4).astype(np.float32)
    X,Y=min(round(x*Z),W-1672),min(round(y*Z),H-941);ref=big[Y:Y+941,X:X+1672]
    g=lambda a:cv2.GaussianBlur(cv2.cvtColor(np.clip(a,0,255).astype(np.uint8),cv2.COLOR_BGR2GRAY),(0,0),2)
    flow=cv2.DISOpticalFlow_create(cv2.DISOPTICAL_FLOW_PRESET_MEDIUM).calc(g(ref),g(im),None);med=np.median(flow.reshape(-1,2),axis=0);flow=cv2.GaussianBlur(med+np.clip(flow-med,-4,4).astype(np.float32),(0,0),40)
    yy,xx=np.mgrid[0:941,0:1672].astype(np.float32);im=cv2.remap(im,xx+flow[...,0],yy+flow[...,1],cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE)
    lo=lambda a:cv2.GaussianBlur(a,(0,0),28);im=im+lo(ref)-lo(im)
    m=np.ones((941,1672),np.float32)
    edge=110 if n<4 else 150
    rx=np.minimum(xx/edge,1) if X>0 else np.ones_like(xx);rX=np.minimum((1671-xx)/edge,1) if X+1672<W else np.ones_like(xx)
    ry=np.minimum(yy/edge,1) if Y>0 else np.ones_like(xx);rY=np.minimum((940-yy)/edge,1) if Y+941<H else np.ones_like(xx)
    m=(rx*rX*ry*rY);m=(m*m*(3-2*m))[...,None]+1e-4*(n<4)
    if n<4: acc[Y:Y+941,X:X+1672]+=im*m;wt[Y:Y+941,X:X+1672]+=m
    else:
      if result is None: result=np.where(wt>0,acc/np.maximum(wt,1e-6),big)
      result[Y:Y+941,X:X+1672]=result[Y:Y+941,X:X+1672]*(1-m)+im*m
    rep.append(f'{n}: moved {np.abs(flow).mean():.1f}/{np.abs(flow).max():.1f}px diff {np.abs(g(im).astype(float)-g(ref)).mean():.1f}')
  if result is None: result=np.where(wt>0,acc/np.maximum(wt,1e-6),big)
  cv2.imwrite(str(S/f'fine/{k}.png'),np.clip(result,0,255).astype(np.uint8));print(k,W,H,rep)
for k in sys.argv[1:] or PICK: one(k)
