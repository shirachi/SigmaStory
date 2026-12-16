import gzip
library={}
for bundle in ['world','static','sites','motion']:
    library.update(json.loads(gzip.decompress(pathlib.Path(__file__).with_name(bundle+'.json.gz').read_bytes())))
for key,(size,data) in library.items():
    w,h,d=size or (1,1,1)
    idx=0
    lookup={}
    while idx<len(data):
        if isinstance(data[idx],str):
            color=data[idx]
            idx+=1
            continue
        tri=[]
        for j in range(3):
            x,y,z=data[idx:idx+3]
            v=(x/(10000*w),-z/(10000*d),y/(10000*h))
            if v not in lookup:
                lookup[v]=len(verts);verts.append(v)
            tri.append(lookup[v])
            idx+=3
        if len(set(tri))==3:
            faces.append(tri);cols.append(color)
    if key.startswith('Hall_'):
        for s in [-1,1]:
            x=s*.69
            box(x,.55/h,1.025,.076,1.1/h,.069,bark)
            for i in range(3):box(x,(.15+.42*i)/h,1.032,.089,.056/h,.078,gold)
            if 'xenon' in key:
                stud(x,1.34/h,1.056,.091,.31/h,'94fff9')
            else:
                ring(x,1.31/h,1.064,.084,.084,.29/h,red)
                for j in [-1,1]:ring(x,(1.31+j*.138)/h,1.064,.087,.087,.062/h,gold)
                box(x,1.31/h,1.153,.034,.149/h,.012,ivory)
    elif key.startswith('Biome_') and any(v in key for v in ['tree','willow','grass','lichen','bonsai']):
        tuft(-.14,0,.16,.86)
        bloom(.14,.063,.12,'ffd888')
    if key=='Base_windmill':
        for level in [1.48,3.34,4.9]:
            radius=1.66-level*.109
            ring(0,level,0,radius+.04,radius,.092,bark)
        for side in [-1,1]:
            box(.743*side,2.439,1.154,.393,.474,.11,'ffbe59',0,side*.52)
            box(.743*side,2.439,1.218,.048,.501,.084,bark,0,side*.52)
    if key=='Pivot_golden_bell':
        for j in range(12):
            a=j*pi/6
            gem(1.174*cos(a),-2.156,1.174*sin(a),.062,.129,gold)
    if key=='Base_magma_vent':
        for i in range(7):
            a=i*2*pi/7
            stick((.541*cos(a),.769,.541*sin(a)),(.936*cos(a),.169,.936*sin(a)),.058,'ff6034')
    if key=='Prop_xenon_escape':
        for side in [-1,1]:stud(.924*side,.83,0,.054,.118,'dbfffb')
    done(key)
for style,woodTone,edge in [('Amber','884322','ffc558'),('Frost','79bfed','d1ffff'),('Dune','c86537','ffbb47')]:
    for i in range(4):box(0,.066+i*.126,0,1.04,.12,.735,woodTone)
    for s in [-1,1]:
        box(s*.368,.257,0,.086,.519,.781,edge)
        for y in [.108,.389]:gem(.368*s,y,.398,.025,.055,ink)
    box(0,.378,.394,.19,.199,.051,edge)
    stud(0,.378,.433,.039,.066,ink)
    done('Chest_'+style)
    box(0,.058,.37,1.089,.117,.762,edge)
    loft(woodTone,(.109,.55,.38,0,.37),(.225,.529,.338,0,.37),(.301,.416,.169,0,.37),n=8)
    for s in [-1,1]:box(.367*s,.195,.37,.084,.173,.56,edge)
    stud(0,.139,.751,.085,.118,'44e2e5')
    done('Lid_'+style)
ring(0,.552,0,.086,.079,1.106,bark)
ring(0,.105,0,.332,.283,.202,wood)
box(0,1.05,0,1.11,.096,.106,wood)
for side in [-1,1]:
    ring(.513*side,1.055,0,.115,.112,.25,wine)
    ring(.513*side,1.146,0,.12,.12,.044,gold)
ring(0,.962,0,.246,.317,.669,'d19442')
for y in [.725,.815,1.175]:ring(0,y,0,.32,.323,.046,bark)
for j,radius in enumerate([.224,.17,.119,.063]):
    gem(0,.981,.287+.014*j,radius,radius*2,[ivory,red,ivory,red][j],.108,12)
gem(0,1.476,0,.254,.425,'f3bb54')
ring(0,1.572,0,.269,.273,.088,wine)
for s in [-1,1]:box(s*.092,1.457,.233,.098,.042,.044,ink,0,0,.35*s)
done('Practice')
