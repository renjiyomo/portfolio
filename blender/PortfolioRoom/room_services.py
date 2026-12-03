"""Visible power and network services. All coordinates and diameters use meters."""
import math

import bpy
from mathutils import Matrix, Vector

from desk_geometry import CORD_HOLE, DESK_TOP, loft, plate, rounded_loop
from room_geometry import box, material, mesh, rod, tube


def finish(name, rgb, rough=.52, metallic=0, glow=0):
    return bpy.data.materials.get(name) or material(name,rgb,rough,metallic,glow=glow)


def flex(name, points, radius, jacket):
    """Fillet the cable corners while preserving the connectors' end tangents."""
    path=[Vector(p) for p in points]
    samples=[path[0]]
    for a,b,c in zip(path,path[1:],path[2:]):
        trim=min(.052,(b-a).length*.43,(c-b).length*.43)
        start=b+(a-b).normalized()*trim
        end=b+(c-b).normalized()*trim
        for i in range(7):
            t=i/6
            samples.append(start*(1-t)**2+b*(2*t*(1-t))+end*t*t)
    samples.append(path[-1])
    cable=tube(name,samples,radius,jacket,roundness=1)
    cable.data.use_fill_caps=True
    return cable


# Plate coordinates use horizontal, vertical, and outward axes. Keeping this
# transform shared registers each jack, receptacle and plug to the same face.
SLAT=Matrix(((0,0,1),(1,0,0),(0,1,0))).to_4x4()
REAR=Matrix.Rotation(-math.pi/2,4,'Z') @ SLAT
READING_LAMP_BASE=(7.23,2.31)
READING_LAMP_LIGHT=(6.98,2.04,1.23)
READING_LAMP_AIM=(6.55,1.56,.44)


def place(obj, frame):
    # All fixture primitives are unparented and have unit scale.
    local=Matrix.LocRotScale(obj.location,obj.rotation_euler.to_quaternion(),obj.scale)
    obj.matrix_world=frame @ local
    return obj


def receptacle(name, frame, u):
    ivory=finish("Electrical | porcelain insert",(170,165,148),.54)
    dark=finish("Electrical | contact well",(35,36,33),.83)
    place(plate(name+" recessed well",(u,0,.0078),(.041,.038,.004),.007,dark,.0007),frame)
    data=bpy.data.meshes.get("Three-pin socket cartridge")
    if data is None:
        face=plate(name+" outlet",(0,0,0),(.040,.037,.006),.0068,ivory,.0009)
        for x,y,w,h in [(-.00635,.004,.0027,.0080),(.00635,.004,.0024,.0069),(0,-.008,.0055,.0055)]:
            cutter=plate("Aperture tool",(x,y,0),(w,h,.018),min(w,h)*.45,dark,.0001)
            bore=face.modifiers.new("Contact opening",'BOOLEAN')
            bore.operation='DIFFERENCE'; bore.object=cutter
            bpy.context.view_layer.objects.active=face
            bpy.ops.object.modifier_apply(modifier=bore.name)
            bpy.data.objects.remove(cutter,do_unlink=True)
        face.data.name="Three-pin socket cartridge"
    else:
        face=bpy.data.objects.new(name+" outlet",data)
        bpy.context.collection.objects.link(face)
    face.location=(u,0,.0122)
    place(face,frame)


def network_jack(name,frame,x,y,z):
    steel=finish("Electrical | nickel shell",(130,136,126),.38,.58)
    dark=finish("Electrical | contact well",(35,36,33),.83)
    gold=finish("Electrical | jack contacts",(187,151,84),.38,.58)
    place(plate(name+" bezel",(x,y,z),(.021,.017,.003),.002,steel,.00055),frame)
    place(box(name+" inner socket",(x,y+.001,z+.0016),(.0155,.009,.0011),dark,.0004),frame)
    place(box(name+" latch recess",(x,y-.004,z+.0016),(.009,.004,.0012),dark,.0003),frame)
    for i in range(8):
        place(box(name+" contact",(x+(i-3.5)*.00135,y+.0045,z+.0022),(.00052,.0017,.00035),gold),frame)


def wall_plate(name, origin, orientation, paired=False, data=False):
    frame=Matrix.Translation(origin) @ orientation
    trim=finish("Electrical | smoked champagne faceplate",(132,125,107),.43,.36)
    gasket=finish("Electrical | charcoal gasket",(48,48,42),.76)
    width=.132 if paired or data else .081
    # The subplate bridges the acoustic battens and fastens into their backing.
    place(plate(name+" subplate",(0,0,-.009),(width-.006,.072,.026),.006,gasket),frame)
    place(plate(name+" faceplate",(0,0,.0045),(width,.079,.006),.0065,trim,.0013),frame)
    receptacle(name,frame,-.028 if paired or data else 0)
    if paired: receptacle(name,frame,.028)
    if data:
        place(plate(name+" data module",(.031,0,.0090),(.037,.037,.0045),.004,gasket,.0008),frame)
        network_jack(name+" Ethernet",frame,.031,0,.0123)
    return frame


