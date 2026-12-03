"""Two visitor seats, a shared coffee table and their glTF interaction anchors."""
import math
import bmesh
import bpy
from mathutils import Vector
from desk_geometry import loft, plate, rounded_loop
from room_geometry import box, material, mesh, revolved, rod, tube


FLOOR=.0195
RUG_TOP=FLOOR+.010
RUG_CENTER=(5.555,1.16)
RUG_SIZE=(2.99,1.93)
TABLE_CENTER=(5.61,.78)
TABLE_HEIGHT=.400


def node(name,position,rotation=0,parent=None):
    obj=bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(obj)
    obj.empty_display_type='ARROWS'
    obj.empty_display_size=.095
    obj.parent=parent
    obj.location=position
    obj.rotation_euler.z=rotation
    return obj


def attach_new(before,root):
    for obj in set(bpy.context.scene.objects)-before:
        if obj!=root and obj.parent is None:
            obj.parent=root


def triangulate_caps(obj):
    # A center fan avoids the long, nearly collinear triangles an exporter can
    # produce when tessellating a broad tabletop or rug with a rounded rim.
    bm=bmesh.new()
    try:
        bm.from_mesh(obj.data)
        caps=[f for f in bm.faces if len(f.verts)>4]
        bmesh.ops.poke(bm,faces=caps,center_mode='MEAN_WEIGHTED')
        bm.to_mesh(obj.data)
        obj.data.update()
    finally:
        bm.free()


def fabric_shell(name,rings,start,end,mat,uv):
    """Cross sections with a tessellated crown and a closed fan at each end."""
    n=len(rings[0])
    points=[start]+[p for ring in rings for p in ring]+[end]
    faces=[]
    for i in range(n):
        j=(i+1)%n
        faces.append((0,1+j,1+i))
        for k in range(len(rings)-1):
            a=1+k*n
            faces.append((a+i,a+j,a+j+n,a+i+n))
        a=1+(len(rings)-1)*n
        faces.append((a+i,a+j,len(points)-1))
    return mesh(name,points,faces,mat,True,lambda i,f:uv(*points[i]))


def seam_outline(width,depth,radius):
    # Subdivide the straight hems too: bending a sparsely tessellated rectangle
    # creates long triangular highlights across the padded back.
    corners=rounded_loop(width,depth,radius)
    outline=[]
    for side in range(4):
        arc=corners[9*side:9*side+9]
        outline.extend(arc)
        a=Vector(arc[-1]);b=Vector(corners[(9*(side+1))%36])
        outline.extend(tuple(a.lerp(b,i/16)) for i in range(1,16))
    return outline


def seat_cushion(label,cloth,seam):
    rings=[]
    for w,d,r,z in [(.38,.35,.085,.298),(.56,.50,.091,.299),(.597,.541,.098,.309),
                    (.609,.554,.100,.329),(.614,.557,.102,.355),(.607,.549,.103,.382),
                    (.589,.533,.108,.400),(.542,.489,.111,.412),(.452,.413,.108,.421),
                    (.321,.282,.084,.422),(.190,.166,.053,.416),(.068,.055,.021,.413)]:
        ring=[]
        for x,y in seam_outline(w,d,r):
            # A slight rearward seat rake, a rounded front lip and a shallow sit depression.
            ring.append((x,.045+y,z+.043*y-.0027*math.cos(8*x)))
        rings.append(ring)
    fabric_shell(label+' seat cushion',rings,(0,.045,.295),(0,.045,.410),cloth,
                 lambda x,y,z:(x/.28+.42,(y+.58*z)/.28))
    tube(label+' seat welt',[(x*1.005,.045+(y-.045)*1.005,z) for x,y,z in rings[4]],.0022,seam,True,2)


