"""The walnut single bed, in meters. Cloth coordinates follow the unrolled fabric."""
from math import cos, exp, hypot, pi, sin, sqrt

import bpy
from mathutils import Vector

from room_geometry import ROOT, box, material, mesh, tube


CENTER_Y = 1.06
TILE = .22
QUILT_REPEAT = .162


def fabric(name, file, color, strength):
    cloth = material(name, color, .89, texture=f"bed-{file}.jpg")
    cloth.use_backface_culling = True
    nodes = cloth.node_tree.nodes
    links = cloth.node_tree.links
    image = nodes.new("ShaderNodeTexImage")
    image.image = bpy.data.images.load(str(ROOT / "textures" / f"bed-{file}-normal.png"), check_existing=True)
    image.image.colorspace_settings.name = "Non-Color"
    normal = nodes.new("ShaderNodeNormalMap")
    normal.inputs["Strength"].default_value = strength
    links.new(image.outputs["Color"], normal.inputs["Color"])
    links.new(normal.outputs["Normal"], nodes.get("Principled BSDF").inputs["Normal"])
    return cloth


def grid_faces(columns, rows):
    faces = []
    for j in range(rows):
        for i in range(columns):
            k = j * (columns + 1) + i
            faces.append((k, k+1, k+columns+2, k+columns+1))
    return faces


def perimeter(columns, rows):
    stride = columns + 1
    return ([i for i in range(columns)]
            + [j*stride+columns for j in range(rows)]
            + [rows*stride+i for i in range(columns,0,-1)]
            + [j*stride for j in range(rows,0,-1)])


def pillow(cloth):
    # The filled envelope leans into the headboard. Its sewn flange is flat,
    # with short compression folds running into the fill from the corners.
    columns, rows = 60, 72
    verts, coords = [], []
    tilt, yaw = .69, -.048
    for front in (True, False):
        for j in range(rows+1):
            v = 2*j/rows-1
            for i in range(columns+1):
                u = 2*i/columns-1
                x = .279*u*(.938+.062*v**4)
                y = .409*v*(.939+.061*u**4)
                edge = min(.279*(1-abs(u)), .409*(1-abs(v)))
                fill = 1-exp(-max(0,edge-.012)/.056)
                thickness = (.0038 + .114*fill*(1-.16*v*v)) if front else -(.0038+.064*fill)
                if front:
                    for sign in (-1,1):
                        depth = .409*(1-sign*v)
                        for start,slope,width in [(-.20,.96,.018),(-.153,.76,.012),(.14,-.60,.014),(.22,-.95,.017)]:
                            crease = x-start-slope*depth-.005*sin(34*depth+sign)
                            weight = exp(-depth/.070)*sqrt(fill)
                            thickness += weight*(.013*exp(-((crease-width)/(.85*width))**2)
                                                 -.029*exp(-(crease/width)**2))
                        depth = .279*(1-sign*u)
                        for start,slope in [(-.33,.74),(-.22,.46),(.24,-.80),(.15,-.54),(.035,.27)]:
                            crease = y-start-slope*depth-.006*sin(22*depth-sign)
                            weight = exp(-depth/.073)*sqrt(fill)
                            thickness += weight*(.010*exp(-((crease+.016)/.013)**2)
                                                 -.022*exp(-(crease/.016)**2))
                seam_wave = .005*sin(v*9+.8)*abs(u)**3+.005*sin(u*10-v)*abs(v)**3
                along = x*cos(tilt)+thickness*sin(tilt)
                verts.append((.401+along*cos(yaw)-y*sin(yaw), CENTER_Y+along*sin(yaw)+y*cos(yaw),
                              .763-x*sin(tilt)+thickness*cos(tilt)+seam_wave-.017*v*v))
                coords.append((x/TILE,y/TILE))
    top = grid_faces(columns,rows)
    layer = (columns+1)*(rows+1)
    faces = top + [tuple(layer+k for k in reversed(face)) for face in top]
    edge = perimeter(columns,rows)
    for i,a in enumerate(edge):
        b=edge[(i+1)%len(edge)]
        faces.append((b,a,a+layer,b+layer))
    mesh("Cream cotton pillowcase",verts,faces,cloth,True,lambda i,p:coords[i])
    welt = [(Vector(verts[i])+Vector(verts[i+layer]))*.5 for i in edge]
    # A separate plain-thread cord has no UV tangent requirement.
    tube("Pillowcase stitched welt",welt,.0023,material("Cream pillow piping",(202,178,151),.93),True,1)


