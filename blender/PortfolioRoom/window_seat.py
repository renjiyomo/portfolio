"""Rebated picture window and walnut storage seat, in metres."""
import math
from desk_geometry import plate
from room_geometry import box, material, mesh, panel, rod, tube
from visitor_lounge import fabric_shell, seam_outline


LEFT,RIGHT=1.44,4.35
SILL,HEAD=.55,2.44
CENTER=(LEFT+RIGHT)/2
DECK=.360


def window(walnut,brass,ridge):
    bronze=material('Window | dark patinated bronze',(73,68,58),.37,.62)
    seal=material('Window | graphite glazing seal',(51,55,50),.79)
    glass=material('Window | clear low-iron glass',(220,234,232),.075)
    glass.node_tree.nodes.get('Principled BSDF').inputs['Alpha'].default_value=.027
    glass.surface_render_method='DITHERED'
    glass.use_backface_culling=True
    # The timber reveal meets the plaster cut. An independent metal sash
    # retains each pane; the handle belongs to the right-hand casement.
    for x in (LEFT+.013,RIGHT-.013):
        box('Window | walnut reveal',(x,4.807,(SILL+HEAD)/2),(.026,.164,HEAD-SILL),walnut,.002,2)
    for z in (SILL+.012,HEAD-.012):
        box('Window | walnut reveal rail',(CENTER,4.807,z),(RIGHT-LEFT-.052,.164,.024),walnut,.002,0)
    box('Window | eased sill',(CENTER,4.779,.548),(2.977,.215,.036),walnut,.006,0)
    for x in (LEFT+.040,RIGHT-.040):
        box('Window | outer jamb',(x,4.802,1.495),(.030,.066,1.844),bronze,.003,2)
    for z in (.590,2.400):
        box('Window | outer rail',(CENTER,4.802,z),(2.800,.066,.033),bronze,.003,0)
    for x in (2.16,3.62):
        box('Window | mullion',(x,4.805,1.495),(.032,.065,1.782),bronze,.003,2)
    panes=[(LEFT+.055,2.144),(2.176,3.604),(3.636,RIGHT-.055)]
    vertices=[];faces=[]
    for i,(left,right) in enumerate(panes):
        inset=.017 if i==2 else .006
        depth=.038 if i==2 else .018
        finish=bronze if i==2 else seal
        for x in (left+inset/2,right-inset/2):
            box('Window | pane bead',(x,4.804,1.495),(inset,depth,1.778),finish,.0013,2)
        for z in (.606+inset/2,2.384-inset/2):
            box('Window | pane bead',(0.5*(left+right),4.804,z),(right-left-2*inset,depth,inset),finish,.0013,0)
        # Separate 5 mm glass solids. Their edges are captured by the beads.
        k=len(vertices)
        for y in (4.802,4.807):
            vertices.extend([(left+inset-.001,y,.606+inset-.001),(right-inset+.001,y,.606+inset-.001),
                             (right-inset+.001,y,2.384-inset+.001),(left+inset-.001,y,2.384-inset+.001)])
        faces.extend(tuple(k+j for j in indices) for indices in
                     ((0,1,2,3),(7,6,5,4),(1,0,4,5),(2,1,5,6),(3,2,6,7),(0,3,7,4)))
    mesh('Window_Glazing',vertices,faces,glass)
    for z in (.887,2.105):
        rod('Window | casement hinge',(4.292,4.777,z-.034),(4.292,4.777,z+.034),.006,bronze,segments=16)
    box('Window | latch plate',(3.647,4.779,1.280),(.017,.011,.072),bronze,.003,2)
    rod('Window | latch spindle',(3.647,4.779,1.293),(3.647,4.753,1.293),.006,brass,segments=16)
    rod('Window | bronze lever',(3.647,4.753,1.293),(3.653,4.749,1.237),.006,brass,.0048,18)
    # The outdoor plate sits at the exterior face of the reveal. The viewer
    # samples it from the eye or reflected eye, independently of the glass.
    panel('Winter_Ridge_Outside',[(LEFT-.002,4.884,SILL-.003),(RIGHT+.002,4.884,SILL-.003),
                                 (RIGHT+.002,4.884,HEAD+.003),(LEFT-.002,4.884,HEAD+.003)],ridge)


def pad(cx,cloth,thread):
    width,depth=1.420,.508
    rings=[]
    for scale,z in [(.37,0),(.80,0),(.968,.002),(.990,.009),(1,.024),
                    (1,.070),(.991,.088),(.969,.099),(.926,.104),(.78,.108),(.56,.110),(.25,.111)]:
        r=[]
        for x,y in seam_outline(width*scale,depth*scale,min(.043*scale,depth*scale/4)):
            r.append((cx+x,4.441+y,DECK+z))
        rings.append(r)
    fabric_shell('Window seat | tailored pad',rings,(cx,4.441,DECK),(cx,4.441,DECK+.111),
                 cloth,lambda x,y,z:(x/.195,(y+(z-DECK)*.73)/.195))
    edge=[(cx+(x-cx)*1.0018,4.441+(y-4.441)*1.004,z) for x,y,z in rings[5]]
    tube('Window seat | box welt',edge,.0021,thread,True,2)


