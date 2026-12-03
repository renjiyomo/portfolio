"""Generate the display artwork and printed keycaps used by workstation.py."""

import json
import math
import struct
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from desk_keys import MATCHA_ROWS, LAPTOP_ROWS


HERE = Path(__file__).resolve().parent
OUT = HERE / "textures"
PANTHER = HERE.parents[1] / "public/assets/models/panther/panther.glb"
COLORS = ["#e1e5bb", "#c9d7a5", "#b3cb97", "#9cba87", "#85a578", "#6f9074"]


def font(size, mono=False):
    names = ["consola.ttf", "DejaVuSansMono.ttf"] if mono else ["segoeui.ttf", "DejaVuSans.ttf"]
    for name in names:
        try:
            return ImageFont.truetype(name, size)
        except OSError:
            continue
    return ImageFont.load_default(size=size)


def draw_keys():
    atlas = Image.new("RGB", (16 * 64, 6 * 64))
    pen = ImageDraw.Draw(atlas)
    for row_index, row in enumerate(MATCHA_ROWS):
        for col, label in enumerate(row.split()):
            x, y = col * 64, row_index * 64
            pen.rectangle((x, y, x + 63, y + 63), fill=COLORS[row_index])
            if label != "Space":
                pen.text((x + 32, y + 32), label, anchor="mm",
                         fill="#81936c" if row_index < 2 else "#edf0d8",
                         font=font(18 if len(label) <= 2 else 12, True))
    atlas.save(OUT / "matcha-keycaps.png", optimize=True)
    keys=Image.new("RGB",(16*64,6*64),"#292d30")
    d=ImageDraw.Draw(keys)
    for row,item in enumerate(LAPTOP_ROWS):
        for col,key in enumerate(item.split()):
            if key!="Space":
                d.text((64*col+32,64*row+32),key,anchor="mm",fill="#e0dfd6",font=font(18 if len(key)<3 else 11,True))
    keys.save(OUT/"desk-laptop-legends.png",optimize=True)


def draw_spines():
    atlas=Image.new("RGB",(512,768))
    for i,(label,cloth) in enumerate([
        ("TYPE & GRID","#684f38"),("SHADER STUDIES","#51573e"),
        ("FORM ATLAS","#9e845c"),("WEB SYSTEMS","#493d35")]):
        spine=Image.new("RGB",(768,128),cloth)
        draw=ImageDraw.Draw(spine)
        for x in [48,57,713]:
            draw.line((x,12,x,116),fill="#cab88f",width=3)
        draw.text((90,64),label,font=font(35,True),anchor="lm",fill="#e1d4af")
        atlas.paste(spine.transpose(Image.Transpose.ROTATE_90),(i*128,0))
    atlas.save(OUT/"studio-library.png",optimize=True)


def draw_workstation_surfaces():
    rng=np.random.default_rng(182)
    def noise(w,h,nx,ny):
        field=rng.integers(0,256,(ny,nx),dtype=np.uint8)
        return np.asarray(Image.fromarray(field).resize((w,h),Image.Resampling.BICUBIC))/127.5-1
    w,h=1024,768
    v,u=np.mgrid[0:h,0:w]/np.array([h,w])[:,None,None]
    grain=v+.012*np.sin(7*u+v*5)+.009*noise(w,h,5,12)
    # Long, gently wandering pores, with two partial cathedral figures.
    for cx,cy,size in [(.22,.31,.17),(.75,.76,.23)]:
        grain+=.032*np.exp(-((u-cx)/size)**2-((v-cy)/.13)**2)*np.cos((v-cy)*22)
    early=np.maximum(0,np.sin(2*np.pi*(grain*62+.45*noise(w,h,7,57))))**5
    tone=9*noise(w,h,7,35)+5*noise(w,h,12,139)-8*early+2*np.sin(2*np.pi*grain*292)
    tone+=rng.normal(0,1.25,(h,w))
    color=np.array([119,77,49])+tone[:,:,None]*[1.22,.91,.59]
    Image.fromarray(np.uint8(np.clip(color,0,255))).save(OUT/'desk-walnut.jpg',quality=92)
    h=w=256
    y,x=np.mgrid[0:h,0:w]
    weave=2.35*np.sin(x*np.pi/2)+2.15*np.sin(y*np.pi/2)+.9*np.cos((x+y)*np.pi/4)
    fleck=weave+1.8*noise(w,h,64,64)+rng.normal(0,.7,(h,w))
    rgb=np.clip(np.array((120,120,75))+fleck[:,:,None],0,255).astype('uint8')
    Image.fromarray(rgb).save(OUT/'desk-olive-wool.jpg',quality=92)