def quilt_coordinates(s,t):
    # Lay the panel onto a continuous rounded top, side falls and foot.
    # One domain through the corners keeps the diamonds registered across the turn.
    foot = max(0,s-2.50)
    side = max(0,abs(t)-.506)
    length = hypot(foot,side)
    ax, ay = (foot/length, side/length) if length else (0,0)
    ay = -ay if t < 0 else ay
    corner = 2*ax*abs(ay)
    travel = (foot**6+side**6)**(1/6) if length else 0
    radius = .104
    angle = min(pi/2,travel/radius)
    fall = max(0,travel-radius*pi/2)
    fold = .010*sin(16*s+2*t)+.006*sin(23*t+s)
    radius += (.023*corner+fold*.46)*sin(angle)**2
    x = min(s,2.50) + ax*radius*sin(angle)
    y = max(-.506,min(.506,t)) + ay*radius*sin(angle)
    z = .637 + .012*cos(t*2.4) + .008*sin(1.9*s+.5*t)
    z -= radius*(1-cos(angle)) + fall
    # Slight diagonal distortion follows the eased corners and the gathered cuff.
    warp_s = .013*sin(5*t+2*s) + .006*sin(7*s-t)
    warp_t = .009*sin(3*s+3*t)
    u,v = (s+warp_s)/QUILT_REPEAT, (t+warp_t)/QUILT_REPEAT
    da,db = abs(sin(pi*(u+v))),abs(sin(pi*(u-v)))
    seam = min(da,db)
    loft = .0087*(1-exp(-19*seam**1.75))*(.78+.22*(da*db)**.8)
    # Settle the loft into the sewn head edge without turning the panel back.
    head_loft = .011*exp(-((s-.653-.018*cos(t*3.7))/.142)**2)
    head = min(1,max(0,(s-.56)/.10))
    normal = (ax*sin(angle),ay*sin(angle),cos(angle))
    settle = .006*sin(6.8*s+1.4*t+sin(3.4*t))+.004*cos(9.3*t+2*s)
    height = head*(loft+head_loft+settle)
    x += (height+fall*fold*.78)*normal[0]
    y += (height+fall*fold*.78)*normal[1]
    z += height*normal[2]-.012*(1-head)
    return (x,CENTER_Y+y,z),(u,v),normal


def quilt(cloth):
    columns, rows = 182, 140
    verts, uvs, normals = [], [], []
    for j in range(rows+1):
        t=(2*j/rows-1)*.928
        for i in range(columns+1):
            ratio=i/columns
            start = .576+.019*sin(5.5*t+.4)
            end = 2.927+.009*cos(6*t)-.008*sin(2*t)
            point, uv, normal = quilt_coordinates(start+(end-start)*ratio,t)
            verts.append(point); uvs.append(uv); normals.append(normal)
    outside = grid_faces(columns,rows)
    edge = perimeter(columns,rows)
    skin = len(verts)
    # The lining follows the quilting at fabric thickness. Join the skins
    # only at the sewn edge so the opening above the mattress stays hollow.
    verts.extend(Vector(verts[i])-Vector(normals[i]).normalized()*.007 for i in range(skin))
    uvs.extend(uvs[:skin])
    faces = outside + [tuple(skin+i for i in reversed(face)) for face in outside]
    for j,a in enumerate(edge):
        b=edge[(j+1)%len(edge)]
        faces.append((b,a,skin+a,skin+b))
    mesh("Olive diamond bed quilt",verts,faces,cloth,True,lambda i,p:uvs[i])


def build(walnut, linen):
    box("Recessed walnut bed plinth",(1.36,CENTER_Y,.064),(2.24,.98,.084),walnut,.012,0)
    for side in (-1,1):
        box("Walnut bed side rail",(1.34,CENTER_Y+side*.548,.183),(2.38,.056,.199),walnut,.009,0)
    box("Walnut foot rail",(2.538,CENTER_Y,.183),(.068,1.152,.199),walnut,.009,1)
    box("Walnut mattress deck",(1.36,CENTER_Y,.272),(2.37,1.09,.04),walnut,.006,0)
    box("Solid walnut headboard",(.137,CENTER_Y,.589),(.081,1.245,.994),walnut,.008,1)
    # Flat top and short rounded edges, with the fitted sheet visible at the head.
    box("Cotton fitted mattress", (1.364,CENTER_Y,.446),(2.373,1.096,.303),linen,.070,0)
    pillow(fabric("Ivory pillow percale","pillow",(224,201,180),.36))
    quilt(fabric("Olive diamond quilting","quilt",(99,99,65),.51))