def plug(name,frame,u,adapter=False):
    jacket=finish("Electrical | graphite flex",(45,47,44),.66)
    h,d=(.069,.048) if adapter else (.036,.029)
    place(plate(name,(u,-.003,.014+d/2),(.043 if adapter else .034,h,d),.007,jacket,.0028),frame)
    boot=(u,-h/2-.008,.014+d*.65)
    place(rod(name+" strain relief",(u,-h/2,.014+d*.65),boot,.0045,jacket,.0036),frame)
    return frame @ Vector(boot)


def sleeve(name,center,profile,mat):
    """Closed annular profile. All inside and outside surfaces are modeled."""
    count=48
    pts=[(center[0]+r*math.cos(i*math.tau/count),center[1]+r*math.sin(i*math.tau/count),z)
         for r,z in profile for i in range(count)]
    faces=[]
    for j in range(len(profile)):
        k=(j+1)%len(profile)
        for i in range(count):
            n=(i+1)%count
            faces.append((j*count+i,j*count+n,k*count+n,k*count+i))
    return mesh(name,pts,faces,mat,True)


def router():
    pearl=finish("Router | warm stone ceramic polymer",(195,195,176),.47)
    base=finish("Router | graphite mineral polymer",(72,79,71),.64)
    vents=finish("Router | vent interior",(54,61,55),.78)
    light=finish("Router | frosted status light",(141,205,165),.36,glow=.80)
    cx,cy=.165,4.480
    for x in (-.044,.044):
        for y in (-.053,.053):
            plate("Router | rubber foot",(cx+x,cy+y,DESK_TOP+.0015),(.016,.020,.003),.005,base,.0005)
    plate("Router | inset plinth",(cx,cy,DESK_TOP+.012),(.120,.142,.018),.022,base,.0018)
    rings=[]
    for dx,dy,r,z in [(.122,.144,.022,.018),(.128,.150,.024,.023),(.128,.150,.024,.137),
                       (.125,.147,.023,.145),(.119,.141,.022,.148)]:
        rings.append([(cx+x,cy+y,DESK_TOP+z) for x,y in rounded_loop(dx,dy,r)])
    loft("Router | radiused enclosure",rings,pearl)
    # Louver ends follow the rounded grille. Negative spaces reveal its dark bed.
    plate("Router | recessed grille",(cx,cy,DESK_TOP+.1483),(.089,.108,.0012),.014,vents,.00025)
    for i in range(-9,10):
        y=i*.0054
        length=.087-2*max(0,abs(y)-.037)*.78
        plate("Router | top louver",(cx,cy+y,DESK_TOP+.1491),(length,.0031,.0016),.0015,pearl,.00036)
    front=Matrix.Translation((cx+.0639,cy,DESK_TOP+.034)) @ SLAT
    place(plate("Router | indicator recess",(0,0,.0004),(.018,.0045,.0012),.002,base,.00024),front)
    place(plate("Router | status lens",(0,0,.0011),(.010,.0022,.0009),.001,light,.0002),front)
    ink=finish("Router | embossed mark",(144,149,131),.54)
    for r in (.006,.010,.014):
        pts=[(r*math.sin(t*.80/8),.030+r*math.cos(t*.80/8),.00028) for t in range(-8,9)]
        place(tube("Router | wireless mark",pts,.00068,ink,roundness=1),front)
    place(rod("Router | wireless mark dot",(0,.032,0),(0,.032,.0008),.0012,ink,segments=16),front)
    back=Matrix.Translation((cx-.064,cy,DESK_TOP+.037)) @ Matrix.Rotation(math.pi,4,'Z') @ SLAT
    place(plate("Router | rear IO insert",(0,0,.001),(.102,.032,.003),.004,base,.0006),back)
    network_jack("Router | WAN",back,.024,0,.004)
    network_jack("Router | LAN",back,0,0,.004)
    return back


def rj45(name,frame,u,v,z,jacket):
    clear=finish("Electrical | frosted connector",(156,162,145),.38)
    place(box(name+" plug",(u,v,z+.004),(.012,.009,.009),clear,.001),frame)
    place(plate(name+" boot",(u,v,z+.013),(.013,.011,.013),.002,jacket,.0006),frame)
    return frame @ Vector((u,v,z+.0195))


