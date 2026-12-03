"""Original upholstery, stone, flatweave and tabletop artwork for the coffee nook."""
from pathlib import Path
import math
import numpy as np
from PIL import Image, ImageDraw, ImageFont

OUT=Path(__file__).resolve().parent/'textures'


def window_fabrics():
    rng=np.random.default_rng(5731)
    for filename,w,h,base in [('bench-twill.jpg',512,512,(97,113,78)),
                              ('bench-ticking.jpg',768,512,(204,139,157))]:
        y,x=np.mgrid[:h,:w]
        warp=np.cos(x*math.tau/4.0);weft=np.cos(y*math.tau/4.0)
        twill=np.where((x//4+y//4)%4<2,warp,weft)
        yarn=twill*5.2+.95*(warp+weft)+rng.normal(0,2.2,(h,w))
        color=np.empty((h,w,3));color[:]=base
        if filename=='bench-ticking.jpg':
            for u,width,tone in [(.195,.024,(235,191,193)),(.224,.004,(155,89,112)),
                                 (.239,.005,(237,198,198)),(.798,.011,(235,191,193)),
                                 (.817,.003,(155,89,112))]:
                color[np.abs((x+.5)/w-u)<width/2]=tone
        Image.fromarray(np.uint8(np.clip(color+yarn[:,:,None],0,255))).save(OUT/filename,quality=91)


def matcha():
    rng=np.random.default_rng(932)
    n=448
    y,x=np.mgrid[:n,:n]
    u=(x+.5)/n*2-1;v=(y+.5)/n*2-1
    r=np.hypot(u,v);theta=np.arctan2(v,u)
    edge=np.clip((r+.027*np.sin(6*theta)-.78)*5,0,1)
    grain=rng.normal(0,2.9,(n,n))+.9*np.sin(19*r+3*np.sin(5*theta))
    pixels=np.array([135,162,72])+grain[:,:,None]+edge[:,:,None]*[34,31,29]
    im=Image.fromarray(np.uint8(np.clip(pixels,0,255)));d=ImageDraw.Draw(im)
    for _ in range(4000):
        a=rng.uniform(0,math.tau)
        radius=(rng.uniform(.79,.99) if rng.random()<.67 else math.sqrt(rng.random()))
        cx=n*(1+radius*math.cos(a))/2;cy=n*(1+radius*math.sin(a))/2
        s=rng.choice([.55,.8,1.2,1.7,2.1])
        d.ellipse((cx-s,cy-s,cx+s,cy+s),fill=(157,177,98),outline=(181,196,121))
    im.save(OUT/'lounge-matcha.jpg',quality=92)


def build(fabrics_only=False):
    window_fabrics()
    rng=np.random.default_rng(419)
    def noise(w,h,nx,ny):
        a=rng.integers(0,256,(ny,nx),dtype=np.uint8)
        return np.asarray(Image.fromarray(a).resize((w,h),Image.Resampling.BICUBIC))/127.5-1
    def color(name,pixels):
        Image.fromarray(np.uint8(np.clip(pixels,0,255))).save(OUT/name,quality=91)
    h=w=384
    y,x=np.mgrid[0:h,0:w]
    yarn=(5*np.sin((x+.4*np.sin(y*.42))*math.tau/5.1)+3*np.cos(y*math.tau/4.7)
          +4.7*noise(w,h,95,49)+rng.normal(0,1.8,(h,w)))
    for name,base in [('moss',(97,113,78)),('flax',(204,139,157))]:
        color('lounge-'+name+'.jpg',np.array(base)+yarn[:,:,None]*[.95,1,.84])
    if fabrics_only:
        return
    w,h=1024,640
    y,x=np.mgrid[0:h,0:w];u=x/w;v=y/h
    grain=v+.20*u+.035*np.sin(6*u+4*v)+.032*noise(w,h,9,7)
    sediment=5.4*noise(w,h,10,13)+3*noise(w,h,58,46)+1.8*np.cos(grain*65)
    for band in (.21,.38,.57,.62,.86,1.08):
        sediment-=9*np.exp(-((grain-band)/.0019)**2)
    pores=(rng.random((h,w))>.992)*rng.uniform(9,32,(h,w))
    color('lounge-limestone.jpg',np.array([201,186,158])+(sediment-pores+rng.normal(0,1.3,(h,w)))[:,:,None]*[1,.95,.8])
    w,h=1200,804
    y,x=np.mgrid[0:h,0:w]
    u=np.minimum(x,w-1-x)/w
    v=np.minimum(y,h-1-y)/h
    pile=(rng.normal(0,2.2,(h,w))+2.7*noise(w,h,160,107)+3.1*np.sin(y*1.55)+1.8*np.sin(x*2.05))
    pixels=np.zeros((h,w,3))+[143,131,106]
    # A small broken twill and asymmetric selvage stripes. The middle stays quiet.
    twill=((x//3+y//3)%7<2)
    pixels+=twill[:,:,None]*[4,4,2]
    for edge,thick,col in [(.035,.003,(87,91,69)),(.045,.002,(191,174,137)),
                             (.058,.008,(106,105,79)),(.073,.002,(170,143,103))]:
        pixels[np.abs(u-edge)<thick]=col
    pixels[v<.008]=[111,105,84]
    color('lounge-flatweave.jpg',pixels+pile[:,:,None])
    # The latte has a hand-poured milk rosetta. The second cup has whisked foam.
    matcha()
    n=448;y,x=np.mgrid[0:n,0:n];u=(x+.5-n/2)/(n/2);v=(y+.5-n/2)/(n/2)
    r=np.hypot(u,v);theta=np.arctan2(v,u)
    ripple=.018*np.sin(5*theta)+.012*np.sin(13*theta)+.015*noise(n,n,12,12)
    ring=np.clip((r+ripple-.76)*5.8,0,1) * np.clip((1.01-r)*14,0,1)
    base=np.array([151,94,54])
    c=base+ring[:,:,None]*[58,60,49]
    c+= (3.7*noise(n,n,20,20)+rng.normal(0,1.4,(n,n)))[:,:,None]
    im=Image.fromarray(np.uint8(np.clip(c,0,255)))
    d=ImageDraw.Draw(im)
    def p(x,y):return (int(n*(.50+x*.5)),int(n*(.50+y*.5)))
    for i in range(7):
        cy=.38-i*.115;span=.48*(1-i*.100)
        for s in (-1,1):
            a=[p(s*(span*t),cy-.040*t-.145*math.sin(math.pi*t)) for t in np.linspace(0,1,30)]
            b=[p(s*(span*t),cy-.040*t-.065*math.sin(math.pi*t)+.040*(1-t)) for t in np.linspace(1,0,30)]
            d.polygon(a+b,fill=(225+i,198+i,158+i))
    d.polygon([p(-.033,-.36),p(.030,-.40),p(.013,.40),p(.035,.60)],fill=(241,219,185))
    im.save(OUT/'lounge-latte.jpg',quality=92)
    sketchbook()


def sketchbook():
    w,h=384,512
    y,x=np.mgrid[:h,:w]
    fibers=(2.6*np.sin(x*2.8)+2.1*np.sin(y*2.71)+np.random.default_rng(792).normal(0,1.9,(h,w)))[:,:,None]
    im=Image.fromarray(np.uint8(np.clip(np.array([85,70,85])+fibers,0,255)));d=ImageDraw.Draw(im)
    gold=(220,180,124)
    d.line((31,0,31,h),fill=(63,53,66),width=3)
    d.rounded_rectangle((69,67,329,439),radius=13,outline=gold,width=2)
    def font(size):
        try: return ImageFont.truetype('segoeui.ttf',size)
        except OSError: return ImageFont.load_default()
    d.text((199,108),'MARK ERICK',font=font(29),fill=gold,anchor='mm')
    d.text((199,148),'DRAWING BOOK',font=font(24),fill=(239,208,167),anchor='mm')
    # A loose portrait and colour swatches suggest an everyday drawing book.
    def stroke(segments,color=gold,width=2):
        points=[]
        for a,b,c,e in segments:
            for t in np.linspace(0,1,18):
                s=1-t
                points.append(tuple(s**3*a[i]+3*s*s*t*b[i]+3*s*t*t*c[i]+t**3*e[i] for i in range(2)))
        d.line(points,fill=color,width=width,joint='curve')

    stroke([((136,355),(108,307),(119,233),(158,209)),((158,209),(177,188),(221,191),(244,215)),
            ((244,215),(256,229),(259,250),(256,263))],width=3)
    stroke([((232,223),(234,239),(245,247),(244,263)),((244,263),(244,277),(261,282),(258,290)),
            ((258,290),(257,293),(248,294),(245,293)),((245,293),(249,302),(243,304),(243,313)),
            ((243,313),(238,335),(213,325),(205,320))],width=3)
    stroke([((171,209),(143,227),(144,264),(154,290)),((154,290),(164,317),(152,328),(164,350))])
    stroke([((219,214),(200,199),(168,216),(168,253)),((168,253),(165,276),(180,302),(176,317)),
            ((176,317),(172,337),(178,342),(185,350))],color=(177,139,112))
    stroke([((221,260),(227,256),(234,257),(239,260)),((239,260),(236,262),(231,264),(229,263))])
    stroke([((221,251),(228,247),(234,247),(239,251))],width=1)
    stroke([((206,320),(208,332),(200,344),(200,347)),((200,347),(218,352),(233,355),(248,369))])
    stroke([((185,337),(179,352),(156,359),(146,374)),((146,374),(162,368),(183,368),(200,347))],width=2)
    for i,color in enumerate(((174,106,117),(198,159,108),(111,150,140))):
        x=173+25*i
        stroke([((x,398),(x+5,392),(x+11,393),(x+15,393))],color=color,width=5)
    im.save(OUT/'lounge-sketchbook.jpg',quality=93)


if __name__=='__main__':
    build()
