"""Machined housings, connected stands and desk peripherals for the portfolio room."""
import math
import bpy
from mathutils import Matrix
from desk_geometry import DESK_TOP, MAT_CENTER, MAT_HEIGHT, MAT_SIZE, bevel_edges, loft, outline_solid, plate, rounded_loop
from desk_keys import KEY_WIDTH, LAPTOP_ROWS, MATCHA_ROWS
from room_geometry import ROOT, box, material, mesh, rod, tube


def transform_new(before, matrix):
    bpy.context.view_layer.update()
    for obj in set(bpy.context.scene.objects)-before:
        obj.matrix_world=matrix @ obj.matrix_world


def screen_material(name, filename):
    mat=bpy.data.materials.new(name)
    mat.use_nodes=True
    tree=mat.node_tree
    tex=tree.nodes.new('ShaderNodeTexImage')
    tex.image=bpy.data.images.load(str(ROOT/'textures'/filename),check_existing=True)
    tree.links.new(tex.outputs['Color'],tree.nodes.get('Material Output').inputs['Surface'])
    return mat


def display(name,center,width,height,depth,tilt,chin,shell,bezel,pixels):
    # Bezel and pixels share vertices around the aperture. Every visible surface
    # has its own faces, including the recessed screen and the rear cover.
    upper=.006
    inner_w=width-.012; inner_h=height-upper-chin; shift=(chin-upper)/2
    sections=[(-depth/2,width-.012,height-.012,.010,0),
              (-depth/2+.003,width-.002,height-.002,.007,0),
              (depth/2-.001,width,height,.006,0),(depth/2,width-.002,height-.002,.005,0),
              (depth/2,inner_w+.0016,inner_h+.0016,.0038,shift),
              (depth/2-.0011,inner_w,inner_h,.0030,shift)]
    rings=[]; coords=[]
    for d,w,h,r,v0 in sections:
        ring=[]
        for u,v in rounded_loop(w,h,r):
            v+=v0
            ring.append((d*math.cos(tilt)-v*math.sin(tilt),u,d*math.sin(tilt)+v*math.cos(tilt)))
            coords.append((u/inner_w+.5,(v-shift)/inner_h+.5))
        rings.append(ring)
    obj=loft(name,rings,shell,lambda i,p:coords[i])
    obj.location=center
    obj.data.materials.append(bezel);obj.data.materials.append(pixels)
    count=len(rings[0])
    for face in list(obj.data.polygons)[1+3*count:-1]:
        face.material_index=1
        face.use_smooth=False
    obj.data.polygons[-1].material_index=2
    return obj


def keybed(name,rows,center,width,row_pitch,depth,height,round_keys,mat):
    verts=[];faces=[];uvs=[]; caps=[]
    for row,labels in enumerate(rows):
        labels=labels.split()
        unit=width/sum(KEY_WIDTH.get(label,1) for label in labels)
        left=-width/2
        for col,label in enumerate(labels):
            allocation=unit*KEY_WIDTH.get(label,1)
            key_w=allocation-.0021
            x=center[0]+(row-2.5)*row_pitch
            y=center[1]+left+allocation/2
            radius=min(key_w,depth)*(.49 if round_keys else .15)
            start=len(verts)
            for factor,z in [(.83,0),(1,height*.40),(.985,height*.82),(.92,height)]:
                outline=rounded_loop(depth*factor,key_w*factor,radius*factor,4)
                for dx,dy in outline:
                    verts.append((x+dx,y+dy,center[2]+z))
                    uvs.append(((col+.5+.95*dy/key_w)/16,1-(row+.5+.95*dx/depth)/6))
            count=len(outline)
            caps.append(len(faces)); faces.append(tuple(range(start+count-1,start-1,-1)))
            for level in range(3):
                base=start+level*count
                for i in range(count):
                    a=base+i; b=base+(i+1)%count
                    faces.append((a,b,b+count,a+count))
            caps.append(len(faces));faces.append(tuple(range(start+3*count,start+4*count)))
            left+=allocation
    obj=mesh(name,verts,faces,mat,True,lambda i,p:uvs[i])
    for index in caps: obj.data.polygons[index].use_smooth=False


def matcha_keyboard(rubber):
    cy=3.520
    top=DESK_TOP+MAT_HEIGHT
    body=material("B.O.W | pale matcha housing",(155,181,135),.46)
    underside=material("B.O.W | lower sage casing",(105,135,109),.58)
    keys=material("B.O.W | six rows of printed keycaps",(180,201,153),.53,texture="matcha-keycaps.png")
    for x in (.661,.735):
        for y in (cy-.147,cy+.147):
            plate("Keyboard | silicone foot",(x,y,top+.001),(.014,.029,.002),.005,rubber,.0004)
    plate("Keyboard | bottom housing",(.697,cy,top+.006),(.141,.370,.008),.014,underside)
    plate("Keyboard | rounded upper shell",(.697,cy,top+.014),(.1415,.3705,.010),.014,body,.0025)
    keybed("Keyboard | matcha round keys",MATCHA_ROWS,(.697,cy,top+.0174),.354,.0212,.0193,.0122,True,keys)


