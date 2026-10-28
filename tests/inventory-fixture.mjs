export const slots=['武器','頭盔','盔甲','手套','鞋子','戒指'];
export const item=(id,q=2,slot='武器',extra={})=>({id,name:['旅人長劍','遺跡護甲','星輝秘裝','月詠魔裝','天穹聖裝'][q],slot,quality:q,level:30,cycle:13,affixes:[],locked:false,stats:{hp:20,atk:10,def:2,crit:0,critDmg:0},...extra});
export const fixture={version:3,autoSell:0,mode:'farm',progress:{floor:30,battle:5},fallback:false,level:170,xp:12,gold:98765,floor:30,battle:5,clears:12,kills:1948,bag:[],gear:{},savedAt:0};
for(const slot of slots)fixture.gear[slot]=item('gear-'+slot,3,slot,{locked:true,stats:{hp:200,atk:55,def:55,crit:.025,critDmg:.08}});
fixture.bag=[...Array.from({length:67},(_,i)=>item('junk-'+i,i<3?1:2,slots[i%6])),...Array.from({length:30},(_,i)=>item('high-'+i,3+i%2,slots[i%6])),...Array.from({length:9},(_,i)=>item('locked-'+i,0,slots[i%6],{locked:true}))];
