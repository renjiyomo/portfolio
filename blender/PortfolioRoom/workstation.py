"""Model the developer's desk and reuse the portfolio's original Panther geometry."""
from pathlib import Path
import math

import bpy
from mathutils import Matrix, Vector

from room_geometry import box, material, mesh, panel, revolved
from desk_geometry import SHELF_TOP
import desk_hardware
import room_services


def panther():
    asset = Path(__file__).resolve().parents[2] / "public/assets/models/panther/panther.glb"
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(asset))
    parts = [obj for obj in bpy.data.objects if obj not in before and obj.type == "MESH"]
    rotation = Matrix.Rotation(math.radians(90), 4, 'Z')
    points = [rotation @ obj.matrix_world @ Vector(v) for obj in parts for v in obj.bound_box]
    low = Vector(tuple(min(p[i] for p in points) for i in range(3)))
    high = Vector(tuple(max(p[i] for p in points) for i in range(3)))
    factor = .51 / (high.y-low.y)
    center = Vector(((low.x+high.x)/2, (low.y+high.y)/2, low.z))
    transform = Matrix.Translation(Vector((.246,3.53,(SHELF_TOP+.0002)))) @ Matrix.Scale(factor,4) @ Matrix.Translation(-center) @ rotation
    for obj in parts:
        obj.matrix_world = transform @ obj.matrix_world
    bpy.ops.object.select_all(action='DESELECT')
    for obj in parts:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    bpy.context.object.name = "Desk_Panther_original"


def build():
    before=set(bpy.context.scene.objects)
    desk_hardware.build()
    room_services.desk_services()
    for obj in set(bpy.context.scene.objects)-before:
        obj["interactionRole"]="workstation"
    panther()
    crystal=material("Turquoise cut crystal",(36,162,145),.21,.38)
    for x,y,height,lean in [(.23,3.05,.20,.12),(.26,3.11,.15,-.3),(.27,3.01,.11,.3)]:
        vertices=[(x+.037*math.cos(i*math.tau/6),y+.037*math.sin(i*math.tau/6),SHELF_TOP) for i in range(6)]
        vertices += [(vx+lean*height,vy,SHELF_TOP+height*.73) for vx,vy,vz in vertices[:6]]
        vertices.append((x+lean*height,y,SHELF_TOP+height))
        faces=[(i,(i+1)%6,(i+1)%6+6,i+6) for i in range(6)]+[(i+6,(i+1)%6+6,12) for i in range(6)]
        mesh("Shelf cut crystal",vertices,faces,crystal)
    paper=material("Studio book pages",(179,162,126),.92)
    spines=material("Studio library spines",(255,255,255),.86,texture="studio-library.png")
    for i,rgb in enumerate([(104,79,56),(81,87,62),(158,132,92),(73,61,53)]):
        cover=material("Book cloth "+str(i),rgb,.88)
        y=4.05+i*.057
        height=.29+(.032 if i%2 else 0)
        z=(SHELF_TOP+.0002)+height/2
        box("Book paper block",(.197,y,z),(.183,.040,height-.006),paper,.002)
        for side in [-1,1]:
            box("Book cloth cover",(.197,y+side*.023,z),(.19,.003,height),cover,.001)
        panel("Lettered book spine",[(.292,y-.0245,z-height/2),(.292,y+.0245,z-height/2),
              (.292,y+.0245,z+height/2),(.292,y-.0245,z+height/2)],spines,
              ((i/4,0),((i+1)/4,0),((i+1)/4,1),(i/4,1)))
    swatch=material("Satin brass material sample",(171,139,93),.28,.72)
    revolved("Material study base",(.28,3.91,(SHELF_TOP+.0002)),[(.042,0),(.045,.003),(.043,.015)],bpy.data.materials["Studio hardware | charcoal polymer"])
    profile=[(.042*max(.001,math.sin(i*math.pi/20)),.042*(1-math.cos(i*math.pi/20))) for i in range(21)]
    revolved("Brass study sphere",(.28,3.91,(SHELF_TOP+.014)),profile,swatch)
