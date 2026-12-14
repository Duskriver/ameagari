"""Generate original architectural surfaces. Run with Python 3 + Pillow and NumPy."""
from pathlib import Path
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
out = Path(__file__).resolve().parent.parent / 'public' / 'assets'
out.mkdir(exist_ok=True,parents=True)
rng = np.random.default_rng(517)
def canvas(w,h):
    global W,H,X,Y
    W,H=w,h
    Y,X = np.mgrid[0:1:1j*h,0:1:1j*w].astype('f')
def noise(x,y=None):
    if y is None: y=round(H*x/W)
    field = rng.standard_normal((max(y,2),x),dtype='f')
    return np.asarray(Image.fromarray(field).resize((W,H),Image.Resampling.BICUBIC))
def clamp(a): return np.clip(a,0,1)
def save(name,a,q=91):
    Image.fromarray(a.clip(0,255).astype(np.uint8)).save(out / ('hm-'+name+'.jpg'),quality=q,optimize=True)
def rgb(r,g,b):return np.dstack([r,g,b])
canvas(2048,768)
f=noise(W)
gr=noise(820)
dirt=noise(16)*.42+noise(30)*.32+noise(52)*.25+noise(116)*.2+noise(256)*.18+noise(520)*.1
erosion=np.maximum(0,noise(1150)+gr*.38-.95)
for j in range(2):
    # 400 x 200 cast concrete units. Vary courses and rainwater deposits.
    rows=6
    x=16*X+.002*(gr+f)
    y=rows*Y+.004*(gr+f)
    if j==0: x+=np.floor(y.clip(.01,rows-.01))*.5
    def edge(t):
        return np.minimum(t%1,1-t%1)
    seam=np.minimum(edge(y)*.5,edge(x))
    gap=clamp(1.15-seam*126)
    lip=clamp((seam-.003)*250)*clamp(1.4-seam*80)
    value=rng.normal(0,8,(rows,17))[np.floor(y).astype(int).clip(0,rows-1),np.floor(x).astype(int)%17]
    patch=clamp(.4+noise(67,3)*.34+noise(125,5)*.20+noise(505,6)*.1+noise(13,2)*.4+dirt*.25)
    streaks=np.exp(-Y*8)*(.4+patch*1.8)+patch*np.exp(-Y*3.0)+np.exp(-Y*48)*.65
    grime=clamp((Y-.80)*5 + dirt*.28 + gr*.045)
    moss=clamp((Y-.92)*8+noise(24,7)*.30+gr*.12+f*.10-dirt*.20)*grime
    base=202+value+dirt*16+f*16+gr*10-erosion*35-32*streaks-54*grime-80*gap+(y%1<.5)*lip*30-(y%1>.5)*lip*26
    base*=1-moss*.50
    save('block'+str(j),rgb(base-18*moss,base+2+3*moss,base-7-25*moss-5*grime))
    save('relief'+str(j),160+gr*9+f*7-erosion*14-104*gap-22*lip+value)
canvas(2048,1536)
f=noise(W)
stucco=noise(13)*.58+noise(32)*.44+noise(70)*.33+noise(180)*.19+noise(412)*.18+noise(960)*.13
channels=clamp(.1+noise(240,7)*.2+noise(560,11)*.15+noise(49,4)*.42+stucco*.34)
decay=clamp(.2+noise(39,5)*.44+stucco*.22+f*.075)
drips=channels*np.exp(-Y*3)+decay*np.exp(-Y*6)
drips+=channels*decay*np.exp(-Y*4)
grime=clamp((Y-.88+decay*.06+stucco*.034)*8)
base=232+stucco*9+f*7.5-54*drips-62*grime-33*np.exp(-Y*9)-12*np.exp(-(1-Y)*43)
save('mortar',rgb(base,base-2,base-5-grime*9-drips*5),83)
pv=stucco[:850,:850]
stone=209+pv*14+f[:850,:850]*14-np.maximum(0,f[:850,:850]-1.22)*24
save('stone',rgb(stone,stone-2,stone-9),85)
canvas(2048,896)
f=noise(W)
gr=noise(12,650)+noise(50,820)*.74+noise(76,340)*.6
t=Y*15+noise(16,7)*.005+f*.001
course=t%1
shade=rng.normal(0,18,(16,))[t.astype(int).clip(0,15)]
bleach=clamp(.6*noise(14,12)+.15*gr+.7*Y)
ao=np.exp(-course*12)
boards=157+shade+gr*9+f*5+noise(22,24)*12+noise(13,132)*11-ao*72-(course<.045)*37+(course>.95)*10-43*np.exp(-Y*8)-37*np.exp(-(1-Y)*5)
save('cedar',rgb(boards*1.1-bleach*15,boards*.79+bleach*7,boards*.57+bleach*27))
canvas(768,512)
for i in range(4):
    # Translucent fusuma, hanging lamps and domestic furniture seen through curtains.
    silhouette=Image.new('L',(W,H))
    draw=ImageDraw.Draw(silhouette)
    for j in range(12):
        x=rng.integers(-170,W)
        y=rng.integers(318,510)
        draw.rectangle((x,y,x+rng.integers(40,180),H),fill=int(rng.integers(56,145)))
    if i%2==0:
        draw.rectangle((W*.72,H*.24,W,H),fill=80)
        for j in range(5):
            y=132+88*j
            draw.rectangle((W*.72,y,W,y+7),fill=160)
            for x in range(int(W*.72),W,21):
                draw.rectangle((x,y-rng.integers(30,82),x+17,y),fill=int(rng.integers(40,139)))
    u=.34 if i%2==0 else .6
    light=np.exp(-((X-u)**2*7+(Y-.19)**2*4))
    if i<3:
        draw.line((W*u,0,W*u,76),fill=170,width=4)
        draw.polygon([(u*W-54,97),(u*W-10,63),(u*W+10,63),(u*W+54,97)],fill=163)
        light+=np.exp(-((X-u)**2*156+(Y-.213)**2*780))
    fabric=X*(135+i*23)+noise(17,2)*2+noise(5,3)*.37
    folds=np.sin(fabric)+.6*np.sin(fabric*2+.8)+.4*np.cos(fabric*3)
    curtain=clamp(8*(abs(X-.5)-.15+.075*np.cos(Y*5))) if i%2==0 else 1
    edges=clamp((X*.97)**8+(1-X)**8+(1-Y)**9+Y**7)
    body=150+light*97-folds*19*curtain-curtain*23-edges*31+noise(4)*10+noise(W)*3
    body-=np.asarray(silhouette.filter(ImageFilter.GaussianBlur(7+i*2))) * .65
    save('room'+str(i),body,89)
