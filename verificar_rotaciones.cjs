// Ejecutar con node verificar_rotaciones.cjs desde la carpeta del proyecto.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const context = vm.createContext({assert})
for(const name of ['damage.js','simulation.js','team.js','datos/combates.js','datos/personajes.js']){
  vm.runInContext(fs.readFileSync(name,'utf8'),context,{filename:name})
}
vm.runInContext(`
const itemEffect=()=>({})
const loss=(d,atk)=>Math.max(132,damage({...d,atk},d.player,d.group))
const team=Object.values(localProfiles)
const stacker=team.find(p=>p.combat.moves.at(-1)?.boosts.some(([t,a,d])=>t===999&&d>0))
teamSlots.forEach(s=>s.id=stacker.card.id)
const line=teamSlots.slice(0,3)
const unit=(i,turn)=>quickMember(line[i],line,i,{turn,hpPercent:100,orbs:0,enemies:1})
assert.ok(unit(0,3).stackDef>0)
assert.equal(unit(2,3).stackDef,0)
assert.ok(unit(2,4).stackDef>0)
line[2].supers={1:0}
assert.equal(unit(2,4).stackDef,0)
assert.equal(quickCondition([42,63,5,0],0,{orbs:4},15),false)
assert.equal(quickCondition([42,63,5,0],0,{orbs:5},15),true)
const defenders=line.map(()=>({
  defense:s=>s.received*10,receive:(atk,state,def)=>atk-def,
  evasion:()=>0,combo:()=>({attacks:1,extras:0})
}))
const trace=[]
const friezaGrowth=bossAttackGrowth({skills:[localSkills[538800]]})
assert.equal(friezaGrowth(0),0)
assert.equal(friezaGrowth(25),100)
const friezaHits=schedule({},[1,1,1,1,1,1,2,1,1],2,friezaGrowth).flat()
assert.equal(friezaHits[6][2],130)
assert.equal(friezaHits[7][2],135)
assert.equal(schedule({areas:[[100,40]]},[3,1],0,friezaGrowth,1).flat().map(x=>x[2]).join(),'105,42,42,110')
const gohanHit=atk=>damage({atk,type:'INT',side:'EXTREME',dr:68,guard:true,def:339196*6.5},'INT','SUPER')
assert.ok(Math.abs(gohanHit(7500000*friezaHits[6][2]/100)-164333)<=1)
const windows=schedule({areas:[[100,40]]},[3,1],0)
assert.equal(fight(defenders,windows,100,200,1000,1,'guaranteed',trace),270)
assert.equal(trace.filter(x=>x.kind).map(x=>x.damage).join(),'100,40,40,90')
const mixed=evaluatePatterns(defenders,10,200,[
  {normal:1,super:0,areas:[],samples:384},
  {normal:0,super:1,areas:[],samples:128}],0,100)
assert.equal(mixed.probability,0.75)
assert.equal(mixed.conditional,0)
assert.equal(mixed.withSuper,128)
const noSuper=withoutSupers([{normal:2,super:1,paths:[[1,2,1]],areas:[],samples:4}])
assert.equal(noSuper[0].paths[0].join(),'1,0,1')
assert.equal(evaluatePatterns(defenders,10,200,noSuper,0,100).alive,4)
const ko=[]
assert.equal(fight(defenders,schedule({},[1,1,1],0),100,200,50,1,'guaranteed',ko),100)
assert.equal(ko.length,1)
const atkBonus=(id,turn=1,counts={})=>bossAtkBonus(bossAtkRules({skills:[localSkills[id]]}),turn,counts)
assert.equal(atkBonus(36880,1).pct,0)
assert.equal(atkBonus(36880,15).pct,30)
assert.equal(atkBonus(42440,3).pct,-40)
assert.equal(atkBonus(504430,3).pct,0)
assert.equal(atkBonus(504430,4).pct,10)
assert.equal(atkBonus(535600,2).pct,50)
assert.equal(atkBonus(535600,3).pct,0)
assert.equal(atkBonus(535520,2).pct,50)
assert.equal(atkBonus(537200,2).pct,0)
assert.equal(atkBonus(538800,1,{'done:attack:phase':6}).pct,30)
assert.equal(atkBonus(513070,2,{'taken:attack:phase':8}).pct,0)
assert.equal(atkBonus(513070,2,{'taken:attack:turn':5}).pct,120)
assert.equal(atkBonus(538040,2,{'taken:attack:phase':4}).pct,0)
assert.equal(atkBonus(538040,2,{'taken:attack:phase':5}).pct,20)
assert.equal(atkBonus(527040,1,{'taken:attack:phase':5}).pct,0)
assert.equal(atkBonus(535740,1,{'done:super:turn':1}).pct,50)
assert.equal(atkBonus(535740,1,{'done:attack:turn':1}).pct,0)
assert.equal(atkBonus(506710,3,{'done:super:phase':4}).pct,20)
assert.equal(atkBonus(46680,1,{'taken:Ki Blast:phase':2}).pct,60)
assert.equal(atkBonus(513850,1,{'taken:attack:phase':3}).flat,200000000)
assert.equal(atkBonus(534340,1,{'chance:534340':1}).pct,210)
assert.equal(atkBonus(534340).pct,0)
assert.equal(atkBonus(46230,4).pct,0)
for(const skill of Object.values(localSkills)){
  if(![23,25].includes(skill.efficacy_type)||![1,4].includes(skill.target_type)||
     !/ATK/.test(skill.description)||!/turn|receiving|received|perform/i.test(skill.description)) continue
  const rules=bossAtkRules({skills:[skill]})
  assert.equal(rules.length,1,'ATK skill '+skill.id)
  const bonus=bossAtkBonus(rules,10,{[rules[0].key]:10})
  assert.ok(Number.isFinite(bossAtkValue(1000000,bonus)))
}
const piccolo={...line[0],id:1005581}
const ctx={turn:1,hpPercent:100,orbs:3,enemies:1,side:'EXTREME',type:'STR'}
const teamWithSupport=[piccolo,...line.slice(1)]
const supported=quickMember(line[1],teamWithSupport,1,ctx)
assert.ok(supported.sources.some(s=>s.name==='Piccolo'&&s.stats.DEF===70))
assert.equal(sphereCount(32,{orbs:5,rainbow:2}),2)
assert.equal(sphereCount(4,{orbs:5,rainbow:2,color:4}),3)
const working={...line[0],aa:50,evade:10}
const p=localProfiles[working.id]
const old=p.combat
p.combat={...old,supports:[],effects:[[98,7,20,40,1,100,[24,0,0,0],999,0,2,[]],[81,1,0,0,100,50,false,1,0,0,[]]]}
const u=quickMember(working,[working],0,ctx)
assert.equal(u.evasion({received:0}),10)
assert.equal(u.combo(()=>0,'sample').extras,2)
assert.equal(u.combo(()=>0.99,'sample').extras,0)
assert.equal(u.combo(()=>0,'guaranteed').extras,0)
assert.ok(u.defense({received:1})>u.def)
assert.equal(u.defense({received:2}),u.defense({received:5}))
p.combat={...old,supports:[],effects:[[78,1,0,0,0,50,false,1,0,0,[]],[81,1,0,100,100,100,false,1,0,0,[]]]}
const chanceUnit=quickMember({...working,aa:0},[working],0,ctx)
assert.equal(chanceUnit.combo(()=>0,'guaranteed').extras,2)
assert.equal(chanceUnit.guard,false)
assert.equal(chanceUnit.guarded({procs:chanceUnit.procs}),true)
assert.equal(quickCondition([5,4],0,{turn:4},1),false)
assert.equal(quickCondition([5,4],0,{turn:5},1),true)
assert.equal(quickCondition([55,4],0,{age:5},1),true)
const baseAura={...old,supports:[[2,1,40,0,0,100,false,1,0,2,[12345],12]]}
p.combat=baseAura
assert.equal(auraBonuses([working],ctx,{element:11,category_ids:[12345]}).sources.length,1)
assert.equal(auraBonuses([working],ctx,{element:21,category_ids:[12345]}).sources.length,0)
assert.equal(auraBonuses([working],ctx,{element:11,category_ids:[]}).sources.length,0)
p.combat=old
const angels=localProfiles[1012931]
assert.ok(angels.intermediate)
assert.ok(!localProfiles[1021971].intermediate)
for(const [seza,pct] of [[false,180],[true,300]]){
  const mode=passiveMode({id:1012931,eza:true,seza})
  assert.ok(mode.effects.some(([k,t,x,y])=>k===3&&t===1&&x===pct&&y===pct))
}
const bardock={id:1034901,potential:79,eza:false}
const b=quickMember(bardock,[bardock,line[1],line[2]],0,{...ctx,turn:1,age:1})
const t=es=>es
const fixed=n=>({combo:()=>({attacks:n})})
assert.equal(attackRange(fixed(1)),'1 ataque')
assert.equal(attackRange(fixed(2)),'2 ataques')
assert.equal(attackRange(fixed(1),true),'0')
assert.equal(attackRange(fixed(3),true),'2')
assert.equal(attackRange({combo:(_,policy)=>({attacks:policy==='possible'?5:1})},true),'0–4')
assert.equal(attackRange({combo:(_,policy)=>({attacks:policy==='possible'?5:1})}),'1 a 5 ataques')
const withAA=aa=>quickMember({...bardock,aa},[bardock,line[1],line[2]],0,{...ctx,turn:1,age:1})
assert.equal(withAA(1).combo(null,'possible').attacks,b.combo(null,'possible').attacks+1)
assert.equal(withAA(50).combo(null,'guaranteed').attacks,b.combo(null,'guaranteed').attacks+1)
assert.equal(withAA(50).combo(null,'guaranteed').extras,b.combo(null,'guaranteed').extras)
assert.ok(b.defense({received:0,evaded:0,attacks:0},true)>b.def)
// Beerus normal against STR Bardock with guard and 50% damage reduction.
const normalBeerus=def=>loss({type:'STR',side:'SUPER',player:'STR',group:'SUPER',guard:true,dr:50,def,off:0,res:0},5200000)
assert.equal(normalBeerus(675397),717901)
assert.equal(normalBeerus(555522*4.5),132)
assert.ok(b.hitChangesDef)
assert.ok(Math.abs(b.firstHitDef-b.def*4.5)<6)
assert.ok(b.normalHit(5200000,true)<=b.normalHit(5200000,false))
assert.equal(b.postHitDef,b.firstHitDef)
assert.ok(b.afterHit(0)>b.after(0))
assert.equal(b.afterHit(0),b.defense({received:1,attacks:1,attacked:true,extras:0,evaded:0}))
assert.equal(u.firstHitDef,u.def)
assert.ok(u.postHitDef>u.firstHitDef)
assert.ok(u.afterHit(0)>u.after(0))
let versions=0
for(const profile of team){
  for(const stage of profile.intermediate?[0,1,2]:hasEza(profile)?[0,1]:[0]){
    const slot={id:profile.card.id,potential:55,eza:stage>0,seza:stage===2}
    const unit=quickMember(slot,[slot,piccolo,line[2]],0,{...ctx,turn:5})
    for(const n of [unit.atk,unit.def,unit.postHitDef,unit.firstHitDef,unit.afterHit(0),unit.afterHit(unit.possible),unit.after(0),unit.after(unit.possible),unit.dr,unit.dodge,unit.afterDodge]){
      assert.ok(Number.isFinite(n)&&n>=0,slot.id+' '+n)
    }
    assert.ok(unit.possible>=unit.guaranteed)
    const min=unit.combo(null,'guaranteed').attacks
    const max=unit.combo(null,'possible').attacks
    const sampled=unit.combo(randomStream(57),'sample').attacks
    assert.ok(1<=min&&min<=sampled&&sampled<=max&&max>=1+unit.possible)
    const log=[]
    const total=fight([unit,unit,unit],schedule({areas:[[100,40]]},[1,3,1,2],2),100000,500000,1e9,57,'sample',log)
    assert.ok(Number.isFinite(total)&&total>=0&&log.length>0,slot.id+' damage')
    assert.ok(log.every(e=>Number.isFinite(e.hp)&&Number.isFinite(e.def)),slot.id+' trace')
    versions++
  }
}
assert.equal(versions,team.length+team.filter(hasEza).length+team.filter(v=>v.intermediate).length)
// Every selectable form must resolve to its own profile, with the original investment.
const checkedForms=new Set()
for(const profile of team){
  for(const form of profile.card.transformation_ids||[]){
    const slot={id:profile.card.id,form,potential:55,eza:false,formTurn:3}
    assert.equal(combatProfile(slot)?.card.id,form)
    const result=quickMember(slot,[slot,piccolo,line[2]],0,{...ctx,turn:5})
    assert.equal(result.card.id,form)
    assert.ok(Number.isFinite(result.def)&&Number.isFinite(result.after(0)))
    checkedForms.add(form)
  }
}
assert.equal(checkedForms.size,Object.keys(localForms).length)
const youth={id:1034961,potential:55,form:4034971}
const gohanDef=()=>quickMember(youth,[youth,piccolo,line[2]],0,ctx).def
const baseDef=gohanDef()
youth.activeSkill=true
assert.ok(Math.abs(gohanDef()-baseDef*2)<=1)
const support={id:1028721,potential:55,activeSkill:true}
assert.equal(activeBonuses(support,[support,piccolo]).DEF,25)
assert.equal(activeBonuses(piccolo,[support,piccolo]).DEF,15)
const guard={id:1022221,potential:55,activeSkill:true}
assert.equal(activeBonuses(guard,[guard,piccolo]).guard,true)
assert.equal(activeBonuses(piccolo,[guard,piccolo]).DEF,20)
assert.equal(fieldBonus(6,'SUPER',['Realm of Gods']).ATK,30)
assert.equal(fieldBonus(6,'EXTREME',['Realm of Gods']).ATK,0)
assert.equal(fieldBonus(8,'SUPER',['Transformation Boost','Power Absorption','Majin Buu Saga']).DEF,30)
assert.equal(fieldBonus(7,'SUPER',['Movie Heroes']).received,25)
assert.equal(fieldBonus(12,'EXTREME',['Planetary Destruction']).DEF,0)
assert.equal(rotationEffects([guard],{},1,85).hpPercent,100)
assert.equal(rotationEffects([{id:1023981,activeSkill:true}],{},1,80).hpPercent,62)
const jiren={id:1019911,activeSkill:true}
assert.equal(rotationEffects([jiren],{},1,100).reduction,30)
assert.equal(rotationEffects([jiren],{skills:[localSkills[600103]]},1,100).reduction,0)
const changing={id:1034031,form:4034041,formBonus:true}
assert.equal(activeBonuses(changing,[changing]).DEF,100)
const localName=name=>name
const document={getElementById:()=>null}
class Option{constructor(name,value){this.value=value}}
const saved=saveTeam
saveTeam=()=>{}
function controls(slot){
  const nodes=[]
  formControls({},()=>{
    const el={add(){},append(){}}
    nodes.push(el)
    return el
  },slot,1,0,3)
  return key=>nodes.find(n=>n.id==='manual-1-0-'+key)
}
const chooseForm=(slot,id)=>{
  const select=controls(slot)('form')
  select.value=id
  select.onchange({stopPropagation(){}})
}
const enable=(slot,key)=>{
  const box=controls(slot)(key)
  box.checked=true
  box.onchange({stopPropagation(){}})
}
chooseForm(youth,0)
assert.equal(combatProfile(youth).card.id,1034961)
assert.ok(!youth.activeSkill)
chooseForm(youth,4034971)
assert.equal(gohanDef(),baseDef)
enable(youth,'activeSkill')
assert.equal(gohanDef(),2*baseDef)
// Edit one turn, keep the same panel open and reset only that turn.
const inputs=[]
const mockAdd=(_,tag)=>{
  const input={tag,add(option){this.value??=String(option.value)},replaceChildren(){},
    setAttribute(){},checkValidity(){return true},closest(){return {}},focus(){}}
  inputs.push(input)
  return input
}
document.getElementById=id=>inputs.findLast(el=>el.id===id)
const actor={id:1034201,potential:55,actions:{1:{normal:2}}}
const renderLog=()=>actionControls({},mockAdd,actor,quickMember(actor,[actor,piccolo,line[2]],0,{...ctx,turn:3}),1,0,3)
saveTeam=renderLog
renderLog()
const changeHit=document.getElementById('history-1-0-hitSuper')
changeHit.value='2'
changeHit.valueAsNumber=2
changeHit.onchange({stopPropagation(){}})
assert.equal(actor.actions[3].hitSuper,2)
assert.equal(document.getElementById('history-1-0-hitSuper').value,2)
inputs.findLast(el=>el.tag==='button').onclick()
assert.equal(actor.actions[3],undefined)
assert.equal(actor.actions[1].normal,2)
document.getElementById=()=>null
saveTeam=()=>{}
const original=teamSlots
teamSlots=[{id:1027221},{id:1029051}]
enable(teamSlots[0],'field')
enable(teamSlots[1],'field')
assert.ok(!teamSlots[0].field)
assert.equal(activeField().dokkan_field_id,6)
teamSlots=original
saveTeam=saved
// History separates attacks performed, hits taken and dodges, including explicit zeroes.
function recorded(id,values,turn=1,when=turn){
  const character={id,potential:55,actions:{[when]:values}}
  return quickMember(character,[character,piccolo,line[2]],0,{...ctx,turn})
}
assert.ok(recorded(1034201,{normal:2}).def>recorded(1034201,{}).def)
assert.equal(recorded(1034201,{normal:3}).def,recorded(1034201,{normal:20}).def)
assert.equal(recorded(1025091,{normal:2}).atk,recorded(1025091,{}).atk)
assert.ok(recorded(1025091,{supers:2}).atk>recorded(1025091,{}).atk)
assert.ok(recorded(1026431,{hit:1,hitSuper:1}).def>recorded(1026431,{hit:1}).def)
assert.equal(recorded(1026431,{dodgeSuper:2}).def,recorded(1026431,{}).def)
assert.ok(recorded(1028161,{dodge:1,dodgeSuper:1},3,1).def>recorded(1028161,{},3,1).def)
assert.equal(recorded(1028161,{hit:3}).def,recorded(1028161,{}).def)
assert.ok(recorded(1034551,{hitSuper:1}).def>recorded(1034551,{hit:1}).def)
assert.equal(recorded(1034551,{dodgeSuper:1}).def,recorded(1034551,{hit:1}).def)
assert.ok(recorded(1034121,{supers:7}).guaranteed>recorded(1034121,{normal:7}).guaranteed)
assert.equal(recorded(stacker.card.id,{normal:2,supers:0},3,1).stackDef,0)
assert.ok(recorded(stacker.card.id,{supers:1},3,1).stackDef>0)
assert.equal(recorded(1034201,{normal:0,supers:0},3,1).history[0].attacks,0)
assert.equal(turnRecord({priorHits:4},0).received,4)
const temporary=team.find(p=>p.combat.moves.at(-1)?.boosts.some(([duration,a,d])=>duration===3&&d>0))
assert.ok(recorded(temporary.card.id,{supers:1},3,1).stackDef>0)
assert.equal(recorded(temporary.card.id,{supers:1},4,1).stackDef,recorded(temporary.card.id,{supers:0},4,1).stackDef)
const raditz=localBosses['1778'].enemies[0]
const [pattern]=enemyPatterns(raditz,1,100)
assert.equal(pattern.normal,4)
assert.equal(pattern.super,1)
const boss=Object.values(localBosses).flatMap(e=>e.enemies)
  .find(b=>b.atk&&b.hits&&localAI[b.ai]?.some(r=>r[0]===3)&&b.attacks.length)
const rows=enemyPatterns(boss,1,100)
assert.equal(rows.reduce((n,r)=>n+r.samples,0),512)
assert.ok(rows.some(r=>r.areas.length))
assert.ok(rows.every(r=>r.normal+r.super+r.areas.length<=boss.hits))
enemyPatterns(raditz,1,100)
assert.deepEqual(rows,enemyPatterns(boss,1,100))
`,context)
console.log('Rotaciones verificadas')
