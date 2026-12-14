import os
import bpy
import bmesh
from mathutils import Vector

def make_tex_mat(name, img_path, roughness=0.78):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = 0.0
    tex = nt.nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(os.path.abspath(img_path))
    if img.size[0] > 512 or img.size[1] > 512:
        img.scale(512, 512)
    tex.image = img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    return mat

def make_solid_mat(name, color, roughness=0.82, metallic=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    return mat

def create_uv_box(name, w, d, h, z_base, mat):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= w
        v.co.y *= d
        v.co.z = (v.co.z + 0.5) * h + z_base
    uv_layer = bm.loops.layers.uv.verify()
    for face in bm.faces:
        n = face.normal
        for loop in face.loops:
            co = loop.vert.co
            v_uv = (co.z - z_base) / max(h, 0.01)
            if abs(n.y) > 0.5:
                u_uv = (co.x / max(w, 0.01)) + 0.5
            elif abs(n.x) > 0.5:
                u_uv = (co.y / max(d, 0.01)) + 0.5
            else:
                u_uv = (co.x / max(w, 0.01)) + 0.5
                v_uv = (co.y / max(d, 0.01)) + 0.5
            loop[uv_layer].uv = (u_uv, v_uv)
    bm.to_mesh(mesh)
    bm.free()
    obj.data.materials.append(mat)
    return obj

def create_gable_roof(name, w, d, z_base, peak_h, mat):
    mesh = bpy.data.meshes.new(name)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    hw, hd = w * 0.5, d * 0.5
    verts = [
        (-hw, -hd, z_base), (hw, -hd, z_base),
        (hw, hd, z_base), (-hw, hd, z_base),
        (0, -hd, z_base + peak_h), (0, hd, z_base + peak_h),
    ]
    faces = [
        (0, 1, 4),
        (2, 3, 5),
        (0, 4, 5, 3),
        (1, 2, 5, 4),
        (0, 3, 2, 1),
    ]
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj.data.materials.append(mat)
    return obj

def export_single_glb(objs, out_path):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    active = bpy.context.view_layer.objects.active
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    bpy.ops.export_scene.gltf(
        filepath=os.path.abspath(out_path),
        export_format="GLB",
        export_yup=True,
        export_apply=True,
        export_materials="EXPORT",
    )
    print("EXPORTED:", out_path, "TRIS:", sum(len(p.vertices) - 2 for p in active.data.polygons))

# 1. Chalet Marplatense
bpy.ops.wm.read_factory_settings(use_empty=True)
m_chalet = make_tex_mat("ChaletFacade", "public/textures/buildings/chalet_mardel_facade.jpg", 0.8)
m_tile = make_solid_mat("TerracottaRoof", (0.58, 0.21, 0.12), 0.72)
m_stone = make_solid_mat("StonePlinth", (0.45, 0.41, 0.36), 0.9)
o1 = create_uv_box("ChaletBase", 9.4, 7.6, 0.35, 0.0, m_stone)
o2 = create_uv_box("ChaletBody", 9.0, 7.2, 4.6, 0.35, m_chalet)
o3 = create_gable_roof("ChaletRoof", 10.0, 8.2, 4.95, 2.5, m_tile)
o4 = create_uv_box("ChaletChimney", 0.85, 0.85, 2.2, 5.5, m_stone)
o4.location = (2.6, 1.5, 0)
o5 = create_uv_box("ChaletPorch", 3.2, 1.4, 0.25, 2.9, m_tile)
o5.location = (0, -4.1, 0)
export_single_glb([o1, o2, o3, o4, o5], "public/models/chalet_mardel.glb")

# 2. Edificio Costero (4 pisos)
bpy.ops.wm.read_factory_settings(use_empty=True)
m_apt = make_tex_mat("AptFacade", "public/textures/buildings/apartment_facade.jpg", 0.65)
m_conc = make_solid_mat("ConcreteTrim", (0.68, 0.69, 0.71), 0.85)
m_dark = make_solid_mat("RoofDark", (0.18, 0.2, 0.24), 0.8)
a1 = create_uv_box("AptLobby", 11.4, 9.4, 0.4, 0.0, m_conc)
a2 = create_uv_box("AptTower", 11.0, 9.0, 13.6, 0.4, m_apt)
a3 = create_uv_box("AptParapet", 11.4, 9.4, 0.65, 14.0, m_conc)
a4 = create_uv_box("AptPenthouse", 4.2, 3.8, 2.1, 14.65, m_dark)
a5 = create_uv_box("AptCanopy", 4.4, 1.8, 0.28, 3.3, m_conc)
a5.location = (0, -5.2, 0)
export_single_glb([a1, a2, a3, a4, a5], "public/models/apartment_building.glb")

# 3. Casa Suburbana Ruta 2
bpy.ops.wm.read_factory_settings(use_empty=True)
m_house = make_tex_mat("HouseFacade", "public/textures/buildings/suburban_house_facade.jpg", 0.82)
m_roof = make_solid_mat("HouseRoof", (0.48, 0.18, 0.12), 0.76)
m_step = make_solid_mat("ConcreteStep", (0.55, 0.54, 0.52), 0.88)
h1 = create_uv_box("HousePlinth", 8.4, 6.6, 0.25, 0.0, m_step)
h2 = create_uv_box("HouseBody", 8.0, 6.2, 3.4, 0.25, m_house)
h3 = create_gable_roof("HouseRoof", 8.9, 7.1, 3.65, 1.9, m_roof)
h4 = create_uv_box("HouseGarage", 3.6, 5.0, 2.7, 0.25, m_house)
h4.location = (5.6, 0.3, 0)
h5 = create_uv_box("HouseGarageRoof", 4.0, 5.4, 0.28, 2.95, m_roof)
h5.location = (5.6, 0.3, 0)
export_single_glb([h1, h2, h3, h4, h5], "public/models/suburban_house.glb")
