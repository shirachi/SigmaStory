for style in ['spiky','short','ponytail','long','mohawk','bald']:
    if style=='bald':
        gem(0,.27,-.036,.161,.19,skin)
    else:
        loft(hair,(.018,.093,.056,0,-.1),(.116,.178,.127,0,-.061),(.24,.208,.191,0,-.026),(.319,.191,.184),(.398,.119,.113),(.428,.033,.049),n=18)
        flowing=style in ['ponytail','long']
        for i in range(-3,4):
            x=i*.054
            z=.182-.009*i*i
            y=(.218 if style=='short' else .178)+.019*(i%2)-.043*(abs(i)==3)
            shift=-.07 if flowing and i<2 else (.017 if i>0 else -.025)
            loft(hair,(y,.002,.002,x+shift,z+.013),(.243,.039,.028,x+shift*.55,z+.009),(.3,.056,.046,x,z),(.37,.05,.035,x*.79+.02,z*.735),(.416,.021,.021,x*.51,z*.26),n=9)
        for side in [-1,1]:
            loft(hair,(-.072 if flowing else .102,.003,.004,.147*side,.103),(.16,.028,.046,.171*side,.049),(.259,.041,.06,.166*side,.043),(.343,.02,.053,.155*side,.028))
        if flowing:
            for i in [-1,0,1]:
                x=i*.063
                loft(hair,(-.314+.048*i,.005,.005,x-.178,-.3),(-.228,.052,.056,x-.132,-.36),(-.15,.077,.07,x-.141,-.388),(-.02,.071,.083,x-.183,-.349),(.104,.086,.072,x-.176,-.332),(.235,.073,.078,x-.139,-.299),(.375,.079,.088,x-.131,-.234),(.459,.052,.051,x-.077,-.204),(.48,.009,.006,x*.5-.059,-.181),n=10)
            ring(0,.351,-.158,.103,.081,.027,gold)
        else:
            for i in range(14):
                a=i*pi/7
                k={'short':.203,'spiky':.281,'mohawk':.134}[style]
                loft(hair,(.106,.026,.029,.134*sin(a),.085*cos(a)-.078),(.248,.061,.064,.15*sin(a),.119*cos(a)-.051),(.308,.048,.041,.168*sin(a),.117*cos(a)-.049),(.325+.059*(i%3),.001,.002,k*sin(a)+.024,k*.77*cos(a)-.051),n=7)
            for i in range(-2,3):
                x=i*.062
                loft(hair,(.31,.058,.061,x,.026),(.384,.056,.069,x*.85,.017),(.488+.082*(style=='mohawk')-.025*abs(i),.002,.003,x+.083,.014),n=8)
    done('Locks_'+style)
for name,tone,tip in [('arrow','fff2bd','cbf4ff'),('venom_arrow','99f34f','84ffc2'),('flame_arrow','ff631e','ffd266'),('comet_arrow','ffbb40','fff6aa')]:
    stick((-.546,0,0),(.308,0,0),.043,'592f28')
    stick((-.52,.021,0),(.312,.021,0),.014,'e9bc79')
    for x in [-.51,-.296,.232,.274]:box(x,0,0,.026,.063,.063,gold)
    for j in range(4):
        def point(x,y,z):return (x,y*cos(j*pi/2)-z*sin(j*pi/2),y*sin(j*pi/2)+z*cos(j*pi/2))
        for start,end in [(-.583,-.457),(-.434,-.352)]:
            poly([point(start,.091,0),point(end,.077,0),point(end+.078,.014,0),point(start+.076,.015,0)],[(0,1,2,3),(3,2,1,0)],tone if j%2==0 else 'fff2dd')
        poly([point(.231,.112,0),point(.569,0,0),point(.304,0,.048),point(.304,0,-.048)],[(0,1,2),(0,3,1),(0,2,3)],tip if j%2==0 else '7494ac')
    gem(.306,0,0,.061,.132,tone)
    done('Flight_'+name)
