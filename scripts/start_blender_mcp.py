import bpy

def _boot_mcp():
    try:
        import addon_utils
        if not addon_utils.check("blender_mcp")[1]:
            bpy.ops.preferences.addon_enable(module="blender_mcp")
        bpy.ops.blendermcp.start_server()
        print("BLENDERMCP_STARTED_PORT:", bpy.context.scene.blendermcp_port)
    except Exception as e:
        print("BLENDERMCP_BOOT_ERR:", e)
    return None

bpy.app.timers.register(_boot_mcp, first_interval=2.0)
