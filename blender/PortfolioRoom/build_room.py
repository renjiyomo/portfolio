"""Run with Blender in background: blender -b -P build_room.py [-- --shell-only]."""
import bpy
import math
import sys
from pathlib import Path
from mathutils import Vector

HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
from room_geometry import box, material, panel, revolved, rod, tube, RNG

bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
scene.world=bpy.data.worlds.new("Dusk ambient")
scene.world.color=(.28,.31,.38)
walnut=material("Oiled American walnut", (107,67,43),.46,texture="walnut.jpg")
oak=material("Smoked oak", (132,94,66),.57,texture="oak.jpg")
ebony=material("Black stained edges",(47,37,32),.54)
matte=material("Warm charcoal",(57,51,47))
plaster=material("Clay plaster",(63,55,49),.88,texture="plaster.jpg")
black=material("Charcoal shadow gaps",(34,30,27),.86)
brass=material("Brushed antique brass",(181,133,63),.31,.64)
lamp=material("Warm opal glass",(255,207,131),.30,glow=2.6)
ceramic=material("Sand ceramic",(207,185,149),.26)
khaki=material("Clay linen",(149,123,94),.92)
linen=material("Unbleached ivory linen",(205,191,163),.93,texture="ivory-linen.jpg")
moss=material("Forest green quilt",(78,84,51),.91,texture="moss-linen.jpg")
paper=material("Book paper",(203,189,151),.9)
ridge=material("Winter mountain vista",(255,255,255),1,texture="winter-ridge.jpg",glow=.36)
mirror_scene=material("Polished mirror silver",(244,246,240),.035,1)
certificate=material("Certificate parchment",(220,199,160),.84,texture="certificate.jpg")


def shell():
    box("Cutaway floor slab",(3.78,2.41,-.12),(7.74,4.98,.24),ebony,.018,0)
    box("Left cut wall",(-.08,2.4,1.425),(.16,4.94,2.85),black,.009)
    box("Left wall top",(-.065,2.4,2.86),(.195,4.94,.033),walnut,.005,1)
    for i in range(74):
        y=-.02+i*.066
        box("Walnut acoustic batten",(.018,y,1.424),(.042,.047,2.845),walnut,.0035,2)
    # The transparent window sits in a real hole in the plaster wall.
    xmin,xmax=1.44,4.35
    sill,head=.55,2.44
    def wall_piece(name,x0,x1,z0,z1):
        box(name,((x0+x1)/2,4.81,(z0+z1)/2),(x1-x0,.15,z1-z0),plaster)
    wall_piece("Plaster corner",-.16,xmin,0,2.85)
    wall_piece("Plaster sill",xmin,xmax,0,sill)
    wall_piece("Plaster lintel",xmin,xmax,head,2.85)
    wall_piece("Plaster portal wall",xmax,7.63,0,2.85)
    box("Rear cut wall cap",(3.735,4.81,2.86),(7.79,.17,.032),walnut,.005,0)
    box("Rear baseboard",(3.73,4.71,.043),(7.75,.039,.086),ebony,.004,0)

    for j in range(24):
        width=4.8/24
        y=width*(j+.5)
        x=0
        # Varied board lengths with tight physical joints.
        end=.46 + (.71*j)%1.55
        while x<7.6-.002:
            end=min(end,7.6)
            box("Oiled floorboard",((x+end)/2,y,.009),(end-x-.003,width-.003,.021),oak,.0025,0)
            x=end
            end=x+1.68+RNG.random()*.88
    import window_seat
    window_seat.build(walnut,brass,ridge)