def draw_desk_mat():
    # Original contour print. Two groups of asymmetrical peaks leave a clear
    # field under the keys, with a single ochre index contour on either end.
    w,h=1800,684
    y,x=np.mgrid[0:h,0:w]
    u,v=x/w,y/h
    skew=v+.10*np.sin(9*u+3*v)+.035*np.sin(19*u-5*v)
    elevation=np.zeros_like(u)
    for cx,cy,sx,sy,high in [(-.05,.82,.22,.49,.96),(.08,.03,.12,.31,.71),
                              (.96,.04,.19,.42,1.00),(1.04,.84,.13,.47,.85),(.83,.24,.074,.22,.30)]:
        elevation+=high*np.exp(-((u-cx)/sx)**2-((skew-cy)/sy)**2)
    rng=np.random.default_rng(1211)
    twill=1.65*np.cos((x+2*y)*np.pi/3)+.85*np.sin(y*np.pi/2)+rng.normal(0,.85,(h,w))
    pixels=np.array([46,62,57])+twill[:,:,None]+elevation[:,:,None]*[4.5,5,2]
    dy,dx=np.gradient(elevation)
    step=np.maximum(.00035,np.hypot(dx,dy))
    for i in range(1,17):
        distance=abs(elevation-i*.069)/step
        opacity=np.clip((2.2 if i%4==0 else 1.45)-distance,0,1)
        ink=[121,112,77] if i in (4,12) else [84,106,90] if i%2==0 else [73,94,80]
        pixels+=(np.array(ink)-pixels)*opacity[:,:,None]*.83
    # Continuous flat-lock stitch around the rounded hem at scale.
    qx=abs(x-(w-1)/2)-(w/2-38); qy=abs(y-(h-1)/2)-(h/2-38)
    inset=38-(np.hypot(np.maximum(qx,0),np.maximum(qy,0))+np.minimum(np.maximum(qx,qy),0))
    stitch=np.clip(1.5-abs(inset-8.4),0,1)*(.42+.58*(np.cos((x+y)*.72)>.05))
    pixels+=(np.array([132,143,115])-pixels)*stitch[:,:,None]
    Image.fromarray(np.uint8(np.clip(pixels,0,255))).save(OUT/'desk-contours.jpg',quality=94,subsampling=0)


def draw_editor():
    img = Image.new("RGB", (800, 488), "#172024")
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, 799, 31), fill="#252e32")
    d.text((15, 6), "PORTFOLIO   /   room", font=font(15, True), fill="#c3cbc6")
    d.rectangle((0, 32, 132, 488), fill="#1c2528")
    d.text((12, 44), "EXPLORER", font=font(12, True), fill="#cbd8cc")
    for n, item in enumerate(("room", "  assets", "  scenes", "  studio.js", "  projects.js", "  room.css")):
        d.text((13, 69 + n * 23), item, font=font(13, True), fill="#9caea7")
    d.text((151, 45), "studio.js", font=font(16, True), fill="#c9dba9")
    code = [
        "import { Room } from './scene';", "", "const studio = new Room({",
        "  season: 'winter',", "  light: 'blue-hour',", "  portal: 'projects'",
        "});", "", "export async function enter() {", "  await studio.load();",
        "  studio.setCamera('cutaway');", "  studio.show();", "}", "",
        "enter();",
    ]
    colors = ("#c4a4d7", "#c5d1c3", "#8fc3bb", "#b9cc99")
    for n, line in enumerate(code):
        y = 79 + n * 24
        d.text((145, y), f"{n+1:2}", font=font(12, True), fill="#606d6c")
        d.text((177, y), line, font=font(15, True), fill=colors[n % 4])
    d.rounded_rectangle((529, 72, 780, 388), 5, fill="#ebe7dc")
    d.rectangle((530, 73, 779, 96), fill="#364747")
    d.text((540, 77), "localhost  /  work", font=font(11, True), fill="#e1e7d9")
    d.text((545, 114), "Selected work", font=font(25), fill="#263734")
    for n, rgb in enumerate(("#634d67", "#ad8b74", "#49675e")):
        y = 160 + 61 * n
        d.rounded_rectangle((546, y, 762, y + 46), 4, fill=rgb)
        d.text((557, y + 11), ("Room studies", "Object library", "Experiments")[n],
               font=font(16), fill="#fff3df")
    d.rectangle((0, 465, 800, 488), fill="#355950")
    d.text((15, 468), "main    /    room.js", font=font(12, True), fill="#dceadb")
    img.save(OUT / "coding-display.png", optimize=True)


