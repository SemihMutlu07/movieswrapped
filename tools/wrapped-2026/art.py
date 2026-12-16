"""Draw the demo's background art into ./art (pip install cairocffi numpy opencv-python-headless)."""
import os
os.makedirs('art',exist_ok=True)
import cairocffi as C, numpy as np, cv2
rng=np.random.default_rng(3)
def mask(w,h,fn):
    s=C.ImageSurface(C.FORMAT_A8,w,h);c=C.Context(s);fn(c);s.flush()
    return np.frombuffer(s.get_data(),np.uint8).reshape(h,s.get_stride())[:,:w].astype(np.float32)/255
def P(c,pts,close=True):
    # catmull-rom through points
    n=len(pts);c.move_to(*pts[0])
    for i in range(n if close else n-1):
        p0,p1,p2,p3=pts[(i-1)%n],pts[i],pts[(i+1)%n],pts[(i+2)%n]
        c.curve_to(p1[0]+(p2[0]-p0[0])/6,p1[1]+(p2[1]-p0[1])/6,p2[0]-(p3[0]-p1[0])/6,p2[1]-(p3[1]-p1[1])/6,*p2)
    c.fill()
B=lambda a,s:cv2.GaussianBlur(a,(0,0),s)
def grad(v,stops):
    v=np.clip(v,0,1);xs=[s[0] for s in stops];return np.stack([np.interp(v,xs,[s[1][k] for s in stops]) for k in range(3)],-1)
hx=lambda s:tuple(int(s[i:i+2],16) for i in (1,3,5))
def ramp(*a): return [(p,hx(c)) for p,c in a]
def save(n,v,stops,g=.05,q=86):
    h,w=v.shape;no=B(rng.normal(0,1,(h,w)).astype(np.float32),.7);no/=no.std()
    img=grad(v+no*g*(.35+v),stops);cv2.imwrite(f'art/{n}.jpg',cv2.cvtColor(np.clip(img,0,255).astype(np.uint8),cv2.COLOR_RGB2BGR),[cv2.IMWRITE_JPEG_QUALITY,q])
def relief(m,s,lx,ly,lz=.5):
    d=cv2.distanceTransform((m>.5).astype(np.uint8),cv2.DIST_L2,5);H=B(np.sqrt(np.clip(d,0,s*4)*s),s*.35)
    gx=cv2.Sobel(H,cv2.CV_32F,1,0,ksize=5)/64;gy=cv2.Sobel(H,cv2.CV_32F,0,1,ksize=5)/64
    n=np.sqrt(gx*gx+gy*gy+1);L=np.array([lx,ly,lz]);L=L/np.linalg.norm(L);return np.clip((-gx*L[0]-gy*L[1]+L[2])/n,0,1)
