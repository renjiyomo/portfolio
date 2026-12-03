"""Joinery, upholstery, and wall support for the modeling desk."""
import math
import bpy
from mathutils import Matrix, Vector
from desk_geometry import CORD_HOLE, DESK_TOP, SHELF_TOP, bevel_edges, loft, plate, rounded_loop
from room_geometry import box, material, mesh, rod, tube


def chair_post(name, sections, wood):
    rings=[]
    for x,y,z,rx,ry in sections:
        rings.append([(x+rx*math.cos(i*math.tau/16),y+ry*math.sin(i*math.tau/16),z) for i in range(16)])
    return loft(name,rings,wood,lambda i,p:(sections[i//16][2]/1.1, i%16/16))


def bent_back(wood, brass):
    cols,rows=48,8
    points=[]; coords=[]; faces=[]
    def profile(y,z):
        return .253+.17*(z-.708)-.065*(y/.243)**2
    for side in (-1,1):
        for j in range(rows+1):
            for i in range(cols+1):
                y=.243*(2*i/cols-1)
                tip=max(0,abs(y)-.194)
                half=.083-.049+math.sqrt(max(0,.049**2-tip**2))
                z=.737+.015*(y/.243)**2+(2*j/rows-1)*half
                points.append((profile(y,z)+side*.009,y,z))
                coords.append((y/.95+.50,z/.75))
    layer=(cols+1)*(rows+1)
    for j in range(rows):
        for i in range(cols):
            k=j*(cols+1)+i
            f=(k,k+1,k+cols+2,k+cols+1)
            faces.extend((f[::-1],tuple(layer+n for n in f)))
    edge=([i for i in range(cols)]+[j*(cols+1)+cols for j in range(rows)]
          +[rows*(cols+1)+i for i in range(cols,0,-1)]+[j*(cols+1) for j in range(rows,0,-1)])
    for j,a in enumerate(edge):
        b=edge[(j+1)%len(edge)]
        faces.append((a,b,b+layer,a+layer))
    back=mesh("Chair | steam-bent walnut back",points,faces,wood,True,lambda i,p:coords[i])
    bevel_edges(back,.0027)
    for y in (-.173,.173):
        for z in (.71,.759):
            x=.250+.145*(z-.710)
            rod("Chair | flush brass fixing",(x-.001,y,z),(x+.0019,y,z),.0052,brass,segments=20)


def chair(wood,brass):
    before=set(bpy.context.scene.objects)
    cloth=material("Chair | olive woven wool",(116,115,73),.92,texture="desk-olive-wool.jpg")
    welt=material("Chair | piped olive seam",(86,83,53),.94)
    glides=material("Chair | dark felt glides",(47,39,33),.91)
    plate("Chair | steam-bent seat pan",(.005,0,.419),(.442,.459,.035),.066,wood,.006,.004)
    for y in (-.179,.179):
        box("Chair | side apron",(0,y,.394),(.348,.022,.057),wood,.006,0)
    for x in (-.156,.151):
        box("Chair | cross rail",(x,0,.397),(.029,.355,.045),wood,.005,1)
    # The cushion has a rounded waterfall front, a shallow seat depression,
    # and an independently sewn welt at its widest section.
    rings=[]
    for length,width,rad,z in [(.410,.419,.060,.432),(.443,.452,.073,.438),
            (.456,.468,.081,.450),(.458,.470,.083,.458),(.451,.461,.084,.473),
            (.418,.427,.080,.486),(.350,.361,.073,.494),(.242,.252,.060,.494),(.123,.139,.041,.489)]:
        ring=[]
        for x,y in rounded_loop(length,width,rad):
            ring.append((x-.006,y,z+.006*(x/.23)-.002*math.cos(10*y)))
        rings.append(ring)
    points=[p for ring in rings for p in ring]
    loft("Chair | tailored olive seat",rings,cloth,lambda i,p:(points[i][0]/.21,points[i][1]/.21))
    tube("Chair | cushion welt",rings[3],.0018,welt,True,1)
    for side in (-1,1):
        for rear in (False,True):
            sign=1 if rear else -1
            foot=(sign*.223,side*.215)
            rod("Chair | felt floor pad",(*foot,.0195),(*foot,.024),.012,glides,segments=16)
            sections=[(*foot,.024,.013,.013), (sign*.217,side*.210,.073,.014,.014),
                      (sign*.164,side*.180,.368,.020,.019),
                      (sign*.157,side*.176,.426,.021,.019)]
            if rear:
                # Sweep behind the seat pan before rising past the upholstery.
                sections[2:]=[(.196,side*.183,.356,.020,.019),
                              (.211,side*.189,.404,.020,.018),(.237,side*.190,.434,.016,.014)]
                sections.extend([(.245,side*.190,.495,.015,.014),(.240,side*.180,.595,.014,.013),
                                 (.237,side*.173,.708,.013,.012),(.247,side*.173,.770,.012,.012)])
            chair_post("Chair | swept back upright" if rear else "Chair | tapered front leg",sections,wood)
    bent_back(wood,brass)
    bpy.context.view_layer.update()
    placement=Matrix.Translation((1.23,3.58,0)) @ Matrix.Rotation(math.radians(-11),4,'Z')
    for obj in set(bpy.context.scene.objects)-before:
        obj.matrix_world=placement @ obj.matrix_world
        obj['interactionRole']='desk-chair'
    # The seat faces the desk and the approach enters from its open side.
    sit=bpy.data.objects.new('DeskChairSit',None)
    bpy.context.collection.objects.link(sit)
    sit.matrix_world=Matrix.Translation(placement @ Vector((.011,0,.487))) @ Matrix.Rotation(math.radians(79),4,'Z')
    approach=bpy.data.objects.new('DeskChairApproach',None)
    bpy.context.collection.objects.link(approach)
    approach.location=(1.64,3.19,.0195)


def build(brass,lamp):
    timber=material("Studio | quarter-sawn walnut",(112,65,39),.42,texture="desk-walnut.jpg")
    steel=material("Studio | blackened structural steel",(43,41,39),.46,.58)
    top=plate("Desk | oiled walnut worktop",(.473,3.62,DESK_TOP-.024),
              (.852,2.04,.048),.032,timber,.004,.012)
    bpy.ops.mesh.primitive_cylinder_add(vertices=48,radius=.026,depth=.085,location=(*CORD_HOLE,DESK_TOP-.024))
    cutter=bpy.context.object
    bore=top.modifiers.new("Through-bore for power leads",'BOOLEAN')
    bore.operation='DIFFERENCE'
    bore.object=cutter
    bpy.context.view_layer.objects.active=top
    bpy.ops.object.modifier_apply(modifier=bore.name)
    bpy.data.objects.remove(cutter,do_unlink=True)
    # Wall plates and triangulated steel arms sit outside the knee space.
    for y in (2.81,4.42):
        box("Desk | wall anchor plate",(.032,y,.599),(.055,.080,.247),steel,.004)
        box("Desk | cantilever arm",(.366,y,.711),(.62,.044,.022),steel,.003)
        rod("Desk | bracket brace",(.054,y,.493),(.539,y,.701),.0115,steel,segments=12)
        for z in (.512,.679):
            rod("Desk | anchor head",(.059,y,z),(.062,y,z),.008,steel,segments=12)
    box("Desk | cable trough",(.155,3.62,.677),(.110,1.22,.025),steel,.004,1)
    for x in (.105,.205):
        box("Desk | trough return",(x,3.62,.694),(.009,1.22,.035),steel,.002,1)
    for y in (3.12,4.12):
        box("Desk | tray hanger",(.105,y,.715),(.010,.027,.023),steel,.0015)
        box("Desk | hanger flange",(.121,y,.720),(.041,.027,.005),steel,.001)
    plate("Desk | display shelf",(.251,3.60,SHELF_TOP-.023),(.362,1.79,.046),.015,timber,.003,.004)
    for y in (2.91,4.29):
        box("Desk | shelf cleat",(.058,y,SHELF_TOP-.071),(.100,.064,.080),steel,.003)
    box("Desk | recessed lighting channel",(.148,3.61,SHELF_TOP-.050),(.022,1.64,.008),steel,.002,1)
    box("Desk | warm opal diffuser",(.148,3.61,SHELF_TOP-.055),(.016,1.61,.003),lamp,.001,1)
    chair(timber,brass)
