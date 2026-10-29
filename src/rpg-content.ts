// V1 content registry: identifiers are save-format contracts, never display names.
export const REGIONS=[
 {id:'astral',name:'星輝遺跡',from:1,to:10,color:0x72cde6,material:'dust',description:'符文護罩與古文明的反擊'},
 {id:'moon',name:'月影迴廊',from:11,to:20,color:0xb3a0ee,material:'iron',description:'幻影施法與連續魔法追擊'},
 {id:'ember',name:'焰星王庭',from:21,to:30,color:0xe5a76e,material:'core',description:'灼燒、狂暴與王庭新星'},
] as const;
export type EnemyTrait='venom'|'counter'|'drain'|'barrier'|'caster'|'enrage'|'brittle'|'echo'|'burn'|'regen';
export const ENEMIES=[
 {id:'slime',region:0,name:'星液史萊姆',kind:'normal',trait:'venom'},
 {id:'skeleton',region:0,name:'巡界骷髏',kind:'normal',trait:'counter'},
 {id:'bat',region:0,name:'汲光蝙蝠',kind:'normal',trait:'drain'},
 {id:'sentinel',region:0,name:'符石守衛',kind:'normal',trait:'barrier'},
 {id:'star-warden',region:0,name:'符鎧精英・星輝衛士',kind:'shield',trait:'regen'},
 {id:'rune-magus',region:0,name:'詠星精英・符文術士',kind:'mage',trait:'caster'},
 {id:'wisp',region:1,name:'月影靈燈',kind:'normal',trait:'caster'},
 {id:'wolf',region:1,name:'蝕月銀狼',kind:'normal',trait:'enrage'},
 {id:'puppet',region:1,name:'裂鏡人偶',kind:'normal',trait:'brittle'},
 {id:'mimic',region:1,name:'噬夢寶箱',kind:'normal',trait:'drain'},
 {id:'mirror-guard',region:1,name:'鏡鎧精英・返刃者',kind:'shield',trait:'counter'},
 {id:'moon-seer',region:1,name:'映月精英・雙詠者',kind:'mage',trait:'echo'},
 {id:'drake',region:2,name:'焰晶幼龍',kind:'normal',trait:'burn'},
 {id:'golem',region:2,name:'熔星石像',kind:'normal',trait:'barrier'},
 {id:'spider',region:2,name:'夜毒晶蛛',kind:'normal',trait:'venom'},
 {id:'specter',region:2,name:'王庭殘影',kind:'normal',trait:'echo'},
 {id:'cinder-knight',region:2,name:'燼鎧精英・復燃騎士',kind:'shield',trait:'enrage'},
 {id:'sun-priest',region:2,name:'灼日精英・祭司',kind:'mage',trait:'burn'},
] as const;
export const BOSSES=[
 {id:'astral-king',name:'星骸君王・伊歐',region:0,mechanic:'aegis',description:'半血時護罩重鑄，蓄力星槍；連擊可快速破盾'},
 {id:'moon-eye',name:'蝕月監視者・瑟菈',region:1,mechanic:'mirror',description:'半血後魔法回聲與返刃；護盾與治療有較高價值'},
 {id:'ember-crown',name:'焰星王・亞爾',region:2,mechanic:'eclipse',description:'半血後灼日領域與狂暴新星，需平衡輸出與生存'},
] as const;
export type BuffId='attack'|'guard'|'fortune'|'danger'|'focus'|'renew'|'shred';
export const BUFF_NAMES:Record<BuffId,string>={attack:'攻擊提升',guard:'防禦提升',fortune:'金幣加成',danger:'敵方攻擊提升',focus:'暴擊率提升',renew:'勝利回復',shred:'破甲加成'};
export interface EventChoice {label:string;gold?:number;dust?:number;iron?:number;core?:number;xp?:number;buff?:BuffId;power?:number;duration?:number}
export const EXPLORATION_EVENTS:{id:string;name:string;description:string;choices:[EventChoice,EventChoice]}[]=[
 {id:'sealed-cache',name:'封印寶匣',description:'財寶被殘存術式包圍。',choices:[{label:'取走散落金幣',gold:12},{label:'破開封印',gold:45,buff:'danger',power:.12,duration:5}]},
 {id:'star-well',name:'星光泉',description:'泉水映出兩種星紋。',choices:[{label:'汲取守護星光',buff:'guard',power:.08,duration:8},{label:'凝聚攻勢',buff:'focus',power:.03,duration:6}]},
 {id:'lost-smith',name:'迷途工匠',description:'交換旅途中拾得的材料。',choices:[{label:'幫忙收集星塵',dust:3},{label:'購買精鐵',gold:-15,iron:3}]},
 {id:'rune-wall',name:'古代符壁',description:'拆解符文或研究破甲法。',choices:[{label:'收集符文粉末',dust:4},{label:'借用破甲符文',buff:'shred',power:.12,duration:6}]},
 {id:'caravan',name:'月影商旅',description:'旅人出售一袋原料。',choices:[{label:'交換情報',xp:20},{label:'購入材料袋',gold:-30,dust:8,iron:2}]},
 {id:'sanctuary',name:'微光聖所',description:'一盞尚未熄滅的祈願燈。',choices:[{label:'接受溫和祝福',buff:'renew',power:.06,duration:7},{label:'供奉星塵換劍印',dust:-4,buff:'attack',power:.1,duration:8}]},
 {id:'dark-altar',name:'蝕星祭壇',description:'星核閃爍著危險光芒。',choices:[{label:'只取外圍礦石',iron:3},{label:'取走星核',gold:-100,core:1,buff:'danger',power:.16,duration:8}]},
 {id:'library',name:'幻月書庫',description:'殘頁記載著失落劍術。',choices:[{label:'閱讀安全殘頁',xp:40},{label:'解讀禁書',xp:100,buff:'danger',power:.1,duration:6}]},
 {id:'crystal-trap',name:'水晶陷阱',description:'繞道或強行斬開。',choices:[{label:'繞道拾取碎晶',gold:10,dust:2},{label:'強行斬開',gold:50,buff:'danger',power:.14,duration:4}]},
 {id:'abandoned-forge',name:'廢棄鍛爐',description:'餘溫仍能淬鍊原料。',choices:[{label:'收集爐灰',dust:4},{label:'淬鍊精鐵',dust:-5,iron:4}]},
 {id:'comet',name:'墜落星片',description:'星片有一顆完整核心。',choices:[{label:'吸收星片魔力',buff:'attack',power:.06,duration:6},{label:'包覆星核',iron:-6,core:1}]},
 {id:'traveler',name:'異界旅人',description:'旅人以符印答謝你的援助。',choices:[{label:'接受路費',gold:20},{label:'交換幸運符印',gold:-25,buff:'fortune',power:.12,duration:8}]},
];
export const TRIALS=[
 {id:'aegis',name:'符壁試煉',floor:10,unlock:10,rule:'三波護罩敵人，護盾厚度增加；劍舞破盾效率重要',firstCore:2,replayCore:1},
 {id:'tempest',name:'雷獄試煉',floor:20,unlock:20,rule:'三波法術敵人，法術加速且傷害提高；預留守護技能',firstCore:3,replayCore:2},
 {id:'famine',name:'無光試煉',floor:30,unlock:30,rule:'三波連續戰鬥，勝利後不回血；回復與防禦配置重要',firstCore:4,replayCore:2},
] as const;
export type TrialId=(typeof TRIALS)[number]['id'];
export const RPG_SKILLS=[
 {id:'dance',name:'三連劍舞',unlock:6,description:'三次真實斬擊，對護罩有額外破盾效果'},
 {id:'thunder',name:'雷霆魔劍',unlock:18,description:'魔法斬擊，暴擊後追加追擊'},
 {id:'ward',name:'星光護盾',unlock:30,description:'強敵施法或生命下降時吸收傷害'},
 {id:'pierce',name:'破甲突刺',unlock:10,description:'斬擊後削弱敵人護甲5秒'},
 {id:'ember',name:'烈焰印記',unlock:22,description:'施加6秒持續燃燒，對高防目標有效'},
 {id:'renew',name:'回復劍印',unlock:35,description:'生命偏低時斬擊並回復生命，佔用一個技能槽'},
] as const;
export type RpgSkillId=(typeof RPG_SKILLS)[number]['id'];
export const TALENTS=[
 {id:'edge',branch:'dance',name:'磨礪劍刃',description:'每點攻擊+2%',max:3},
 {id:'rhythm',branch:'dance',name:'劍舞節拍',description:'每點劍舞傷害+3%',max:3},
 {id:'breaker',branch:'dance',name:'碎盾專精',description:'每點劍舞破盾+12%',max:3},
 {id:'tempo',branch:'dance',name:'連斬訣',description:'每點攻擊技能冷卻-2%',max:3},
 {id:'precision',branch:'thunder',name:'星雷之眼',description:'每點暴擊率+1%',max:3},
 {id:'voltage',branch:'thunder',name:'雷鳴符文',description:'每點雷霆傷害+4%',max:3},
 {id:'surge',branch:'thunder',name:'回響追擊',description:'每點魔法追擊威力+6%',max:3},
 {id:'focus',branch:'thunder',name:'魔力凝聚',description:'每點暴擊傷害+4%',max:3},
 {id:'vitality',branch:'ward',name:'生命星環',description:'每點生命+3%',max:3},
 {id:'bastion',branch:'ward',name:'輕甲祝福',description:'每點防禦+3%',max:3},
 {id:'aegis',branch:'ward',name:'星盾秘法',description:'每點護盾吸收量+5%',max:3},
 {id:'recovery',branch:'ward',name:'歸星回復',description:'每點勝利回復+1%最大生命',max:3},
] as const;
export const SETS=[
 {id:'blade',name:'流星劍舞',two:'劍舞傷害+6%',four:'劍舞破盾+25%，攻擊+3%'},
 {id:'storm',name:'月詠雷霆',two:'暴擊率+2%',four:'雷霆傷害+8%，追擊威力+10%'},
 {id:'guardian',name:'星光守望',two:'生命+6%',four:'所受傷害-6%，護盾吸收+10%'},
] as const;
export type SetId=(typeof SETS)[number]['id'];
export const EQUIPMENT_EFFECTS=[
 {id:'sunder',name:'裂甲',description:'命中逐層削甲，最多10%'},
 {id:'leech',name:'回生',description:'造成傷害時回復1%實際傷害，最多6%'},
 {id:'aegis',name:'星衛',description:'星光護盾吸收+4%，最多24%'},
 {id:'ignite',name:'引燃',description:'雷霆命中附加短暫燃燒'},
 {id:'echo',name:'共鳴',description:'雷霆暴擊追擊威力+4%，最多24%'},
 {id:'execute',name:'終焉',description:'敵人低於25%生命時傷害+3%，最多18%'},
] as const;
export type EquipmentEffectId=(typeof EQUIPMENT_EFFECTS)[number]['id'];
export const MATERIALS=[{id:'dust',name:'星塵',cap:1000000},{id:'iron',name:'符鐵',cap:1000000},{id:'core',name:'深淵星核',cap:100000}] as const;
export type MaterialId=(typeof MATERIALS)[number]['id'];
export const RECIPES=[
 {id:'traveler-sword',name:'旅人魔劍',slot:'武器',quality:1,gold:80,dust:6,iron:2,core:0,level:1},
 {id:'meteor-boots',name:'流星步履',slot:'鞋子',quality:2,setId:'blade',effectId:'leech',gold:350,dust:18,iron:8,core:0,level:6},
 {id:'meteor-gloves',name:'追星護手',slot:'手套',quality:2,setId:'blade',effectId:'sunder',gold:500,dust:20,iron:10,core:0,level:10},
 {id:'moon-ring',name:'月詠指環',slot:'戒指',quality:3,setId:'storm',effectId:'echo',gold:1800,dust:40,iron:15,core:1,level:18},
 {id:'moon-crown',name:'雷紋冠冕',slot:'頭盔',quality:3,setId:'storm',effectId:'ignite',gold:2200,dust:45,iron:20,core:1,level:22},
 {id:'watcher-armor',name:'守望星鎧',slot:'盔甲',quality:3,setId:'guardian',effectId:'aegis',gold:2400,dust:50,iron:20,core:1,level:30},
 {id:'comet-blade',name:'彗星終焉',slot:'武器',quality:4,setId:'blade',effectId:'execute',gold:8000,dust:100,iron:40,core:5,level:50},
 {id:'dawn-ring',name:'晨曦誓約',slot:'戒指',quality:4,setId:'guardian',effectId:'leech',gold:8500,dust:110,iron:45,core:5,level:60},
] as const;
export type Metric='kills'|'elite'|'boss'|'events'|'craft'|'dismantle'|'trial'|'forge';
export const MILESTONES=[
 {id:'first-steps',name:'踏上異界',metric:'level',target:6,gold:100,core:0},
 {id:'astral-gate',name:'星輝之門',metric:'frontier',target:10,gold:300,core:1},
 {id:'moon-gate',name:'映月之門',metric:'frontier',target:20,gold:700,core:1},
 {id:'new-cycle',name:'再入深淵',metric:'cycles',target:1,gold:1500,core:2},
 {id:'trial-path',name:'試煉行者',metric:'trial',target:3,gold:2000,core:2},
 {id:'everlasting',name:'無盡旅途',metric:'cycles',target:13,gold:5000,core:3},
] as const;
export const CONTRACTS=[
 {id:'hunt',name:'魔物清剿',metric:'kills',target:20,gold:60,dust:5,iron:0,core:0},
 {id:'elite-hunt',name:'精英懸賞',metric:'elite',target:5,gold:100,dust:0,iron:3,core:0},
 {id:'boss-hunt',name:'王庭征伐',metric:'boss',target:3,gold:160,dust:0,iron:0,core:1},
 {id:'fieldwork',name:'異界調查',metric:'events',target:5,gold:100,dust:6,iron:2,core:0},
 {id:'artisan',name:'工匠委託',metric:'craft',target:3,gold:180,dust:8,iron:3,core:0},
 {id:'challenger',name:'試煉委託',metric:'trial',target:3,gold:240,dust:0,iron:2,core:1},
] as const;
export const ACHIEVEMENTS=[
 ...[1,6,18,30,80,170].map((target,n)=>({id:'level-'+n,name:['異界甦醒','劍舞覺醒','雷霆覺醒','守護覺醒','深淵老練','星辰劍士'][n],metric:'level',target,gold:50+50*n})),
 ...[10,100,1000].map((target,n)=>({id:'slayer-'+n,name:['初露鋒芒','百戰旅人','千戰星刃'][n],metric:'kills',target,gold:100+100*n})),
 ...[1,5,13].map((target,n)=>({id:'cycle-'+n,name:['輪迴之始','五度遠征','十三星環'][n],metric:'cycles',target,gold:500+500*n})),
 {id:'first-forge',name:'初始星紋',metric:'forgeTotal',target:1,gold:80},
 {id:'star-forge',name:'星紋共鳴',metric:'forgeTotal',target:20,gold:800},
 {id:'first-craft',name:'創造之手',metric:'craft',target:1,gold:100},
 {id:'recycler',name:'星塵循環',metric:'dismantle',target:10,gold:120},
 {id:'trial-winner',name:'越過極限',metric:'trial',target:1,gold:300},
 {id:'event-seeker',name:'遺跡解讀者',metric:'events',target:12,gold:250},
];
export const CODEX=[...ENEMIES.map(e=>({id:'enemy:'+e.id,name:e.name,kind:'魔物',hint:REGIONS[e.region].name})),...BOSSES.map(e=>({id:'enemy:'+e.id,name:e.name,kind:'王者',hint:REGIONS[e.region].name})),...SETS.map(e=>({id:'set:'+e.id,name:e.name,kind:'套裝',hint:'掉落或打造此套裝'})),...EXPLORATION_EVENTS.map(e=>({id:'event:'+e.id,name:e.name,kind:'事件',hint:'探索事件並作出決定'}))];
