// The same random streams are reused for all three super targets.
function randomStream(seed){
  return ()=>((seed=seed*16807%2147483647)/2147483647)
}

function combatProfile(slot){
  const base=localProfiles[slot.id]
  return base?.card.transformation_ids?.includes(slot.form)&&localForms[slot.form]||base
}

// Domains are unique on the battlefield. Categories joined by "or" count once.
function fieldBonus(id,side,categories=[]){
  const has=(...names)=>names.some(n=>categories?.includes(n))
  const isSuper=side==='SUPER',extreme=side==='EXTREME'
  let ATK=0,DEF=0,received=0,cancelLock=false
  const both=n=>{ATK+=n;DEF+=n}
  switch(id){
    case 1: if(isSuper&&has('Future Saga')) both(10); break
    case 2: if(isSuper) received=30; break
    case 3: if(extreme) received=30; break
    case 4: if(has('Super Bosses')) both(extreme?20:10); break
    case 5:
      if(extreme) both(has('Exploding Rage','Movie Bosses')?20:10)
      if(isSuper) received=10
      break
    case 6:
      if(isSuper){both(15);if(has('Realm of Gods')) ATK+=15;cancelLock=true}
      break
    case 7:
      if(has('Uncontrollable Power')) both(15)
      if(isSuper) received=has('Movie Heroes')?25:15
      break
    case 8:
      if(has('Power Absorption','Transformation Boost')) both(15)
      if(has('Majin Buu Saga')) both(15)
      break
    case 9:
      if(has('Demonic Power')) both(15)
      if(isSuper) received=has('Earth-Bred Fighters')?25:10
      break
    case 10:
      if(has('Tournament Participants')) both(15)
      if(has('Androids','Androids/Cell Saga')) both(15)
      break
    case 11:
      if(has('Inhuman Deeds','Power Absorption','GT Bosses')) ATK+=25
      if(isSuper) received=has('Earth-Protecting Heroes','Fused Fighters','GT Heroes')?30:20
      break
    case 12:
      if(has('Space-Traveling Warriors','Terrifying Conquerors')) both(has('Planetary Destruction')?25:15)
      if(isSuper) received=10
      break
    case 13: if(has('Movie Bosses')) ATK+=60; break
    case 14: if(has('Storied Figures')) both(30); break
  }
  return {ATK,DEF,received,cancelLock}
}

function activeField(){
  const owner=teamSlots.find(s=>s.field&&localProfiles[s.id]?.card.dokkan_field_id)
  return owner&&localProfiles[owner.id].card
}

function rotationEffects(line,boss,turn,hpPercent){
  const immune=(boss.skills||[]).some(s=>s.efficacy_type===13&&(s.eff_value1&1)&&
    s.probability===100&&!s.causality_conditions&&(s.turn<=0||turn<=s.turn))
  let reduction=0
  for(const slot of line){
    if(!slot.activeSkill) continue
    for(const [kind,target,value,calc] of combatProfile(slot).activeEffects){
      if(kind===4&&calc===2) hpPercent=Math.min(100,Math.max(0,hpPercent+value))
      if(kind===1&&[3,4].includes(target)&&calc===3) reduction+=value
    }
  }
  return {hpPercent,reduction:immune?0:Math.min(reduction,100),blocked:immune&&reduction>0}
}

function formActivation(slot){
  if(!slot.form) return null
  return [localProfiles[slot.id],...(localProfiles[slot.id].card.transformation_ids||[]).map(id=>localForms[id])]
    .find(p=>p?.activeEffects.some(([kind,,id])=>[79,103].includes(kind)&&id===slot.form))
}

function activeBonuses(slot,line){
  const card=combatProfile(slot).card
  const side=card.element>=20?'EXTREME':'SUPER'
  const field=activeField()
  const result=fieldBonus(field?.dokkan_field_id,side,card.category_names)
  const sources=[]
  if(result.ATK||result.DEF) sources.push({name:field.dokkan_field_name,stats:{ATK:result.ATK,DEF:result.DEF}})
  if(slot.formBonus){
    const from=formActivation(slot)
    if(from){
      const stats={ATK:0,DEF:0}
      for(const [kind,target,value,calc] of from.activeEffects){
        if(target===1&&[1,2].includes(kind)) applyBonus(stats,kind,calc===3?-value:value)
      }
      result.ATK+=stats.ATK
      result.DEF+=stats.DEF
      sources.push({name:from.card.active_skill_name,stats})
    }
  }
  result.guard=false
  result.dodge=0
  for(const owner of new Set([...line,...teamSlots])){
    if(!owner.activeSkill) continue
    const profile=combatProfile(owner)
    if(!profile||(!line.includes(owner)&&!(profile.card.active_skill_turn>1))) continue
    const stats={ATK:0,DEF:0}
    for(const [kind,target,value,calc,filters] of profile.activeEffects){
      if(![1,2,12,13,16].includes(target)) continue
      if(target===1&&owner!==slot||target===16&&owner===slot) continue
      if(target===12&&side!=='SUPER'||target===13&&side!=='EXTREME') continue
      if(!filters.every(([type,id])=>type===1?card.category_ids?.includes(id):type===2&&!card.category_ids?.includes(id))) continue
      const amount=calc===3?-value:value
      if(kind===1||kind===2) stats[kind===1?'ATK':'DEF']+=amount
      if(kind===78) result.guard=true
      if(kind===91) result.dodge+=amount
      if(kind===129) result.cancelLock=true
    }
    result.ATK+=stats.ATK
    result.DEF+=stats.DEF
    if(stats.ATK||stats.DEF) sources.push({name:profile.card.active_skill_name,stats})
  }
  return {...result,sources}
}