def portrait():
    W,H=1100,1100;yy,xx=np.mgrid[0:H,0:W].astype(np.float32)
    # face looks left
    face=[(470,150),(405,215),(372,300),(362,352),(350,392),(330,434),(304,478),(304,502),(330,516),(338,534),(318,556),(312,574),(330,588),(320,604),(324,626),(346,640),(348,664),(346,700),(372,738),(430,752),(510,742),(566,726),(590,800),(580,900),(540,1000),(470,1110),(1110,1110),(960,960),(850,880),(800,760),(800,600),(780,380),(700,220),(580,140)]
    hair=[(400,235),(452,130),(560,66),(690,60),(820,130),(892,260),(900,420),(868,560),(820,650),(760,690),(716,640),(700,560),(660,500),(640,430),(590,400),(560,330),(500,300),(450,290),(416,300)]
    m=mask(W,H,lambda c:P(c,face));hm=mask(W,H,lambda c:P(c,hair))
    bg=.10+.62*np.exp(-(((xx-250)/330)**2+((yy-420)/430)**2))+.25*np.exp(-(((xx-900)/260)**2+((yy-200)/300)**2))
    for cx,cy,r,a in [(120,200,70,.18),(210,820,95,.13),(960,620,80,.12),(60,560,50,.15)]: bg+=a*B(((xx-cx)**2+(yy-cy)**2<r*r).astype(np.float32),6)
    f=relief(m,60,-.9,-.35,.35)*.75+relief(m,16,-.9,-.3,.4)*.25
    key=np.clip(1.15-(xx-320)/520,0.12,1.1);f=f*key
    def soft(pts,s,a):
        nonlocal f
        f+=a*B(mask(W,H,lambda c:P(c,pts)),s)
    soft([(372,392),(420,372),(486,384),(540,410),(480,430),(410,420)],12,-.42)   # eye socket
    soft([(372,352),(430,322),(510,336),(560,364),(500,352),(430,342)],5,-.75)     # brow
    soft([(376,414),(408,400),(452,402),(492,424),(452,420),(408,420)],2.5,-.85)     # lashes
    soft([(384,424),(410,418),(440,422),(420,434)],3,.25)
    soft([(330,500),(352,484),(372,502),(352,516)],7,-.38)                        # nostril
    soft([(316,562),(350,556),(388,574),(350,580),(326,576)],4,-.42)               # upper lip
    soft([(326,594),(352,590),(384,582),(360,612),(334,614)],5,-.2)
    soft([(328,587),(360,583),(400,579),(360,588)],2,-.6)
    soft([(372,730),(470,760),(590,728),(640,640),(650,760),(560,860),(440,800)],26,-.5) # jaw shadow
    soft([(400,470),(470,460),(520,520),(470,570),(410,540)],34,.16)
    ear=[(640,470),(680,452),(708,486),(700,540),(668,580),(646,560),(650,520)]
    em=mask(W,H,lambda c:P(c,ear));f=f*(1-B(em,2))+B(em,2)*(relief(em,20,-.9,-.3,.4)*.62)
    f-=.4*B(mask(W,H,lambda c:P(c,[(664,480),(688,486),(684,530),(666,548),(670,510)])),5)
    v=bg*(1-B(m,1.4))+np.clip(f,0,1)*B(m,1.4)
    # hair strands
    st=np.zeros((H,W),np.float32)
    for k in range(520):
        t=rng.uniform(0,1);a0=rng.uniform(2.5,6.6);cx,cy=690,330;r1=rng.uniform(120,285)
        pts=[(int(cx+r1*1.0*np.cos(a0+q*.085)+rng.normal(0,1)),int(cy+r1*1.02*np.sin(a0+q*.085))) for q in range(14)]
        cv2.polylines(st,[np.array(pts)],False,float(rng.uniform(.15,1)),1,cv2.LINE_AA)
    hl=relief(hm,60,-.7,-.7,.2);hv=.025+.34*st*hl**2*np.clip(1.2-(xx-420)/480,.1,1)+.10*hl**3
    def curls(c):
        for k in range(len(hair)):
            x0,y0=hair[k];x1,y1=hair[(k+1)%len(hair)]
            for q in np.linspace(0,1,4)[:-1]:
                x,y=x0+(x1-x0)*q,y0+(y1-y0)*q;r=rng.uniform(17,34);c.arc(x+rng.normal(0,5),y+rng.normal(0,5),r,0,7);c.fill()
        for x,y,r in [(418,262,30),(392,246,22),(452,300,24),(500,318,20),(430,212,34),(700,700,40),(742,724,44),(800,700,46),(846,640,44),(884,560,40)]: c.arc(x,y,r,0,7);c.fill()
    hm=np.maximum(hm,B(mask(W,H,curls),2)>.5).astype(np.float32)
    cu=mask(W,H,curls);hv=hv+.16*relief(cu,14,-.8,-.6,.15)**4*np.clip(1.25-(xx-380)/430,.06,1)*cu
    hb=B(hm,1.3);v=v*(1-hb)+hv*hb
    # dress
    dr=mask(W,H,lambda c:P(c,[(430,1110),(520,1010),(640,960),(780,900),(880,880),(1000,950),(1110,1010),(1110,1110)]));db=B(dr,2);v=v*(1-db)+db*(.03+.3*relief(dr,50,-.8,-.6,.2)**2)
    # earring
    for x,y,r,a in [(664,604,11,1),(664,630,17,.95),(664,660,11,.9)]:
        o=((xx-x)**2+(yy-y)**2<r*r).astype(np.float32);v+=B(o,1.2)*.55*a+B(o,16)*.5
    v*=1-.35*((xx/W-.45)**2+(yy/H-.45)**2)
    save('hero',np.clip(v,0,1)**1.05,ramp((0,'#070208'),(.18,'#3A0614'),(.42,'#A3161A'),(.68,'#F0431C'),(.88,'#FF9A4A'),(1,'#FFE3BC')),.032)
    return v
def ridge(W,y,a,s,seed):
    r=np.random.default_rng(seed);x=np.arange(W);o=np.zeros(W)
    for k in range(1,7): o+=a/k*np.sin(x*s*k*1.7+r.uniform(0,6))
    return y+o
def person(c,x,y,s,kind='stand'):
    c.save();c.translate(x,y);c.scale(s,s)
    c.arc(0,-92,9,0,7);c.fill()
    if kind=='stand':
        P(c,[(-5,-84),(5,-84),(15,-76),(18,-46),(12,-44),(12,-30),(16,0),(4,0),(1,-28),(-2,0),(-13,0),(-11,-30),(-12,-44),(-18,-46),(-14,-76)])
    if kind=='dress':
        P(c,[(-9,-104),(8,-103),(11,-88),(7,-80),(13,-74),(10,-50),(22,-6),(0,-2),(-22,-6),(-10,-50),(-13,-74),(-8,-80),(-12,-92)])
    c.restore()
