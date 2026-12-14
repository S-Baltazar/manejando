import bpy
import math
import mathutils
import os

RAW_PATH = "scripts/vaz_2107_raw.glb"
OUT_PATH = "public/models/traffic_car_1.glb"
TARGET_LENGTH = 4.35

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=RAW_PATH)
bpy.context.view_layer.update()

def get_world_bbox(objs):
    min_co = [float('inf')] * 3
    max_co = [float('-inf')] * 3
    for obj in objs:
        if obj.type != 'MESH':
            continue
        for c in obj.bound_box:
            wc = obj.matrix_world @ mathutils.Vector(c)
            for i in range(3):
                min_co[i] = min(min_co[i], wc[i])
                max_co[i] = max(max_co[i], wc[i])
    return min_co, max_co

mesh_objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']

# Create a temporary root empty to transform everything uniformly
root = bpy.data.objects.new("TempRoot", None)
bpy.context.collection.objects.link(root)

# Parent top-level objects to TempRoot
top_objs = [o for o in bpy.context.scene.objects if o.parent is None and o != root]
for o in top_objs:
    o.parent = root

# 1. Rotate 180 deg around Z so front (-Y in raw) faces +Y in Blender (-Z in glTF)
root.rotation_euler = (0.0, 0.0, math.pi)
bpy.context.view_layer.update()

# 2. Scale uniformly to TARGET_LENGTH along Y
min_co, max_co = get_world_bbox(mesh_objs)
curr_len = max_co[1] - min_co[1]
scale_factor = TARGET_LENGTH / curr_len
root.scale = (scale_factor, scale_factor, scale_factor)
bpy.context.view_layer.update()

# 3. Center X/Y and shift Z so min_z = 0.0
min_co, max_co = get_world_bbox(mesh_objs)
cx = (min_co[0] + max_co[0]) * 0.5
cy = (min_co[1] + max_co[1]) * 0.5
root.location = (-cx, -cy, -min_co[2])
bpy.context.view_layer.update()

# Unparent keeping transform, delete TempRoot and any empty parents
for o in list(bpy.context.scene.objects):
    if o.type == 'MESH':
        mw = o.matrix_world.copy()
        o.parent = None
        o.matrix_world = mw

for o in list(bpy.context.scene.objects):
    if o.type != 'MESH':
        bpy.data.objects.remove(o, do_unlink=True)

# Apply transforms on all meshes
bpy.ops.object.select_all(action='DESELECT')
for o in bpy.context.scene.objects:
    if o.type == 'MESH':
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
bpy.context.view_layer.update()

# 4. Decimate high-poly meshes to target ~12k-14k triangles total
ratios = {
    "BODY VAZ 2107": 0.30,
    "chassis": 0.07,
    "front chassis": 0.07,
    "car wiper": 0.25,
    "exhaust system": 0.25,
    "car number": 0.25,
    "Wheels.BACK": 0.50,
    "Wheels.FRONT": 0.50,
}

merge_before_decimate = {"BODY VAZ 2107", "chassis", "front chassis", "car wiper", "exhaust system", "car number"}

for o in bpy.context.scene.objects:
    if o.type != 'MESH':
        continue
    ratio = ratios.get(o.name)
    if ratio is not None:
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        if o.name in merge_before_decimate:
            bpy.ops.object.mode_set(mode='EDIT')
            bpy.ops.mesh.select_all(action='SELECT')
            bpy.ops.mesh.remove_doubles(threshold=0.0001)
            bpy.ops.object.mode_set(mode='OBJECT')
        mod = o.modifiers.new(name="Decimate", type='DECIMATE')
        mod.decimate_type = 'COLLAPSE'
        mod.ratio = ratio
        bpy.ops.object.modifier_apply(modifier=mod.name)
        o.data.validate(verbose=False)

bpy.context.view_layer.update()

# Re-check min_z after decimation (in case tire vertices shifted slightly)
mesh_objs = [o for o in bpy.context.scene.objects if o.type == 'MESH']
min_co, max_co = get_world_bbox(mesh_objs)
if abs(min_co[2]) > 1e-5:
    for o in mesh_objs:
        o.location.z -= min_co[2]
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.transform_apply(location=True, rotation=False, scale=False)
    bpy.context.view_layer.update()

# 5. Export GLB
os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=OUT_PATH,
    export_format='GLB',
    export_yup=True,
    export_apply=True,
)

# 6. Verify exported GLB in clean scene
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=OUT_PATH)
bpy.context.view_layer.update()

total_tris = 0
v_min = [float('inf')] * 3
v_max = [float('-inf')] * 3
print("=== VERIFIED EXPORTED GLB ===")
for o in bpy.context.scene.objects:
    if o.type == 'MESH':
        o.data.calc_loop_triangles()
        tris = len(o.data.loop_triangles)
        total_tris += tris
        corners = [o.matrix_world @ mathutils.Vector(c) for c in o.bound_box]
        xs = [c.x for c in corners]
        ys = [c.y for c in corners]
        zs = [c.z for c in corners]
        for i, vals in enumerate((xs, ys, zs)):
            v_min[i] = min(v_min[i], min(vals))
            v_max[i] = max(v_max[i], max(vals))
        print(f"  {o.name}: tris={tris}, center=({sum(xs)/8:.3f}, {sum(ys)/8:.3f}, {sum(zs)/8:.3f})")

dims = [v_max[i] - v_min[i] for i in range(3)]
print(f"Final Total Triangles: {total_tris}")
print(f"Final Min: ({v_min[0]:.4f}, {v_min[1]:.4f}, {v_min[2]:.4f})")
print(f"Final Max: ({v_max[0]:.4f}, {v_max[1]:.4f}, {v_max[2]:.4f})")
print(f"Final Dims (W x L x H): ({dims[0]:.4f}, {dims[1]:.4f}, {dims[2]:.4f})")
print(f"File Size (bytes): {os.path.getsize(OUT_PATH)}")