def desk_services():
    rubber=finish("Electrical | graphite flex",(45,47,44),.66)
    braided=finish("Electrical | woven USB cable",(69,74,67),.89)
    sage=finish("Electrical | sage patch cable",(109,130,113),.77)
    steel=finish("Electrical | rail alloy",(90,92,82),.42,.47)
    cx,cy=CORD_HOLE
    sleeve("Desk | lined cable bore",(cx,cy),[(.0258,.724),(.0258,.770),(.031,.770),
           (.032,.771),(.031,.7724),(.022,.7724),(.021,.771),(.021,.724)],rubber)
    service=wall_plate("Studio supply",(.039,4.080,.365),SLAT,paired=True)
    feed=plug("Studio supply | low profile plug",service,-.028)
    rail=Matrix.Translation((.044,3.825,.568)) @ SLAT
    place(plate("Desk rail | wall mount",(0,0,.004),(.350,.050,.015),.007,rubber),rail)
    place(plate("Desk rail | aluminum body",(0,0,.027),(.373,.063,.034),.009,steel,.002),rail)
    rail_front=rail @ Matrix.Translation((0,0,.039))
    for u in (-.119,-.010,.103):
        receptacle("Desk rail",rail_front,u)
    monitor_plug=plug("Desk rail | display plug",rail_front,-.119)
    router_plug=plug("Desk rail | router AC adapter",rail_front,-.010,True)
    shelf_plug=plug("Desk rail | shelf LED driver",rail_front,.103,True)
    rod("Desk rail | supply gland",(.071,4.008,.568),(.071,4.030,.568),.0068,rubber,.0048)
    flex("Desk rail | mains feed",[feed,(feed.x,feed.y,.290),(.087,4.086,.274),
         (.088,4.174,.276),(.088,4.205,.309),(.088,4.205,.539),
         (.071,4.160,.568),(.071,4.030,.568)],.0038,rubber)
    for z in (.360,.486):
        box("Desk rail | cord saddle",(.064,4.205,z),(.061,.012,.012),steel,.002)
    data=wall_plate("Desktop power and data",(.039,4.36,.939),SLAT,data=True)
    back=router()
    wan=rj45("Router | WAN patch",back,.024,0,.006,sage)
    upstream=rj45("Desktop | network patch",data,.031,0,.0143,sage)
    flex("Router | WAN patch lead",[wan,(.055,wan.y,wan.z),(.047,4.444,.828),
         (.052,4.410,.846),(.088,4.391,.876),(.094,4.391,.924),
         (.088,4.391,.939),upstream],.00265,sage)
    place(rod("Router | DC connector",(-.033,0,.002),(-.033,0,.016),.0048,rubber),back)
    dc=back @ Vector((-.033,0,.0155))
    flex("Router | low voltage lead",[dc,(.058,dc.y,dc.z),(.057,4.497,.782),
         (.066,4.451,.773),(.079,4.127,.773),(.149,4.041,.776),(.153,4.007,.776),
         (.153,4.006,.762),
         (.153,4.006,.698),(.165,4.037,.695),(.165,4.232,.695),(.162,4.262,.668),
         (.156,4.245,.620),(.147,4.205,.544),(.138,4.120,.505),
         (.139,router_plug.y+.037,.503),(router_plug.x,router_plug.y,.510),router_plug],.0019,rubber)
    # Both display connectors plug upward into the rear electronics housing.
    for yy,wide in [(3.706,.021),(3.568,.013)]:
        box("Monitor | rear plug",(.283,yy,1.145),(.012,wide,.025),rubber,.002)
        rod("Monitor | molded relief",(.283,yy,1.135),(.283,yy,1.125),.0039,rubber,.0030)
    flex("Monitor | mains lead",[(.283,3.706,1.128),(.283,3.706,1.114),(.183,3.690,1.094),
         (.179,3.688,.819),(.145,3.723,.774),(.134,3.929,.774),(.136,3.973,.777),
         (.136,3.996,.777),(.136,3.996,.762),
         (.136,3.994,.698),(.143,4.039,.694),(.143,4.239,.694),(.142,4.278,.654),
         (.136,4.245,.570),(.132,4.182,.484),(.135,4.055,.476),
         (.131,monitor_plug.y+.036,.498),(monitor_plug.x,monitor_plug.y,.518),monitor_plug],.0032,rubber)
    # The first laptop USB-C jack carries display and power delivery.
    bpy.context.view_layer.update()
    port=bpy.data.objects["Laptop | USB-C port"]
    outward=(port.matrix_world.to_3x3() @ Vector((0,1,0))).normalized()
    origin=port.matrix_world.translation
    tip=origin+outward*.018
    connector=box("Laptop | USB-C overmold",origin+outward*.009,(.011,.019,.006),rubber,.0016)
    connector.rotation_euler=port.matrix_world.to_euler()
    flex("Laptop | USB-C display and charging lead",[tip,tip+outward*.023,
         (.259,3.246,.885),(.233,3.250,.807),(.195,3.279,.774),
         (.146,3.371,.774),(.145,3.496,.774),(.177,3.585,.810),(.178,3.606,1.080),
         (.209,3.591,1.105),(.278,3.569,1.107),(.283,3.568,1.128)],.0026,braided)
    # Soft keeper straps clasp the two leads to the rear of the monitor mast.
    for z in (.890,1.040):
        box("Monitor | rear dual cable keeper",(.184,3.646,z),(.020,.093,.010),rubber,.003)
    for y in (4.09,4.175):
        flex("Desk tray | retaining clip",[(.129,y,.688),(.129,y,.698),(.133,y,.701),
             (.174,y,.701),(.179,y,.697),(.179,y,.688)],.0015,steel)
    # The low-voltage lighting drop follows the gap between two timber battens.
    # Its cover faces the room and the cable exits at each end.
    box("Shelf light | slat cable cover",(.034,4.237,1.068),(.005,.014,1.035),steel,.0016)
    for side in (-1,1):
        box("Shelf light | channel wall",(.017,4.237+side*.006,1.068),(.032,.002,1.035),steel,.0007)
    box("Shelf light | terminal cap",(.148,4.432,1.613),(.023,.012,.011),rubber,.0016)
    flex("Shelf light | driver lead",[shelf_plug,(shelf_plug.x,shelf_plug.y,.493),
         (.114,3.971,.481),(.065,4.150,.481),(.026,4.235,.508),(.025,4.237,.554),
         (.025,4.237,1.579),(.027,4.253,1.607),(.081,4.348,1.607),
         (.106,4.429,1.607),(.130,4.444,1.610),(.148,4.443,1.613),(.148,4.437,1.613)],.0017,rubber)