def laptop(graphite, silver, rubber, black):
    before=set(bpy.context.scene.objects)
    angle=.143
    deck_top=.169
    # Feet, base, folded web and twin padded saddles form a connected riser.
    for x in (-.093,.087):
        for y in (-.096,.096):
            plate("Riser | rubber floor pad",(x,y,.0013),(.030,.038,.0026),.006,rubber,.0005)
    plate("Riser | weighted foot",(-.005,0,.0056),(.239,.270,.006),.020,graphite,.0018)
    def rest_z(x):
        return deck_top-x*math.tan(angle)-.014/math.cos(angle)
    for y in (-.096,.096):
        # Real 4.8 mm folded metal plate, with solid webs meeting both bearing surfaces.
        profile=[(.059,.0086),(.067,.0086),(-.049,rest_z(-.049)-.0063),(-.063,rest_z(-.063)-.0063)]
        verts=[(x,y+dy,z) for dy in (-.019,.019) for x,z in profile]
        # x-z outline above is counterclockwise: its normal points toward -Y.
        faces=[(0,1,2,3),(7,6,5,4)]+[(i,i+4,(i+1)%4+4,(i+1)%4) for i in range(4)]
        web=mesh("Riser | inclined alloy web",verts,faces,graphite)
        bevel_edges(web,.0015)
        saddle=plate("Riser | sloping saddle",(0,y,rest_z(0)-.0051),(.211,.048,.0058),.009,graphite)
        saddle.rotation_euler.y=angle
        pad=plate("Riser | silicone contact strip",(0,y,rest_z(0)-.0011),(.190,.035,.0022),.007,rubber,.0005)
        pad.rotation_euler.y=angle
        box("Riser | folded retaining lip",(.1163,y,rest_z(.1163)+.0024),(.005,.047,.024),graphite,.002)
        box("Riser | padded stop",(.1131,y,rest_z(.1163)+.0068),(.002,.037,.011),rubber,.0007)
    deck_before=set(bpy.context.scene.objects)
    plate("Laptop | machined aluminum deck",(0,0,-.007),(.226,.355,.014),.010,silver,.0026,.0006)
    plate("Laptop | recessed key well",(-.030,0,.00045),(.114,.301,.0014),.006,black,.00034)
    legends=material("Laptop | printed graphite keys",(44,47,48),.59,texture="desk-laptop-legends.png")
    keybed("Laptop | individual chiclet keys",LAPTOP_ROWS,(-.03,0,.0005),.295,.0177,.0161,.0022,False,legends)
    outline=material("Laptop | touchpad reveal",(88,89,90),.45,.45)
    plate("Laptop | touchpad reveal",(.068,0,.00055),(.065,.129,.0013),.005,outline,.00028)
    plate("Laptop | glass touchpad",(.068,0,.00126),(.0631,.1271,.0008),.0042,silver,.00018)
    for y in (-.158,.158):
        # Recessed speaker slots beside the keys.
        for i in range(9):
            plate("Laptop | speaker slot",(-.076+i*.0102,y,.00045),(.004,.008,.0012),.0018,black,.00025)
    hinge_x,hinge_z=-.105,.003
    rod("Laptop | hinge barrel",(hinge_x,-.139,hinge_z),(hinge_x,.139,hinge_z),.0056,graphite,segments=20)
    for y in (-.119,.119):
        rod("Laptop | hinge collar",(hinge_x,y-.015,hinge_z),(hinge_x,y+.015,hinge_z),.0065,silver,segments=24)
    tilt=.355; h=.222; bottom_offset=.0039
    center=(hinge_x-math.sin(tilt)*(h/2+bottom_offset),0,hinge_z+math.cos(tilt)*(h/2+bottom_offset))
    display("Laptop | lid and code screen",center,.355,h,.0074,tilt,.010,silver,black,
            screen_material("Laptop | code editor","coding-display.png"))
    v=h/2-.003
    x=center[0]+.0038*math.cos(tilt)-v*math.sin(tilt)
    z=center[2]+.0038*math.sin(tilt)+v*math.cos(tilt)
    rod("Laptop | camera lens",(x,0,z),(x+.00045,0,z),.00165,black,segments=16)
    for x in (-.065,-.040):
        box("Laptop | USB-C port",(x,.17752,-.0065),(.010,.00085,.0031),black,.0004)
    transform_new(deck_before,Matrix.Translation((0,0,deck_top)) @ Matrix.Rotation(angle,4,'Y'))
    transform_new(before,Matrix.Translation((.355,3.010,DESK_TOP)) @ Matrix.Rotation(.125,4,'Z'))


