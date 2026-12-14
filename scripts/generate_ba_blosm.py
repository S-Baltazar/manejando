import os
import bpy
from mathutils import Vector

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.preferences.addon_enable(module="blosm")

data_dir = os.path.abspath("scripts/blosm_data")
os.makedirs(data_dir, exist_ok=True)
prefs = bpy.context.preferences.addons["blosm"].preferences
prefs.dataDir = data_dir
bpy.context.preferences.system.use_online_access = True
bpy.ops.wm.save_userpref()

blosm = bpy.context.scene.blosm
blosm.commandLineMode = True
blosm.dataType = "osm"
blosm.osmSource = "file"
blosm.osmFilepath = os.path.abspath("scripts/blosm_data/buenos_aires.osm")
blosm.mode = "3Dsimple"
blosm.buildings = True
blosm.highways = True
blosm.water = False
blosm.forests = True
blosm.vegetation = False
blosm.railways = False
blosm.singleObject = False

print("BLOSM_IMPORTING_BUENOS_AIRES...")
res = bpy.ops.blosm.import_data()
print("BLOSM_RESULT:", res)

objs = [o for o in bpy.context.scene.objects if o.type in ("MESH", "CURVE")]
print("IMPORTED_OBJECTS:", len(objs))
for o in objs[:25]:
    print("  OBJ:", o.name, o.type, "LOC:", [round(x, 2) for x in o.location], "DIM:", [round(x, 2) for x in o.dimensions])

# Convertir curvas de calles a mallas para exportar a GLB
bpy.ops.object.select_all(action="DESELECT")
for o in list(bpy.context.scene.objects):
    if o.type == "CURVE":
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        try:
            bpy.ops.object.convert(target="MESH")
        except Exception as e:
            print("CURVE_CONV_SKIP:", o.name, e)
        o.select_set(False)

meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
print("FINAL_MESH_COUNT:", len(meshes))

def make_pbr(name, color, roughness=0.82, metallic=0.05):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return mat

m_asphalt = make_pbr("BA_Asphalt", (0.16, 0.17, 0.20), roughness=0.88, metallic=0.02)
m_bldg_1 = make_pbr("BA_Limestone", (0.82, 0.78, 0.72), roughness=0.78, metallic=0.04)
m_bldg_2 = make_pbr("BA_Concrete", (0.62, 0.65, 0.69), roughness=0.82, metallic=0.06)
m_bldg_3 = make_pbr("BA_Brick", (0.58, 0.36, 0.28), roughness=0.85, metallic=0.02)
m_green = make_pbr("BA_Park", (0.20, 0.38, 0.19), roughness=0.92, metallic=0.0)

palette = [m_bldg_1, m_bldg_2, m_bldg_3]
for idx, o in enumerate(meshes):
    n = o.name.lower()
    if len(o.data.materials) == 0:
        if "road" in n or "highway" in n or "street" in n or "footway" in n or "way" in n:
            o.data.materials.append(m_asphalt)
        elif "forest" in n or "park" in n or "grass" in n:
            o.data.materials.append(m_green)
        else:
            o.data.materials.append(palette[idx % len(palette)])

# Centrar alrededor de (0, 0, 0) y apoyar en Z=0
min_v = Vector((1e9, 1e9, 1e9))
max_v = Vector((-1e9, -1e9, -1e9))
for o in meshes:
    for b in o.bound_box:
        w = o.matrix_world @ Vector(b)
        for k in range(3):
            min_v[k] = min(min_v[k], w[k])
            max_v[k] = max(max_v[k], w[k])

ctr = (min_v + max_v) * 0.5
print("BA_BOUNDS:", [round(x, 2) for x in min_v], [round(x, 2) for x in max_v])

total_tris = sum(len(p.vertices) - 2 for o in meshes for p in o.data.polygons)
print("BA_TOTAL_TRIS:", total_tris)

out_path = os.path.abspath("public/models/buenos_aires_osm.glb")
bpy.ops.export_scene.gltf(
    filepath=out_path,
    export_format="GLB",
    export_yup=True,
    export_apply=True,
    export_materials="EXPORT",
    export_draco_mesh_compression_enable=True,
    export_draco_mesh_compression_level=6,
)
print("EXPORTED_BA_OSM_GLB:", out_path)
