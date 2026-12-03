"""Bake local contact shadows in world space for the floor and workstation."""
import math

import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree


NEUTRAL_BORDER=4


def contact_image(objects, bounds, resolution, surface_z, reach, name, upward_only=False):
    deps=bpy.context.evaluated_depsgraph_get()
    vertices,faces=[],[]
    for obj in objects:
        evaluated=obj.evaluated_get(deps)
        data=evaluated.to_mesh()
        offset=len(vertices)
        vertices.extend(evaluated.matrix_world @ point.co for point in data.vertices)
        faces.extend(tuple(offset+i for i in face.vertices) for face in data.polygons)
        evaluated.to_mesh_clear()
    bvh=BVHTree.FromPolygons(vertices,faces)
    width,height=resolution
    x0,y0,span_x,span_y=bounds
    pixels=np.ones((height,width,4),dtype=np.float32)
    directions=[]
    for i in range(40):
        radial=math.sqrt((i+.5)/40)
        angle=i*math.pi*(3-math.sqrt(5))
        directions.append(Vector((radial*math.cos(angle),radial*math.sin(angle),math.sqrt(1-radial**2))))
    for y in range(height):
        for x in range(width):
            wx=x0+(x+.5)*span_x/width
            wy=y0+(y+.5)*span_y/height
            origin=Vector((wx,wy,surface_z(wx,wy)))
            blocked=0
            for direction in directions:
                distance=bvh.ray_cast(origin,direction,reach)[3]
                if distance is not None:
                    blocked+=(1-distance/reach)**1.25
            pixels[y,x,:3]=max(.045,1-1.35*blocked/len(directions))**1.5
    if upward_only:
        # Faces that should not receive the overhead projection use a neutral texel.
        pixels=np.pad(pixels,((NEUTRAL_BORDER,NEUTRAL_BORDER),(NEUTRAL_BORDER,NEUTRAL_BORDER),(0,0)),constant_values=1.)
    image=bpy.data.images.new(name,pixels.shape[1],pixels.shape[0],alpha=False)
    image.colorspace_settings.name='Non-Color'
    image.pixels.foreach_set(pixels.ravel())
    image.pack()
    return image


def project_occlusion(objects, material, image, bounds, uv_name, upward_only=False):
    x0,y0,span_x,span_y=bounds
    w,h=image.size
    pad=NEUTRAL_BORDER if upward_only else 0
    for obj in objects:
        uv=obj.data.uv_layers.new(name=uv_name)
        normal_matrix=obj.matrix_world.to_3x3().inverted().transposed()
        for face in obj.data.polygons:
            receiving=not upward_only or (normal_matrix @ face.normal).normalized().z>.60
            for index in face.loop_indices:
                if not receiving:
                    uv.data[index].uv=(pad*.5/w,pad*.5/h)
                    continue
                vertex=obj.data.vertices[obj.data.loops[index].vertex_index]
                p=obj.matrix_world @ vertex.co
                u,v=(p.x-x0)/span_x,(p.y-y0)/span_y
                uv.data[index].uv=((pad+u*(w-2*pad))/w,(pad+v*(h-2*pad))/h)
        obj.data.uv_layers.active=obj.data.uv_layers["UVMap"]
        obj.data.uv_layers["UVMap"].active_render=True
    tree=material.node_tree
    uv=tree.nodes.new('ShaderNodeUVMap')
    uv.uv_map=uv_name
    tex=tree.nodes.new('ShaderNodeTexImage')
    tex.image=image
    tree.links.new(uv.outputs['UV'],tex.inputs['Vector'])
    # The glTF exporter recognizes this socket as the standard occlusion channel.
    group=bpy.data.node_groups.get('glTF Material Output')
    if group is None:
        group=bpy.data.node_groups.new('glTF Material Output','ShaderNodeTree')
        group.interface.new_socket(name='Occlusion',in_out='INPUT',socket_type='NodeSocketFloat')
    node=tree.nodes.new('ShaderNodeGroup')
    node.node_tree=group
    tree.links.new(tex.outputs['Color'],node.inputs['Occlusion'])