def room_outlets():
    wall_plate("Bedside charging",(.039,.230,.687),SLAT,paired=True)
    wall_plate("Seasonal supply",(4.68,4.735,.327),REAR,paired=True)
    # A cord-exit floor box serves the reading nook at the open cutaway edge.
    brass=finish("Electrical | aged floor brass",(142,114,72),.43,.60)
    rubber=finish("Electrical | graphite flex",(45,47,44),.66)
    x,y=7.454,2.445
    plate("Reading floor box | flange",(x,y,.0205),(.119,.113,.0028),.010,brass,.0006)
    plate("Reading floor box | recessed well",(x,y,.0223),(.106,.101,.0012),.006,rubber,.00022)
    # The lid stops short on the lamp side. A low cord gate leaves a real exit slot.
    plate("Reading floor box | lid",(x+.003,y,.0235),(.096,.096,.0026),.004,brass,.0005)
    for s in (-1,1):
        plate("Reading floor box | cord gate",(x-.049,y+s*.029,.0237),(.008,.038,.0028),.002,brass,.0005)
    for a in (-1,1):
        for b in (-1,1):
            rod("Reading floor box | flush screw",(x+a*.052,y+b*.048,.0213),(x+a*.052,y+b*.048,.0222),.0017,rubber)
    # The outlet and short lead sit behind the lamp, away from the approach to the chairs.
    lx,ly=READING_LAMP_BASE
    rod("Reading lamp | felt sole",(lx,ly,.0195),(lx,ly,.029),.121,rubber)
    gland=(lx+.104,ly+.071,.039)
    end=(lx+.114,ly+.079,.038)
    rod("Reading lamp | cable gland",gland,end,.0046,rubber,.0038)
    flex("Reading lamp | flex",[(x-.047,y,.0235),(x-.062,y,.023),(7.369,2.432,.0226),
         (7.351,2.402,.023),(7.347,2.394,.029),end],.0026,rubber)


def tree_lead():
    from holiday_fir import LEAD_JOIN, X, Y
    green=finish("Green light cable",(39,51,33),.79)
    frame=Matrix.Translation((4.68,4.735,.327)) @ REAR
    boot=plug("Seasonal supply | light transformer",frame,-.028,True)
    flex("Tree | garland supply",[boot,(boot.x,boot.y,.176),(4.70,4.673,.023),
         (4.82,4.653,.022),(X,4.568,.022),(X,Y+.194,.022),(X,Y+.190,.047),
         (X,Y+.170,.209),(X,Y+.160,.266),(X,Y+.144,.269),(X,Y+.034,.239),
         (X,Y+.031,.275),LEAD_JOIN],.0021,green)
