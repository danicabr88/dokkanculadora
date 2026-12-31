// The same random streams are reused for all three super targets.
function randomStream(seed){
  return ()=>((seed=seed*16807%2147483647)/2147483647)
}

function passiveMode(slot){
  const profile=localProfiles[slot.id]
  if(!slot.eza) return profile.combat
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
  const move=passiveMode(slot).moves.at(-1)||localProfiles[slot.id].combat.moves.at(-1)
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
      sources.push({name:localProfiles[slot.id].card.name,stats,flat:calc===0&&kind<=3})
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
