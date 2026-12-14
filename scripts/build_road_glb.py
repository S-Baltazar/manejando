import os
import bpy

bpy.ops.wm.open_mainfile(filepath=os.path.abspath("scripts/road_raw.blend"))

road = bpy.data.objects.get("Procedural Road")
if road is None:
    raise RuntimeError("No se encontró el objeto 'Procedural Road' en road_raw.blend")

# Reemplazar la curva por un tramo recto de 100.0m exactos a lo largo del eje Y (-50 a +50)
curve_data = road.data
curve_data.splines.clear()
spline = curve_data.splines.new("BEZIER")
spline.bezier_points.add(1)

p0 = spline.bezier_points[0]
p0.co = (0.0, -50.0, 0.0)
p0.handle_left_type = "VECTOR"
p0.handle_right_type = "VECTOR"

p1 = spline.bezier_points[1]
p1.co = (0.0, 50.0, 0.0)
p1.handle_left_type = "VECTOR"
p1.handle_right_type = "VECTOR"

road.location = (0.0, 0.0, 0.0)
road.rotation_euler = (0.0, 0.0, 0.0)
road.scale = (1.0, 1.0, 1.0)

bpy.context.view_layer.objects.active = road
road.select_set(True)
bpy.ops.object.convert(target="MESH")

# Centrar X/Y en 0 y apoyar la base en Z=0
bpy.ops.object.origin_set(type="ORIGIN_GEOMETRY", center="BOUNDS")
road.location = (0.0, 0.0, road.dimensions.z * 0.5)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

print("FINAL_ROAD_CHUNK_DIM:", tuple(round(v, 3) for v in road.dimensions))

out_dir = os.path.abspath("public/models")
os.makedirs(out_dir, exist_ok=True)
out_path = os.path.join(out_dir, "road_chunk.glb")

bpy.ops.export_scene.gltf(
    filepath=out_path,
    export_format="GLB",
    export_yup=True,
    export_apply=True,
    export_materials="EXPORT",
)
print(f"EXPORTED_ROAD_CHUNK_GLB: {out_path}")
