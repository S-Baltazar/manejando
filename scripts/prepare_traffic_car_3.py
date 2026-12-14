import math
import os
import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=os.path.abspath("scripts/traffic_car_3_raw.glb"))
bpy.context.view_layer.update()

# Clear parent hierarchy while keeping world transforms
bpy.ops.object.select_all(action="DESELECT")
for obj in bpy.context.scene.objects:
    obj.select_set(True)
bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")

# Remove non-mesh empties if any
for obj in list(bpy.context.scene.objects):
    if obj.type != "MESH":
        bpy.data.objects.remove(obj, do_unlink=True)

meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]

# Make all mesh data single-user so decimation/transforms affect each object independently
bpy.ops.object.select_all(action="DESELECT")
for o in meshes:
    o.select_set(True)
bpy.ops.object.make_single_user(type="SELECTED_OBJECTS", object=True, obdata=True)
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
bpy.context.view_layer.update()

def get_vertex_bbox(objs):
    min_v = Vector((1e9, 1e9, 1e9))
    max_v = Vector((-1e9, -1e9, -1e9))
    for o in objs:
        mw = o.matrix_world
        for v in o.data.vertices:
            c = mw @ v.co
            min_v.x = min(min_v.x, c.x)
            min_v.y = min(min_v.y, c.y)
            min_v.z = min(min_v.z, c.z)
            max_v.x = max(max_v.x, c.x)
            max_v.y = max(max_v.y, c.y)
            max_v.z = max(max_v.z, c.z)
    return min_v, max_v

min_v, max_v = get_vertex_bbox(meshes)
orig_dims = max_v - min_v
print(f"Orig vertex dims: ({orig_dims.x:.4f}, {orig_dims.y:.4f}, {orig_dims.z:.4f})")

# Rotate 180 deg around Z so front (-Y) becomes +Y in Blender (-Z in glTF)
# and scale uniformly so length (Y) = 4.30m
target_len_y = 4.30
scale_factor = target_len_y / orig_dims.y

pivot = bpy.data.objects.new("TempPivot", None)
bpy.context.scene.collection.objects.link(pivot)
bpy.context.view_layer.update()
for o in meshes:
    o.parent = pivot
    o.matrix_parent_inverse = pivot.matrix_world.inverted()

pivot.rotation_mode = "XYZ"
pivot.rotation_euler = (0.0, 0.0, math.pi)
pivot.scale = (scale_factor, scale_factor, scale_factor)
bpy.context.view_layer.update()

bpy.ops.object.select_all(action="DESELECT")
for o in meshes:
    o.select_set(True)
bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
bpy.data.objects.remove(pivot, do_unlink=True)
bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
bpy.context.view_layer.update()

def count_tris(objs):
    total = 0
    per_obj = []
    for o in objs:
        o.data.calc_loop_triangles()
        t = len(o.data.loop_triangles)
        total += t
        per_obj.append((o, t))
    return total, per_obj

total_tris, per_obj = count_tris(meshes)
print(f"Pre-weld triangles: {total_tris}")

# Weld duplicate vertices from glTF split normals/UVs so Decimate can collapse cleanly
for o in meshes:
    if len(o.data.vertices) > 0:
        mod = o.modifiers.new(name="Weld", type="WELD")
        mod.merge_threshold = 0.0002
        bpy.ops.object.select_all(action="DESELECT")
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier=mod.name)

bpy.context.view_layer.update()
min_pre, max_pre = get_vertex_bbox(meshes)
dims_pre = max_pre - min_pre
print(f"Pre-decimate dims: ({dims_pre.x:.4f}, {dims_pre.y:.4f}, {dims_pre.z:.4f})")

# Iterative decimation to land cleanly in 10k-15k triangles (target ~12,500)
target_tris = 12500
for iteration in range(4):
    total_tris, per_obj = count_tris(meshes)
    if total_tris <= 14800:
        break
    min_protect = 60 if iteration == 0 else 30
    protected_tris = sum(t for _, t in per_obj if t <= min_protect)
    decimatable_tris = total_tris - protected_tris
    if decimatable_tris <= 0:
        break
    ratio = max(0.02, min(0.95, (target_tris - protected_tris) / decimatable_tris))
    print(f"Decimate pass {iteration+1}: total={total_tris}, ratio={ratio:.4f}")
    for o, t in per_obj:
        if t > min_protect:
            mod = o.modifiers.new(name="Decimate", type="DECIMATE")
            mod.decimate_type = "COLLAPSE"
            mod.use_collapse_triangulate = True
            mod.ratio = ratio
            bpy.ops.object.select_all(action="DESELECT")
            o.select_set(True)
            bpy.context.view_layer.objects.active = o
            bpy.ops.object.modifier_apply(modifier=mod.name)
    bpy.context.view_layer.update()

final_tris, _ = count_tris(meshes)

# Center X and Y at 0, and shift Z so min_z = 0.0
min_v, max_v = get_vertex_bbox(meshes)
cx = (min_v.x + max_v.x) * 0.5
cy = (min_v.y + max_v.y) * 0.5
for o in meshes:
    o.location.x -= cx
    o.location.y -= cy
    o.location.z -= min_v.z

bpy.context.view_layer.update()
min_v, max_v = get_vertex_bbox(meshes)
dims = max_v - min_v

out_dir = os.path.abspath("public/models")
os.makedirs(out_dir, exist_ok=True)
out_path = os.path.join(out_dir, "traffic_car_3.glb")

bpy.ops.export_scene.gltf(
    filepath=out_path,
    export_format="GLB",
    export_yup=True,
    export_apply=True,
    export_materials="EXPORT",
)

file_size = os.path.getsize(out_path)
print(f"FINAL_TRIS: {final_tris}")
print(f"FINAL_BBOX_MIN: ({min_v.x:.4f}, {min_v.y:.4f}, {min_v.z:.4f})")
print(f"FINAL_BBOX_MAX: ({max_v.x:.4f}, {max_v.y:.4f}, {max_v.z:.4f})")
print(f"FINAL_DIMS: ({dims.x:.4f}, {dims.y:.4f}, {dims.z:.4f})")
print(f"EXPORTED_FILE: {out_path} ({file_size} bytes)")
