import os
import bpy
from mathutils import Vector

bpy.ops.wm.open_mainfile(filepath=os.path.abspath("scripts/beach_scene/Beach Scene.blend"))

def make_pbr(name, color, roughness=0.85, metallic=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return mat

# Eliminar objetos no necesarios
for o in list(bpy.data.objects):
    if o.type != "MESH" or o.name in ("Sky", "Landscape"):
        bpy.data.objects.remove(o, do_unlink=True)

m_ocean = make_pbr("AtlanticOceanPBR", (0.04, 0.26, 0.37), roughness=0.14, metallic=0.12)
m_sand = make_pbr("CoastalSandPBR", (0.86, 0.74, 0.52), roughness=0.92, metallic=0.0)
m_wood = make_pbr("DriftwoodPBR", (0.46, 0.38, 0.30), roughness=0.88, metallic=0.0)
m_oat = make_pbr("SeaOatPBR", (0.45, 0.48, 0.25), roughness=0.82, metallic=0.0)

for o in list(bpy.context.scene.objects):
    if o.type != "MESH":
        continue
    bpy.context.view_layer.objects.active = o
    # Quitar particle systems y aplicar modificadores (Ocean, Subsurf, Displace)
    for mod in list(o.modifiers):
        if mod.type == "PARTICLE_SYSTEM":
            o.modifiers.remove(mod)
        else:
            try:
                bpy.ops.object.modifier_apply(modifier=mod.name)
            except Exception as e:
                print("MOD_SKIP:", o.name, mod.name, e)

    # Decimar Sea Oats pesados para mantener 60 FPS
    if len(o.data.polygons) > 1500:
        dec = o.modifiers.new("DecBeach", "DECIMATE")
        dec.ratio = max(0.08, 700.0 / float(len(o.data.polygons)))
        bpy.ops.object.modifier_apply(modifier=dec.name)

    o.data.materials.clear()
    n = o.name.lower()
    if "ocean" in n:
        o.data.materials.append(m_ocean)
    elif "beach" in n:
        o.data.materials.append(m_sand)
    elif "driftwood" in n:
        o.data.materials.append(m_wood)
    else:
        o.data.materials.append(m_oat)

# Agrupar y escalar para que cubra la franja costera de un tramo (100m de largo)
# En Beach Scene.blend, el oceano esta en +Y y la playa en Y=0. Rotamos -90° en Z para que el oceano quede en +X (derecha de Ruta 2).
meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
root = bpy.data.objects.new("BeachRoot", None)
bpy.context.collection.objects.link(root)
for o in meshes:
    o.parent = root

root.rotation_euler = (0.0, 0.0, -1.5707963)
root.scale = (3.8, 3.8, 2.2)

bpy.ops.object.select_all(action="DESELECT")
for o in meshes:
    o.select_set(True)
bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
bpy.data.objects.remove(root, do_unlink=True)
bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)

total_tris = sum(len(p.vertices) - 2 for o in meshes for p in o.data.polygons)
print("FINAL_BEACH_TRIS:", total_tris)

out_path = os.path.abspath("public/models/coastal_beach.glb")
bpy.ops.export_scene.gltf(
    filepath=out_path,
    export_format="GLB",
    export_yup=True,
    export_apply=True,
    export_materials="EXPORT",
)
print("EXPORTED_BEACH_GLB:", out_path)
