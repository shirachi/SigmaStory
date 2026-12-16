# Jade Road. +Y up, local forward +Z
import bpy,random,pathlib
from math import pi,sin,cos
from mathutils import Euler,Vector
bpy.ops.wm.read_factory_settings(use_empty=True)
dest=pathlib.Path(__file__).resolve().parents[2]/'public'/'models'
dest.mkdir(exist_ok=True,parents=True)
rng=random.Random(2247)
rand,pick=rng.uniform,rng.choice
ink='191929';bark='643c32';wood='965437';lit='ca7a45';gold='fcb74f';jade='238583';blue='294060';bone='ffe4ac';wine='9b2e3a';red='e94a39'
verts,faces,cols=[],[],[]
def poly(vs,fs,c):
    base=len(verts)
    verts.extend((x,-z,y) for x,y,z in vs)
    for f in fs:
        faces.append(tuple(base+i for i in f));cols.append(c)
def box(x,y,z,w,h,d,c,rx=0,ry=0,rz=0):
    rot=Euler((rx,ry,rz)).to_matrix()
    vs=[rot@Vector((a*w*.5,b*h*.5,e*d*.5))+Vector((x,y,z)) for e in [-1,1] for b in [-1,1] for a in [-1,1]]
    poly(vs,[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],c)
def ring(x,y,z,r,s,h,c,n=8,aspect=1,a=0):
    vs=[(x+cos(i*2*pi/n+a)*u,y+t,z+sin(i*2*pi/n+a)*u*aspect) for t,u in [(-h/2,r),(h/2,max(.001,s))] for i in range(n)]
    poly(vs,[tuple(range(n)),tuple(reversed(range(n,2*n)))]+[(i,i+n,(i+1)%n+n,(i+1)%n) for i in range(n)],c)
def gem(x,y,z,r,h,c,aspect=1,n=7):
    for j,(low,high) in enumerate(zip([.25,.86,1,.76],[.86,1,.76,.21])):
        ring(x,y+(j-1.5)*h*.25,z,r*low,r*high,h*.25,c,n,aspect)
def stick(a,b,w,c,d=None):
    p,q=Vector(a),Vector(b)
    box(*((p+q)/2),w,(q-p).length,d or w,c,*(q-p).to_track_quat('Y','Z').to_euler())
def done(name,parent=None,pivot=(0,0,0)):
    data=bpy.data.meshes.new(name)
    data.from_pydata(verts,[],faces);data.update()
    attr=data.color_attributes.new(name='Color',type='BYTE_COLOR',domain='CORNER')
    for f,c in zip(data.polygons,cols):
        if name.startswith(('Sol_','Ray_')) and c in ['ff0101','0101ff']:f.use_smooth=True
        k=.9+.1*f.normal.z+.06*f.normal.x-.025*f.normal.y
        color=tuple(min(1,int(c[i:i+2],16)/255*k) for i in [0,2,4])+(1,)
        for i in f.loop_indices:attr.data[i].color_srgb=color
    obj=bpy.data.objects.new(name,data);bpy.context.collection.objects.link(obj)
    obj.parent=parent;obj.location=(pivot[0],-pivot[2],pivot[1])
    verts.clear();faces.clear();cols.clear()
    return obj
def lantern(x,y,z,k=1):
    for t,r,h,c in [(.24,.09,.1,gold),(.17,.16,.07,ink),(.10,.145,.055,gold),(0,.19,.2,red),(-.11,.14,.065,gold),(-.17,.12,.06,ink),(-.285,.038,.18,red)]:
        ring(x,y+t*k,z,r*k,r*k,h*k,c)
    box(x,y,z+.19*k,.075*k,.155*k,.016,bone)
def bloom(x,y,z,c):
    for j in range(4):box(x+.047*cos(j*pi/2),y,z+.047*sin(j*pi/2),.071,.042,.07,c)
    box(x,y+.025,z,.06,.042,.06,gold)
