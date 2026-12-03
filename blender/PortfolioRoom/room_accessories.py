"""Small practical objects and exported interaction pivots."""
import math
import bpy
from mathutils import Matrix, Vector
from desk_geometry import DESK_TOP, plate
from room_geometry import box, rod, soft_shape, tube
from room_services import REAR, READING_LAMP_AIM, READING_LAMP_LIGHT, SLAT, finish, place, sleeve


def anchor(name, location=(0,0,0)):
    root=bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(root)
    root.location=location
    return root


def rocker_switch(channel,location,orientation):
    root=anchor('RoomSwitch_'+channel)
    frame=Matrix.Translation(location) @ orientation
    brass=finish('Electrical | smoked champagne faceplate',(132,125,107),.43,.36)
    gasket=finish('Electrical | charcoal gasket',(48,48,42),.76)
    ivory=finish('Electrical | porcelain insert',(170,165,148),.54)
    size=1 if channel=='master' else .74
    for obj in [plate('Switch backplate',(0,0,.003),(.077*size,.110*size,.012),.011,brass,.002),
                plate('Switch inset',(0,0,.009),(.047*size,.078*size,.004),.005,gasket,.001),
                plate('RoomRocker_'+channel,(0,0,.014),(.039*size,.069*size,.007),.004,ivory,.0014)]:
        obj.parent=root
        place(obj,frame)


def reading_lamp_switch():
    root=anchor('RoomSwitch_lounge')
    mouth=Vector(READING_LAMP_LIGHT)
    neck=(mouth-Vector(READING_LAMP_AIM)).normalized()
    # The rotary control sits on the user-facing side of the shade socket.
    front=Vector((-.35,-.94,0))
    outward=(front-neck*front.dot(neck)).normalized()
    base=mouth+neck*.123+outward*.035
    trim=finish('Reading switch | aged brass collar',(148,111,66),.45,.55)
    ebony=finish('Reading switch | ribbed graphite',(44,46,42),.62)
    collar=rod('Reading switch | socket collar',base,base+outward*.005,.015,trim,segments=28)
    collar.parent=root
    knob=rod('RoomRocker_lounge',base+outward*.004,base+outward*.017,.0118,ebony,.0112,segments=16)
    knob.parent=root
    knob['rotarySwitch']=True
    marker=box('Reading switch | index mark',(0,.001,.0131),(.0022,.013,.0011),trim,.0005)
    marker.parent=knob


def wastebin():
    outside=finish('Wastebasket | moss-gray powder coat',(88,98,89),.75)
    lining=finish('Wastebasket | charcoal inner liner',(56,61,55),.85)
    # Leave clearance beside the window cabinet and behind the desk chair.
    position=(1.25,4.40)
    floor=.0195
    shell_profile=[(.094,0),(.102,.008),(.119,.237),(.122,.247),(.120,.254),
                   (.113,.254),(.110,.245),(.091,.019),(.084,.009),(.084,0)]
    liner_profile=[(.089,.014),(.109,.234),(.111,.245),(.105,.246),(.102,.230),(.082,.020)]
    sleeve('Wastebasket | rolled steel shell',position,
           [(radius,floor+height) for radius,height in shell_profile],outside)
    sleeve('Wastebasket | removable inner liner',position,
           [(radius,floor+height) for radius,height in liner_profile],lining)
    rod('Wastebasket | closed bottom',(*position,floor+.033),(*position,floor+.039),.093,lining,segments=48)


