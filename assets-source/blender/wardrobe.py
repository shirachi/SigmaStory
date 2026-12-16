import json
for item in json.loads(pathlib.Path(__file__).with_name('catalog.json').read_text()):
    slot,k,t,o=item['slot'],item['archetype'],item['tier'],item['ornament']
    def color(a,b=1):return item[a][b][1:]
    m=color('metal');light=color('metal',3);dark=color('metal',0);a=color('accent');b=color('cloth');g=color('trim');h=color('grip')
    if slot=='weapon':
        length=1.027+t*.043
        box(0,0,0,.362,.05,.049,h)
        for j in range(6):box(-.143+.05*j,0,0,.013,.056,.055,dark,0,0,.12)
        gem(-.185,0,0,.045,.085,g)
        if item.get('classReq')=='Archer':
            length=.541+t*.031
            for s in [-1,1]:
                p=(s*.105,0,0)
                for f,y,w in [(.46,-.041,.064),(.7,-.146,.046),(.9,-.197,.033),(1,-.166,.024)]:
                    q=(s*f*length,y,0)
                    stick(p,q,w,m if f>.5 else b,.052)
                    stick((p[0],p[1],.033),(q[0],q[1],.033),.012,g)
                    p=q
                gem(*p,.029,.051,a)
                if k=='crossbow':box(0,-.078,0,.052,.583,.065,h)
                if t>1:stud(s*.26,-.032,.049,.035,.104,a)
            for side in [-1,1]:box(.45*side*length,-.193,0,.9*length,.009,.009,light)
        elif item.get('classReq')=='Mage':
            end=.618 if k in ['wand','rod','scepter'] else length*.82
            box(end*.5-.08,0,0,end+.31,.048,.047,b)
            for j in range(4):box(end-.15+j*.047,0,0,.023,.072,.069,g)
            for s in [-1,1]:
                stick((end-.03,0,0),(end+.095,s*.127,0),.034,m)
                stick((end+.095,s*.127,0),(end+.19,s*.097,0),.028,g)
            stud(end+.112,0,0,.087,.107,a)
            stud(end+.109,0,.04,.029,.054,light)
            if k in ['staff','crozier','catalyst']:stud(end+.244,0,0,.034,.058,g)
        elif k in ['hammer','axe','anchor','club']:
            box(.348,0,0,.72,.059,.065,h)
            for s in [-1,1]:
                if k=='hammer':box(.66,s*.103,0,.221,.197,.14,m)
                elif k=='club':gem(.625,0,0,.213,.164,h,.5)
                else:
                    stick((.66,0,0),(.63,s*.18,0),.095,m)
                    stick((.52,s*.23,0),(.765,s*.158,0),.074,light)
            stud(.65,0,.078,.064,.085,a)
        else:
            w=(.043 if k in ['pike','lance'] else .094 if k in ['greatsword','claymore','cleaver'] else .065)+.003*t
            l=length+(.24 if k in ['pike','lance'] else -.15 if k=='shortsword' else 0)
            for s in [-1,1]:
                for z in [-1,1]:
                    face=(0,1,2,3) if s*z==1 else (3,2,1,0)
                    poly([(.142,0,.033*z),(l,0,0),(l-.172,w*.73*s,0),(.142,w*s,0)],[face],light if s>0 else m)
                stick((.135,0,0),(.176,s*.133,0),.045,g,.067)
                stick((.176,s*.133,0),(.119,s*.184,0),.032,dark)
                stick((.16,w*s,0),(l-.175,w*.73*s,0),.008,light)
            box(.336,0,.032,.327,.014,.01,dark)
            stud(.161,0,.044,.055,.076,a)
            for j in range(t):stud(.262+j*.058,0,.036,.015,.031,a)
    elif slot=='armor':
        metal=k in ['mail','shell','cuirass','plate','suit','brigandine']
        c=m if metal else b
        loft(c,(-.009,.18,.13),(.107,.178,.14),(.235,.234,.154),(.318,.227,.124),(.349,.138,.112))
        for s in [-1,1]:
            stick((0,.111,.151),(s*.16,.281,.114),.025,g)
            if k not in ['rags','vest','tunic']:
                gem(s*.208,.282,0,.114,.127,c,1.23)
                ring(s*.214,.265,0,.123,.119,.026,g,8,1.21)
            if k in ['mantle','cloak','suit']:box(s*.114,-.115,-.066,.23,.36,.223,b,0,0,s*.148)
        for j in range(1+t//2):ring(0,.034+j*.033,0,.19,.18,.027,g,12,.781)
        stud(0,.207,.16,.042,.077,a)
    elif slot=='helmet':
        ring(0,.264,0,.232,.227,.068,b,14)
        ring(0,.237,0,.236,.235,.017,g,14)
        if k in ['hat','wizardhat','cap','hood']:
            ring(0,.27,0,.335,.26,.038,b,14)
            loft(b,(.27,.237,.238),(.433,.156,.16),(.632 if k=='wizardhat' else .479,.03,.03,-.1,-.031))
        elif k not in ['bandana','circlet','crown']:
            loft(m,(.27,.23,.237),(.404,.194,.194),(.506,.038,.035))
            for s in [-1,1]:box(.187*s,.184,.08,.056,.211,.158,dark,0,s*.21)
        else:
            for j in range(-2,3):stud(j*.078,.303,.223-j*j*.016,.032,.076,g)
        stud(0,.27,.24,.038,.067,a)
    elif slot=='boots':
        ring(0,-.433,.059,.098,.095,.122,b,10,1.86)
        gem(0,-.412,.174,.083,.101,m,1.05)
        ring(0,-.488,.059,.099,.099,.027,dark,10,1.89)
        high=.21 if k in ['waders','greaves','sabatons','striders'] else .093
        ring(0,-.375+high/2,0,.086,.093,high,b)
        for j in range(3):ring(0,-.365+high*j*.43,0,.096,.093,.021,g)
        stud(0,-.333,.093,.034,.051,a)
    elif slot=='ring':
        for j in range(10):
            f=j*pi/5
            stick((.019*cos(f),.019*sin(f),0),(.019*cos(f+.628),.019*sin(f+.628),0),.007,m)
        stud(0,.018,0,.012,.015,a)
    else:
        for s in [-1,1]:stick((0,.15,.18),(s*.136,.31,.144),.009,g)
        stud(0,.143,.177,.056,.075,m)
        stud(0,.143,.193,.033,.049,a)
    done('Kit_'+item['id'])
