import bpy
import mathutils

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath="scripts/volvo_p1800_raw.glb")

depsgraph = bpy.context.evaluated_depsgraph_get()

min_co = mathutils.Vector((float("inf"), float("inf"), float("inf")))
max_co = mathutils.Vector((float("-inf"), float("-inf"), float("-inf")))
total_tris = 0

print("=== MESH OBJECTS ===")
for obj in bpy.context.scene.objects:
    if obj.type == "MESH":
        eval_obj = obj.evaluated_get(depsgraph)
        mesh = eval_obj.to_mesh()
        mesh.calc_loop_triangles()
        tris = len(mesh.loop_triangles)
        total_tris += tris

        obj_min = mathutils.Vector((float("inf"), float("inf"), float("inf")))
        obj_max = mathutils.Vector((float("-inf"), float("-inf"), float("-inf")))
        for v in mesh.vertices:
            w = obj.matrix_world @ v.co
            for i in range(3):
                obj_min[i] = min(obj_min[i], w[i])
                obj_max[i] = max(obj_max[i], w[i])
                min_co[i] = min(min_co[i], w[i])
                max_co[i] = max(max_co[i], w[i])

        center = (obj_min + obj_max) * 0.5
        mats = [m.name for m in obj.data.materials if m]
        print(f"OBJ: {obj.name!r} | tris={tris} | center=({center.x:.3f}, {center.y:.3f}, {center.z:.3f}) | mats={mats[:5]}")
        eval_obj.to_mesh_clear()

size = max_co - min_co
print(f"\n=== TOTAL BBOX ===")
print(f"min: ({min_co.x:.4f}, {min_co.y:.4f}, {min_co.z:.4f})")
print(f"max: ({max_co.x:.4f}, {max_co.y:.4f}, {max_co.z:.4f})")
print(f"size: ({size.x:.4f}, {size.y:.4f}, {size.z:.4f})")
print(f"total_tris: {total_tris}")
