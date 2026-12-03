"""A rebated brass frame, silvered pane, backing, and wall mounts."""
from mathutils import Matrix, Vector
from desk_geometry import plate, rounded_loop
from room_geometry import material, mesh, rod


def build(brass, silver, backing):
    center=Vector((.137,2.14,1.34))
    across=Vector((-.10,.99499,0)).normalized()
    normal=across.cross(Vector((-.055,-.0055,1))).normalized()
    up=normal.cross(across)
    frame=Matrix((across,up,normal)).transposed().to_4x4()
    frame.translation=center
    width,height=.546,1.630
    def outline(w,h,r,z):
        return [frame @ Vector((u,v,z)) for u,v in rounded_loop(w,h,r)]
    gasket=material("Mirror | glazing gasket",(48,50,43),.70)
    edge=material("Mirror | polished glass edge",(129,163,146),.23,.40)
    def band(name,sections,mat):
        rings=[outline(*section) for section in sections]
        n=len(rings[0])
        faces=[]
        for j in range(len(rings)):
            k=(j+1)%len(rings)
            for i in range(n):
                t=(i+1)%n
                faces.append((j*n+i,j*n+t,k*n+t,k*n+i))
        return mesh(name,[p for ring in rings for p in ring],faces,mat,True)
    band("Mirror | folded brass channel",[(.576,1.660,.059,-.023),(.578,1.662,.060,-.020),
         (.578,1.662,.060,.0015),(.575,1.659,.0585,.004),(.556,1.640,.048,.004),
         (.552,1.636,.046,.0015),(.552,1.636,.046,-.018)],brass)
    band("Mirror | glazing gasket",[(.554,1.638,.047,-.009),(.554,1.638,.047,.0005),
         (.5475,1.6315,.0438,.0005),(.5475,1.6315,.0438,-.009)],gasket)
    band("Mirror | bevelled glass edge",[(.549,1.633,.0445,-.005),(.549,1.633,.0445,-.0012),
         (width,height,.043,0),(width,height,.043,-.005)],edge)
    obj=plate("Mirror | moisture-sealed backing",(0,0,0),(.563,1.647,.011),.050,backing,.002)
    obj.matrix_world=frame @ Matrix.Translation((0,0,-.016))
    face=outline(width,height,.043,0)
    mesh("Mirror_Glass",face,[tuple(range(len(face)))],silver)
    for u in (-.194,.194):
        for v in (-.650,.650):
            anchor=frame @ Vector((u,v,-.0215))
            rod("Mirror | wall spacer",(.031,anchor.y,anchor.z),anchor,.010,backing,segments=16)
            rod("Mirror | mounting foot",(.002,anchor.y,anchor.z),(.044,anchor.y,anchor.z),.020,brass,segments=24)
