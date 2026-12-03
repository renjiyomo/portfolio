"""Build the room's portable color maps. Pass the approved winter concept as argv[1]."""
from pathlib import Path
import sys
import numpy as np
from PIL import Image, ImageDraw, ImageFont, ImageFilter

OUT = Path(__file__).resolve().parent / "textures"
OUT.mkdir(exist_ok=True)
rng = np.random.default_rng(618)


def save_jpg(name, arr):
    Image.fromarray(np.clip(arr, 0, 255).astype("uint8")).save(OUT / name, quality=91)


def resized_noise(w, h, sx, sy):
    a = rng.integers(0, 256, (sy, sx), dtype="uint8")
    return (np.asarray(Image.fromarray(a).resize((w, h), Image.Resampling.BICUBIC)).astype(float) - 127) / 127


# Axis U follows the fibre. Straight fibres bend around a few annual-ring eyes.
w, h = 1024, 512
y, x = np.mgrid[0:h, 0:w]
wave = y + 3.8*np.sin(x*.012+y*.018) + 2*resized_noise(w,h,5,32)
for kx, ky in [(170,120), (710,410), (570,250)]:
    wave += 15*np.exp(-((x-kx)/90)**2)*np.sin((y-ky)/12)*np.exp(-((y-ky)/29)**2)
grain = 7*np.sin(wave*.57) + 2.9*np.sin(wave*1.84) + 9*resized_noise(w,h,9,105)
grain += 6*resized_noise(w,h,17,221) + rng.normal(0,1.9,(h,w))
for name, rgb in [('walnut.jpg', (107,67,43)), ('oak.jpg', (132,94,66))]:
    save_jpg(name,np.array(rgb)[None,None,:]+grain[:,:,None]*[1.1,.85,.61])

h=w=512
y,x=np.mgrid[0:h,0:w]
for name,rgb,weight in [('ivory-linen.jpg',(205,191,163),.75),('moss-linen.jpg',(78,84,51),.90),
                        ('sage-wool.jpg',(141,140,106),1.1),('oatmeal.jpg',(169,144,112),1.5)]:
    weave = weight*(4.7*np.sin(x*np.pi*.5)+3.8*np.sin(y*np.pi*.5)+rng.normal(0,3,(h,w))+4*resized_noise(w,h,61,62))
    save_jpg(name,np.array(rgb)[None,None,:]+weave[:,:,None])
plaster = 1.6*resized_noise(w,h,12,13)+1.6*rng.normal(0,1,(h,w))
save_jpg('plaster.jpg', np.array([63,55,49])[None,None,:]+plaster[:,:,None])

# Unproject the three panes independently to exclude the physical window mullions.
if len(sys.argv) > 1:
    ref=Image.open(sys.argv[1]).convert('RGB')
    assert ref.size == (1672,941), ref.size
    boundary=[(757,131,757,354),(857,152,857,373),(1065,191,1065,412),(1172,211,1172,431)]
    strips=[]
    for i in range(3):
        l,r=boundary[i:i+2]
        inset_l=1 if i==0 else 8
        inset_r=1 if i==2 else 8
        quad=(l[0]+inset_l,l[1]+1,l[2]+inset_l,l[3]-1,r[2]-inset_r,r[3]-1,r[0]-inset_r,r[1]+1)
        strips.append(ref.transform((round(1.8*(r[0]-l[0])),400),Image.Transform.QUAD,quad,Image.Resampling.BICUBIC))
    joined=Image.new('RGB',(sum(p.width for p in strips),400))
    offset=0
    for strip in strips:
        joined.paste(strip,(offset,0))
        offset+=strip.width
    joined.save(OUT/'winter-ridge.jpg',quality=94)

paper=Image.new('RGB',(720,470),(222,206,168))
d=ImageDraw.Draw(paper)
for inset in (18,23,32):
    d.rectangle((inset,inset,720-inset,470-inset),outline=(143,111,65),width=2)
def centered(txt,y,size):
    font=ImageFont.truetype('georgia.ttf',size)
    d.text((360,y),txt,fill=(83,66,49),font=font,anchor='mt')
centered('Certificate',76,48)
centered('OF ACHIEVEMENT',140,18)
for y,width in [(201,380),(217,265),(247,370),(260,348),(273,312)]:
    d.line((360-width/2,y,360+width/2,y),fill=(151,135,109),width=2)
d.line((100,359,296,359),fill=(140,120,88),width=2)
for radius,col in [(44,(165,127,58)),(38,(201,161,82)),(31,(180,140,64))]:
    d.ellipse((546-radius,347-radius,546+radius,347+radius),fill=col)
paper.save(OUT/'certificate.jpg',quality=92)