def desk_gear():
    metal=finish('Accessories | graphite alloy',(63,68,66),.47,.55)
    foam=finish('Accessories | mushroom cloth',(128,106,93),.9)
    shell=finish('Accessories | sage polymer',(123,143,122),.52)
    grip=finish('Accessories | dark silicone',(42,45,44),.75)
    x,y,z=.747,2.747,.452
    plate('Headphone hook | underside mount',(x-.045,y,.715),(.060,.048,.014),.010,metal,.002)
    rod('Headphone hook | stem',(x-.043,y,.715),(x-.043,y,.692),.008,metal,segments=20)
    plate('Headphone hook | padded saddle',(x-.013,y,.693),(.071,.038,.010),.009,grip,.002)
    for side in (-1,1):
        cup_y=y+side*.076
        soft_shape('Headphones | sage earcup',(x,cup_y,z+.121),(.074,.034,.097),shell,.58)
        soft_shape('Headphones | oval ear cushion',(x,cup_y-side*.022,z+.121),(.067,.022,.088),foam,.62)
        soft_shape('Headphones | recessed ear fabric',(x,cup_y-side*.033,z+.121),(.043,.007,.062),grip,.75)
        rod('Headphones | slider',(x,cup_y,z+.158),(x,cup_y,z+.192),.009,metal,segments=18)
    arc=[(x,y+.078*math.cos(math.pi*i/30),z+.181+.078*math.sin(math.pi*i/30)) for i in range(31)]
    tube('Headphones | padded arch',arc,.011,shell,roundness=2)
    # A face-down Galaxy-style phone shows its three separate lens rings.
    x,y,z=.683,4.450,DESK_TOP
    frame=finish('Galaxy | satin graphite frame',(82,86,92),.32,.52)
    back=finish('Galaxy | muted lavender glass',(131,128,152),.39,.20)
    glass=finish('Galaxy | dark camera glass',(25,33,43),.19,.35)
    plate('Galaxy phone | front glass',(x,y,z+.0011),(.075,.156,.0022),.006,glass,.0005)
    plate('Galaxy phone | rail',(x,y,z+.0057),(.077,.159,.008),.007,frame,.0013)
    plate('Galaxy phone | satin back',(x,y,z+.0106),(.0748,.157,.0026),.006,back,.0008)
    for yy in (4.479,4.500,4.521):
        rod('Galaxy phone | separate camera bezel',(x-.022,yy,z+.010),(x-.022,yy,z+.0158),.0088,frame,segments=24)
        rod('Galaxy phone | lens glass',(x-.022,yy,z+.0143),(x-.022,yy,z+.0161),.0065,glass,segments=24)
    silver=finish('Galaxy | warm flash glass',(205,195,161),.47)
    rod('Galaxy phone | flash',(x-.005,4.507,z+.011),(x-.005,4.507,z+.0121),.0028,silver,segments=16)
    for yy in (4.473,4.500):
        box('Galaxy phone | side button',(x+.0386,yy,z+.006),(.0018,.014,.0022),frame,.0005)


def workout_kit():
    grip=finish('Weights | pressed sage rubber',(68,82,74),.74)
    steel=finish('Weights | brushed steel grip',(136,145,136),.44,.64)
    inset=finish('Weights | muted brass inset',(160,135,93),.61,.30)
    plate('Dumbbells | rubber floor tray',(3.45,.365,.033),(.765,.295,.027),.041,grip,.004)
    for side,x in [('Left',3.26),('Right',3.64)]:
        root=anchor('WorkoutWeight_'+side,(x,.387,.103))
        rod('Dumbbell | grip',(-.108,0,0),(.108,0,0),.014,steel,segments=24).parent=root
        for i in (-1,1):
            for name,a,b,r,material in [('octagonal head',.079,.131,.057,grip),('grip collar',.072,.084,.028,grip),('end medallion',.131,.133,.031,inset)]:
                rod('Dumbbell | '+name,(i*a,0,0),(i*b,0,0),r,material,segments=8 if r==.057 else 20).parent=root


def build():
    rocker_switch('master',(1.20,4.733,1.155),REAR)
    rocker_switch('bedside',(.079,1.748,.946),SLAT)
    rocker_switch('desk',(.079,2.707,1.200),SLAT)
    reading_lamp_switch()
    rocker_switch('tree',(4.735,4.669,.024),Matrix.Identity(4))
    wastebin()
    desk_gear()
    workout_kit()
