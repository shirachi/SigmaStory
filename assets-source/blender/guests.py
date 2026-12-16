for guest in ['dave','dunn','park','earth','nandino','lumi','baloney','mouse']:
    f='fff1a0'
    name='Host_'+guest
    root=actor(name)
    hue={'dave':'58bf56','dunn':'84398a','park':'ffeac2','earth':'4d9d80','nandino':'bf5636','lumi':'ffeda7','baloney':'756b84','mouse':'ad9da8'}[guest]
    if guest in ['dunn','mouse']:
        gem(0,0,0,.44,.95,hue)
        for s in [-1,1]:
            if guest=='mouse':
                gem(s*.32,.315,0,.172,.35,hue,.38)
                gem(s*.32,.315,.043,.119,.236,'fa9c99',.41)
            else:
                stick((s*.394,0,0),(s*.551,-.309,.057),.038,ink)
                stick((s*.17,-.28,.197),(s*.179,-.538,.424),.046,ink)
                gem(s*.179,-.538,.424,.068,.131,ink)
            eye(s*.137,.063,.412)
            stick((0,-.118,.441),(s*.083,-.082,.433),.019,ink)
        if guest=='dunn':
            stick((0,.385,0),(.085,.647,0),.05,bark)
            gem(.166,.584,0,.137,.084,'94c438',.58)
        else:gem(0,-.026,.466,.046,.072,'ed8590')
        part('body',root,(0,.462,0))
        continue
    big=guest in ['baloney','lumi']
    slim=guest in ['dave','park']
    w=.361 if big else .153 if slim else .226
    if guest=='baloney':
        box(0,.288,0,.797,.682,.599,hue)
        stud(0,.279,.329,.159,.221,gold)
    else:
        loft(hue,(-.077,w,.173),(.1,w*.83,.153),(.512,w,.184),(.655,w*.54,.132))
        if guest!='dave':ring(0,.132,0,w+.016,w+.011,.079,'6e322a',10,.194/w)
    if guest=='nandino':
        box(0,.183,.198,.351,.477,.041,'c79566')
        ring(0,.265,.258,.051,.077,.117,ivory)
    if guest=='park':ring(0,.673,0,.097,.08,.486,hue)
    body=part('body',root,(0,.431,0))
    if guest=='baloney':
        box(0,.129,0,.636,.511,.479,hue)
        box(0,.393,0,.682,.102,.518,'75a941')
    else:gem(0,.071,0,.21 if slim else .288,.504,hue)
    for s in [-1,1]:
        eye(s*.103,.109,.239 if not slim else .186)
        if guest in ['lumi','earth','nandino']:
            loft(hue,(.021,.039,.032,s*.223,0),(.144,.091,.064,s*.279,0),(.277,.002,.002,s*.47,0))
            ring(.084*s,-.022,.237,.036,.002,.122,ivory)
        if guest=='dave':
            gem(s*.077,.017,.204,.086,.049,ink,.49)
        if guest=='baloney':gem(s*.237,.318,.228,.086,.156,'97c15b')
    if guest=='dave':gem(0,-.102,.143,.118,.208,'35273a',.68)
    if guest=='park':
        stick((0,.038,.137),(0,-.018,.496),.06,gold)
        ring(0,.286,0,.345,.02,.232,'e9ba4e')
        ring(0,.204,0,.326,.278,.035,wine)
    if guest=='lumi':
        ring(0,.326,0,.353,.369,.031,gold)
        stud(0,.333,.354,.046,.096,ivory)
    if guest=='earth':
        for j in range(-2,3):gem(j*.088,.286,0,.085,.162,'78a941',1.52)
    part('head',body,(0,.927 if guest=='park' else .672,0))
    for s,side in [(-1,'L'),(1,'R')]:
        a=.169 if big else .047 if slim else .092
        gem(0,-.151,0,a,.457,hue)
        gem(0,-.355,.032,a*1.16,.155,bark if guest=='nandino' else hue,1.36)
        part('leg'+side,root,(s*w*.58,.426,0))
        gem(0,-.138,0,a*1.23,.379,hue)
        if big:ring(0,.026,0,.21,.187,.078,'85ad47' if guest=='baloney' else gold)
        arm=part('arm'+side,body,(s*(w+a*.63),.483,0))
        gem(0,-.124,0,a*1.18,.323,hue)
        part('wrist'+side,arm,(0,-.296,0))