def tuft(x,y,z,k=1):
    for j in [-1,0,1]:
        box(x+j*.057*k,y+.077*k,z,.052*k,(.25-abs(j)*.055)*k,.048*k,pick(['4f983a','94c336','bed852']),0,0,-j*.44)
def crown(x,y,z,r,pal):
    ring(x,y-r*.22,z,r*.62,r,r*.42,pal[0],8,.9)
    ring(x,y+r*.12,z,r,r*.77,r*.3,pal[1],8,.9)
    ring(x,y+r*.35,z,r*.78,r*.37,r*.2,pal[2],8,.9)
    for j in range(12):
        a=pi*j/6;s=rand(.58,.97)
        box(x+r*s*cos(a),y+r*(.8-s*.71),z+r*.91*s*sin(a),r*.31,r*rand(.15,.28),r*.27,pick(pal[1:]),0,a)
leaf=['215c4a','348344','6fad35','a8cd4e']
for i,pal in enumerate([leaf,['21584b','31846a','51ac62','90d478'],['3f6332','789f2e','b6cd34','e3e96e'],['932f60','d15581','ff89a3','ffbbca']]):
    ring(0,1,0,.31,.155,2,bark,7)
    for j in range(6):
        a=pi*j/3
        stick((cos(a)*.55,.04,sin(a)*.55),(0,.8,0),.17,wood)
        stick((.17*cos(a),.43,.17*sin(a)),(.145*cos(a),1.47,.145*sin(a)),.094,wood)
    for j in range(5):
        a=j*2.4+i;y=1.6+j*.24;r=1.04-.105*j
        x=cos(a)*r;z=sin(a)*r
        stick((0,y-.55,0),(x,y+.37,z),.2,wood)
        crown(x,y+.63,z,1.02-.045*j,pal)
    crown(.02,3.58,.04,1,pal)
    for j in range(6):
        a=j*1.04;tuft(cos(a)*.43,.03,sin(a)*.43,1.4)
    if i==0:lantern(.78,1.52,.04,.76)
    done(['oakA','oakB','oakC','blossom'][i])
