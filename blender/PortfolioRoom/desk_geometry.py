"""Small closed solids used by the workstation. Dimensions are in meters."""
import math
from room_geometry import mesh


DESK_TOP = .770
SHELF_TOP = 1.664
MAT_SIZE = (.380, 1.000)
MAT_CENTER = (.666, 3.69)
MAT_HEIGHT = .0036
CORD_HOLE = (.145, 4.000)


def rounded_loop(length, width, radius, steps=8):
    """Counterclockwise outline in a horizontal plane."""
    a, b = length/2, width/2
    r = min(radius, a-.00001, b-.00001)
    points = []
    for corner,(x,y) in enumerate([(a-r,b-r),(-a+r,b-r),(-a+r,-b+r),(a-r,-b+r)]):
        for i in range(steps+1):
            angle = (corner+i/steps)*math.pi/2
            points.append((x+r*math.cos(angle),y+r*math.sin(angle)))
    return points


def loft(name, rings, mat, uv=None):
    """Closed ring loft, with flat caps and smooth transitions along the rim."""
    count = len(rings[0])
    faces = [tuple(reversed(range(count)))]
    for j in range(len(rings)-1):
        for i in range(count):
            a=j*count+i
            b=j*count+(i+1)%count
            faces.append((a,b,b+count,a+count))
    faces.append(tuple(range((len(rings)-1)*count,len(rings)*count)))
    obj=mesh(name,[p for ring in rings for p in ring],faces,mat,True,uv)
    obj.data.polygons[0].use_smooth=False
    obj.data.polygons[-1].use_smooth=False
    return obj


def plate(name, center, dims, radius, mat, bevel=.0015, underside=0):
    length,width,h=dims
    bevel=min(bevel,h*.27,radius*.47)
    sections=[(-h/2,bevel+underside),(-h/2+bevel,underside),
              (h/2-bevel,0),(h/2,bevel)]
    rings=[[(x,y,z) for x,y in rounded_loop(length-2*inset,width-2*inset,max(.0001,radius-inset))]
           for z,inset in sections]
    points=[p for ring in rings for p in ring]
    def uv(i,face):
        x,y,z=points[i]
        grain_span=max(1.23,width*1.045)
        depth_span=max(.80,length*1.06)
        if abs(face.normal.z)>.56: return (y/grain_span+.5,x/depth_span+.5)
        return ((y if abs(face.normal.x)>.5 else x)/grain_span+.5,z/.8+.31)
    obj=loft(name,rings,mat,uv)
    obj.location=center
    return obj


def bevel_edges(obj, size):
    edge=obj.modifiers.new("Machined edge","BEVEL")
    edge.width=size
    edge.segments=3
    edge.harden_normals=True
    normal=obj.modifiers.new("Face normals","WEIGHTED_NORMAL")
    normal.keep_sharp=True
    return obj


def outline_solid(name, top_outline, bottom, top, mat, bevel):
    """Extrude an XY polygon with vertical walls."""
    rings=[[(x,y,z) for x,y in top_outline] for z in (bottom,top)]
    obj=loft(name,rings,mat)
    for face in obj.data.polygons: face.use_smooth=False
    return bevel_edges(obj,bevel)
