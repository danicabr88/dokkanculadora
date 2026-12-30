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
assert.equal(bossGrowth({skills:[{name:'ATK Boost',probability:100,efficacy_type:25,
  description:'ATK +20% with each turn passed',eff_value1:20,eff_value2:60}]},9),60)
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
    const log=[]
    const total=fight([unit,unit,unit],schedule({areas:[[100,40]]},[1,3,1,2],2),100000,500000,1e9,57,'sample',log)
    assert.ok(Number.isFinite(total)&&total>=0&&log.length>0,slot.id+' damage')
    assert.ok(log.every(e=>Number.isFinite(e.hp)&&Number.isFinite(e.def)),slot.id+' trace')
    versions++
  }
}
assert.equal(versions,team.length+team.filter(hasEza).length+team.filter(v=>v.intermediate).length)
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
