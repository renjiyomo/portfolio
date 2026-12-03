"""Nordmann fir, tree stand, wired lantern star, and hand-hung decorations."""
import math
import random
import bpy
from mathutils import Vector
from room_geometry import material, mesh, revolved, rod, tube
from holiday_parcels import hanging_bow, presents


X,Y=4.93,4.15
UP=Vector((0,0,1))
# Strain relief just inside the rear rim of the collar.
LEAD_JOIN=(X,Y+.029,.338)


def stand(bark,brass):
    x,y,z=X,Y,.0195
    willow=material('Collar | honey willow',(148,106,69),.76)
    cane=material('Collar | split cane',(175,135,88),.69)
    iron=material('Stand | deep pine enamel',(49,66,54),.49,.22)
    # The weighted water stand carries the trunk. The open woven collar conceals it.
    revolved('Fir | water stand',(x,y,z),[(.133,0),(.147,.006),(.149,.025),(.106,.118),
             (.074,.133),(.049,.145),(.044,.145),(.043,.107)],iron,40)
    rod('Fir trunk',(x,y,.105),(x,y,1.971),.043,bark,.006,22)
    for k in range(3):
        a=math.tau*k/3
        rod('Stand | clamp screw',(x+.040*math.cos(a),y+.040*math.sin(a),.146),
            (x+.083*math.cos(a),y+.083*math.sin(a),.146),.005,brass,segments=10)
    profile=[(.184,0),(.187,.004),(.174,.183),(.164,.235),(.158,.236),(.161,.222),
             (.170,.179),(.180,.007),(.179,0)]
    # Open collar: join its inner and outer rings, leaving the middle free.
    pts=[(x+r*math.cos(j*math.tau/56),y+r*math.sin(j*math.tau/56),z+h)
         for r,h in profile for j in range(56)]
    faces=[]
    for k in range(len(profile)):
        a=k*56;b=(k+1)%len(profile)*56
        faces.extend((a+j,a+(j+1)%56,b+(j+1)%56,b+j) for j in range(56))
    mesh('Fir | open wicker collar',pts,faces,willow,True)
    for k in range(24):
        a=math.tau*k/24
        tube('Collar | upright',[(x+(r+.001)*math.cos(a),y+(r+.001)*math.sin(a),z+h)
             for r,h in [(.185,.005),(.179,.101),(.174,.177),(.165,.230)]],.0028,willow)
    for k in range(18):
        h=.007+k*.0129
        r=.187-.013*min(h/.18,1)-.010*max(0,(h-.18)/.055)
        pts=[]
        for j in range(120):
            a=math.tau*j/120;rr=r+.0016*math.cos(12*a+k*math.pi)
            pts.append((x+rr*math.cos(a),y+rr*math.sin(a),z+h+.0011*math.sin(12*a)))
        tube('Collar | woven course',pts,.0040,cane if k%4 else willow,True,1)
    for h,r in [(.008,.187),(.232,.165)]:
        pts=[(x+r*math.cos(a*math.tau/64),y+r*math.sin(a*math.tau/64),z+h) for a in range(64)]
        tube('Collar | rolled lip',pts,.0062,willow,True,2)