def details():
    import wall_mirror
    wall_mirror.build(brass,mirror_scene,ebony)
    # Ivory certificate in thin walnut surround.
    cy,cz=.98,1.62
    box("Certificate backing",(.073,cy,cz),(.046,.61,.445),ebony,.009)
    for y in [cy-.298,cy+.298]:
        box("Certificate frame",(.111,y,cz),(.038,.022,.440),walnut,.004,2)
    for z in [cz-.211,cz+.211]:
        box("Certificate frame",(.111,cy,z),(.038,.603,.022),walnut,.004,1)
    panel("Certificate face",[(.102,cy-.285,cz-.198),(.102,cy+.285,cz-.198),(.102,cy+.285,cz+.198),(.102,cy-.285,cz+.198)],certificate)
    # Bedside reading light: wall plate, bowed arm, spun shade.
    y=.387
    rod("Sconce escutcheon",(.036,y,1.37),(.075,y,1.37),.072,brass,segments=30)
    tube("Sconce bent arm",[(.075,y,1.37),(.16,y,1.37),(.21,y,1.36),(.245,y,1.32),(.253,y,1.25)],.010,brass)
    revolved("Spun brass shade",(.252,y,1.16),[(.101,0),(.104,.008),(.097,.046),(.075,.083),(.036,.109),(.022,.112)],brass)
    revolved("Luminous shade interior",(.252,y,1.159),[(.094,0),(.091,.006)],lamp)
    # Single drawer floats alongside the single bed.
    box("Floating bedside drawer",(.299,.217,.383),(.502,.404,.236),walnut,.010,0)
    box("Bedside drawer front",(.552,.217,.377),(.018,.388,.196),walnut,.005,1)
    box("Recessed bedside finger pull",(.561,.217,.459),(.004,.117,.010),ebony,.001)
    for i,(width,depth,cover) in enumerate([(.205,.145,khaki),(.180,.13,moss)]):
        z=.504+i*.031
        box("Book pages",(.283,.24,z+.009),(width-.005,depth-.007,.017),paper,.003)
        for dz in (0,.021):
            box("Linen book cover",(.283,.24,z+dz),(width,depth,.005),cover,.002)
    revolved("Stoneware trinket dish",(.27,.24,.563),[(.043,0),(.060,.008),(.064,.017),(.059,.019),(.046,.009)],ceramic)


def workstation_furniture():
    import desk_furniture
    desk_furniture.build(brass,lamp)


def bed():
    from single_bed import build
    build(walnut,linen)


def reading_nook():
    import visitor_lounge
    from room_services import READING_LAMP_AIM, READING_LAMP_BASE, READING_LAMP_LIGHT
    visitor_lounge.build(brass)
    lx,ly=READING_LAMP_BASE
    revolved("Brass reading lamp foot",(lx,ly,.028),[(.123,0),(.131,.007),(.128,.020),(.090,.032),(.019,.035)],brass)
    mouth=Vector(READING_LAMP_LIGHT)
    axis=(mouth-Vector(READING_LAMP_AIM)).normalized()*.166
    top=mouth+axis
    tube("Reading lamp arm",[(lx,ly,.057),(lx,ly,1.364),(lx-.012,ly-.012,1.412),
         (lx-.039,ly-.042,1.429),(lx-.075,ly-.085,1.427),(top.x+.039,top.y+.033,top.z+.032),top],.010,brass)
    shade=revolved("Brass reading lamp head",mouth,
        [(.042,.012),(.0458,.0014),(.0468,0),(.0491,0),(.050,.0013),
         (.050,.004),(.0344,axis.length-.003),(.033,axis.length)],brass,48)
    shade.rotation_euler=axis.to_track_quat('Z','Y').to_euler()
    shade['interactionRole']='lounge-lamp-control'
    direction=axis.normalized()
    lens=rod("Reading lamp luminous lens",mouth+direction*.004,mouth+direction*.006,.0455,lamp,segments=48)
    lens['interactionRole']='lounge-lamp-control'


def organize_meshes(objects, prefix):
    # Combine fixed room meshes by material to keep the web viewer's draw calls low.
    preserve={"Mirror_Glass","Winter_Ridge_Outside","Window_Glazing","Certificate face","WallSwitch_Rocker"}
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        if obj.type not in {'MESH','CURVE'}: continue
        obj.select_set(True)
    bpy.context.view_layer.objects.active=next(iter(bpy.context.selected_objects))
    bpy.ops.object.convert(target='MESH')
    objects = list(bpy.context.selected_objects)
    bpy.ops.object.select_all(action='DESELECT')
    groups={}
    for obj in objects:
        side=None
        if obj.name.startswith(("Left cut wall","Left wall top","Walnut acoustic batten","Certificate ",
                                "Mirror |","Mirror_Glass","Sconce ","Spun brass shade","Luminous shade interior")):
            side="west"
        elif obj.name.startswith(("Plaster ","Rear cut wall cap","Rear baseboard","Window |","Window_Glazing")):
            side="north"
        if side:
            obj["cutawaySide"]=side
        if obj.type=='MESH' and obj.name not in preserve and not obj.name.startswith(("Portal_", "Desk_Panther_original", "RoomRocker_")):
            groups.setdefault((obj.parent,obj.data.materials[0].name,side,obj.get("interactionRole")),[]).append(obj)
    for (parent,name,side,role),objects in groups.items():
        for obj in objects: obj.select_set(True)
        active=objects[0]; bpy.context.view_layer.objects.active=active
        if len(objects)>1:
            # Joining into a linked socket cartridge would also alter instances
            # in other collections that have yet to be exported.
            if active.data.users>1:
                active.data=active.data.copy()
            bpy.ops.object.join()
        label=parent.name if parent else prefix
        if side:
            label+=" "+side+" wall"
        active.name=label+" | "+name
        if role:
            active["interactionRole"]=role
        active.select_set(False)


