import math
import os
import bpy
import mathutils

RAW_PATH = os.path.abspath("scripts/volvo_p1800_raw.glb")
OUT_PATH = os.path.abspath("public/models/traffic_car_2.glb")
TARGET_LENGTH = 4.40  # realistic Volvo P1800 length in meters (4.2-4.5m range)
TARGET_TRIS = 9000


def get_scene_bbox_and_tris():
    depsgraph = bpy.context.evaluated_depsgraph_get()
    min_co = mathutils.Vector((float("inf"), float("inf"), float("inf")))
    max_co = mathutils.Vector((float("-inf"), float("-inf"), float("-inf")))
    total_tris = 0
    for obj in bpy.context.scene.objects:
        if obj.type != "MESH":
            continue
        eval_obj = obj.evaluated_get(depsgraph)
        mesh = eval_obj.to_mesh()
        mesh.calc_loop_triangles()
        total_tris += len(mesh.loop_triangles)
        for v in mesh.vertices:
            w = obj.matrix_world @ v.co
            for i in range(3):
                if w[i] < min_co[i]:
                    min_co[i] = w[i]
                if w[i] > max_co[i]:
                    max_co[i] = w[i]
        eval_obj.to_mesh_clear()
    return min_co, max_co, total_tris


def normalize_transform(mesh_objs, rotate_z_pi=False):
    min_co, max_co, _ = get_scene_bbox_and_tris()
    size = max_co - min_co
    scale_factor = TARGET_LENGTH / size.y

    root = bpy.data.objects.new("CarRoot", None)
    bpy.context.scene.collection.objects.link(root)
    for obj in mesh_objs:
        mw = obj.matrix_world.copy()
        obj.parent = root
        obj.matrix_world = mw

    if rotate_z_pi:
        root.rotation_euler = (0.0, 0.0, math.pi)
    root.scale = (scale_factor, scale_factor, scale_factor)
    bpy.context.view_layer.update()

    min_co, max_co, _ = get_scene_bbox_and_tris()
    center_x = 0.5 * (min_co.x + max_co.x)
    center_y = 0.5 * (min_co.y + max_co.y)
    root.location = (-center_x, -center_y, -min_co.z)
    bpy.context.view_layer.update()

    for obj in mesh_objs:
        mw = obj.matrix_world.copy()
        obj.parent = None
        obj.matrix_world = mw
    bpy.data.objects.remove(root, do_unlink=True)

    bpy.ops.object.select_all(action="DESELECT")
    for obj in mesh_objs:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = mesh_objs[0]
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.object.select_all(action="DESELECT")


def main():
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=RAW_PATH)

    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.make_single_user(object=True, obdata=True, material=False, animation=False)
    bpy.ops.object.select_all(action="DESELECT")

    mesh_objs = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    for obj in mesh_objs:
        mw = obj.matrix_world.copy()
        obj.parent = None
        obj.matrix_world = mw

    for obj in list(bpy.context.scene.objects):
        if obj.type != "MESH":
            bpy.data.objects.remove(obj, do_unlink=True)

    min_co, max_co, total_tris = get_scene_bbox_and_tris()
    size = max_co - min_co
    print(f"Initial bbox size: ({size.x:.4f}, {size.y:.4f}, {size.z:.4f}), tris={total_tris}")

    # Rotate 180 deg around Z so front (-Y) faces +Y, and scale to 4.40m
    normalize_transform(mesh_objs, rotate_z_pi=True)

    # Decimate if total_tris > 15000
    if total_tris > 15000:
        depsgraph = bpy.context.evaluated_depsgraph_get()
        mesh_tris = {}
        for obj in mesh_objs:
            eval_obj = obj.evaluated_get(depsgraph)
            m = eval_obj.to_mesh()
            m.calc_loop_triangles()
            mesh_tris[obj] = len(m.loop_triangles)
            eval_obj.to_mesh_clear()

        fixed_tris = 0
        nut_objs = []
        large_objs = []
        for obj, t in mesh_tris.items():
            if t <= 100:
                fixed_tris += t
            elif obj.name.startswith("Nut"):
                nut_objs.append((obj, t))
            else:
                large_objs.append((obj, t))

        # Decimate nuts to ~4 tris each
        nut_sum = 0
        for obj, t in nut_objs:
            r = max(0.001, min(1.0, 4.0 / t))
            mod = obj.modifiers.new(name="Decimate", type="DECIMATE")
            mod.decimate_type = "COLLAPSE"
            mod.ratio = r
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.modifier_apply(modifier=mod.name)
            nut_sum += int(t * r)

        remaining_budget = max(2000, TARGET_TRIS - fixed_tris - nut_sum)
        large_sum = sum(t for _, t in large_objs)
        large_ratio = max(0.003, min(1.0, remaining_budget / max(1, large_sum)))
        print(f"Decimating {len(large_objs)} large meshes with ratio={large_ratio:.5f}")

        for obj, t in large_objs:
            r = min(1.0, max(large_ratio, 12.0 / t))
            mod = obj.modifiers.new(name="Decimate", type="DECIMATE")
            mod.decimate_type = "COLLAPSE"
            mod.ratio = r
            bpy.context.view_layer.objects.active = obj
            bpy.ops.object.modifier_apply(modifier=mod.name)

    # Re-normalize after decimation so length is exact and min_z = 0.0
    normalize_transform(mesh_objs, rotate_z_pi=False)

    min_co, max_co, final_tris = get_scene_bbox_and_tris()
    final_size = max_co - min_co
    print("\n=== FINAL STATS ===")
    print(f"min: ({min_co.x:.4f}, {min_co.y:.4f}, {min_co.z:.4f})")
    print(f"max: ({max_co.x:.4f}, {max_co.y:.4f}, {max_co.z:.4f})")
    print(f"size (W x L x H): ({final_size.x:.4f}, {final_size.y:.4f}, {final_size.z:.4f})")
    print(f"final_tris: {final_tris}")

    bpy.ops.export_scene.gltf(
        filepath=OUT_PATH,
        export_format="GLB",
        export_yup=True,
    )
    file_size = os.path.getsize(OUT_PATH)
    print(f"exported: {OUT_PATH} ({file_size} bytes)")


if __name__ == "__main__":
    main()