def canopy(rng,bark):
    needles=material('Fir needle sprays',(255,255,255),.71,texture='fir-spray.png')
    tree=needles.node_tree
    tex=next(n for n in tree.nodes if n.type=='TEX_IMAGE')
    cut=tree.nodes.new('ShaderNodeMath');cut.operation='GREATER_THAN';cut.inputs[1].default_value=.24
    tree.links.new(tex.outputs['Alpha'],cut.inputs[0])
    tree.links.new(cut.outputs[0],tree.nodes.get('Principled BSDF').inputs['Alpha'])
    points=[];faces=[];uvs=[];wood=[];woodfaces=[];hangers=[]
    def twigwood(path,radii,side):
        start=len(wood)
        for k,(p,r) in enumerate(zip(path,radii)):
            tangent=(path[min(k+1,len(path)-1)]-path[max(0,k-1)]).normalized()
            normal=tangent.cross(side).normalized()
            wood.extend(p+r*(side*math.cos(j*math.tau/6)+normal*math.sin(j*math.tau/6)) for j in range(6))
        for k in range(len(path)-1):
            a=start+6*k
            woodfaces.extend((a+j,a+(j+1)%6,a+(j+1)%6+6,a+j+6) for j in range(6))
    def spray(base,tip,across,half_width,arch):
        start=len(points)
        for k in range(4):
            t=k/3
            p=base.lerp(tip,t)+UP*(arch*math.sin(math.pi*t))
            width=half_width*(1-.13*t)
            for j in range(3):
                points.append(p+across*((j-1)*width)+UP*(width*.17 if j==1 else 0))
                uvs.append((j/2,t))
        for k in range(3):
            for j in range(2):
                a=start+k*3+j;faces.append((a,a+3,a+4,a+1))
    for layer in range(16):
        u=layer/15
        count=round(13-7*u)
        for j in range(count):
            a=(layer*.381+j/count)*math.tau+rng.uniform(-.065,.065)
            radial=Vector((math.cos(a),math.sin(a),0));side=UP.cross(radial)
            extent=(.469*(1-u)**.78+.054)*rng.uniform(.91,1.045)
            root=Vector((X,Y,.49+1.366*u+rng.uniform(-.014,.014)))
            lift=.020+.037*u+rng.uniform(-.024,.021)
            droop=.090*(1-.6*u)*rng.uniform(.78,1.15)
            skew=rng.uniform(-.052,.052)*extent
            def spine(t):
                return root+radial*(extent*t)+side*(skew*t*t)+UP*(lift*t-droop*math.sin(t*math.pi))
            path=[spine(k/7) for k in range(8)]
            twigwood(path,[.002+.007*(1-u)*(1-k/7) for k in range(8)],side)
            hangers.append((a,spine(.980),u))
            pairs=round(8-4*u)
            for k in range(pairs):
                t=.105+.77*k/(pairs-1)
                for s in (-1,1):
                    base=spine(t+rng.uniform(-.019,.019))
                    length=(.044+.32*extent)*(1-.43*t)*rng.uniform(.92,1.09)
                    direction=(radial*(.48+.39*t)+side*s*(.91-.22*t)+UP*(.06+.25*t+rng.uniform(-.14,.15))).normalized()
                    across=(UP.cross(direction).normalized()+UP*(s*rng.uniform(.20,.65))).normalized()
                    spray(base,base+direction*length,across,length*.29,-.009*(1-u))
            for t in (.14,.49,.72):
                length=max(.081,extent*(.47 if t<.5 else .36))
                start=spine(t)
                end=spine(min(1,t+.43))+radial*.022+UP*(.042+.023*t)
                spray(start,end,(side+UP*rng.uniform(-.57,.57)).normalized(),length*.32,-.012)
            if u>.30:
                spray(spine(.08),spine(.34)+UP*(.078-.023*u),side,.032-.010*u,.004)
    for j in range(9):
        a=j*math.tau/9;v=Vector((math.cos(a),math.sin(a),0))
        z=1.82+j*.012
        spray(Vector((X,Y,z)),Vector((X,Y,z))+v*(.043-.003*j)+UP*(.104-.004*j),
              UP.cross(v),.024-.0015*j,.005)
    mesh('Fir | woody branch whorls',wood,woodfaces,bark,True)
    foliage=mesh('Nordmann fir branches',points,faces,needles,uv=lambda i,f:uvs[i])
    return foliage,hangers


def garland(hangers,wire,bulb):
    def closest(theta,z):
        return min(hangers,key=lambda item:(.57*math.sin((theta-item[0])/2))**2+(z-item[1].z)**2)[1]
    pegs=[Vector(LEAD_JOIN),Vector((X+.010,Y+.025,.426))]
    for j in range(54):
        t=j/53
        p=closest(.73+j*.696,.49+1.38*t)
        if (p-pegs[-1]).length>.018:pegs.append(p+UP*.005)
    pegs.extend([Vector((X+.01,Y+.01,1.927)),Vector((X,Y+.008,1.991))])
    samples=[pegs[0]]
    for a,b in zip(pegs,pegs[1:]):
        slack=min(.034,(b-a).length*.105)
        for j in range(1,9):
            t=j/8;samples.append(a.lerp(b,t)-UP*(4*t*(1-t)*slack))
    tube('Fairy light garland',samples,.0022,wire,roundness=1)
    # Equal pitch along the actual draped cable, including the socket necks.
    positions=[];next_distance=.27;along=0.0
    for a,b in zip(samples,samples[1:]):
        distance=(b-a).length
        while next_distance<=along+distance:
            p=a.lerp(b,(next_distance-along)/distance)
            n=Vector((p.x-X,p.y-Y,.10)).normalized()
            neck=p+n*.008;center=neck+n*.005
            rod('Lights | weatherproof socket',p,neck,.0044,wire,.0049,8)
            lamp=revolved('Lights | warm pearl',center,[(.002,-.006),(.0055,-.004),(.0065,0),
                           (.0054,.004),(.002,.0067)],bulb,12)
            lamp.rotation_euler=n.to_track_quat('Z','Y').to_euler()
            positions.extend((center.x,center.z,-center.y))
            next_distance+=.102
        along+=distance
    return positions