def add_contact_shadows(furniture, floor_material):
    boards=[obj for obj in furniture if obj.name.startswith("Oiled floorboard")]
    skip={"Cutaway floor slab","Winter_Ridge_Outside","Window_Glazing","Mirror_Glass"}
    occluders=[obj for obj in furniture if obj not in boards and obj.name not in skip and obj.type=='MESH']
    bounds=(0,0,7.6,4.8)
    image=contact_image(occluders,bounds,(256,162),lambda x,y:.022,.92,"Oak contact shadows")
    project_occlusion(boards,floor_material,image,bounds,"Floor footprint")


def add_desk_contact_shadows(hardware):
    from desk_geometry import DESK_TOP
    top=bpy.data.objects["Desk | oiled walnut worktop"]
    pad=bpy.data.objects["Desk mat | woven face"]
    timber=top.data.materials[0].copy()
    timber.name="Studio | walnut worktop"
    top.data.materials[0]=timber
    bounds=(top.location.x-top.dimensions.x/2,top.location.y-top.dimensions.y/2,
            top.dimensions.x,top.dimensions.y)
    # Sample the mouse's shadow just above the textile and the rest just above the wood.
    def surface_z(x,y):
        on_pad=abs(x-pad.location.x)<pad.dimensions.x/2 and abs(y-pad.location.y)<pad.dimensions.y/2
        return (pad.location.z+pad.dimensions.z/2 if on_pad else DESK_TOP)+.00045
    names=("Mouse |","Keyboard |","Riser |","Laptop |","Monitor |","Monitor stand |","Tablet |","Router |")
    occluders=[obj for obj in hardware if obj.type=='MESH' and obj.name.startswith(names)]
    image=contact_image(occluders,bounds,(152,360),surface_z,.26,"Desktop contact shadows",upward_only=True)
    for obj in (top,pad):
        project_occlusion([obj],obj.data.materials[0],image,bounds,"Desktop footprint",upward_only=True)


def add_lounge_contact_shadows(objects):
    from visitor_lounge import RUG_CENTER, RUG_SIZE, RUG_TOP, TABLE_HEIGHT
    rug=bpy.data.objects["Lounge rug"]
    parts=[o for o in objects if o.type=='MESH' and o.parent is not None]
    w,d=RUG_SIZE
    bounds=(RUG_CENTER[0]-w/2,RUG_CENTER[1]-d/2,w,d)
    image=contact_image(parts,bounds,(236,158),lambda x,y:RUG_TOP+.0006,.62,"Lounge rug contact shadows")
    project_occlusion([rug],rug.data.materials[0],image,bounds,"Rug footprint")
    top=bpy.data.objects["Coffee table | oval limestone"]
    edge=[top.matrix_world @ v.co for v in top.data.vertices]
    x0=min(v.x for v in edge);y0=min(v.y for v in edge)
    bounds=(x0,y0,max(v.x for v in edge)-x0,max(v.y for v in edge)-y0)
    settings=[o for o in parts if o.name.startswith(("Coffee |","Sketchbook |"))]
    image=contact_image(settings,bounds,(168,108),lambda x,y:RUG_TOP+TABLE_HEIGHT+.0005,.12,"Coffee table contact shadows",upward_only=True)
    project_occlusion([top],top.data.materials[0],image,bounds,"Tabletop footprint",upward_only=True)


def add_window_contacts():
    from window_seat import DECK
    pads=[o for o in bpy.context.scene.objects if o.name.startswith("Window seat | tailored pad")]
    bolster=bpy.data.objects["Window seat | woven lumbar roll"]
    bounds=(1.435,4.173,2.920,.540)
    image=contact_image([bolster],bounds,(300,64),lambda x,y:DECK+.1114,.20,"Window upholstery contact",upward_only=True)
    project_occlusion(pads,pads[0].data.materials[0],image,bounds,"Window seat footprint",upward_only=True)
