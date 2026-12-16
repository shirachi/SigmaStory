# Editable studio copy. Keep alternate assets in separate collections outside the viewport.
scene=bpy.context.scene
groups={}
for obj in list(scene.objects):
    root=obj
    while root.parent:root=root.parent
    group='Sunrunners' if root.name in ['Ray','Sol'] else root.name.split('_')[0] if '_' in root.name else 'Meadow'
    if group not in groups:
        bucket=bpy.data.collections.new(group)
        scene.collection.children.link(bucket)
        bucket.hide_viewport=bucket.hide_render=group!='Sunrunners'
        groups[group]=bucket
    groups[group].objects.link(obj)
    scene.collection.objects.unlink(obj)
for key,style,offset in [('Sol','spiky',-.79),('Ray','ponytail',.79)]:
    rig=bpy.data.objects[key]
    rig.location.x=offset
    copy=bpy.data.objects['Locks_'+style].copy()
    groups['Sunrunners'].objects.link(copy)
    copy.parent=bpy.data.objects[key+'_head']
    for s,suffix in [(-1,'L'),(1,'R')]:
        bpy.data.objects[key+'_leg'+suffix].rotation_euler.y=-s*.154
        bpy.data.objects[key+'_arm'+suffix].rotation_euler.y=-s*.15
    bpy.data.objects[key+'_tail'].rotation_euler.y=.32
for obj in groups['Sunrunners'].objects:
    if obj.type!='MESH':continue
    for col in obj.data.color_attributes.active_color.data:
        r,g,b,_=col.color_srgb
        dye='ffca96' if g+b<.024 else '934526' if r+b<.024 else 'fff6ed' if r+g<.024 else 'ffbd13' if r<.012 else ''
        if dye:col.color_srgb=tuple(int(dye[i:i+2],16)/255*max(r,g,b) for i in [0,2,4])+(1,)
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active
            space.shading.color_type='VERTEX'
            space.overlay.show_overlays=False
            space.region_3d.view_location=(0,0,1)
            space.region_3d.view_distance=4
            space.region_3d.view_rotation=Euler((1.47,0,.06)).to_quaternion()
            space.region_3d.view_perspective='ORTHO'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(pathlib.Path(__file__).with_name('GoldenRoad.blend')))