def optimize_web_geometry():
    # Protect close-up silhouettes and preserve the original meshes in the
    # artist file. Dense upholstery and small repeated details dominate the
    # exported triangle budget, including the mirror and shadow passes.
    targets = {
        "Olive diamond quilting": .55,
        "Ivory pillow percale": .56,
        "Fir needle sprays": .78,
        "Holiday | brushed champagne": .50,
        "Collar | split cane": .48,
        "Golden fairy lights": .45,
        "B.O.W | six rows of printed keycaps": .68,
        "Fir | bark": .53,
        "Laptop | printed graphite keys": .63,
        "Collar | honey willow": .53,
        "Holiday | cranberry velvet.001": .55,
        "Glass | garnet lacquer": .53,
        "Glass | pearl luster": .53,
        "Glass | fluted champagne": .61,
        "Green light cable": .51,
        "Electrical | graphite flex": .62,
    }
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH" or " | " not in obj.name:
            continue
        name = obj.name.split(" | ", 1)[1]
        if name not in targets:
            continue
        bpy.context.view_layer.objects.active = obj
        modifier = obj.modifiers.new("Web triangle budget", "DECIMATE")
        modifier.ratio = targets[name]
        modifier.use_collapse_triangulate = True
        bpy.ops.object.modifier_apply(modifier=modifier.name)


def area(name,pos,target,size,power,color):
    lamp_data=bpy.data.lights.new(name,'AREA'); lamp_data.energy=power; lamp_data.shape='DISK'; lamp_data.size=size; lamp_data.color=color
    obj=bpy.data.objects.new(name,lamp_data); scene.collection.objects.link(obj); obj.location=pos
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat('-Z','Y').to_euler()


def studio():
    from room_services import READING_LAMP_AIM, READING_LAMP_LIGHT
    area("Diffuse room fill",(4,-3,5),(3,2,.4),6.5,355,(1,.94,.86))
    area("Window | evening sky",(2.86,4.77,1.70),(3.40,1.24,.72),2.65,235,(.70,.78,1))
    area("Sconce warm pool",(.32,.39,1.2),(.37,.39,.4),.35,14,(1,.56,.2))
    area("Warm bounce on bed linen",(1.30,-.43,2.10),(1.37,1.04,.47),1.50,46,(1,.74,.47))
    area("Shelf warm pool",(.20,3.6,1.60),(.45,3.60,.86),1.5,24,(1,.66,.35))
    area("Violet spill",(6.52,4.16,1.13),(6.46,3.65,.28),.86,32,(.54,.08,1))
    area("Fir | reflected candlelight",(5.09,3.76,.77),(4.96,3.82,.15),.39,7,(1,.69,.38))
    area("Fir | star glow",(4.94,4.18,2.10),(4.94,4.72,2.06),.20,5,(1,.73,.45))
    area("Reading pool",READING_LAMP_LIGHT,READING_LAMP_AIM,.23,13,(1,.77,.49))
    data=bpy.data.cameras.new("Portfolio cutaway")
    cam=bpy.data.objects.new("Portfolio cutaway",data); scene.collection.objects.link(cam)
    target=Vector((3.68,2.36,.96)); cam.location=target+Vector((7.9,-8.7,3.85))
    cam.rotation_euler=(target-cam.location).to_track_quat('-Z','Y').to_euler()
    data.type='ORTHO'; scene.camera=cam
    scene.render.engine='CYCLES'; scene.cycles.samples=24
    scene.cycles.use_denoising=True
    scene.render.resolution_x=1440; scene.render.resolution_y=880; scene.render.resolution_percentage=100
    # Fit the actual cutaway silhouette in the landscape camera frame.
    rotation=cam.rotation_euler.to_quaternion()
    right,up=rotation @ Vector((1,0,0)),rotation @ Vector((0,1,0))
    corners=[Vector((x,y,z))-target for x in [-.16,7.65] for y in [-.08,4.92] for z in [-.25,2.88]
             if not (x>7 and y<0 and z>2)]
    xs=[p.dot(right) for p in corners]; ys=[p.dot(up) for p in corners]
    cam.location+=right*((max(xs)+min(xs))/2)+up*((max(ys)+min(ys))/2)
    data.ortho_scale=max(max(xs)-min(xs),(max(ys)-min(ys))*1440/880)*1.08


