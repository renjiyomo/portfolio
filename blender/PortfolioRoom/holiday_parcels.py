"""Paper parcels, fitted ribbon bands, and sewn bows. All dimensions are metres."""
import math
from mathutils import Matrix, Vector
from desk_geometry import rounded_loop
from room_geometry import box, material, mesh, rod


def ribbon(name, centers, widths, fabric, closed=False):
    """A slightly crowned strip with two finished edges and a physical underside."""
    sections=[]
    for i,(p,across) in enumerate(zip(centers,widths)):
        prev=centers[(i-1)%len(centers)] if closed or i else p
        nxt=centers[(i+1)%len(centers)] if closed or i+1<len(centers) else p
        normal=(nxt-prev).cross(across).normalized()
        crown=normal*min(.0017,across.length*.09)
        under=normal*.00065
        sections.extend([p-across,p+crown,p+across,p+across-under,p+crown-under,p-across-under])
    faces=[]
    for i in range(len(centers) if closed else len(centers)-1):
        a=i*6;b=((i+1)%len(centers))*6
        for j in range(6):
            k=(j+1)%6
            faces.append((a+j,b+j,b+k,a+k))
    if not closed:
        faces.extend([tuple(range(6)),tuple(reversed(range(len(sections)-6,len(sections))))])
    return mesh(name,sections,faces,fabric,True)


def bow(name, origin, across, up, scale, fabric):
    # The two rolled loops return under the knot. Their broad faces twist as
    # they turn, leaving a visible opening between the upper and lower fabric.
    x=Vector(across).normalized();z=Vector(up).normalized();y=z.cross(x).normalized()
    def point(dx,dy,dz):
        return origin+(x*dx+y*dy+z*dz)*scale
    for s in (-1,1):
        centers=[];widths=[]
        for i in range(33):
            a=i/32*math.tau
            centers.append(point(s*(.065+.44*(1-math.cos(a))),
                                 s*.10*math.sin(a),.053+.19*(1-math.cos(a))+.20*math.sin(a)))
            width=.115+.047*(1-math.cos(a))
            widths.append((y*(width*.82)+z*(s*width*.62*math.sin(a/2)))*scale)
        ribbon(name+' | loop',centers,widths,fabric)
        centers=[];widths=[]
        for i in range(15):
            t=i/14
            # Fork the two ends outward and let them fall back onto the wrapping.
            centers.append(point(s*(.07+.51*t+.09*math.sin(t*math.pi)),
                                 -.06-.63*t+.09*s*t*t,.055+.085*math.sin(t*math.pi)-.045*t))
            widths.append((x*.087+y*(s*.061)+z*(.015*math.sin(math.pi*t)))*scale)
        ribbon(name+' | tail',centers,widths,fabric)
    frame=Matrix((x,y,z)).transposed().to_4x4()
    knot=box(name+' | cinch',(0,0,0),(.29*scale,.32*scale,.21*scale),fabric,.08*scale)
    knot.rotation_euler=frame.to_euler()
    knot.location=point(0,0,.095)


def hanging_bow(hook,radial,scale,fabric):
    # A pinched double loop and two tails hang in a vertical plane, tied to
    # the end of the bough. The velvet face progressively turns towards the eye.
    z=Vector((0,0,1));x=z.cross(radial)
    origin=hook+radial*.016-z*.012
    def point(dx,dy,dz):
        return origin+scale*(x*dx+radial*dy+z*dz)
    for s in (-1,1):
        centers=[];widths=[]
        for j in range(33):
            a=math.tau*j/32
            q=(1-math.cos(a))/2
            centers.append(point(s*(.04+.82*q),.12+.24*math.sin(a)-.10*q,
                                 .03+.29*q+.16*math.sin(a)))
            width=(.09+.19*q)*scale
            widths.append((z*(.36+.61*q)+radial*(.82-.64*q))*width)
        ribbon('Fir bow | folded velvet ear',centers,widths,fabric)
        centers=[];widths=[]
        for j in range(19):
            t=j/18
            centers.append(point(s*(.05+.28*t+.17*math.sin(4.4*t)),.08+.27*t+.11*math.sin(4.8*t),
                                 -.03-(.99 if s==1 else .77)*t))
            widths.append((x*(.142-.019*t)+radial*(.07*math.sin(4*t+s)))*scale)
        ribbon('Fir bow | hanging tail',centers,widths,fabric)
    frame=Matrix((x,-radial,z)).transposed().to_4x4()
    knot=box('Fir bow | velvet knot',origin,(.31*scale,.31*scale,.29*scale),fabric,.085*scale)
    knot.rotation_euler=frame.to_euler()
    rod('Fir bow | binding',hook,origin,.0028,fabric,segments=8)


