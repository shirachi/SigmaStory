# Family, hide, crest, eyes
families="""
healing_pillar idol 237b75 8afee0 ffd85e
hotdog_dog hound a82e20 ffba53 ffff88
hotdog_knight knight bc3829 f7b843 fff598
hotdog_dragon drake b83b27 ff993d fffa65
frank_king king af231a ffb936 ffff77
bat bat 3e3157 98548c ff5044
snow_slime blob 69c5eb dfffff 3559ac
snow_goblin imp 497faf d9f7ff fbdd46
frost_wolf hound 4e81bb eafaff 4ffeff
skeleton bones d3c6aa fff4dc fd524c
magma_golem rock 463546 f85823 fff237
cloud_zombie bones 6f999b 463578 aaff80
cloud_slime blob d4e8ff ffffff 746fc1
cloud_colossus rock 5977ab ffd48e 99ffff
tide_crab crab d9463c fe993c fffbaa
reef_lancer knight 256270 5de7c4 ffdb69
brine_seer sage 553271 72daca e5ffbf
pearl_regent king 27648b ffdfb1 ffeeff
dial_wisp wisp 563172 ffcb54 a3f9ff
brass_knight knight 724727 e9b04e ffdc9a
eclipse_moth moth 423159 e68063 e6d9ff
last_astronomer sage 303659 fbc570 c380ff
reed_heron bird fce8b9 398987 fa9842
bamboo_marten hound 824d2c fbe1a0 89ed65
tea_hare hare efce9e 66ae4f 662349
cinder_gecko hound b83d32 fbad49 fffd98
bell_crane bird e9e1d5 b33538 f5d343
kilnmaster rock 723b31 e5782f fff287
bell_keeper king 344561 ebc044 95e6e1
plasma_fiend bat 553da7 d847c6 30ffeb
space_reindeer deer 515687 9bfbef ff6ced
clown_astronaut astro e3daf1 be3457 52eda7
xenon_octopus octo 63389b f858c2 28ffdd
crag_hopper rock 726786 93c473 fbb643
hollow_goblin imp 669653 784130 ffc35c
rimebound_yaroslav king 405c82 bbf6ff 3deffd
wave_ape rock 208c61 80d646 ff654c
fault_maw maw 422b40 bd4350 fff57b
chime_fiend wisp 362648 c79344 ff2847
bell_strigoi bat 362135 a33347 ff3a34
"""
for row in families.strip().splitlines():
    kind,form,c,e,f=row.split()
    name='Wild_'+kind
    root=actor(name)
    def part(key,parent,offset):
        return done(name+'_'+key,parent,offset)
    def eye(x,y,z):
        gem(x,y,z,.073,.135,ink,.42)
        gem(x,y,z+.022,.046,.086,f,.37)
        gem(x-.01,y+.023,z+.037,.012,.023,ivory)
    if form in ['blob','idol','wisp','octo','maw','crab']:
        if form=='idol':
            for j in range(4):ring(0,-.26+j*.22,0,.36-j*.044,.32-j*.044,.221,c if j%2 else e)
            stud(0,.744,0,.199,.342,f)
        else:
            gem(0,0,0,.471,.784,c)
            if form=='blob':
                for j in [-1,0,1]:gem(j*.172,.29,.014,.16,.242,e)
            if form=='wisp':
                for j in range(12):
                    q=j*pi/6
                    box(.526*cos(q),.526*sin(q),0,.12,.245,.09,e,0,0,q)
                stud(0,.079,.47,.114,.254,f)
            if form=='maw':
                gem(0,-.064,.371,.39,.482,ink,.47)
                for j in range(-3,4):
                    for s in [-1,1]:ring(.097*j,s*.104-.059,.528,.048 if s==1 else 0,0 if s==1 else .048,.197,bone,5)
            for s in [-1,1]:
                eye(s*.156,.077 if form!='maw' else .244,.417)
                if form in ['octo','crab']:
                    for j in range(4):
                        p=(s*.63,-.147,.4-j*.257)
                        stick((s*.29,-.16,0),p,.128,c)
                        stick(p,(s*.78,-.32,.467-j*.273),.089,e)
                    if form=='crab':gem(s*.626,.108,.526,.183,.314,e)
        part('body',root,(0,.427,0))
        continue
    beast=form in ['hound','hare','deer']
    wings=form in ['drake','moth','bat','bird']
    heavy=form in ['rock','king']
    r=.379 if heavy else .232
    gem(0,.214,0,r,.601,c,2.05 if beast else .88)
    if beast:
        stick((0,.202,-.388),(0,.464,-.751),.128,e)
        if kind=='hotdog_dog':
            for s in [-1,1]:gem(.183*s,.23,0,.114,.28,e,3.7)
    else:
        ring(0,.108,0,r+.008,r+.01,.091,ink)
        stud(0,.263,r*.89,.095,.163,e)
        stud(0,.28,r*.91,.049,.093,f)
    if form in ['king','sage','knight']:loft(e,(-.219,.33,.081,0,-.254),(.418,.199,.051,0,-.156))
    body=part('body',root,(0,.448,0))
    gem(0,.091,0,.302,.492,c,.91)
    if form=='astro':
        gem(0,.131,.15,.296,.38,ink,.6)
        gem(0,.037,.341,.076,.138,e)
    for s in [-1,1]:
        eye(s*.115,.102,.251)
        stick((s*.039,.128,.286),(s*.207,.192,.221),.039,e)
        if form in ['imp','bat','hare','hound','drake','deer','moth']:
            x=.459 if form=='imp' else .267
            loft(e,(.163,.102,.087,s*.18,0),(.29,.084,.061,s*.223,0),(.758 if form=='hare' else .431,.002,.002,s*x,0),n=5)
        if form=='deer':
            stick((.132*s,.194,0),(.419*s,.61,0),.048,e)
            stick((.344*s,.518,0),(.551*s,.568,0),.034,e)
        if form in ['drake','hound','rock','bat','bones']:
            ring(.104*s,-.063,.247,.004,.033,.127,bone,5)
    if beast:gem(0,-.008,.253,.147,.16,ink,1.13)
    if form=='bird':stick((0,.019,.231),(0,-.078,.688),.068,f)
    if form in ['king','knight','sage']:
        ring(0,.275,0,.34,.313,.104,e)
        if form=='sage':ring(0,.44,0,.296,.019,.292,c)
        else:
            for j in range(-2,3):ring(j*.114,.378,.198-j*j*.024,.066,.002,.271 if form=='king' else .137,e,5)
        stud(0,.282,.339,.054,.097,f)
    if kind in ['wave_ape','rimebound_yaroslav']:
        gem(0,-.091,.191,.19,.282,'352539')
        for j in [-1,1]:gem(.092*j,.006,.29,.11,.062,ink,.57)
    part('head',body,(0,.378 if beast else .566,.344 if beast else 0))
    for s,side in [(-1,'L'),(1,'R')]:
        width=.048 if form in ['bird','bones'] else .157 if heavy else .095
        gem(0,-.14,0,width,.382,c)
        gem(0,-.365,.067,width*1.13,.172,e,1.56)
        part('leg'+side,root,(s*r*.62,.437,-.224 if beast else 0))
        if wings:
            for j in range(4):
                p=(s*(.79-.098*j),.274-.197*j,-.155)
                stick((0,0,0),p,.141,c if j%2 else e,.057)
                if form=='moth':gem(*p,.13,.231,e,.38)
        else:gem(0,-.089,0,width*1.2,.313,c)
        arm=part('arm'+side,body,(s*r,.18 if beast else .396,.27 if beast else 0))
        gem(0,-.087,0,width*1.34,.272,e)
        if s<0 and form in ['king','knight','sage']:
            stick((0,-.476,.161),(0,.721,.161),.055,ink)
            stud(0,.748,.161,.098,.214,f)
        part('wrist'+side,arm,(s*.669,.117,-.113) if wings else (0,-.229,0))