def build_collection(name, build):
    before=set(scene.objects)
    build()
    objects=sorted(set(scene.objects)-before,key=lambda obj:obj.name)
    collection=bpy.data.collections.new(name)
    scene.collection.children.link(collection)
    for obj in objects:
        for old in list(obj.users_collection):
            old.objects.unlink(obj)
        collection.objects.link(obj)
    return objects


if __name__=="__main__":
    import room_services, room_accessories
    fixed=[]
    for label, build in [("Architecture and window seat",shell),("Bedside and mirror",details),
                         ("Single bed",bed),("Reading corner",reading_nook),("Room outlets",room_services.room_outlets)]:
        objects=build_collection(label,build)
        fixed.extend(objects)
        for obj in objects:
            if label=="Single bed":
                obj["interactionRole"]="bed"
            elif obj.name.startswith(("Window seat ","Window bench cabinet","Lumbar roll |")):
                obj["interactionRole"]="window-seat"
    desk_furniture=build_collection("Desk furniture",workstation_furniture)
    for obj in desk_furniture:
        if not obj.get('interactionRole') and not obj.name.startswith(("Desk | display shelf","Desk | shelf cleat")):
            obj["interactionRole"]="workstation"
    batches=[(fixed,"Room"),(desk_furniture,"Desk furniture")]
    if '--shell-only' not in sys.argv:
        import workstation, season_portal
        hardware=build_collection("Developer workstation",workstation.build)
        batches.append((hardware,"Desk"))
        accessories=build_collection("Room accessories and controls",room_accessories.build)
        for obj in accessories:
            if obj.name.startswith(("Headphone", "Galaxy phone |")):
                obj["interactionRole"]="workstation"
        batches.append((accessories,"Room accessories"))
        seasonal=build_collection("Christmas tree and gifts",season_portal.fir)
        seasonal.extend(build_collection("Christmas lighting supply",room_services.tree_lead))
        portal=build_collection("Nether portal",season_portal.build_portal)
        batches.append((seasonal+portal,"Christmas"))
        from floor_lighting import add_contact_shadows, add_desk_contact_shadows, add_lounge_contact_shadows, add_window_contacts
        bpy.context.view_layer.update()
        floor_props=[o for o in seasonal if o.name.startswith(("Wrapped present","Fir | open wicker collar","Fir | water stand"))]
        add_contact_shadows(fixed+desk_furniture+floor_props+accessories,oak)
        add_lounge_contact_shadows(bpy.data.collections["Reading corner"].objects)
        add_window_contacts()
        add_desk_contact_shadows(hardware)
    build_collection("Camera and studio lights",studio)
    scene.render.image_settings.file_format='PNG'
    if '--shell-only' in sys.argv:
        import tempfile
        scene.render.resolution_percentage=55
        scene.cycles.samples=5
        scene.render.filepath=str(Path(tempfile.gettempdir())/'portfolio-bedroom-shell.png')
        bpy.ops.render.render(write_still=True)
    else:
        # Save the artist's file before batching objects for the browser.
        bpy.ops.object.select_all(action='DESELECT')
        for screen in bpy.data.screens:
            for area in screen.areas:
                if area.type=='VIEW_3D':
                    area.spaces.active.region_3d.view_perspective='CAMERA'
                    area.spaces.active.shading.color_type='MATERIAL'
        bpy.ops.file.pack_all()
        bpy.context.preferences.filepaths.save_version=0
        bpy.ops.wm.save_as_mainfile(filepath=str(HERE/"PortfolioRoom.blend"))
        for objects,prefix in batches:
            organize_meshes(objects,prefix)
        optimize_web_geometry()
        output=next((arg.removeprefix('--glb-output=') for arg in sys.argv if arg.startswith('--glb-output=')),None)
        target=Path(output) if output else HERE.parents[1]/'public/assets/room/portfolio-room.glb'
        # The running portfolio may be streaming the previous model. Produce a
        # complete sibling file before atomically replacing the served asset.
        import tempfile
        import time
        with tempfile.NamedTemporaryFile(dir=target.parent,suffix=".glb",delete=False) as temp:
            staged=Path(temp.name)
        try:
            bpy.ops.export_scene.gltf(filepath=str(staged), export_format="GLB", export_lights=False, export_cameras=False,
                export_animations=False, export_yup=True, export_apply=True, export_extras=True, export_draco_mesh_compression_enable=False)
            for attempt in range(8):
                try:
                    staged.replace(target)
                    break
                except PermissionError:
                    if attempt==7: raise
                    time.sleep(.35)
        finally:
            staged.unlink(missing_ok=True)
        print("ROOM EXPORT",target,target.stat().st_size)
