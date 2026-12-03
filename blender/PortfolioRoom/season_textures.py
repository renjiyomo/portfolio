"""Regenerate the original textures used by season_portal.py (requires Pillow)."""

from pathlib import Path
import math
import random

from PIL import Image, ImageDraw


TEXTURES = Path(__file__).resolve().parent / "textures"


def fir_spray():
    rng = random.Random(8147)
    w,h=384,640
    image=Image.new("RGBA",(w,h),(61,96,73,0))
    draw=ImageDraw.Draw(image)
    def stem(t):
        return (192+9*math.sin(4*t),623-596*t)
    draw.line([stem(k/48) for k in range(49)],fill=(108,99,64,255),width=7)
    # Rounded, forward-swept needles. Paler ridges catch the light at twig tips.
    for j in range(24):
        t=(j+.12)/24
        for sign in (-1,1):
            bx,by=stem(t);by+=sign*4+rng.uniform(-2,2)
            reach=(26+126*math.sin(math.pi*(.16+.84*t))**.72)*rng.uniform(.94,1.04)
            dx=sign*reach;dy=-reach*(.64+.38*t+rng.uniform(-.035,.035))-10
            k=rng.randint(-11,15)+int(17*t)
            col=(48+k,88+k,63+k,255)
            # Each flattened needle tapers at both ends. Keep transparent
            # space between pairs even when this twig covers only 40 pixels.
            mx=bx+dx*.54;my=by+dy*.39
            tx=bx+dx;ty=by+dy
            draw.polygon([(bx,by+1),(mx,my+4),(tx,ty+1),(tx+sign,ty-2),
                          (mx,my-4),(bx,by-2)],fill=col)
            draw.line([(bx,by-1),(mx,my-2),(tx,ty-1)],fill=(col[0]+28,col[1]+27,col[2]+22,255),width=2)
            if j%2==0:
                # Short needles swept forward on the upper face of the shoot.
                vx=bx+dx*.40;vy=by+dy*1.09-25
                draw.polygon([(bx-2,by),(bx+dx*.20,by+dy*.41-7),(vx,vy),
                              (bx+dx*.20+sign*5,by+dy*.41-6),(bx+2,by)],fill=(col[0]+11,col[1]+16,col[2]+13,255))
    image.save(TEXTURES/'fir-spray.png',optimize=True)


def wrapping():
    n=384
    for kind,base,ink in [('botanical',(228,214,182),(87,112,81)),
                          ('wine',(125,46,55),(173,91,87)),
                          ('pine',(48,88,76),(176,155,99))]:
        im=Image.new('RGB',(n,n),base);d=ImageDraw.Draw(im)
        if kind=='wine':
            for q in range(-n,2*n,96):
                for shift,width in [(0,5),(9,2),(48,1)]:
                    d.line((q+shift,0,q+shift,n),fill=ink,width=width)
                    d.line((0,q+shift,n,q+shift),fill=ink,width=width)
        else:
            for row in range(-1,5):
                for col in range(-1,5):
                    x=col*96+48*(row%2)+25;y=row*96+26
                    if kind=='pine':
                        for k in range(4):
                            a=k*math.pi/4;l=11 if k%2==0 else 5
                            dx=l*math.cos(a);dy=l*math.sin(a)
                            d.line((x-dx,y-dy,x+dx,y+dy),fill=ink,width=2)
                        d.ellipse((x+31,y+24,x+34,y+27),fill=ink)
                    else:
                        sign=(-1)**(row+col)
                        d.line((x-9*sign,y+21,x+8*sign,y-18),fill=ink,width=2)
                        for j in range(6):
                            px=x+sign*(6-j*2.7);py=y-13+j*5
                            d.line([(px-12*sign,py-8),(px,py),(px+13*sign,py-5)],fill=ink,width=2)
                        for dx,dy in [(11,13),(16,16),(10,18)]:
                            d.ellipse((x+dx,y+dy,x+dx+4,y+dy+4),fill=(160,82,73))
        im.save(TEXTURES/('gift-'+kind+'.png'),optimize=True)


def obsidian():
    rng = random.Random(381)
    image = Image.new("RGB", (16, 16))
    pixels = image.load()
    for y in range(16):
        for x in range(16):
            vein = math.sin(x*.92 + math.sin(y*.81)*1.13) + .77*math.cos(y*.71 - x*.42)
            shade = int(vein*4.8 + rng.uniform(-3, 3))
            grain = rng.randrange(3)
            pixels[x,y] = (31+shade+grain, 20+shade, 36+shade+grain)
    brush = ImageDraw.Draw(image)
    for _ in range(19):
        x, y = rng.randrange(16), rng.randrange(16)
        tone = rng.choice([(46,34,56),(62,43,74),(38,27,45),(53,36,65)])
        brush.rectangle((x,y,x+rng.choice((0,0,1)),y+rng.choice((0,0,1))), fill=tone)
    image.save(TEXTURES / "obsidian-grain.png", optimize=True)


def portal_frame(phase):
    rng = random.Random(1439)
    image = Image.new("RGB", (32, 48))
    for y in range(48):
        for x in range(32):
            px, py = (x-19.5)/16, (y-24.5)/16
            theta = math.atan2(py, px)
            radius = (abs(px)**3.8 + abs(py)**3.8)**(1/3.8)
            wave = math.cos(2*math.pi*radius*1.41 - theta - phase + .35*math.sin(px*3.2+py*1.3))
            band = max(0, min(1, (wave+.55)/1.55))
            band = round(band*6)/6
            eddies=.5+.5*math.sin(x*.58+math.sin(y*.43+phase)*1.17+math.cos(y*.63-x*.28-phase))
            radiance = .13 + .43*band + .16*eddies + .06 * math.cos(radius*6.4)
            radiance += .18*max(0, (y/47)**5) + rng.uniform(-.025,.025)
            image.putpixel((x,y), (
                round(47 + 124*radiance),
                round(4 + 21*radiance),
                min(255, round(100 + 158*radiance)),
            ))
    for x,y in ((2,8),(25,4),(29,21),(10,31),(20,43),(6,40)):
        image.putpixel((x,y), (197,67,250))
    return image


def portal_field():
    atlas=Image.new("RGB",(32,48*24))
    for frame in range(24):
        atlas.paste(portal_frame(frame*math.tau/24),(0,48*frame))
    atlas.save(TEXTURES / "violet-current.png", optimize=True)


if __name__ == "__main__":
    TEXTURES.mkdir(parents=True, exist_ok=True)
    fir_spray()
    wrapping()
    obsidian()
    portal_field()