def back(label,wood,cloth,seam):
    def shape(x,z):
        return -.240-.255*(z-.47)+.071*(x/.344)**2
    def sheet(name,width,height,cz,sections,start,end,mat,is_wood=False):
        rings=[]
        for scale,offset in sections:
            ring=[]
            for x,v in reversed(seam_outline(width*scale,height*scale,.075*scale)):
                z=cz+v+.013*(x/.35)**2
                ring.append((x,shape(x,z)+offset,z))
            rings.append(ring)
        uv=(lambda x,y,z:(.5+(z-.62)/.90,.5+x/.74)) if is_wood else (lambda x,y,z:(x/.28+.5,z/.28))
        fabric_shell(name,rings,(0,shape(0,cz)+start,cz),(0,shape(0,cz)+end,cz),mat,uv)
        return rings
    sheet(label+' bent walnut back shell',.680,.415,.642,
          [(.17,-.013),(.53,-.013),(.89,-.013),(.99,-.012),(1,-.009),(1,.001),
           (.99,.005),(.82,.005),(.43,.005),(.16,.005)],-.013,.005,wood,True)
    rings=sheet(label+' upholstered back',.648,.386,.645,
          [(.18,.003),(.68,.003),(.94,.004),(.988,.013),(1,.027),(.984,.045),
           (.92,.059),(.77,.068),(.56,.074),(.34,.076),(.14,.074)],.003,.073,cloth)
    edge=[(x*1.005,y,.645+(z-.645)*1.007) for x,y,z in rings[4]]
    tube(label+' back welt',edge,.0022,seam,True,2)