for i in range(2):
    ring(0,.9,0,.24,.11,1.8,bark,7)
    for j in range(5):
        y=1.02+j*.63;r=(1.18-.168*j)*(1-i*.16)
        ring(0,y-.065,0,r,r*.8,.2,'14443e',8)
        ring(0,y+.51,0,r,r*.12,1.12,['24634e','267559','31885a','50a461','7db855'][j],8)
        for k in range(6):
            a=k*pi/3
            ring(.73*r*cos(a),y+.14,.73*r*sin(a),r*.31,.02,.53,['267453','469654','6db856'][min(2,j//2)],5)
    done('pine'+str(i))
for i in range(3):
    for j in [-1,0,1]:crown(j*.43,.29-.05*abs(j),.13*j*j,.54-.12*abs(j),leaf)
    for j in range(8):bloom(rand(-.55,.55),rand(.42,.55),rand(.05,.36),['fff6b9','ff7293','a5adff'][i])
    done('bush'+str(i))
for i in range(4):
    c=['63596a','535462','777278','5a616c'][i]
    ring(0,.22,0,.88,1,.44,c,7,.95,i)
    ring(0,.66,0,1,.76,.44,'899096',7,.95,i)
    ring(0,.94,0,.76,.52,.12,'a8a599',7,.95,i)
    for j in range(6):
        a=pi*j/3
        gem(.74*cos(a),.27,.71*sin(a),.28,.6,pick([c,'777887','95999c']),1,5)
    for j in range(4):box(rand(-.38,.38),1,rand(-.28,.28),.23,.015,.14,['779236','7c8286','d8c48c','637f54'][i])
    done('rock'+str(i))
for i in range(2):
    for j in range(12):
        x=rand(-.45,.45);z=rand(-.3,.3);tuft(x,0,z)
        if i==1:bloom(x,.18,z,pick(['fff7bb','ff7247','ffd262']))
    done(['grass','flowers'][i])
def roof(y,w,d,h):
    for s in [-1,1]:
        for i in range(5):
            t=i/5; a=.18+.82*(1-t)
            z=s*d*(t+.1);rise=y+h*(1-t)**1.65
            box(0,rise,z,w*2,.14,d*.29,blue,s*a*.64)
            for k in range(-6,7):
                box(k*w/6,rise+.08,z,.065,.085,d*.3,'417981',s*a*.64)
        box(0,y,s*d,w*2+.1,.105,.15,ink)
        box(0,y+.07,s*d,w*2+.1,.028,.16,gold)
        for side in [-1,1]:
            stick((w*s*.81,y,side*d),(w*s*1.12,y+.21,side*d),.15,blue)
            gem(w*s*1.12,y+.29,side*d,.08,.18,gold)
    box(0,y+h+.14,0,w*2+.2,.17,.21,jade)
    for s in [-1,1]:
        stick((s*w*.8,y+h+.11,0),(s*w*1.06,y+h+.35,0),.13,gold)
def stone(x,y,z,w,d):
    box(x,y,z,w,.29,d,pick(['666172','867e82','968d89']))
    box(x,y+.14,z,w*.97,.03,d*.97,'b2aaa0')
for j in range(3):
    y=.27+j*1.32;w=1.61-j*.18;d=1.29-j*.13
    box(0,y+.61,0,w*2,1.22,d*2,'ffe2ae')
    for k in [0,.96,1.2]:box(0,y+k,0,w*2+.15,.105,d*2+.15,bark)
    for s in [-1,1]:
        for t in [-1,1]:
            box(w*s,y+.56,d*t,.17,1.25,.17,wine)
            for a in [.14,.88]:box(w*s,y+a,d*t,.19,.08,.19,gold)
        for k in range(3):
            x=w*s;z=(k-1)*d*.64
            box(x,y+.57,z,.08,.72,.56,bark)
            box(x*1.018,y+.57,z,.095,.56,.43,'ffae48')
            box(x*1.04,y+.57,z,.08,.055,.55,wood)
            box(x*1.04,y+.57,z,.08,.63,.06,wood)
        for k in [-1,1]:
            x=w*.63*k
            box(x,y+.55,s*d,.76,.84,.09,bark)
            box(x,y+.55,s*(d+.05),.61,.68,.06,'ffb354')
            for a in [-1,0,1]:box(x+a*.145,y+.55,s*(d+.1),.037,.73,.04,bark)
            for a in [-1,1]:box(x,y+.55+a*.12,s*(d+.1),.68,.042,.04,bark)
        if j:box(0,y+.54,d+.04,.43,.93,.09,wine)
        if j==0:lantern(s*1.44,1.04,d+.34,.85)
    roof(y+1.19,w+.36,d+.34,.57 if j<2 else .93)
for j in range(6):stone(-1.39+j*.55,.14,0,.54,2.74)
for i in range(3):stone(0,.2-i*.06,1.41+i*.16,1.21,.27)
box(0,.79,1.36,.92,1.19,.13,ink)
for s in [-1,1]:
    box(s*.19,.77,1.45,.35,.99,.07,wine)
    gem(.09*s,.74,1.51,.056,.12,gold)
box(0,1.33,1.52,.99,.24,.13,gold)
box(0,1.33,1.6,.92,.18,.06,jade)
for j in range(3):box((j-1)*.24,1.33,1.64,.09,.09,.02,bone,0,0,.78)
done('teaHouse')
for j in range(3):
    for i in range(10):
        a=(i+j*.5)*pi/5
        box(.68*cos(a),.11+j*.2,.68*sin(a),.22,.19,.414,pick(['626275','948985','aea193']),0,-a)
ring(0,.4,0,.62,.62,.02,'208287')
for s in [-1,1]:
    box(.66*s,1,0,.135,2,.16,wood)
    box(.66*s,1.6,0,.17,.11,.21,gold)
box(0,1.18,0,1.56,.08,.08,bark)
box(.08,.98,0,.038,.58,.038,bone)
ring(.08,.72,0,.14,.19,.3,lit)
roof(1.75,.91,.74,.46)
done('well')
for s in [-1,1]:
    box(s*.78,.51,0,.15,1.02,.16,bark)
    box(s*.78,.87,0,.18,.08,.19,gold)
    ring(.78*s,1.09,0,.15,.02,.18,wood,4)
    box(0,.53+.23*s,0,1.93,.16,.13,wood)
    box(0,.58+.23*s,.07,1.91,.025,.02,lit)
done('fence')
for i in range(3):
    for j in range(4):stone((j-1.5)*.5,.15+i*.3,0,.49,.38)
box(0,.94,0,2.04,.12,.45,blue)
done('wall')
for s in [-1,1]:
    box(s*2.46,1.46,0,.18,2.92,.18,wine)
    stone(s*2.46,.13,0,.42,.42)
    box(s*2.46,2.78,0,.25,.12,.24,gold)
for i in range(-3,4):
    x=i*.71;y=2.48+x*x*.087
    box(x,y,0,.75,.064,.08,bark,0,0,.17*x)
    lantern(x,y-.27,0,.96)
done('festival')
box(0,1,0,.13,2,.13,bark);box(.17,2,0,.76,.11,.12,wood);lantern(.45,1.62,0,1.21)
stone(0,.15,0,.37,.37)
done('lamp')
for j in [-1,1]:
    box(j*.36,.39,0,.1,.78,.8,gold)
    for y in [.15,.58]:box(j*.36,y,.414,.06,.06,.035,ink)
for i in range(4):box(0,.1+.18*i,0,1.06,.17,.74,[bark,wood,wine,red][i])
box(0,.47,.4,.24,.26,.08,gold);box(0,.47,.451,.08,.11,.02,ink)
done('chest')
for i in range(4):box(0,.1+.2*i,0,.8,.193,.8,wood if i%2 else lit)
for s in [-1,1]:
    box(s*.38,.41,0,.11,.82,.86,bark)
    box(0,.41,.41*s,.94,.085,.045,bone,0,0,s*.76)
    box(0,.83,.36*s,.88,.05,.1,bark)
done('crate')
ring(0,.41,0,.318,.32,.8,wood,10)
for y in [.1,.65,.8]:ring(0,y,0,.34,.34,.062,blue,10)
box(0,.82,0,.46,.05,.06,lit)
done('barrel')
box(0,.66,0,.125,1.32,.12,bark)
for j in range(2):box(0,.92+j*.21,0,1.04,.19,.13,[wood,lit][j])
box(0,1.02,.08,.61,.05,.04,bone)
for s in [-1,1]:box(.24,1.02+s*.07,.086,.21,.054,.04,bone,0,0,-s*.66)
tuft(-.15,0,0);tuft(.2,0,0)
done('sign')
ring(0,.21,0,.59,.6,.42,'593e61')
ring(0,.52,0,.78,.47,.24,red)
for i in range(6):gem(.52*cos(i*pi/3),.61,.52*sin(i*pi/3),.098,.075,bone)
done('spring')
for y,w,c in [(.11,.88,blue),(.28,.71,'777381'),(.43,.55,gold),(.56,.66,blue)]:
    ring(0,y,0,w,w,.17,c)
for i in range(6):gem(.45*cos(i*pi/3),.72,.45*sin(i*pi/3),.12,.35,'4fc5ad')
done('shrine')
ring(0,-.312,0,.013,.4,.82,'2899a4',5)
ring(0,.397,0,.4,.003,.598,'80ffe1',5)
for i in range(5):
    a=i*2*pi/5
    stick((0,.69,0),(.4*cos(a),.098,.4*sin(a)),.018,'e4fffa')
done('shrineHeart')
def actor(name):
    obj=bpy.data.objects.new(name,None)
    bpy.context.collection.objects.link(obj)
    return obj
def eye(x,y,z,s=1):
    box(x,y,z,.079*s,.147*s,.034,ink)
    box(x-.012*s,y+.036*s,z+.02,.035*s,.045*s,.012,'ffffff')
    box(x,y-.04*s,z+.018,.052*s,.032*s,.01,'7c4437')
steel='9eb2ca';sil='e3f6ff'
for name,cloth,hair,skin,trim in [('Knight',blue,'562e29','ffbd8b',red),('Sage','45307c',sil,'e7a67c','9372df'),('Smith','84372b','562e29','bd7858',lit),('Guest',jade,'362238','ffd098','75dcbc'),('Imp','64394c','462241','8db741',wine)]:
    root=actor(name)
    knight=name=='Knight';imp=name=='Imp'
    box(0,.18,0,.53,.54,.36,cloth)
    box(0,.15,.187,.43,.33,.03,steel if knight else trim)
    for j in range(3):
        box(0,.12+j*.092,.21,.37,.039,.025,blue if knight else cloth)
    box(0,-.004,0,.57,.107,.401,bark);box(0,0,.218,.14,.099,.04,gold)
    box(0,.38,0,.62,.114,.45,trim)
    box(.11,.34,.239,.11,.13,.05,gold,0,0,.74)
    if knight:
        box(0,.079,-.228,.54,.65,.08,wine,.12)
        box(0,-.195,-.29,.54,.054,.044,gold)
        box(0,.085,-.285,.23,.24,.034,gold,0,0,.78)
        box(0,.085,-.307,.14,.14,.024,red,0,0,.78)
    if name=='Sage':ring(0,-.16,0,.424,.28,.49,cloth,8,.72)
    if name=='Guest':
        box(0,.23,-.23,.56,.52,.28,wood)
        box(0,.52,-.33,.71,.16,.16,bone)
    body=done(name+'_body',root,(0,.53,0))
    box(0,.26,0,.697,.638,.57,skin)
    box(0,.05,.02,.55,.166,.49,skin)
    for sign in [-1,1]:
        eye(sign*.15,.217,.301)
        box(sign*.179,.123,.298,.099,.046,.016,'d78266' if not imp else '6b8229')
        box(sign*.147,.332,.30,.138,.041,.026,hair,0,0,.22*sign if knight or imp else 0)
        box(sign*.36,.18,0,.105,.15,.111,skin)
        if imp:
            box(sign*.46,.24,0,.32,.14,.113,skin,0,0,sign*.45)
            box(sign*.116,.069,.32,.062,.103,.041,bone)
        if name=='Guest':gem(sign*.31,.025,-.13,.115,.52,hair)
    box(0,.082,.301,.09,.022,.015,bark)
    box(0,.463,-.06,.79,.351,.652,hair)
    box(0,.286,-.237,.764,.513,.205,hair)
    for j in range(6):
        x=(j-2.5)*.131;y=.443+.05*sin(j*2)
        box(x,y,.26,.144,.181,.128,hair,0,0,.23)
        box(x,y+.102,.322,.11,.045,.025,wood if knight else trim)
    if knight:
        for j in range(5):
            box((j-2)*.158,.64+.09*cos(j),-.052,.182,.19,.431,'87402a',.17,0,-.38)
        box(0,.5,.327,.79,.082,.054,wine)
        box(0,.5,.359,.108,.11,.04,gold,0,0,.76)
        for s in [-1,1]:
            box(.375*s,.29,.19,.083,.27,.19,hair)
    if name in ['Sage','Smith']:
        for j in range(5):box((j-2)*.12,-.025+.036*abs(j-2),.283,.13,.372-.07*abs(j-2),.145,hair)
    if name=='Sage':
        ring(0,.5,0,.669,.6,.08,cloth,10)
        ring(0,.57,0,.48,.38,.078,gold)
        ring(0,.782,0,.41,.06,.414,cloth)
        gem(.05,1,0,.082,.16,'68ffeb')
    if name=='Guest':
        ring(0,.51,0,.654,.17,.29,'e6a64d',10)
        ring(0,.39,0,.67,.66,.06,wine,10)
        bloom(.34,.59,.222,'ff808e')
    if name=='Smith':box(0,.465,.291,.8,.137,.13,wine)
    if imp:ring(0,.616,0,.33,.052,.28,red,7)
    done(name+'_head',body,(0,.446,.044))
    for s,side in [(-1,'L'),(1,'R')]:
        box(0,-.122,0,.201,.275,.229,cloth)
        leg=done(name+'_leg'+side,root,(.149*s,.414,0))
        box(0,-.257,.041,.235,.222,.269,bark)
        box(0,-.279,.092,.261,.188,.283,steel if knight else wood)
        box(0,-.373,.067,.26,.068,.34,ink)
        box(0,-.169,0,.238,.06,.25,gold if knight else lit)
        verts[:]=[(x,y,z+.2) for x,y,z in verts]
        done(name+'_knee'+side,leg,(0,-.2,0))
        box(0,-.096,0,.208,.263,.228,cloth)
        box(0,-.021,0,.253,.166,.316,steel if knight else trim)
        box(0,.044,0,.24,.06,.311,sil if knight else cloth)
        box(0,-.108,0,.25,.04,.319,gold)
        arm=done(name+'_arm'+side,body,(s*.355,.322,0))
        box(0,-.102,0,.204,.201,.215,bark if knight else cloth)
        box(0,-.052,0,.217,.058,.24,gold)
        box(0,-.21,.035,.197,.155,.18,wood if knight else skin)
        hand=done(name+'_wrist'+side,arm,(0,-.211,0))
        if s==-1 and knight:
            box(0,0,0,.072,.416,.078,bark)
            ring(0,-.206,0,.078,.053,.096,gold)
            box(0,.212,0,.456,.077,.106,gold)
            for t in [-1,1]:box(t*.21,.24,0,.063,.163,.087,gold,0,0,-t*.42)
            box(0,.64,0,.173,.809,.069,steel)
            box(.051,.64,0,.069,.802,.077,sil)
            box(0,.58,0,.037,.682,.079,blue)
            ring(0,1.131,0,.121,.001,.23,sil,4,.45)
            gem(0,.216,.057,.073,.147,jade)
            done('Dawnblade',hand,(0,-.212,.054))
        if s==1 and name=='Sage':
            box(0,0,0,.066,1.54,.077,wood)
            gem(0,.85,0,.118,.3,'72ffe7')
            ring(0,.721,0,.09,.16,.09,gold)
            done('Rod',hand,(0,-.026,.09))
for name in ['Slime','Cap']:
    root=actor(name)
    if name=='Slime':
        for y,r,s,h,c in [(.082,.4,.501,.15,'168977'),(.29,.5,.451,.27,'34d19f'),(.51,.45,.26,.18,'5deeb1'),(.63,.27,.08,.08,'99ffcb')]:
            ring(0,y,0,r,s,h,c,12)
        box(-.21,.488,.35,.117,.073,.053,'edfff1')
        box(-.294,.422,.334,.052,.05,.053,'edfff1')
        for i in [-1,1]:box(.071*i,.719,0,.184,.074,.083,'93d136',0,0,.53*i)
        z=.459
    else:
        gem(0,.371,0,.373,.627,'ffdfa6',.91,10)
        ring(0,.65,0,.48,.61,.135,'a23936',12)
        ring(0,.85,0,.62,.439,.274,'ff4933',12)
        ring(0,1.031,0,.445,.228,.118,'ff7744',12)
        for j in range(7):gem(.463*cos(j*.898),.92,.463*sin(j*.898),.096,.156,bone)
        for s in [-1,1]:
            gem(0,0,0,.131,.156,wood,1.3);done(name+'_leg'+('L' if s<0 else 'R'),root,(s*.168,.092,.014))
        z=.332
    for s in [-1,1]:
        eye(.136*s,.368,z,.83)
        box(.196*s,.276,z,.097,.036,.044,'ff8993')
    box(0,.279,z+.034,.076,.028,.02,ink)
    done(name+'_body',root)
root=actor('Rex')
gem(0,.46,0,.94,1.46,'442840',.83,8)
for j in range(5):
    box(0,.103+j*.176,.632,.98-j*.054,.129,.124,['ff8826','eb4421'][j%2])
    box(0,.137+j*.176,.707,.441,.039,.022,'ffe557')
for i in range(6):ring((i-2.5)*.231,1.206,-.41,.22,.013,.961-.118*abs(i-2.5),red if i%2 else gold,5)
body=done('Rex_body',root,(0,.61,0))
box(0,.286,0,1.12,.806,.86,'63304a')
box(0,.086,.442,.948,.355,.57,'932d34')
for s in [-1,1]:
    box(s*.286,.348,.448,.266,.149,.134,gold,0,0,.32*s)
    box(s*.29,.366,.519,.06,.114,.036,'fffdcc')
    box(s*.309,.483,.426,.58,.13,.18,ink,0,0,.34*s)
    box(s*.267,.147,.731,.149,.1,.041,ink)
    stick((s*.429,.448,0),(s*.911,.98,-.16),.251,'ea6229')
    stick((s*.91,.96,-.16),(s*.87,1.344,-.26),.15,gold)
    for i in range(3):ring(s*(.11+.147*i),-.172,.656,.01,.088,.23,bone,5)
box(0,-.294,.408,.86,.162,.59,'64283a')
done('Rex_head',body,(0,.91,.46))
for s,side in [(-1,'L'),(1,'R')]:
    gem(0,-.16,.04,.389,.592,ink,1.4)
    for j in [-1,0,1]:ring(.173*j,-.228,.43,.113,0,.279,gold,5)
    done('Rex_leg'+side,root,(s*.485,.451,0))
    gem(0,-.29,0,.48,1.088,'713246')
    ring(0,-.386,0,.458,.49,.132,red)
    for j in [-1,0,1]:ring(j*.196,.337,0,.162,.016,.523-.104*abs(j),gold,5)
    done('Rex_arm'+side,body,(s*.889,.722,0))
    gem(0,-.11,.064,.394,.636,ink)
    for j in [-1,0,1]:ring(.184*j,-.374,.183,.01,.123,.35,gold,5)
    done('Rex_wrist'+side,bpy.data.objects['Rex_arm'+side],(0,-.698,0))
for module in ['heroes','sunlight','wardrobe','wild','world','citizens','travel','guests']:
    exec(pathlib.Path(__file__).with_name(module+'.py').read_text(encoding='utf8'))
for root in bpy.context.scene.objects:
    if root.parent or root.type!='EMPTY':continue
    keys={p.name.removeprefix(root.name+'_') for p in root.children_recursive}
    assert 'body' in keys,root.name
    if 'head' in keys:assert {'armL','armR','wristL','wristR','legL','legR'}<=keys,root.name
print('Library',len([o for o in bpy.context.scene.objects if not o.parent]))
bpy.ops.export_scene.gltf(filepath=str(dest/'jade.glb'),export_format='GLB',export_materials='NONE',export_vertex_color='ACTIVE',export_animations=False,export_yup=True)

exec(pathlib.Path(__file__).with_name('studio.py').read_text(encoding='utf8'))