def monitor(graphite,rubber,black):
    y=3.641
    # Swept feet and rear heel give the mast a three-point footprint.
    footprint=[(-.101,-.021),(.121,-.187),(.142,-.188),(.148,-.170),
               (.015,-.020),(.015,.020),(.148,.170),(.142,.188),
               (.121,.187),(-.101,.021)]
    x=.235
    for a,b in [(-.080,0),(.126,-.170),(.126,.170)]:
        plate("Monitor stand | rubber foot",(x+a,y+b,DESK_TOP+.0013),(.021,.020,.0026),.006,rubber,.0005)
    outline_solid("Monitor stand | swept V base",[(x+a,y+b) for a,b in footprint],
                  DESK_TOP+.0026,DESK_TOP+.016,graphite,.0028)
    plate("Monitor stand | column shoe",(.222,y,DESK_TOP+.020),(.081,.064,.012),.012,graphite,.002)
    plate("Monitor stand | height column",(.216,y,1.001),(.047,.053,.421),.010,graphite,.003)
    plate("Monitor stand | sliding carriage",(.223,y,1.166),(.059,.061,.115),.010,black,.003)
    rod("Monitor stand | tilt pin",(.236,y-.036,1.197),(.236,y+.036,1.197),.018,graphite,segments=28)
    box("Monitor stand | mounting yoke",(.254,y,1.208),(.051,.038,.040),graphite,.007)
    cx,cz,tilt=.312,1.244,.055
    hub=plate("Monitor | rear electronics housing",(cx-.023,y,cz-.018),(.031,.342,.157),.011,black,.003)
    hub.rotation_euler.y=-tilt
    box("Monitor stand | VESA plate",(.273,y,1.228),(.009,.121,.113),graphite,.004)
    display("Monitor | ultrawide bezel and panel",(cx,y,cz),.794,.347,.023,tilt,.012,graphite,black,
            screen_material("Monitor | Panther wireframe","panther-workbench.png"))


def mouse_shell(name, mode, mat):
    # The three separate shells wrap around a common chassis. The front
    # panels leave clearance for the wheel and a narrow physical button gap.
    cols,rows=36,24
    points=[]; faces=[]
    for j in range(rows+1):
        f=.5-.5*math.cos(math.pi*j/rows)
        for i in range(cols+1):
            t=.5-.5*math.cos(math.pi*i/cols)
            lateral=2*f-1 if mode=='palm' else f
            join=.10+.13*(1-lateral*lateral)
            if mode=='palm':
                q=join+.011+(.998-join-.011)*t
            else:
                q=-.998+(join-.011+.998)*t
                # Keep the same physical clearance as the nose tapers.
                half_width=.033*math.sqrt(1-q*q)*(1+.082*q)
                slot=(.00035+.0048*math.exp(-min(60,((q+.37)/.19)**6)))/half_width
                lateral=(slot+(.998-slot)*f)*(-1 if mode=='left' else 1)
            width=math.sqrt(max(0,1-q*q))
            height=.0055+.034*(max(0,(1-q*q)*(1-lateral*lateral)))**.63*(1+.24*q)
            points.append((.056*q,.033*lateral*width*(1+.082*q),height))
    for j in range(rows):
        for i in range(cols):
            k=j*(cols+1)+i
            face=(k,k+1,k+cols+2,k+cols+1)
            faces.append(face[::-1] if mode=='left' else face)
    layer=len(points)
    points.extend((x*.994,y*.994,z-.0016) for x,y,z in points[:layer])
    faces.extend(tuple(k+layer for k in reversed(f)) for f in faces[:])
    edge=([i for i in range(cols)]+[j*(cols+1)+cols for j in range(rows)]
          +[rows*(cols+1)+i for i in range(cols,0,-1)]+[j*(cols+1) for j in range(rows,0,-1)])
    if mode=='left': edge.reverse()
    for j,a in enumerate(edge):
        b=edge[(j+1)%len(edge)]
        faces.append((b,a,a+layer,b+layer))
    return mesh(name,points,faces,mat,True)