function passiveMode(slot){
  const profile=combatProfile(slot)
  if(!slot.eza) return profile.combat
  if(slot.form&&!profile.card.eza_passive_skill_description&&!profile.awakened.effects.length&&!profile.awakened.supports.length) return profile.combat
  return !slot.seza && profile.intermediate || profile.awakened
}

function sphereCount(mask,data){
  if(mask===63) return data.orbs
  if(!data.orbs) return 0
  if(mask===32) return data.rainbow
  if(!data.color) return null
  return ((mask&32)?data.rainbow:0)+((mask&data.color)?data.orbs-data.rainbow:0)
}

function actorContext(data,slot,index){
  const interval=index===2?3:2
  const age=1+Math.floor((data.turn-1)/interval)*interval
  const move=passiveMode(slot).moves.at(-1)||combatProfile(slot).combat.moves.at(-1)
  const orbs=slot.orbs??data.orbs??0
  return {...data,age,interval,orbs,color:slot.color||0,rainbow:Math.min(slot.rainbow||0,orbs),
    hasSuper:!!move,maxKiRate:move?.ki>=18?800:move?400:0}
}

function bonusStats(){
  return {ATK:0,DEF:0,dr:0,dodge:0,guard:false}
}

function applyBonus(stats,kind,x,y){
  if(kind===1||kind===3) stats.ATK+=x
  if(kind===2||kind===3) stats.DEF+=kind===2?x:y
  if(kind===13) stats.dr+=100-x
  if(kind===78) stats.guard=true
  if(kind===91) stats.dodge+=x
}

function auraBonuses(line,data,card){
  const sources=[]
  let missing=0
  for(const [index,slot] of line.entries()){
    const ctx=actorContext(data,slot,index)
    for(const [kind,time,x,y,,,test,duration,once,calc,categories,target] of passiveMode(slot).supports){
      if(target===12&&card.element>=20||target===13&&card.element<20) continue
      if(categories.length&&!categories.some(id=>card.category_ids?.includes(id))) continue
      if(kind===82&&!(x&(1<<(card.element%10)))) continue
      if(once&&ctx.age>duration) continue
      const enabled=quickCondition(test,index,ctx,time)
      if(enabled===null){missing++;continue}
      if(!enabled) continue
      const stats=bonusStats()
      if(kind===82) applyBonus(stats,3,y,y)
      else applyBonus(stats,kind,x,y)
      sources.push({name:combatProfile(slot).card.name,stats,flat:calc===0&&kind<=3})
    }
  }
  return {sources,missing}
}

// Counts describe the instant immediately before the incoming hit.
function bossAtkRules(boss){
  const rules=[]
  for(const skill of boss?.skills||[]){
    const s=typeof localSkills!=='undefined'&&localSkills[skill.id]||skill
    if(![23,25].includes(s.efficacy_type)||![1,4].includes(s.target_type??1)) continue
    const text=(s.description||'').replace(/\s+/g,' ')
    if(!/\bATK\b/.test(text)) continue
    const step=s.eff_value1*(s.calc_option===3?-1:1)
    const flat=s.calc_option===0
    const add=(key,amount)=>rules.push({key,amount,flat,id:s.id})
    if(s.probability!==100){
      if(/chance of ATK .*within the turn/i.test(text)) add('chance:'+s.id,n=>n?step:0)
      continue
    }
    const stack=n=>Math.sign(step)*Math.min(Math.abs(step)*n,Math.abs(s.eff_value2)||Infinity)
    const start=Number(text.match(/starting from the (\d+)/i)?.[1])
    const duration=Number(text.match(/for (\d+) turns? from/i)?.[1])
    const on=Number(text.match(/on the (\d+)\w+ turn/i)?.[1])
    if(/each turn passed/i.test(text)){
      add('turn',turn=>stack(Math.max(0,turn-(start||2)+1)))
    }else if(start||duration||on){
      add('turn',turn=>{
        if(duration) return turn<=duration?step:0
        if(on&&/only/i.test(text)) return turn===on?step:0
        return turn>=(start||on)?step:0
      })
    }else if(/received|receiving|performed|performing/i.test(text)){
      const performed=/perform/i.test(text)
      const type=text.match(/\b(AGL|STR|TEQ|INT|PHY) Type/i)?.[1]
      const special=text.match(/(Ki Blast|Unarmed|Physical) Super Attack/i)?.[1]
      const kind=type||special||(/Super Attack/i.test(text)?'super':'attack')
      const scope=s.turn===1||/within the turn/i.test(text)?'turn':'phase'
      const key=[performed?'done':'taken',kind,scope].join(':')
      const threshold=Number(text.match(/receiving (\d+) attacks/i)?.[1]||1)
      if(s.efficacy_type===25) add(key,stack)
      else if(/before receiving/i.test(text)) add(key,n=>n<threshold?step:0)
      else add(key,n=>n>=threshold?step:0)
    }
  }
  return rules
}