def presents(gold,claret):
    paper=[material('Paper | botanical block print',(227,215,185),.85,texture='gift-botanical.png'),
           material('Paper | mulberry check',(125,46,55),.82,texture='gift-wine.png'),
           material('Paper | evergreen stars',(48,88,76),.80,texture='gift-pine.png')]
    cream=material('Ribbon | ivory grosgrain',(221,204,169),.50,.11)
    tag=material('Tags | uncoated card',(208,177,131),.87)
    ink=material('Tags | spruce ink',(66,83,61),.85)
    designs=[('Botanical',(4.90,3.575),(.335,.202,.128),-9,claret),
             ('Mulberry',(5.21,3.870),(.253,.221,.254),12,gold),
             ('Evergreen',(4.59,3.862),(.211,.183,.174),-17,cream)]
    for i,(name,(cx,cy),(w,d,h),angle,satin) in enumerate(designs):
        rot=Matrix.Rotation(math.radians(angle),3,'Z')
        ex,ey,ez=[rot@Vector(v) for v in ((1,0,0),(0,1,0),(0,0,1))]
        band_half_width=.0115 if i==0 else .009
        center=Vector((cx,cy,.0195+.00158+.09*band_half_width+h/2))
        def world(x,y,z):return center+rot@Vector((x,y,z))
        body=box('Wrapped present',center,(w,d,h),paper[i],.0045)
        body.rotation_euler.z=math.radians(angle)
        body['wrapping']=name
        for face in body.data.polygons:
            axes=(0,1) if abs(face.normal.z)>.5 else ((0,2) if abs(face.normal.y)>.5 else (1,2))
            for k in face.loop_indices:
                v=body.data.vertices[body.data.loops[k].vertex_index].co
                body.data.uv_layers.active.data[k].uv=(.5+v[axes[0]]/.251,.5+v[axes[1]]/.251)
        # The upper band sits over the first at the crossing. Both wrap below
        # the parcel, so its weight bears on the ribbon where it meets the floor.
        for along_x,clearance in [(True,.00075),(False,.00158)]:
            axis,cross,span=(ex,ey,w) if along_x else (ey,-ex,d)
            mid=ex*(-.10*w) if not along_x else ey*(.05*d)
            loop=rounded_loop(span+2*clearance,h+2*clearance,.0045+clearance)
            pts=[center+mid+axis*s+ez*z for s,z in loop]
            ribbon(name+' | wrapped band',pts,[-cross*band_half_width]*len(pts),satin,True)
        origin=world(-.10*w,.05*d,h/2+.003)
        bow(name+' bow',origin,ex,ez,.072 if i==0 else .057,satin)
        # A small clipped-corner gift tag is tied under the bow.
        a=math.radians(angle-28);tx=Vector((math.cos(a),math.sin(a),0));ty=ez.cross(tx)
        hole=origin+tx*.028-ty*.012
        hole.z=center.z+h/2+.0034
        shape=[(-.006,-.006),(.003,-.012),(.053,-.012),(.053,.012),(.003,.012),(-.006,.006)]
        pts=[hole+tx*x+ty*y+ez*z for z in (-.0008,.0003) for x,y in shape]
        faces=[tuple(reversed(range(6))),tuple(range(6,12))]+[(j,(j+1)%6,(j+1)%6+6,j+6) for j in range(6)]
        mesh(name+' | gift tag',pts,faces,tag)
        rod(name+' | tag tie',origin+ez*.005,hole+ez*.001,.0009,gold,segments=8)
        # A printed sprig on the label, with the ribbon passing its eye.
        start=hole+tx*.016+ez*.00056
        rod(name+' | printed sprig',start,start+tx*.025,.00046,ink,segments=6)
        for j in range(3):
            at=start+tx*(.004+j*.006)
            for side in (-1,1):
                rod(name+' | ink leaf',at,at+tx*.004+ty*(side*.0035),.0007,ink,.00025,6)
