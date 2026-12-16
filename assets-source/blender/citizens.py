for role in ['wizard','guard','chef','blacksmith','alchemist','scout','bard','villager','cultist','pilgrim','mentor','resident','space_knight','alien_citizen']:
    if role=='wizard':
        ring(0,.279,0,.38,.35,.044,cloth,16)
        ring(0,.291,0,.385,.381,.009,trim,16)
        loft(cloth,(.276,.26,.26),(.454,.161,.142),(.59,.084,.088,-.076,0),(.64,.004,.006,-.27,.02))
        ring(0,.337,0,.242,.228,.031,trim)
        stud(0,.345,.243,.062,.086,gold)
        loft('e3d6cd',(-.237,.002,.002,0,.24),(-.076,.119,.104,0,.168),(.019,.148,.095,0,.089))
        for s in [-1,1]:gem(.055*s,.068,.172,.065,.052,ivory,.42)
    elif role in ['guard','space_knight','cultist','alien_citizen']:
        loft(cloth,(.241,.254,.244),(.341,.236,.24),(.456,.143,.14),(.501,.054,.056))
        ring(0,.267,0,.265,.26,.038,trim)
        for s in [-1,1]:gem(s*.203,.164,.061,.064,.218,trim,1.53)
        if role=='guard':gem(0,.512,-.11,.053,.199,wine,3.24)
        if role=='space_knight':box(0,.163,.231,.329,.058,.025,'6eddef')
    elif role=='chef':
        ring(0,.304,0,.231,.246,.154,ivory)
        for j in range(-2,3):gem(.093*j,.426,0,.118,.214,ivory,1.7)
    elif role in ['pilgrim','scout','bard','alchemist']:
        ring(0,.275,0,.353,.069,.175,cloth,12)
        ring(0,.201,0,.349,.35,.016,trim,12)
        stud(.193,.371,.091,.041,.145,trim)
    elif role=='blacksmith':
        gem(0,-.004,.122,.157,.21,bark,.7)
        ring(0,.24,0,.221,.216,.076,cloth)
    else:
        stud(-.168,.21,.154,.036,.048,trim)
    done('Cap_'+role)
    length=.395 if role in ['mage','wizard','cultist','pilgrim','alchemist'] else .201 if role in ['mentor','bard','chef','villager','resident'] else .092
    loft(cloth,(-length,.19+length*.24,.184),(-.092,.219,.166),(.018,.179,.142))
    ring(0,-length+.021,0,.194+length*.24,.19+length*.24,.037,trim,12,.184/(.19+length*.24))
    ring(0,-.021,0,.198,.19,.065,bark,12,.838)
    box(0,-.022,.164,.079,.06,.022,trim)
    for s in [-1,1]:
        gem(.218*s,.255,0,.101,.143,cloth,1.2)
        stick((s*.151,.241,.086),(0,.064,.129),.021,trim)
        if role in ['guard','space_knight']:ring(s*.21,.312,0,.123,.071,.102,'97a1b3')
    if role in ['chef','blacksmith']:box(0,.04,.173,.257,.456,.022,ivory if role=='chef' else bark)
    done('Coat_'+role)