function bossAtkBonus(rules,turn,counts={}){
  let pct=0,flat=0
  for(const rule of rules){
    const value=rule.amount(rule.key==='turn'?turn:counts[rule.key]||0)
    if(rule.flat) flat+=value
    else pct+=value
  }
  return {pct,flat}
}

function bossAtkValue(atk,{pct,flat}){
  return Math.max(0,Math.floor(atk*(100+pct)/100+flat))
}

function bossAttackGrowth(boss){
  const rules=bossAtkRules(boss).filter(r=>r.key.startsWith('done:attack:'))
  return rules.length?count=>rules.reduce((sum,r)=>sum+r.amount(count),0):null
}

// Schedule enemy actions in four windows: before the first ally and after each ally.
// A forced super moves to the requested window. Other actions retain their order.
function schedule(pattern,actions,target,attackGrowth=null,prior=0){
  const windows=[[],[],[],[]]
  let area=0
  actions.forEach((kind,j)=>{
    if(![1,2,3].includes(kind)) return
    const window=kind===2?(target===0?0:target+1):Math.floor(4*j/actions.length)
    const primary=kind===2?target:Math.max(0,window-1)
    if(kind===3){
      const [main,other]=pattern.areas[area++]
      for(let i=0;i<3;i++) windows[window].push([i,kind,i===primary?main:other])
    }else windows[window].push([primary,kind,100])
  })
  // Count actions in execution order, including dodges. An area hits three allies once.
  if(attackGrowth){
    let remaining=0,boost
    for(const window of windows) for(const hit of window){
      if(!remaining){
        boost=attackGrowth(prior++)
        remaining=hit[1]===3?3:1
      }
      hit[2]=hit[2]*(100+boost)/100
      remaining--
    }
  }
  return windows
}

function fight(line,windows,normal,special,hp,seed,policy='sample',trace=null){
  const random=randomStream(seed)
  const states=line.map(unit=>({attacked:false,extras:0,attacks:0,received:0,evaded:0,
    procs:policy==='sample'?(unit.procs||[]).filter(p=>random()*100<p.chance):[]}))
  let total=0
  for(let window=0;window<4;window++){
    if(window){
      const i=window-1,u=line[i],state=states[i]
      const combo=u.combo(random,policy)
      Object.assign(state,combo,{attacked:true})
      if(trace) trace.push({i,kind:0,def:u.defense(state),extras:state.extras,hp:Math.max(0,hp-total)})
    }
    for(const [i,kind,rate] of windows[window]){
      const u=line[i],state=states[i]
      const def=u.defense(state,true)
      const avoided=policy==='sample'&&random()*100<u.evasion(state)
      const damage=avoided?0:u.receive(Math.floor((kind===2?special:normal)*rate/100),state,def)
      if(avoided) state.evaded++
      else {
        state.received++
        if(u.guarded?.(state)) state.guarded=true
      }
      total+=damage
      if(trace) trace.push({i,kind,def,damage,hp:Math.max(0,hp-total)})
      if(total>=hp) return total
    }
  }
  return total
}

// Keep the original attack windows when omitting an enemy super.
function withoutSupers(patterns){
  return patterns.map(p=>{
    const paths=p.paths||[Array(p.normal).fill(1).concat(Array(p.super).fill(2))]
    return {...p,super:0,paths:paths.map(path=>path.map(kind=>kind===2?0:kind))}
  })
}

function evaluatePatterns(line,normal,special,patterns,target,hp,attackGrowth=null,prior=0){
  let worst,mean=0,alive=0,withSuper=0,saved=0,n=0
  for(const pattern of patterns){
    const paths=pattern.paths||[Array(pattern.normal).fill(1).concat(Array(pattern.super).fill(2))]
    const schedules=new Map()
    for(let trial=0;trial<pattern.samples;trial++){
      const path=paths[trial%paths.length],key=path.join(',')
      if(!schedules.has(key)){
        const windows=schedule(pattern,path,target,attackGrowth,prior)
        schedules.set(key,windows)
        const taken=fight(line,windows,normal,special,hp,1,'guaranteed')
        if(!worst||taken>worst.taken){
          const best=fight(line,windows,normal,special,hp,1,'possible')
          worst={pattern,taken,best,windows}
        }
      }
      const damage=fight(line,schedules.get(key),normal,special,hp,7919*(++n)+31)
      mean+=Math.min(hp,damage)
      if(damage<hp) alive++
      if(pattern.super){
        withSuper++
        if(damage<hp) saved++
      }
    }
  }
  const trace=[]
  fight(line,worst.windows,normal,special,hp,1,'guaranteed',trace)
  return {...worst,trace,alive,trials:n,mean:Math.round(mean/n),probability:alive/n,withSuper,conditional:withSuper?saved/withSuper:null}
}
