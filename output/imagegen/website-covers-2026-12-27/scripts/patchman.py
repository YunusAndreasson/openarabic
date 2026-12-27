import cv2,numpy as np,sys
R='/home/yunus/Work/openarabic-web/docs/imagery/covers/ring.webp'
full=cv2.imread(R).astype(np.float32);X,Y=150,560;W,H=1672,941
ref=full[Y:Y+H,X:X+W].copy();im=cv2.imread(sys.argv[1]);im=cv2.resize(im,(W,H),interpolation=cv2.INTER_LANCZOS4)
g=lambda a:cv2.cvtColor(np.clip(a,0,255).astype(np.uint8),cv2.COLOR_BGR2GRAY)
# align on the background only
bg=np.full((H,W),255,np.uint8);bg[330:800,480:1330]=0
o=cv2.SIFT_create(6000);k1,d1=o.detectAndCompute(g(im),bg);k2,d2=o.detectAndCompute(g(ref),bg)
m=[a for a,b in cv2.BFMatcher().knnMatch(d1,d2,k=2) if a.distance<.75*b.distance]
A,inl=cv2.estimateAffinePartial2D(np.float32([k1[x.queryIdx].pt for x in m]),np.float32([k2[x.trainIdx].pt for x in m]),ransacReprojThreshold=2)
print(len(m),int(inl.sum()),A.round(4).tolist())
im=cv2.warpAffine(im,A,(W,H),flags=cv2.INTER_CUBIC,borderMode=cv2.BORDER_REPLICATE).astype(np.float32)
# region: old and new man with their shadows, found by difference
d=cv2.GaussianBlur(np.abs(cv2.GaussianBlur(im,(0,0),4)-cv2.GaussianBlur(ref,(0,0),4)).max(2),(0,0),3)
b=(d>9).astype(np.uint8);b[:300]=0;b[830:]=0;b[:,:440]=0;b[:,1400:]=0
b=cv2.morphologyEx(b,cv2.MORPH_CLOSE,np.ones((41,41),np.uint8));n,l,st,_=cv2.connectedComponentsWithStats(b);i=1+np.argmax(st[1:,4]);b=(l==i).astype(np.uint8);print('box',st[i])
b=cv2.dilate(b,cv2.getStructuringElement(cv2.MORPH_ELLIPSE,(45,45)));M=cv2.GaussianBlur(b.astype(np.float32),(0,0),13)
# match the light round the edge of the patch, spread smoothly inwards
ring=((M>.02)&(M<.35)).astype(np.float32);ring[d>9]=0;f=ring[...,None]*(ref-im);s=70
gain=cv2.GaussianBlur(f,(0,0),s)/(cv2.GaussianBlur(ring,(0,0),s)[...,None]+1e-4);im=im+np.clip(gain,-14,14)
M=M[...,None];full[Y:Y+H,X:X+W]=ref*(1-M)+im*M
cv2.imwrite('sit/ring-new.png',np.clip(full,0,255).astype(np.uint8))
