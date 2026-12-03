"""Small modeling primitives and surface materials for the portfolio bedroom."""
import math
import random
from pathlib import Path
import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parent
RNG = random.Random(3498)


def linear(c):
    c = c / 255
    return c / 12.92 if c <= .04045 else ((c+.055)/1.055)**2.4


def material(name, rgb, rough=.65, metal=0, texture=None, glow=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = tuple(linear(c) for c in rgb)+(1,)
    mat.use_nodes = True
    tree = mat.node_tree
    shader = tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = mat.diffuse_color
    shader.inputs["Roughness"].default_value = rough
    shader.inputs["Metallic"].default_value = metal
    tex = None
    if texture:
        tex = tree.nodes.new("ShaderNodeTexImage")
        tex.image = bpy.data.images.load(str(ROOT / "textures" / texture), check_existing=True)
        tree.links.new(tex.outputs["Color"], shader.inputs["Base Color"])
    if glow:
        shader.inputs["Emission Strength"].default_value = glow
        shader.inputs["Emission Color"].default_value = mat.diffuse_color
        if tex:
            tree.links.new(tex.outputs["Color"], shader.inputs["Emission Color"])
    return mat


def mesh(name, verts, faces, mat, smooth=False, uv=None):
    data=bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces)
    data.materials.append(mat)
    data.update()
    obj=bpy.data.objects.new(name,data)
    bpy.context.collection.objects.link(obj)
    if uv is not None:
        layer=data.uv_layers.new(name="UVMap")
        for poly in data.polygons:
            for lid in poly.loop_indices:
                layer.data[lid].uv=uv(data.loops[lid].vertex_index,poly)
    if smooth:
        for p in data.polygons: p.use_smooth=True
    return obj


def box(name,center,size,mat,radius=0,grain=None,tile_faces=False):
    a,b,c=[v*.5 for v in size]
    pts=[(-a,-b,-c),(a,-b,-c),(a,b,-c),(-a,b,-c),(-a,-b,c),(a,-b,c),(a,b,c),(-a,b,c)]
    faces=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
    uoff=RNG.random()
    voff=RNG.random()
    pref = grain if grain is not None else max(range(3),key=lambda k:size[k])
    def uv(v,p):
        exclude=max(range(3),key=lambda k:abs(p.normal[k]))
        axes=[k for k in range(3) if k!=exclude]
        if tile_faces:
            return tuple(pts[v][axis]/size[axis]+.5 for axis in axes)
        if pref in axes: axes.sort(key=lambda k:k!=pref)
        return pts[v][axes[0]]/1.75+uoff, pts[v][axes[1]]/.40+voff
    obj=mesh(name,pts,faces,mat,uv=uv)
    obj.location=center
    if radius:
        modifier=obj.modifiers.new("Softened edges","BEVEL")
        modifier.width=min(radius,min(size)*.485)
        modifier.segments=3 if radius>.013 else 2
        modifier.harden_normals=True
        normal=obj.modifiers.new("Furniture normals","WEIGHTED_NORMAL")
        normal.keep_sharp=True
    return obj


def revolved(name, location, profile, mat, segments=32):
    verts=[]
    for radius,z in profile:
        for j in range(segments):
            angle=math.tau*j/segments
            verts.append((radius*math.cos(angle),radius*math.sin(angle),z))
    faces=[]
    for i in range(len(profile)-1):
        for j in range(segments):
            a=i*segments+j
            b=i*segments+(j+1)%segments
            faces.append((a,b,b+segments,a+segments))
    faces += [tuple(reversed(range(segments))), tuple(range(len(verts)-segments,len(verts)))]
    obj=mesh(name,verts,faces,mat,True,
             lambda vi,p: (vi%segments/segments,vi//segments/(len(profile)-1)))
    obj.location=location
    return obj


def rod(name, start, end, r, mat, r2=None, segments=16):
    a,b=Vector(start),Vector(end)
    obj=revolved(name,a,[(r,0),(r if r2 is None else r2,(b-a).length)],mat,segments)
    obj.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
    return obj


def tube(name,points,r,mat,cyclic=False,roundness=2):
    cu=bpy.data.curves.new(name,"CURVE")
    cu.dimensions="3D"
    cu.resolution_u=1
    cu.bevel_depth=r
    cu.bevel_resolution=roundness
    cu.resolution_u=1
    sp=cu.splines.new("POLY")
    sp.points.add(len(points)-1)
    for pt,co in zip(sp.points,points): pt.co=(*co,1)
    sp.use_cyclic_u=cyclic
    cu.materials.append(mat)
    obj=bpy.data.objects.new(name,cu)
    bpy.context.collection.objects.link(obj)
    return obj


def panel(name, corners, mat, coords=((0,0),(1,0),(1,1),(0,1))):
    return mesh(name,corners,[(0,1,2,3)],mat,uv=lambda vi,p:coords[vi])


def soft_shape(name, center, dimensions, mat, exponent=.48, warp=0):
    # Cross sections of a superellipsoid, with seams and a continuous UV map.
    def power(v,p):
        return math.copysign(max(abs(v),1e-9)**p,v)
    rows,cols=30,64
    a,b,c=[v*.5 for v in dimensions]
    pts,faces=[],[]
    for i in range(rows+1):
        v=math.pi*(i/rows-.5)
        for j in range(cols+1):
            u=math.tau*j/cols
            x=a*power(math.cos(v),exponent)*power(math.cos(u),exponent)
            y=b*power(math.cos(v),exponent)*power(math.sin(u),exponent)
            z=c*power(math.sin(v),exponent)
            z+=warp*math.sin(9*x+3*y)*math.sin(5*y+2*x)*math.cos(v)
            pts.append((x,y,z))
    for i in range(rows):
        for j in range(cols):
            k=i*(cols+1)+j
            faces.append((k,k+1,k+cols+2,k+cols+1))
    obj=mesh(name,pts,faces,mat,True,
             lambda vi,p:(4*(vi%(cols+1))/cols,2*(vi//(cols+1))/rows))
    obj.location=center
    return obj