def sit(c,x,y,s,f):
    c.save();c.translate(x,y);c.scale(s*f,s);c.arc(2,-66,10,0,7);c.fill()
    P(c,[(-4,-57),(8,-56),(14,-46),(13,-18),(34,-30),(42,-24),(44,0),(36,0),(34,-16),(14,2),(-12,2),(-14,-26),(-12,-48)]);c.restore()
def land(n,seed,stops,sun,ppl,ry=(520,640,760),star=False,W=720,H=1080):
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32);sx,sy,sr=sun
    v=.16+.45*np.exp(-((yy-ry[0])/260)**2)+.5*np.exp(-(((xx-sx)**2+(yy-sy)**2)/(sr*3.2)**2))
    v+=.55*B(((xx-sx)**2+(yy-sy)**2<sr*sr).astype(np.float32),2)
    cl=cv2.resize(rng.normal(0,1,(14,5)).astype(np.float32),(W,H),interpolation=cv2.INTER_CUBIC);v+=.06*cl*(yy<ry[0])
    if star:
        for _ in range(160): v[rng.integers(0,ry[0]-60),rng.integers(0,W)]+=rng.uniform(.3,.9)
    for k,y in enumerate(ry):
        r=ridge(W,y,26+10*k,.006,seed+k);g=(yy>r[None,:]).astype(np.float32);tone=[.30,.17,.045][k]+.13*np.exp(-(yy-r[None,:])/46)*(k<2);v=v*(1-B(g,1.2))+tone*B(g,1.2)
    m=mask(W,H,ppl);rim=np.clip(B(m,1)-np.roll(B(m,3),(3,-4 if sx<W/2 else 4),(0,1)),0,1);v=v*(1-B(m,.8))+.02*B(m,.8)+rim*.5
    save(n,np.clip(v,0,1),stops,.034)
VI=ramp((0,'#08040F'),(.2,'#2A1065'),(.45,'#6B34D6'),(.7,'#C77BF2'),(1,'#FFE6FA'))
BL=ramp((0,'#02060F'),(.2,'#0B2552'),(.45,'#1F62B8'),(.75,'#8FC7F2'),(1,'#F6FBFF'))
OR=ramp((0,'#0A0306'),(.2,'#53101A'),(.45,'#D2401E'),(.7,'#FF9A3D'),(1,'#FFF0C9'))
GR=ramp((0,'#020A08'),(.2,'#0C3B30'),(.5,'#2E8F63'),(.78,'#B7DE9A'),(1,'#FBFFE8'))
MA=ramp((0,'#0B0310'),(.2,'#4A0E5C'),(.45,'#C22BB4'),(.72,'#FF8AD0'),(1,'#FFF0F4'))
portrait()
land('hill',3,VI,(520,330,60),lambda c:(sit(c,300,770,2.3,1),sit(c,470,764,2.3,-1)),(560,680,762))
land('lake',11,MA,(220,360,74),lambda c:person(c,400,800,2.5),(520,640,800))
land('moon',21,BL,(480,260,70),lambda c:person(c,230,842,1.9,'dress'),(600,720,840),True)
land('sun',31,OR,(360,430,150),lambda c:(person(c,310,792,2.6),person(c,392,792,2.5,'dress')),(540,660,790))
land('field',41,GR,(560,240,60),lambda c:(person(c,250,900,1.3,'dress'),person(c,300,900,1.35)),(560,700,820))
def cinema(W=720,H=1080):
    yy,xx=np.mgrid[0:H,0:W].astype(np.float32);v=.05+.9*B(((xx>70)&(xx<650)&(yy>190)&(yy<520)).astype(np.float32),3)*(.55+.4*np.exp(-((xx-260)**2+(yy-330)**2)/60000))+.35*B(((xx>70)&(xx<650)&(yy>190)&(yy<520)).astype(np.float32),70)
    def aud(c):
        for r,(y,s,n) in enumerate([(700,1.0,8),(840,1.5,6),(1030,2.2,4)]):
            for k in range(n+1):
                x=(k+.5*(r%2))*W/n+rng.normal(0,8);c.arc(x,y-34*s,24*s,0,7);c.fill();P(c,[(x-40*s,y+30*s),(x-34*s,y-4*s),(x,y-14*s),(x+34*s,y-4*s),(x+40*s,y+30*s),(x+44*s,y+220*s),(x-44*s,y+220*s)])
    m=mask(W,H,aud);b=B(m,1.4);rim=np.clip(b-np.roll(B(m,4),7,0),0,1);v=v*(1-b)+.02*b+rim*.38*np.exp(-((yy-690)/90)**2);save('cinema',np.clip(v,0,1),OR,.034)
cinema()
W=H=1