def bolster(cloth,thread):
    # A cut-and-sewn cylinder with recessed ends and a flattened contact patch.
    cx,cy,cz=1.982,4.568,.553
    n=60;points=[];uvs=[];faces=[]
    sections=[(-.278,.015),(-.282,.052),(-.285,.080),(-.278,.094),(-.266,.100),
              (-.244,.103),(-.215,.104),(-.165,.104),(-.080,.104),(0,.103),
              (.080,.104),(.165,.104),(.215,.104),(.244,.103),(.266,.100),
              (.278,.094),(.285,.080),(.282,.052),(.278,.015)]
    for x,r in sections:
        for j in range(n+1):
            a=j*math.tau/n
            pleat=.0026*math.cos(13*a+.4)*max(0,(abs(x)-.235)/.05)
            y=(r+pleat)*math.cos(a);z=max(-.083,(r+pleat)*math.sin(a))
            points.append((cx+x,cy+y,cz+z));uvs.append((.5+x/.580,j/n))
    # Weld the angular seam in the geometry. UVs can still wrap at that seam.
    verts=[points[i] for i in range(len(points)) if i%(n+1)!=n]
    for k in range(len(sections)-1):
        for j in range(n):
            a=k*n+j;b=k*n+(j+1)%n
            faces.append((a,b,b+n,a+n))
    faces.extend([tuple(reversed(range(n))),tuple(range((len(sections)-1)*n,len(verts)))])
    obj=mesh('Window seat | woven lumbar roll',verts,faces,cloth,True)
    layer=obj.data.uv_layers.new(name='UVMap')
    for poly in obj.data.polygons:
        for li in poly.loop_indices:
            vi=obj.data.loops[li].vertex_index;k,j=divmod(vi,n)
            u,v=uvs[k*(n+1)+j]
            if j==0 and poly.index<(len(sections)-1)*n and poly.index%n==n-1:v=1
            layer.data[li].uv=(u,v)
    for idx in (4,len(sections)-5):
        ring=verts[idx*n:(idx+1)*n]
        tube('Lumbar roll | piped end',ring,.0021,thread,True,2)


def build(walnut,brass,ridge):
    window(walnut,brass,ridge)
    timber=material('Window seat | quartered walnut',(117,81,52),.45,texture='desk-walnut.jpg')
    dark=material('Window seat | stained oak',(69,52,40),.62)
    wool=material('Window seat | moss twill',(97,113,78),.93,texture='bench-twill.jpg')
    terracotta=material('Window seat | dusty rose ticking',(204,139,157),.92,texture='bench-ticking.jpg')
    seam=material('Window seat | moss cord',(75,87,60),.94)
    clay=material('Window seat | rose cord',(164,102,126),.93)
    box('Window seat plinth',(CENTER,4.480,.04825),(2.800,.406,.0575),dark,.004,0)
    # The back, bottom, sides and deck are separate boards surrounding the niche.
    box('Window bench cabinet',(CENTER,4.442,.087),(2.900,.538,.020),timber,.003,0)
    box('Window seat | back',(CENTER,4.698,.213),(2.856,.015,.237),dark,.0015,0)
    for x in (1.456,2.556,3.655,4.334):
        box('Window seat | vertical partition',(x,4.443,.213),(.022,.534,.237),timber,.002,1)
    box('Window seat | bullnose deck',(CENTER,4.440,.345),(2.925,.550,.030),timber,.006,0)
    for left,right in ((1.469,2.544),(2.569,3.643)):
        x=(left+right)/2
        box('Window seat | inset drawer',(x,4.177,.213),(right-left,.021,.225),timber,.0028,0)
        for s in (-1,1):
            rod('Window seat | pull foot',(x+s*.054,4.167,.265),(x+s*.054,4.142,.265),.0048,brass,segments=16)
        rod('Window seat | brass pull',(x-.064,4.142,.265),(x+.064,4.142,.265),.0053,brass,segments=18)
    # A pair of sketchbooks fits below the seat and leaves most of the shelf open.
    paper=material('Window seat | drawing paper',(208,194,163),.93)
    for i,(cover,w,d,x,angle) in enumerate([(dark,.252,.166,3.872,-.052),(clay,.222,.153,3.879,.065)]):
        base=.097+i*.027
        for dz,h,finish in ((.0015,.003,cover),(.0135,.021,paper),(.0255,.003,cover)):
            board=plate('Window seat | sketchbook',(x,4.316,base+dz),(w if finish!=paper else w-.003,
                        d if finish!=paper else d-.004,h),.003,finish,.0006)
            board.rotation_euler.z=angle
    for x in (2.177,3.613):pad(x,wool,seam)
    bolster(terracotta,clay)