def pointing_devices(graphite,black,rubber):
    cy=3.925
    textile=material("Desk mat | contour jacquard",(56,69,61),.93,texture="desk-contours.jpg")
    seam=material("Desk mat | olive binding",(94,106,79),.87)
    depth,width=MAT_SIZE
    mx,my=MAT_CENTER
    pad_top=DESK_TOP+MAT_HEIGHT
    plate("Desk mat | nonslip rubber",(mx,my,DESK_TOP+.00135),(depth,width,.0027),.021,rubber,.0006)
    surface=plate("Desk mat | woven face",(mx,my,DESK_TOP+.0031),(depth-.0005,width-.0005,.001),.0207,textile,.00022)
    for loop in surface.data.loops:
        v=surface.data.vertices[loop.vertex_index].co
        surface.data.uv_layers.active.data[loop.index].uv=(.5+v.y/width,.5-v.x/depth)
    edge=[(mx+x,my+y,pad_top-.00030) for x,y in rounded_loop(depth-.002,width-.002,.020)]
    tube("Desk mat | bound edge",edge,.00078,seam,True,2)
    before=set(bpy.context.scene.objects)
    ivory=material("Mouse | porcelain white satin",(235,234,225),.40)
    wheel=material("Mouse | graphite wheel rubber",(66,67,62),.75)
    trim=material("Mouse | wheel knurl",(106,106,98),.65)
    for x in (-.035,.034):
        plate("Mouse | glide foot",(x,0,.00045),(.016,.037,.0009),.006,rubber,.0002)
    rings=[]
    for r,z in [( .94,.0009),(1,.0028),(1,.0042),(.986,.0050)]:
        rings.append([(.056*r*math.cos(a),.033*r*math.sin(a)*(1+.082*math.cos(a)),z)
                      for a in (i*math.tau/64 for i in range(64))])
    loft("Mouse | graphite outsole",rings,rubber)
    def height(r,c):
        return .0055+.034*max(0,1-r*r)**.63*(1+.24*r*c)
    rings=[]
    for r in (1,.996,.983,.957,.924,.878,.814,.73,.625,.50,.36,.22,.09,.016):
        ring=[]
        for i in range(64):
            a=i*math.tau/64; c=math.cos(a)
            ring.append((.056*r*c,.033*r*math.sin(a)*(1+.082*r*c),height(r,c)-.0020))
        rings.append(ring)
    loft("Mouse | recessed charcoal chassis",rings,rubber)
    palm=material("Mouse | pearl palm rest",(227,227,220),.43)
    mouse_shell("Mouse | pearl palm shell","palm",palm)
    mouse_shell("Mouse | left click paddle","left",ivory)
    mouse_shell("Mouse | right click paddle","right",ivory)
    wx=-.021
    wz=height(abs(wx)/.056,-1)-.0038
    rod("Mouse | scroll wheel",(wx,-.0040,wz),(wx,.0040,wz),.0081,wheel,segments=36)
    for i in range(9):
        a=.26+i*.30
        xx=wx+.00808*math.cos(a); zz=wz+.00808*math.sin(a)
        rod("Mouse | wheel grip",(xx,-.00365,zz),(xx,.00365,zz),.00041,trim,segments=6)
    transform_new(before,Matrix.Translation((.654,cy,pad_top)) @ Matrix.Rotation(-.075,4,'Z'))
    tablet_parts=set(bpy.context.scene.objects)
    tab=material("Tablet | control surface",(65,65,61),.63)
    for x in (.257,.370):
        for y in (4.186,4.388):
            plate("Tablet | rubber pad",(x,y,DESK_TOP+.0009),(.014,.015,.0018),.003,rubber,.00035)
    plate("Tablet | graphite body",(.315,4.287,DESK_TOP+.0065),(.187,.285,.0094),.009,graphite,.0018)
    plate("Tablet | active surface",(.320,4.294,DESK_TOP+.0116),(.159,.240,.0013),.005,tab,.00028)
    for y in (4.177,4.202,4.227):
        plate("Tablet | shortcut key",(.233,y,DESK_TOP+.012),(.010,.016,.0018),.003,black,.0004)
    status=material("Tablet | wireless status",(142,181,161),.44,glow=.45)
    plate("Tablet | wireless status lens",(.234,4.379,DESK_TOP+.0115),(.0023,.005,.001),.0011,status,.0002)
    z=DESK_TOP+.0157
    rod("Tablet | stylus nib",(.339,4.206,z),(.339,4.220,z),.00065,black,.0033)
    rod("Tablet | stylus",(.339,4.220,z),(.339,4.365,z),.0033,graphite,.0039,segments=20)
    transform_new(tablet_parts,Matrix.Translation((.043,-.036,0)))


def build():
    graphite=material("Studio hardware | graphite anodized alloy",(77,78,75),.34,.55)
    rubber=material("Studio hardware | black elastomer",(38,40,38),.84)
    black=material("Studio hardware | charcoal polymer",(39,41,42),.50)
    silver=material("Laptop | bead-blasted aluminum",(178,177,172),.36,.65)
    laptop(graphite,silver,rubber,black)
    monitor(graphite,rubber,black)
    matcha_keyboard(rubber)
    pointing_devices(graphite,black,rubber)