def timber_post(name,sections,wood):
    rings=[]
    for x,y,z,rx,ry in sections:
        rings.append([(x+rx*math.cos(i*math.tau/24),y+ry*math.sin(i*math.tau/24),z) for i in range(24)])
    return loft(name,rings,wood,lambda i,f:(sections[i//24][2]/1.12+.1,(i%24)/24))


def arm(name,s,wood):
    rings=[]
    for y,z,rx,rz in [(-.274,.558,.013,.010),(-.252,.570,.028,.019),(-.217,.578,.035,.021),
                       (-.130,.582,.036,.021),(.002,.580,.037,.020),(.126,.571,.039,.021),
                       (.208,.560,.038,.023),(.250,.552,.030,.019),(.269,.551,.014,.010)]:
        cx=s*(.341+.009*(y+.08))
        ring=[(cx+rx*math.cos(i*math.tau/28),y,z-rz*math.sin(i*math.tau/28)) for i in range(28)]
        rings.append(ring)
    pts=[p for ring in rings for p in ring]
    loft(name,rings,wood,lambda i,f:(pts[i][1]/.86+.48,(i%28)/28*.36))


def visitor_chair(key,label,pos,front,side_entry,wood,cloth,seam,brass,felt):
    front=Vector(front).normalized()
    yaw=math.atan2(-front.x,front.y)
    root=node('LoungeChair_'+key,(*pos,RUG_TOP),yaw)
    root['interactionId']='lounge.chair.'+key
    root['capacity']=1
    sit=node('LoungeSit_'+key,(0,.045,.410),parent=root)
    sit['role']='seatSurface'
    stand=node('LoungeApproach_'+key,(side_entry*.195,.620,0),parent=root)
    stand['role']='approach'
    root['seatAnchor']=sit.name
    root['approachAnchor']=stand.name
    before=set(bpy.context.scene.objects)
    seat_cushion(label,cloth,seam)
    back(label,wood,cloth,seam)
    plate(label+' seat deck',(0,.022,.296),(.615,.535,.026),.069,wood,.004,.003)
    for s in (-1,1):
        for rear in (False,True):
            fy=-.317 if rear else .298
            fx=s*(.318 if rear else .328)
            rod(label+' glide',(fx,fy,0),(fx,fy,.0055),.017,felt,segments=20)
            sections=[(fx,fy,.005,.017,.017),(fx,fy,.011,.019,.019),
                      (s*.315,-.267 if rear else .241,.195,.022,.023),
                      (s*.311,-.226 if rear else .210,.311,.027,.029)]
            if rear:
                sections.extend([(s*.326,-.225,.446,.026,.027),(s*.338,-.239,.571,.024,.023),
                                 (s*.311,-.239,.622,.020,.020),(s*.302,-.251,.697,.016,.016)])
            else:
                sections.extend([(s*.329,.205,.453,.023,.024),(s*.343,.203,.556,.024,.024)])
            timber_post(label+(' rear stile' if rear else ' front leg'),sections,wood)
        box(label+' side rail',(s*.300,-.006,.277),(.034,.462,.066),wood,.008,1)
        arm(label+' carved arm',s,wood)
        for y in (-.224,.209):
            rod(label+' brass pin',(s*.328,y,.289),(s*.330,y,.289),.0055,brass,segments=18)
    for y in (-.215,.206):
        box(label+' cross rail',(0,y,.275),(.610,.038,.067),wood,.008,0)
    attach_new(before,root)


def rug():
    mat=material('Lounge | stripe flatweave',(143,131,106),.98,texture='lounge-flatweave.jpg')
    binding=material('Lounge | flax binding',(126,115,90),.96)
    w,d=RUG_SIZE
    obj=plate('Lounge rug',(*RUG_CENTER,(FLOOR+RUG_TOP)/2),(w,d,RUG_TOP-FLOOR),.154,mat,.002)
    obj['flatFloorTextile']=True
    triangulate_caps(obj)
    for loop in obj.data.loops:
        v=obj.data.vertices[loop.vertex_index].co
        obj.data.uv_layers.active.data[loop.index].uv=(v.x/w+.5,v.y/d+.5)
    tube('Lounge rug | bound edge',[(RUG_CENTER[0]+x,RUG_CENTER[1]+y,RUG_TOP-.0022)
         for x,y in rounded_loop(w-.001,d-.001,.153)],.0021,binding,True,1)


def coffee_service(table,key,drink,at,yaw,cup_mat,base_mat,liquid,cork):
    cx,cy=at
    coaster=revolved('Coffee | cork coaster',(cx,cy,TABLE_HEIGHT),[(.057,0),(.061,.0013),(.061,.0040),(.059,.0052)],cork,56)
    coaster.parent=table
    cup=node('LoungeCup_'+key,(cx,cy,TABLE_HEIGHT+.0052),yaw,table)
    # The cup's interaction ID survives a refill.
    cup['interactionId']='lounge.cup.'+key
    cup['drink']=drink
    before=set(bpy.context.scene.objects)
    h=.083 if key=='latte' else .077
    radius=.047 if key=='latte' else .043
    revolved('Coffee | unglazed foot',(0,0,0),[(.029,0),(.032,.0018),(.033,.006)],base_mat,48)
    revolved('Coffee | glazed stoneware',(0,0,0),[(.032,.004),(.035,.007),(.037,.013),
              (radius-.003,h*.65),(radius,h-.005),(radius,h-.0015),(radius-.0013,h),
              (radius-.0030,h-.0004),(radius-.0038,h-.0028),(radius-.0040,h-.012),
              (.031,.021),(.025,.014)],cup_mat,72)
    # Ends of the D handle enter the clay wall. The opening remains hollow.
    rings=[]
    for i in range(39):
        t=i/38;a=math.pi*t
        x=radius-.0055-.0044*t+.032*math.sin(a)**.88
        z=.044+.023*math.cos(a)
        tangent=Vector((.032*.88*max(1e-5,math.sin(a))**(-.12)*math.cos(a),0,-.023*math.sin(a))).normalized()
        cross=Vector((-tangent.z,0,tangent.x))
        radius_h=.0053+.0021*abs(math.cos(a))**3
        rings.append([(x+cross.x*radius_h*math.sin(j*math.tau/14),.0062*math.cos(j*math.tau/14),
                       z+cross.z*radius_h*math.sin(j*math.tau/14)) for j in range(14)])
    loft('Coffee | loop handle',rings,cup_mat)
    r=radius-.00394
    rings=[[(rr*math.cos(i*math.tau/72),rr*math.sin(i*math.tau/72),z) for i in range(72)]
           for rr,z in [(r-.0001,h-.009),(r,h-.0072),(r-.0011,h-.0081),(r-.0042,h-.0084)]]
    verts=[p for ring in rings for p in ring]
    loft('Coffee | filled surface',rings,liquid,lambda i,f:(.5+verts[i][0]/(2*r),.5+verts[i][1]/(2*r)))
    attach_new(before,cup)


def coffee_table(wood,brass,felt):
    table=node('LoungeCoffeeTable',(*TABLE_CENTER,RUG_TOP),math.radians(-4))
    table['interactionId']='lounge.table'
    stone=material('Lounge | honed limestone',(201,186,158),.52,texture='lounge-limestone.jpg')
    before=set(bpy.context.scene.objects)
    rings=[]
    for scale,z in [(.965,.368),(.981,.369),(.996,.375),(1,.381),(1,.393),(.997,.397),(.988,TABLE_HEIGHT)]:
        ring=[]
        for i in range(100):
            a=i*math.tau/100
            ring.append((.525*scale*math.copysign(abs(math.cos(a))**.84,math.cos(a)),
                         .310*scale*math.copysign(abs(math.sin(a))**.84,math.sin(a)),z))
        rings.append(ring)
    top=loft('Coffee table | oval limestone',rings,stone)
    triangulate_caps(top)
    uv=top.data.uv_layers.new(name='UVMap')
    for loop in top.data.loops:
        point=top.data.vertices[loop.vertex_index].co
        uv.data[loop.index].uv=(.5+point.x/1.07,.5+point.y/.635)
    for s in (-1,1):
        # Two wide, splayed walnut trestles are linked by a through-stretcher.
        sections=[]
        for z,w,d,offset in [(.004,.069,.336,.012),(.009,.077,.345,.012),(.046,.081,.334,.011),
                             (.180,.084,.240,.002),(.318,.089,.252,-.008),(.356,.093,.285,-.012),(.369,.093,.285,-.012)]:
            sections.append([(s*(.249+offset)+x,y,z) for x,y in rounded_loop(w,d,.028)])
        pts=[p for ring in sections for p in ring]
        loft('Coffee table | shaped trestle',sections,wood,lambda i,f:(pts[i][2]/.76+.08,pts[i][1]/.64+.44))
        for y in (-.120,.120):
            plate('Coffee table | felt foot',(s*.261,y,.0022),(.059,.051,.0044),.011,felt,.0009)
        rod('Coffee table | bronze dowel',(s*.298,0,.201),(s*.3008,0,.201),.0070,brass,segments=24)
    box('Coffee table | through stretcher',(0,0,.201),(.599,.055,.065),wood,.005,0)
    box('Coffee table | top bearer',(0,0,.354),(.638,.129,.029),wood,.006,0)
    cork=material('Lounge | natural cork',(147,110,70),.95)
    buff=material('Lounge | biscuit ceramic foot',(172,138,102),.75)
    cream=material('Lounge | oat glaze',(222,207,179),.25)
    green=material('Lounge | celadon glaze',(118,154,137),.26)
    matcha=material('Lounge | whisked matcha',(139,163,75),.57,texture='lounge-matcha.jpg')
    book=node('LoungeSketchbook',(.02,-.066,TABLE_HEIGHT),math.radians(-11),table)
    book['interactionId']='lounge.sketchbook'
    paper=material('Lounge | drawing paper',(217,204,173),.91)
    cloth=material('Lounge | plum bookcloth',(85,70,85),.90)
    art=material('Lounge | Mark Erick drawing book',(85,70,85),.88,texture='lounge-sketchbook.jpg')
    for z in (.0014,.0204):
        cover=plate('Sketchbook | cloth board',(0,0,z),(.141,.192,.0028),.0033,cloth,.0006)
        cover.parent=book
    pages=plate('Sketchbook | page block',(.001,0,.0109),(.137,.187,.0164),.002,paper,.0006)
    pages.parent=book
    spine=box('Sketchbook | bound spine',(-.0686,0,.011),(.004,.189,.0205),cloth,.0012)
    spine.parent=book
    # Print directly on the upper board's top polygon.
    cover.data.materials.append(art)
    cap=cover.data.polygons[-1];cap.material_index=1
    for k in cap.loop_indices:
        v=cover.data.vertices[cover.data.loops[k].vertex_index].co
        cover.data.uv_layers.active.data[k].uv=(.5+v.x/.140,.5+v.y/.191)
    attach_new(before,table)
    coffee_service(table,'latte','matcha',(-.358,.109),math.radians(143),cream,buff,matcha,cork)
    coffee_service(table,'espresso','matcha',(.352,.103),math.radians(37),green,buff,matcha,cork)


def build(brass):
    rug()
    wood=material('Lounge | oiled walnut',(116,77,49),.40,texture='desk-walnut.jpg')
    felt=material('Lounge | felt glides',(54,48,41),.97)
    for key,pos,front,entry,base,seam in [
            ('flax',(4.58,1.49),(.89,-.456),-1,(204,139,157),(164,102,126)),
            ('moss',(6.56,1.57),(-.875,-.484),1,(97,113,78),(74,87,61))]:
        cloth=material('Lounge | '+key+' basketweave',base,.94,texture='lounge-'+key+'.jpg')
        welt=material('Lounge | '+key+' seam',seam,.88)
        visitor_chair(key,key.title()+' chair |',pos,front,entry,wood,cloth,welt,brass,felt)
    coffee_table(wood,brass,felt)
    for key,x,y in [('A',3.33,2.41),('B',4.04,3.01)]:
        anchor=node('RoomArrival_'+key,(x,y,FLOOR),math.radians(-61))
        anchor['role']='visitorArrival'