def ornament(hook,i,scale,finish,brass):
    # The ornament hangs vertically from an actual woody twig, down to its cap.
    length=.042+.013*(i%3)
    cap=hook-UP*length
    loop=[hook.lerp(cap,t)+Vector((.0055*math.sin(math.pi*t),0,0)) for t in (0,.2,.4,.6,.8,1)]
    loop.extend(hook.lerp(cap,t)-Vector((.0055*math.sin(math.pi*t),0,0)) for t in (.8,.6,.4,.2))
    tube('Ornament | brass hanger',loop,.00095,brass,True,1)
    kind=i%3
    profiles=[[(.018,-1.01),(.43,-.91),(.78,-.63),(.97,-.28),(1,.06),(.93,.34),(.70,.65),(.38,.86),(.16,.93)],
              [(.09,-1.37),(.15,-1.17),(.46,-.89),(.76,-.47),(.84,-.13),(.79,.23),(.54,.54),(.22,.78),(.15,.88)],
              [(.11,-1.03),(.42,-.89),(.80,-.63),(.96,-.22),(.95,.17),(.77,.53),(.45,.78),(.16,.90)]]
    profile=profiles[kind]
    center=cap-UP*(scale*profile[-1][1]+.005)
    name=('Ornament | ruby globe','Ornament | fluted pearl drop','Ornament | ribbed champagne')[kind]
    o=revolved(name,center,[(r*scale,z*scale) for r,z in profile],finish,48)
    if kind:
        for v in o.data.vertices:
            a=math.atan2(v.co.y,v.co.x)
            q=1+.063*math.cos(a*(12 if kind==2 else 8)+(.53*v.co.z/scale if kind==1 else 0))
            v.co.x*=q;v.co.y*=q
    revolved('Ornament | crimp cap',cap,[(.0091,-.0077),(.0092,-.0065),(.0077,-.001),
             (.0075,.0004),(.0048,.0011)],brass,16)
    if kind==0:
        for z,r in [(-.13,.986),(-.045,.997)]:
            pts=[center+Vector((scale*r*math.cos(j*math.tau/40),scale*r*math.sin(j*math.tau/40),scale*z)) for j in range(40)]
            tube('Ornament | gilt pinstripe',pts,.00074,brass,True,1)


def topper(brass):
    center=Vector((X,Y,2.087))
    face=Vector((.33,-.944,0)).normalized()
    side=UP.cross(face)
    paper=material('Star | lit honey vellum',(252,196,104),.54,.10,glow=.80)
    pale=material('Star | lit ivory vellum',(255,221,158),.57,.07,glow=.94)
    edge=[center+(side*math.sin(j*math.pi/5)+UP*math.cos(j*math.pi/5))*(.137 if j%2==0 else .059)
          for j in range(10)]
    front=[p+face*.006 for p in edge];back=[p-face*.006 for p in edge]
    pts=front+back+[center+face*.042,center-face*.031]
    faces=[(20,(j+1)%10,j) for j in range(10)]+[(21,10+j,10+(j+1)%10) for j in range(10)]
    faces.extend((j,(j+1)%10,10+(j+1)%10,10+j) for j in range(10))
    star=mesh('Star | folded five-point lantern',pts,faces,paper)
    star.data.materials.append(pale);star.data.materials.append(brass)
    for p in star.data.polygons:p.material_index=p.index%2 if p.index<20 else 2
    tube('Star | folded brass rim',front,.0029,brass,True,2)
    for j in range(0,10,2):
        rod('Star | raised rib',front[j],pts[20],.0018,brass,segments=8)
    revolved('Star | wired stem socket',(X,Y,1.930),[(.013,0),(.013,.007),(.010,.011),(.010,.090),
             (.016,.096),(.016,.108)],brass,24)


def fir():
    before=set(bpy.context.scene.objects)
    rng=random.Random(415)
    bark=material('Fir | bark',(97,74,49),.92)
    brass=material('Holiday | brushed champagne',(207,169,103),.32,.69)
    velvet=material('Holiday | cranberry velvet',(153,39,51),.69)
    gold_satin=material('Ribbon | antique gold satin',(209,165,92),.39,.38)
    finishes=[material('Glass | garnet lacquer',(159,43,52),.19,.40),
              material('Glass | pearl luster',(226,212,182),.28,.37),
              material('Glass | fluted champagne',(215,173,92),.23,.56)]
    wire=material('Green light cable',(39,51,33),.79)
    bulb=material('Golden fairy lights',(255,212,145),.30,glow=5.8)
    stand(bark,brass)
    leaves,supports=canopy(rng,bark)
    leaves['fairyLights']=garland(supports,wire,bulb)
    used=[]
    for angle,z in [(-1.75,.68),(-.48,1.12),(-2.12,1.42),(-.93,1.69),(.63,.76),(1.68,1.24),(2.73,.99)]:
        a,p,_=min(supports,key=lambda item:(.63*math.sin((item[0]-angle)/2))**2+(item[1].z-z)**2)
        hanging_bow(p,Vector((math.cos(a),math.sin(a),0)),.077-(z-.68)*.019,velvet)
        used.append(p)
    # Spread ornaments in azimuth and height, retaining physical separation.
    for i in range(32):
        u=i/32
        theta=-1.4+i*2.39996
        aim=Vector((X+(.48*(1-u)**.76+.025)*math.cos(theta),
                    Y+(.48*(1-u)**.76+.025)*math.sin(theta),.52+1.24*u))
        options=[(a,p,t) for a,p,t in supports if all((p-q).length>.135 for q in used)]
        a,p,_=min(options,key=lambda item:(item[1]-aim).length_squared)
        used.append(p)
        ornament(p,i,(.047+.004*math.cos(2.4*i))*(1-.44*u),finishes[i%3],brass)
    topper(brass)
    for obj in set(bpy.context.scene.objects)-before:
        obj["interactionRole"]="wish-tree"
    presents(gold_satin,velvet)
