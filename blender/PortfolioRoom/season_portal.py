"""Fourteen-block portal and a decorated, layered Nordmann fir."""
from holiday_fir import fir
from room_geometry import box, material, panel


def build_portal():
    obsidian = material("Purple flecked obsidian",(35,24,42),.54,.14,texture="obsidian-grain.png")
    field = material("Portal violet field",(255,255,255),.92,texture="violet-current.png",glow=.73)
    for mat in (obsidian,field):
        for node in mat.node_tree.nodes:
            if node.type == "TEX_IMAGE":
                node.interpolation = 'Closest'
    for row in range(5):
        for col in range(4):
            if row in (0,4) or col in (0,3):
                box(f"Portal_Block_{col}_{row}", (5.77+.50*col,4.54,.273+.50*row),
                    (.497,.497,.497), obsidian,.006,tile_faces=True)
    face=panel("Portal_Field", [(6.02,4.46,.522),(7.02,4.46,.522),(7.02,4.46,2.024),(6.02,4.46,2.024)],field,
               ((0,1-1/24),(1,1-1/24),(1,1),(0,1)))
    face["frames"]=24


def build():
    fir()
    build_portal()
