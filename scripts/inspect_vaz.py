import bpy
import mathutils

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath="scripts/vaz_2107_raw.glb")

bpy.context.view_layer.update()

total_tris = 0
min_co = [float('inf')] * 3
max_co = [float('-inf')] * 3

print("=== OBJECTS ===")
for obj in bpy.context.scene.objects:
    if obj.type == 'MESH':
        mesh = obj.data
        mesh.calc_loop_triangles()
        tris = len(mesh.loop_triangles)
        total_tris += tris
        
        corners = [obj.matrix_world @ mathutils.Vector(c) for c in obj.bound_box]
        xs = [c.x for c in corners]
        ys = [c.y for c in corners]
        zs = [c.z for c in corners]
        center = (sum(xs)/8, sum(ys)/8, sum(zs)/8)
        for i, vals in enumerate((xs, ys, zs)):
            min_co[i] = min(min_co[i], min(vals))
            max_co[i] = max(max_co[i], max(vals))
        mats = [m.name if m else 'None' for m in obj.data.materials]
        print(f"  {obj.name}: tris={tris}, center=({center[0]:.3f}, {center[1]:.3f}, {center[2]:.3f}), mats={mats}")
    else:
        print(f"  {obj.name} ({obj.type}) loc={tuple(round(v,3) for v in obj.location)}")

dims = [max_co[i] - min_co[i] for i in range(3)]
print("=== SUMMARY ===")
print(f"Total triangles: {total_tris}")
print(f"Min: ({min_co[0]:.4f}, {min_co[1]:.4f}, {min_co[2]:.4f})")
print(f"Max: ({max_co[0]:.4f}, {max_co[1]:.4f}, {max_co[2]:.4f})")
print(f"Dims (X, Y, Z): ({dims[0]:.4f}, {dims[1]:.4f}, {dims[2]:.4f})")