def panther_faces():
    with PANTHER.open("rb") as file:
        header = file.read(20)
        data = json.loads(file.read(struct.unpack_from("<I", header, 12)[0]))
        file.read(8)
        binary = file.read()

    def read(accessor_id):
        a = data["accessors"][accessor_id]
        view = data["bufferViews"][a["bufferView"]]
        dt = {5126: "<f4", 5125: "<u4", 5123: "<u2", 5121: "u1"}[a["componentType"]]
        columns = 3 if a["type"] == "VEC3" else 1
        return np.frombuffer(binary, dtype=dt, count=a["count"] * columns,
                             offset=view.get("byteOffset", 0) + a.get("byteOffset", 0)).reshape(-1, columns)

    faces = []
    for node in data["nodes"]:
        q = np.array(node.get("rotation", [0, 0, 0, 1]))
        for prim in data["meshes"][node["mesh"]]["primitives"]:
            v = read(prim["attributes"]["POSITION"]) * node.get("scale", [1, 1, 1])
            t = 2 * np.cross(q[:3], v)
            v = v + q[3] * t + np.cross(q[:3], t) + node.get("translation", [0, 0, 0])
            for tri in read(prim["indices"]).reshape(-1, 3):
                faces.append(v[tri])
    return np.array(faces)


def draw_modeler():
    img = Image.new("RGB", (1024, 540), "#25282e")
    d = ImageDraw.Draw(img)
    d.rectangle((0, 0, 1024, 35), fill="#1b1f25")
    d.text((16, 9), "PANTHER    /    Mesh inspection", font=font(15, True), fill="#cad0d2")
    for y in range(345, 445, 17):
        d.line((0, y, 899, y), fill="#35393e")
    for x in range(-1700, 2600, 130):
        d.line((450 + (x - 450) * .54, 345, x, 445), fill="#35393e")
    triangles = panther_faces()
    # Tilt the side view enough to see each leg and the single tail attachment.
    horiz = np.array([.988, 0, -.154])
    up = np.array([-.022, .989, -.146])
    towards = np.cross(horiz, up)
    xy = np.stack((triangles @ horiz, -(triangles @ up)), axis=-1)
    mins, maxs = xy.min(axis=(0, 1)), xy.max(axis=(0, 1))
    scale = min(795 / (maxs[0] - mins[0]), 335 / (maxs[1] - mins[1]))
    xy = (xy - (mins + maxs) / 2) * scale + np.array([455, 246])
    light = np.array([.24, .90, .36])
    for i in np.argsort((triangles @ towards).mean(axis=1)):
        face = triangles[i]
        normal = np.cross(face[1] - face[0], face[2] - face[0])
        normal = normal / max(1e-6, np.linalg.norm(normal))
        value = int(66 + 36 * abs(normal @ light))
        points = [tuple(p) for p in xy[i]]
        d.polygon(points, fill=(value-10, value-7, value+5), outline=(value+47, value+49, value+59))
    d.rectangle((904, 36, 1024, 539), fill="#1c2126")
    d.text((914, 49), "SURFACE", font=font(11, True), fill="#aebbbc")
    for y, color in [(86,"#60616b"),(165,"#373447"),(240,"#85848b")]:
        d.ellipse((930, y, 978, y + 48), fill=color, outline="#a4a3a4")
    d.rectangle((0, 451, 903, 539), fill="#1e2329")
    d.line((0, 489, 903, 489), fill="#515862")
    for x in range(15, 900, 23):
        d.line((x, 481, x, 490), fill="#6d777f")
    d.text((16, 504), "Object   /   Panther     |     Wire overlay", font=font(12, True), fill="#a5b0b8")
    img.save(OUT / "panther-workbench.png", optimize=True)


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    draw_keys()
    draw_spines()
    draw_workstation_surfaces()
    draw_desk_mat()
    draw_editor()
    draw_modeler()
