"""Builds public/models/driver.glb: a generic, invented racing driver body.

Runs inside Blender's Python (the `bpy` module, Blender 4.2) with the MPFB2 add-on source on the path:

    MPFB_SRC=/path/to/mpfb2/src python build_driver.py out.glb

Body: MakeHuman base mesh and shape targets via MPFB2 (assets CC0). Macro sliders only, set to an average
athletic adult, so the body is nobody in particular. The head is covered by the helmet in the app.
Materials are split by the skeleton's weights: suit, gloves, boots, balaclava. The app tints them.
"""
import os, sys, bpy

sys.path.insert(0, os.environ['MPFB_SRC'])
out = sys.argv[-1]

import mpfb  # noqa: E402
try:
    mpfb.register()
except Exception as e:  # UI classes may not register headless; the services are what we need
    print('register:', e)
from mpfb.services.humanservice import HumanService  # noqa: E402

for o in list(bpy.data.objects):
    bpy.data.objects.remove(o, do_unlink=True)

macro = {
    'gender': 1.0, 'age': 0.5, 'muscle': 0.68, 'weight': 0.42, 'proportions': 0.7, 'height': 0.5,
    'cupsize': 0.5, 'firmness': 0.5, 'race': {'asian': 0.33, 'caucasian': 0.33, 'african': 0.34},
}
body = HumanService.create_human(mask_helpers=True, detailed_helpers=False, extra_vertex_groups=False,
                                 feet_on_ground=True, scale=0.1, macro_detail_dict=macro)
rig = HumanService.add_builtin_rig(body, 'game_engine', import_weights=True)

# Bake the shape keys (targets) and drop the helper geometry.
bpy.context.view_layer.objects.active = body
body.select_set(True)
if body.data.shape_keys:
    body.shape_key_add(name='baked', from_mix=True)
    for kb in list(body.data.shape_keys.key_blocks):
        if kb.name != 'baked':
            body.shape_key_remove(kb)
    body.shape_key_remove(body.data.shape_keys.key_blocks['baked'])
for m in list(body.modifiers):
    if m.type == 'MASK':
        bpy.ops.object.modifier_apply(modifier=m.name)

# Split materials by dominant bone weight (and height for the boot tops).
mesh = body.data
names = {g.index: g.name for g in body.vertex_groups}
mats = {}
for name, rgb in [('suit', (0.8, 0.8, 0.8)), ('glove', (0.08, 0.08, 0.09)), ('boot', (0.05, 0.05, 0.06)), ('balaclava', (0.1, 0.1, 0.11))]:
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (*rgb, 1)
    m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value = 0.7
    mesh.materials.append(m)
    mats[name] = len(mesh.materials) - 1

z_ankle = min(v.co.z for v in mesh.vertices) + 0.14  # boot collar height, metres
def part(v):
    best = max(v.groups, key=lambda g: g.weight, default=None)
    bone = names.get(best.group, '') if best else ''
    if bone.startswith(('hand', 'thumb', 'index', 'middle', 'ring', 'pinky')):
        return 'glove'
    if bone.startswith(('foot', 'ball')) or v.co.z < z_ankle:
        return 'boot'
    if bone in ('head',):
        return 'balaclava'
    return 'suit'
vpart = [part(v) for v in mesh.vertices]
for p in mesh.polygons:
    votes = {}
    for vi in p.vertices:
        votes[vpart[vi]] = votes.get(vpart[vi], 0) + 1
    p.material_index = mats[max(votes, key=votes.get)]
for p in mesh.polygons:
    p.use_smooth = True

body.name = 'Driver'
rig.name = 'DriverRig'
bpy.ops.object.select_all(action='DESELECT')
body.select_set(True); rig.select_set(True)
bpy.ops.export_scene.gltf(filepath=out, use_selection=True, export_format='GLB', export_skins=True,
                          export_animations=False, export_morph=False, export_apply=False,
                          export_yup=True, export_texcoords=True, export_normals=True)
print('tris', sum(len(p.vertices) - 2 for p in mesh.polygons), 'verts', len(mesh.vertices),
      'height', max(v.co.z for v in mesh.vertices) - min(v.co.z for v in mesh.vertices))
