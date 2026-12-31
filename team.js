// Slots 0 and 1 are the two leaders. Each position is occupied exactly once.
const emptyTeam=()=>[0,2,1,3,4,5,6].map(pos=>({id:0,pos,potential:55,eza:false}))
let teamSlots=emptyTeam(), teamRun=null, choosing=0
const statKeys=['HP','ATK','DEF']
const normalized=s=>s.toLowerCase().replace(/[’‘]/g,"'").replace(/\s+/g,' ').trim()
function hasEza(p){
  return !!(p.stats.def_max_eza || p.card.eza_passive_skill_description || p.intermediate)
}
function leaderText(slot){
  const p=localProfiles[slot.id]
  if(slot.eza&&!slot.seza&&p?.intermediateLeader) return p.intermediateLeader
  const card=localProfiles[slot.id]?.card
  return (slot.eza&&card?.eza_leader_skill)||card?.leader_skill||''
}

function leaderBonus(text,card){
  const categories=(card.category_names||[]).map(normalized)
  const type=types[card.element%10]
  const side=card.element>=20?'Extreme':'Super'
  const result={HP:0,ATK:0,DEF:0,ki:0,matches:[],review:false,partial:false}
  if(!text) return result
  function match(rule){
    const labels=Array.from(rule.matchAll(/"([^"]+)"/g),m=>m[1])
    if(labels.length){
      const found=labels.filter(name=>categories.includes(normalized(name)))
      if(!card.category_names?.length) result.review=true
      const alternative=rule.split(/Category(?: or |, )/i)[1]
      if(!found.length&&alternative&&/Type|Class/.test(alternative)) return match(alternative)
      return found.join(', ')
    }
    const elements=rule.match(/\b(?:AGL|STR|INT|TEQ|PHY)\b/g)||[]
    const group=rule.match(/\b(Super|Extreme)\b/i)?.[1]
    if(group&&group.toLowerCase()!==side.toLowerCase()) return ''
    if(elements.length&&!elements.includes(type)) return ''
    if(group||elements.length||/all types/i.test(rule)) return [group,elements.length?type:''].filter(Boolean).join(' ')||'All'
    result.review=true
    return ''
  }
  function values(rule){
    const clean=rule.replace(/"[^"]+"/g,'')
    const v={HP:0,ATK:0,DEF:0,ki:+(clean.match(/Ki\s*\+(\d+)/i)?.[1]||0)}
    for(const [,stats,pct] of clean.matchAll(/((?:HP|ATK|DEF)(?:[\s,&]+(?:and\s+)?(?:HP|ATK|DEF))*)\s*\+(\d+)%/g)){
      for(const k of statKeys) if(stats.includes(k)) v[k]=+pct
    }
    if(!Object.values(v).some(Boolean)) result.review=true
    return v
  }
  for(let clause of text.replace(/\s+/g,' ').split(/;\s*(?:or\s+)?/i)){
    const excluded=clause.match(/\(("[^"]+".*?)Category characters excluded\)$/i)
    if(excluded){
      if(match(excluded[1])) continue
      clause=clause.slice(0,excluded.index)
    }
    const five=clause.match(/ when team includes all five (Super |Extreme )?Types/i)
    if(five){
      const elements=new Set(teamSlots.map(s=>localProfiles[s.id]?.card.element)
        .filter(e=>e!=null&&(!five[1]||(e>=20?'Extreme ':'Super ')===five[1])).map(e=>e%10))
      clause=clause.slice(0,five.index)
      if(elements.size!==5){
        if(!clause.includes('plus an additional')) continue
        clause=clause.split('plus an additional')[0]
      }else clause+=' for all Types'
    }
    const stripped=clause.replace(/"[^"]+"/g,'')
    if(/\b(?:when|if|per|every|at least|except|excluding|including|consists|only when|requires|obtained|or more)\b/i.test(stripped)){
      result.review=true
      continue
    }
    const [main,...extras]=clause.split(/,?\s*plus an additional\s+/i)
    if(/additional|also belong/i.test(main)||/Category.*Category/i.test(main.replace(/"[^"]+"/g,''))){
      result.review=true
      continue
    }
    const reason=match(main)
    if(!reason) continue
    result.matches.push(reason)
    const v=values(main)
    let extraApplied=false
    for(const extra of extras){
      const extraReason=match(extra)
      if(!extraReason) continue
      result.matches.push('+ '+extraReason)
      extraApplied=true
      const add=values(extra)
      for(const key in add) v[key]+=add[key]
    }
    for(const k in v) result[k]=Math.max(result[k],v[k])
    if(extraApplied) result.partial=false
    else if(extras.length&&!result.matches.some(x=>x.startsWith('+ '))) result.partial=true
  }
  if(result.matches.length&&/plus an additional.*when team includes all five/is.test(text)&&
      !result.matches.some(x=>x.startsWith('+ '))) result.partial=true
  return result
}

function member(slot){
  const profile=localProfiles[slot.id]
  if(!profile) return null
  const {card,stats}=profile
  const bonuses=teamSlots.slice(0,2).map(l=>leaderBonus(leaderText(l),card))
  const base={}, final={}
  const mode=slot.eza&&stats.def_max_eza?'eza':'max'
  for(const k of statKeys){
    const name=k.toLowerCase()
    base[k]=stats[name+'_table_'+mode]?.[slot.potential]??stats[name+'_max'+(mode==='eza'?'_eza':'')]
    final[k]=Math.floor(base[k]*(100+bonuses[0][k]+bonuses[1][k])/100)
  }
  return {card,base,final,bonuses}
}

function setupTeam(){
  for(let i=1;i<=3;i++){
    const label=document.createElement('label')
    label.className='teamPower'
    label.hidden=true
    label.innerHTML=tr('ATK final del súper (0 usa normal)','Final Super ATK (0 uses normal)')+
      '<input type="number" min="0" max="1000000000000" id="teamPower'+i+'" value="0">'
    $('#clear'+i).before(label)
    const caption=label.querySelector('span')
    labels.push([caption,caption.textContent])
  }
  try{
    const slots=JSON.parse(localStorage.getItem('dokal-team'))
    if(validSquad(slots)) teamSlots=slots
  }catch{}
  choosing=teamSlots.findIndex(slot=>!slot.id)
  applyLanguage()
  $('#squad').onkeydown=e=>{if(e.key==='Enter') e.preventDefault()}
  drawTeam()
}
function slotName(i){
  return [t('Líder','Leader'),t('Líder amigo','Friend leader')][i]||t('Aliado ','Ally ')+(i-1)
}
function positionName(n){
  if(n===6) return t('Reserva','Reserve')
  return t('Rotación ','Rotation ')+[1,1,2,2,1,2][n]+' · Slot '+[1,2,1,2,3,3][n]
}
function saveTeam(){
  try{localStorage.setItem('dokal-team',JSON.stringify(teamSlots))}catch{}
  drawTeam()
  if(teamSlots.every(s=>s.id)) fields.life.value=teamSlots.reduce((sum,s)=>sum+member(s).final.HP,0)
  render()
}
function finishSelection(){
  choosing=teamSlots.findIndex(slot=>!slot.id)
  saveTeam()
  if(choosing<0){
    if(comparing()) $('#compareTeam').click()
    else $('#startTeam').focus()
  }
  else $('#teamSearch').focus()
}
function button(label,fn){
  const el=document.createElement('button')
  el.type='button'
  el.textContent=label
  el.onclick=fn
  return el
}
function teamPresets(box,count){
  const key='dokal-squads'
  const panel=document.createElement('details')
  const title=document.createElement('summary')
  title.textContent=t('Mis equipos','My teams')
  panel.append(title)
  const input=document.createElement('input')
  input.type='text'
  input.maxLength=50
  input.placeholder=t('Nombre para guardar el equipo','Name this team')
  const message=document.createElement('p')
  const list=document.createElement('div')
  let teams=[]
  try{
    const saved=JSON.parse(localStorage.getItem(key)||'[]')
    teams=saved.filter(v=>typeof v.name==='string'&&validSquad(v.slots)&&v.slots.every(s=>s.id))
  }catch{}
  function update(next){
    try{
      localStorage.setItem(key,JSON.stringify(next))
      teams=next
      message.textContent=''
      refresh()
    }catch{message.textContent=t('No se pudo guardar en el navegador.','Could not save in this browser.')}
  }
  function refresh(){
    list.replaceChildren()
    teams.forEach((v,i)=>{
      const row=document.createElement('div')
      row.className='pair'
      const remove=button(t('Quitar','Remove'),()=>{
        remove.textContent=t('Confirmar borrado','Confirm deletion')
        remove.onclick=()=>update(teams.filter((_,j)=>j!==i))
      })
      row.append(button(v.name,()=>{
        teamSlots=structuredClone(v.slots)
        choosing=-1
        saveTeam()
        $('#compareTeam')?.click()
      }),remove)
      list.append(row)
    })
  }
  const save=button(t('Guardar equipo','Save team'),()=>{
    const name=input.value.trim()
    if(!name||teams.some(v=>v.name===name)){
      message.textContent=t('Escribe un nombre nuevo.','Enter a new name.')
      input.focus()
      return
    }
    const slots=teamSlots.map(({actions,supers,priorHits,orbs,rainbow,color,...permanent})=>permanent)
    update([...teams,{name,slots}])
    input.value=''
  })
  save.disabled=count!==7
  panel.append(input,save,message,list)
  refresh()
  box.append(panel)
}

function validSquad(slots){
  return Array.isArray(slots)&&slots.length===7&&slots.every(s=>s&&Number.isInteger(s.id)&&
    (!s.id||localProfiles[s.id])&&[55,69,79,90,100].includes(s.potential)&&
    Number.isInteger(s.pos)&&typeof s.eza==='boolean')&&slots.map(s=>s.pos).sort().join()==='0,1,2,3,4,5,6'
}

function drawTeam(){
  $('#compareMode').disabled=!!teamRun
  const box=$('#builder')
  const members=teamSlots.map(member)
  const hp=members.reduce((sum,m)=>sum+(m?.final.HP||0),0)
  const count=members.filter(Boolean).length
  box.innerHTML='<div class="squadTotal"><strong>'+fmt(hp)+' HP</strong> · '+count+'/7</div>'+
    '<p>'+t('Elige siete cartas. Cambiar de slot intercambia a los dos personajes.','Pick seven cards. Changing a slot swaps the two characters.')+'</p>'
  if(!teamRun&&comparing()){
    teamPresets(box,count)
    const bulk=document.createElement('div')
    bulk.className='pair'
    for(const n of [55,100]) bulk.append(button(t('Todo el equipo al ','All cards at ')+n+'%',()=>{
      for(const slot of teamSlots) slot.potential=n
      saveTeam()
    }))
    box.append(bulk)
  }
  if(count===7&&!teamRun&&comparing()){
    const compare=button(t('Elegir jefe y comparar','Choose boss and compare'),()=>{
    $('#squad').open=false
    fields.eventId.scrollIntoView({block:'center'})
    })
    compare.id='compareTeam'
    box.append(compare)
  }
  const start=button(teamRun?t('Reiniciar combate','Restart battle'):t('Combate manual','Manual battle'),()=>startTeam(members,hp))
  start.id='startTeam'
  start.disabled=count!==7
  box.append(start)
  if(teamRun) box.append(button(t('Salir del combate para editar','End battle to edit'),()=>{stopTeam();render()}))
  if(members.some(m=>m?.bonuses.some(b=>b.review))){
    const warn=document.createElement('p')
    warn.className='amber'
    warn.textContent=t('Revisa las habilidades marcadas. Las condiciones no reconocidas se omiten de la estimación.','Review flagged skills. Unrecognized conditions are omitted from this estimate.')
    box.append(warn)
  }
  teamSlots.forEach((s,i)=>{
    const m=members[i]
    const row=document.createElement('div')
    row.className='slot squadRow'
    const select=button('',()=>{choosing=i;drawTeam();$('#teamSearch').focus()})
    select.disabled=!!teamRun
    select.className='choose'
    const art=cardArtwork(m?.card.resource_id||s.id)
    if(art){
      const img=new Image()
      img.src=art
      img.alt=''
      select.append(img)
    }
    const label=document.createElement('span')
    label.textContent=slotName(i)+' · '+(m?m.card.name+' #'+s.id:t('Elegir personaje','Select character'))
    select.append(label)
    row.append(select)
    if(choosing===i&&!teamRun){
      const input=document.createElement('input')
      input.id='teamSearch'
      input.type='search'
      input.placeholder=t('Nombre en inglés o ID','English name or ID')
      const matches=document.createElement('div')
      matches.className='teamMatches'
      const typeFilter=document.createElement('select')
      typeFilter.setAttribute('aria-label',t('Filtrar por tipo','Filter by type'))
      typeFilter.add(new Option(t('Todos los tipos','All types'),''))
      for(const name of types) typeFilter.add(new Option(name,name))
      const filter=document.createElement('select')
      filter.setAttribute('aria-label',t('Rareza o EZA','Rarity or EZA'))
      filter.add(new Option(t('Todas las cartas','All cards'),''))
      for(const name of ['LR','UR','EZA']) filter.add(new Option(name,name))
      typeFilter.oninput=filter.oninput=()=>input.oninput()
      input.oninput=()=>{
        matches.replaceChildren()
        const term=normalized(input.value)
        if(!term&&!typeFilter.value&&!filter.value) return
        const options=localCards.filter(c=>{
          const profile=localProfiles[c.id]
          if(!profile||typeFilter.value&&types[c.element%10]!==typeFilter.value) return false
          if(filter.value==='EZA'&&!hasEza(profile)) return false
          if(filter.value==='LR'&&c.rarity!==5||filter.value==='UR'&&c.rarity!==4) return false
          return String(c.id)===term||normalized([c.name,localName(c.name),c.subname,...(profile.card.category_names||[])].join(' ')).includes(term)
        })
        if(!options.length) matches.textContent=t('Sin resultados','No matches')
        const more=()=>{
          for(const c of options.splice(0,25)){
            const entry=button(types[c.element%10]+' · '+c.name+' · '+c.subname+' #'+c.id,()=>{
              for(const key of ['form','formBonus','field','activeSkill','formTurn','actions','supers','orbs','rainbow','color','priorHits','aa','evade']) delete s[key]
              s.id=c.id
              s.eza=false; s.seza=false
              finishSelection()
            })
            const src=cardArtwork(c.resource_id||c.id)
            if(src){
              const img=new Image()
              img.src=src
              img.alt=''
              entry.prepend(img)
            }
            matches.append(entry)
          }
          if(options.length){
            const next=button(t('Más','More'),()=>{next.remove();more()})
            matches.append(next)
          }
        }
        more()
      }
      const filters=document.createElement('div')
      filters.className='pair'
      filters.append(typeFilter,filter)
      input.placeholder=t('Nombre, categoría o ID','Name, category or ID')
      row.append(input,filters,matches)
      if(i===1&&teamSlots[0].id) row.append(button(t('Mismo líder','Same leader'),()=>{
        for(const key of ['form','formBonus','field','activeSkill','formTurn','actions','supers','orbs','rainbow','color','priorHits','aa','evade']) delete s[key]
        s.id=teamSlots[0].id
        s.eza=teamSlots[0].eza; s.seza=!!teamSlots[0].seza
        s.potential=teamSlots[0].potential
        finishSelection()
      }))
    }
    if(m){
      const controls=document.createElement('div')
      controls.className='pair'
      const dropdown=(values,current,title,change)=>{
        const el=document.createElement('select')
        el.setAttribute('aria-label',title)
        el.disabled=!!teamRun
        for(const [v,name] of values) el.add(new Option(name,v,false,current===v))
        el.onchange=()=>{change(+el.value);saveTeam()}
        controls.append(el)
      }
      dropdown(teamSlots.map((_,j)=>[j,positionName(j)]),s.pos,t('Rotación','Rotation'),n=>{
        teamSlots.find(slot=>slot.pos===n).pos=s.pos
        s.pos=n
      })
      dropdown([55,69,79,90,100].map(n=>[n,n+'%']),s.potential,t('Potencial','Potential'),n=>s.potential=n)
      row.append(controls)
      if(localProfiles[s.id].intermediate){
        dropdown([[0,t('Sin EZA','Base')],[1,'EZA'],[2,'Super EZA']],s.eza?s.seza?2:1:0,
          t('Despertar','Awakening'),n=>{s.eza=n>0;s.seza=n===2})
      }else if(hasEza(localProfiles[s.id])){
        const eza=document.createElement('label')
        const check=document.createElement('input')
        check.type='checkbox'
        check.checked=s.eza
        check.disabled=!!teamRun
        check.onchange=()=>{s.eza=check.checked;saveTeam()}
        eza.append(check,' EZA')
        row.append(eza)
      }
      const totals=document.createElement('p')
      totals.textContent=statKeys.map(k=>k+' '+fmt(m.final[k])).join(' · ')
      row.append(totals)
      m.bonuses.forEach((b,j)=>{
        const line=document.createElement('p')
        line.className=b.review||b.partial?'amber':b.matches.length?'green':'muted'
        const status=b.review?t('Revisar','Review'):b.partial?t('Sin extra','Base only'):
          b.matches.some(x=>x.startsWith('+ '))?t('Con extra','With bonus'):''
        line.textContent=slotName(j)+' · '+(status?status+' · ':'')+
          (b.matches.length?b.matches.join(' ')+' · Ki +'+b.ki+' · '+statKeys.map(k=>k+' +'+b[k]+'%').join(' '):t('Sin bonificación','No bonus'))
        row.append(line)
      })
      const detail=document.createElement('details')
      const summary=document.createElement('summary')
      summary.textContent=t('Categorías y habilidad','Categories and skill')
      detail.append(summary,(m.card.category_names||[]).join(' · '),document.createElement('hr'),leaderText(s))
      row.append(detail)
      if(!teamRun) row.append(button(t('Quitar','Remove'),()=>{s.id=0;choosing=i;saveTeam()}))
    }
    if(!m&&choosing!==i&&!teamRun) row.hidden=true
    box.append(row)
  })
}

function turnOrder(){
  const n=teamRun.turn-1
  const pair=2*(n%2)
  return [pair,pair+1,4+n%3].map(pos=>teamSlots.findIndex(slot=>slot.pos===pos))
}
function startTeam(members,hp){
  fields.life.max=hp
  teamRun={turn:1,max:hp,log:[],players:members.map(({card,base,final,bonuses},i)=>({
    alias:card.name,cardId:String(card.id),group:card.element>=20?'EXTREME':'SUPER',player:types[card.element%10],
    potential:String(teamSlots[i].potential),eza:teamSlots[i].eza,seza:!!teamSlots[i].seza,def:String(base.DEF),allyAtk:String(final.ATK),
    leader:String(bonuses[0].DEF),friend:String(bonuses[1].DEF),guard:false,
    dr:'0',off:'0',res:'0',passive:'0',support:'0',stack:'0',stacks:'0',dodge:'0'
  }))}
  fill({life:hp,hpLeft:0,phaseTurn:1,superPower:0,superRate:100,allyNormals:1,allySupers:0,
    n1:1,n2:1,n3:1,s1:0,s2:0,s3:0,normals:1,supers:0})
  $('#squad').open=false
  $('#slot1').closest('details').open=true
  drawTeam()
  loadRotation()
  $('#battle').scrollIntoView({block:'start'})
}
function stopTeam(){
  teamRun=null
  fields.life.max=1e9
  $('#battle').hidden=true
  for(const label of document.querySelectorAll('.teamPower')){
    label.hidden=true
    label.querySelector('input').value=0
  }
  drawTeam()
}
function loadRotation(){
  rotation=turnOrder().map(i=>({...teamRun.players[i]}))
  for(let i=1;i<=3;i++){
    const input=$('#teamPower'+i)
    input.parentElement.hidden=false
    input.value=0
  }
  fill(rotation[0])
  restoreCard()
  render()
}
function showBattle(taken){
  const box=$('#battle')
  box.hidden=!teamRun
  if(!teamRun) return
  const run=teamRun
  const hp=+fields.life.value
  box.innerHTML='<strong>'+t('Turno ','Turn ')+run.turn+' · '+positionName((run.turn-1)%2*2).split(' · ')[0]+'</strong>'+
    '<p>'+fmt(hp)+' / '+fmt(run.max)+' HP</p>'
  const lineup=document.createElement('div')
  lineup.className='lineup'
  rotation.forEach((p,i)=>{
    const edit=button((i+1)+' · '+p.alias,()=>{
      $('#edit'+(i+1)).click()
      $('#cards').scrollIntoView({block:'start'})
    })
    const src=cardArtwork(p.cardId)
    if(src){
      const img=new Image()
      img.alt=''
      img.src=src
      edit.prepend(img)
    }
    lineup.append(edit)
  })
  box.append(lineup)
  box.append(button(t('Salir del combate manual','End manual battle'),()=>{stopTeam();render()}))
  const hint=document.createElement('p')
  hint.textContent=t('Elige rival y reparte sus golpes en «Comparar y montar rotación». Usa Editar y Asignar para guardar cambios por personaje.','Choose a boss and set hits under “Compare and build rotation”. Edit and assign to keep individual changes.')
  box.append(hint)
  if(run.log.length){
    const history=document.createElement('details')
    const title=document.createElement('summary')
    title.textContent=t('Turnos anteriores','Previous turns')
    history.append(title)
    for(const entry of run.log){
      const line=document.createElement('p')
      line.textContent=entry
      history.append(line)
    }
    box.append(history)
  }
  if(taken===undefined||$('#results').hidden) return
  const left=Math.max(0,hp-taken)
  const boss=catalog[fields.eventId.value]?.enemies?.[fields.boss.value]
  const enemyHp=+fields.hpLeft.value||boss?.hp
  const dealt=run.dealt
  const remaining=enemyHp&&dealt!=null?Math.max(boss?.specialOnly&&!run.hasSuper?1:0,enemyHp-(left?dealt:0)):null
  const result=document.createElement('div')
  result.className='turn'
  const heading=document.createElement('strong')
  heading.textContent=t('Turno ','Turn ')+run.turn+' · '+fmt(taken)+t(' de daño recibido',' damage taken')
  result.append(heading)
  const text=document.createElement('p')
  text.textContent=t('Equipo','Team')+' · '+fmt(hp)+' → '+fmt(left)+' HP'+
    (remaining==null?'':' | '+t('Jefe','Boss')+' · '+fmt(enemyHp)+' → '+fmt(remaining)+' HP')
  result.append(text)
  const note=document.createElement('p')
  note.textContent=t('Primero se reciben los golpes. Si sobrevives, cada aliado hace un normal o el súper indicado en su posición. Ajusta el ATK para incluir pasivas.','Incoming hits resolve first. If you survive, each ally uses one normal or the Super entered for their slot. Adjust ATK for passives.')
  result.append(note)
  const next=button(!left?t('Derrota · Reiniciar','KO · Restart'):remaining===0?t('Completar fase','Clear phase'):t('Resolver y avanzar','Resolve and advance'),()=>{
    if(!left){startTeam(teamSlots.map(member),run.max);return}
    const order=turnOrder()
    order.forEach((i,j)=>run.players[i]={...rotation[j]})
    run.log.unshift(t('Turno ','Turn ')+run.turn+' · '+(boss?.name||'Manual')+' · '+rotation.map(p=>p.alias).join(', ')+' · '+text.textContent)
    run.turn++
    fields.life.value=left
    if(remaining!==null) fields.hpLeft.value=remaining
    fields.phaseTurn.value=Math.min(999,+fields.phaseTurn.value+1)
    if(remaining===0){
      const event=catalog[fields.eventId.value]
      const current=event.enemies.filter(b=>b.path===boss.path&&b.stage===boss.stage&&b.phase===boss.phase)
      const following=event.enemies.filter(b=>b.path===boss.path&&b.stage===boss.stage&&b.phase===boss.phase+1)
      const index=current.length===1&&following.length===1?event.enemies.indexOf(following[0]):-1
      if(index<0){
        run.finished=true
      }else{
        fields.boss.value=String(index)
        fields.phaseTurn.value=1
        fields.hpLeft.value=0
        fields.overrideBoss.checked=fields.fieldActive.checked=false
        fields.boost.value=0
      }
    }
    if(!run.finished) loadRotation()
    else render()
    $('#battle').scrollIntoView({block:'start'})
  })
  next.id='nextTurn'
  if(run.finished){
    result.replaceChildren()
    const done=document.createElement('strong')
    done.textContent=t('Rival derrotado','Opponent defeated')
    result.append(done,button(t('Reiniciar equipo','Restart team'),()=>startTeam(teamSlots.map(member),run.max)))
  }else result.append(next)
  $('#summary').append(result)
}

// An unresolved condition never grants a guaranteed bonus.
function quickCondition(test,slot,data,time){
  if(!test) return true
  if(!Array.isArray(test)) return null
  const [type,a,b,c]=test
  if(type==='&'||type==='|'){
    const values=test.slice(1).map(x=>quickCondition(x,slot,data,time))
    const match=type==='|'
    return values.includes(match)?match:values.includes(null)?null:!match
  }
  if(type===1) return data.hpPercent>=a
  if(type===2) return data.hpPercent<=a
  if(type===3&&[3,4,6].includes(time)) return a<=data.maxKiRate
  if(type===5) return data.turn>a
  if(type===55&&a>0) return data.age>a
  if(type===67&&a===0) return data.line.every(s=>combatProfile(s).card.category_ids?.includes(b))
  if(type===67&&a===2&&[32,64].includes(b)) return data.line.every(s=>(combatProfile(s).card.element>=20)===(b===64))
  if(type===15) return data.enemies>=a
  if(type===16) return data.enemies<a
  if(type===51) return data.age<=a
  if(type===42){
    const count=sphereCount(a,data)
    return count===null?null:count>=b
  }
  if(type===44&&a>=1&&a<=5) return (data.actionTotals?.[a]||0)>=b
  if(type===40&&time===5) return data.hasSuper
  if(type===46&&[32,64].includes(b)){
    if(a===1&&c===1&&data.enemies===1) return data.side===(b===64?'EXTREME':'SUPER')
    if(a===0||a===2) return (a===0?teamSlots:data.line).filter(s=>(combatProfile(s).card.element>=20)===(b===64)).length>=c
  }
  if(type===19) return slot===a
  if(type===34&&(a===0||a===2)) return (a===0?teamSlots:data.line).filter(s=>combatProfile(s).card.category_ids?.includes(b)).length>=c
  return null
}

// Sample complete paths with a stable seed so rearranging allies compares the same attacks.
let lastPatterns
function enemyPatterns(boss,turn,hp){
  if(!boss?.hits||!localAI[boss.ai]) return []
  const cacheKey=[boss.ai,boss.hits,turn,hp].join('/')
  if(lastPatterns?.key===cacheKey) return lastPatterns.rows
  let seed=1234567
  const patterns=new Map()
  for(let trial=0;trial<512;trial++){
    let key=boss.ai
    const used=[],last=[]
    let pattern
    for(let round=1;round<=turn;round++){
      const count=[]
      pattern={normal:0,super:0,areas:[],actions:[],paths:[],samples:0}
      for(let j=0;j<boss.hits;j++){
        const step=(round-1)*boss.hits+j
        const options=localAI[key]?.filter(([kind,,limit,low,high,weight,,,gap,max])=>
          low<=hp&&hp<=high&&weight>0&&(count[kind]||0)<limit&&
          (used[kind]||0)<max&&(last[kind]==null||step-last[kind]>gap))
        if(!options?.length){
          // A cooldown can exhaust the weighted choices. Fill only with ordinary attacks.
          if(!localAI[key]?.some(r=>r[0]===1&&r[3]<=hp&&hp<=r[4])) return []
          pattern.fallback=true
          pattern.normal++
          pattern.actions.push(1)
          continue
        }
        seed=seed*16807%2147483647
        let roll=seed/2147483647*options.reduce((n,r)=>n+r[5],0)
        const [kind,next,,,,,primary,secondary]=options.find(r=>(roll-=r[5])<0)||options.at(-1)
        last[kind]=step
        count[kind]=(count[kind]||0)+1
        used[kind]=(used[kind]||0)+1
        pattern.actions.push(kind)
        if(kind===1) pattern.normal++
        if(kind===2) pattern.super++
        if(kind===3) pattern.areas.push([primary,secondary])
        if(next) key=next
      }
    }
    const id=JSON.stringify([pattern.normal,pattern.super,pattern.areas,!!pattern.fallback])
    const actions=pattern.actions
    if(!patterns.has(id)) patterns.set(id,pattern)
    else if(patterns.get(id).actions?.join()!==pattern.actions.join()) patterns.get(id).actions=null
    patterns.get(id).paths.push(actions)
    patterns.get(id).samples++
  }
  const rows=[...patterns.values()]
  lastPatterns={key:cacheKey,rows}
  return rows
}

// Independent opening turns. Slot 2 gets the union of both adjacent link sets.
function turnRecord(slot,turn,predicted=0,normal=0){
  const values=slot.actions?.[turn]||{}
  const read=(key,fallback=0)=>Number.isSafeInteger(values[key])&&values[key]>=0?values[key]:fallback
  const count=read('supers',predicted)
  const normals=read('normal',normal)
  const hitSuper=read('hitSuper'),dodgeSuper=read('dodgeSuper')
  const received=read('hit',turn===0?slot.priorHits||0:0)+hitSuper
  const evaded=read('dodge')+dodgeSuper
  return {turn,count,normals,predicted,normal,attacks:normals+count,received,evaded,hitSuper,dodgeSuper,
    guards:Math.min(received,read('guards'))}
}

function quickMember(slot,line,i,data){
  const {final}=member(slot)
  const p=combatProfile(slot)
  const {card}=p
  const manual=activeBonuses(slot,line)
  const mode=passiveMode(slot)
  const moves=mode.moves.length?mode.moves:p.combat.moves
  const first=moves.at(-1), extra=moves[0]
  data=actorContext({...data,line},slot,i)
  const {interval}=data
  const history=[]
  let stackDef=0,stackAtk=0
  const current=turnRecord(slot,data.turn)
  const inWindow=(h,duration)=>h.turn?data.turn-h.turn<duration:duration===999
  if(!data.historyOnly){
    // Include explicit records even if the character moved between slots.
    for(let turn=data.turn-1;turn>=0;turn--){
      const scheduled=turn>0&&(data.turn-turn)%interval===0
      if(turn&&!scheduled&&!slot.actions?.[turn]&&slot.supers?.[turn]==null) continue
      const previous=slot.form&&turn<slot.formTurn?{...slot,form:0,activeSkill:false}:slot
      const priorMode=passiveMode(previous)
      const priorMoves=priorMode.moves.length?priorMode.moves:combatProfile(previous).combat.moves
      const predicted=scheduled?quickMember(previous,line,i,{...data,turn,historyOnly:true}):{supers:0,normal:0}
      const record=turnRecord(slot,turn,slot.supers?.[turn]??predicted.supers,predicted.normal)
      history.push(record)
      for(const [move,n] of [[priorMoves.at(-1),Math.min(1,record.count)],[priorMoves[0],Math.max(0,record.count-1)]]){
        for(const [duration,a,d] of move?.boosts||[]){
          if(!inWindow(record,duration)) continue
          stackDef+=n*d
          stackAtk+=n*a
        }
      }
    }
  }
  const totals=[0,0,0,0,0,0]
  for(const h of [current,...history]){
    totals[1]+=h.count
    totals[2]+=h.attacks
    totals[3]+=h.received
    totals[4]+=h.guards
    totals[5]+=h.evaded
  }
  data.actionTotals=totals
  const item=itemEffect({...data,player:types[card.element%10]})
  const active=p.links.filter(([name])=>line.some((other,j)=>{
    const peer=combatProfile(other)
    return Math.abs(i-j)===1&&card.name!==peer.card.name&&peer.links.some(([n])=>n===name)
  }))
  const links={ATK:0,DEF:0},superLinks={ATK:0,DEF:0}
  let linkDodge=0
  let dr=item.dr||0
  for(const [,desc] of active){
    for(const part of desc.replace(/\s+/g,' ').split(';')){
      if(/when HP is 50% or less/i.test(part)&&data.hpPercent>50) continue
      if(/enemies/i.test(part)) continue
      const target=/when performing a Super Attack/i.test(part)?superLinks:links
      linkDodge+=Number(part.match(/chance of evading[^+]*\+(\d+)%/i)?.[1]||0)
      for(const [,keys,pct] of part.matchAll(/(ATK & DEF|ATK|DEF)(?: & chance of performing a critical hit)? \+(\d+)%/g)){
        for(const k in links) if(keys.includes(k)) target[k]+=+pct
      }
      dr+=Number(part.match(/reduces damage received by (\d+)%/i)?.[1]||0)
    }
  }
  const start=bonusStats(),attack=bonusStats(),flat=bonusStats(),lateFlat=bonusStats()
  start.dodge=linkDodge
  const aura=auraBonuses(line,data,card)
  for(const source of aura.sources){
    const dest=source.flat?flat:start
    for(const k of ['ATK','DEF','dr','dodge']) dest[k]+=source.stats[k]
  }
  const rolls=[],additional=[],growth=[],onHit=[],procs=[],onSuper=[]
  let receivingDef=0,lastingDef=0
  let guaranteed=0,possible=0,unknown=mode.skipped+aura.missing
  for(const [kind,time,x,y,z,chance,test,duration,once,calc] of mode.effects){
    const event=test?.[0]
    const threshold=event===44
    if(time===6&&event===40&&chance===100&&[1,2,3,13,78,91].includes(kind)){
      const triggers=[current,...history].filter(h=>h.hitSuper)
      const trigger=once?triggers.at(-1):triggers[0]
      const active=trigger&&(duration>1||once)&&inWindow(trigger,duration)
      if(active||!once||!trigger) onSuper.push({kind,x,y,active})
      continue
    }
    if(once&&data.age>duration&&!threshold&&![5,7].includes(time)) continue
    const afterSuper=time===5&&event===40
    const either=time===7&&event==='|'&&test.length===3&&test.slice(1).every(t=>[24,43].includes(t[0]))
    const onReceive=time===7&&event===24
    const onEvade=time===7&&event===43
    const onGuard=time===6&&event===30
    const enabled=onReceive||onEvade||either||onGuard?true:quickCondition(test,i,data,time)
    if(enabled===false) continue
    const accumulating=kind===98&&[1,5,7].includes(time)
    const resolved=threshold||[1,3,4,6,11,15].includes(time)||afterSuper||onReceive||onEvade||either||accumulating
    if(enabled===null||!resolved){unknown++;continue}
    if(accumulating){
      if(time===7&&!onReceive&&!onEvade&&!either){unknown++;continue}
      growth.push({time,x,y,z,duration,afterSuper,onEvade,either})
      continue
    }
    if(kind===81&&(onReceive||onEvade||either||onGuard)){
      const triggered=h=>onGuard?h.guards:either?h.evaded+h.received:onEvade?h.evaded:h.received
      if(!triggered(current)&&!history.some(h=>inWindow(h,duration)&&triggered(h))) continue
    }else if(onReceive||onEvade||either||onGuard){
      if(chance!==100){unknown++;continue}
      onHit.push({kind,x,y,onEvade,either,onGuard,duration,flat:calc===0&&kind<=3})
      continue
    }
    if(kind===81){
      if(afterSuper&&!first) continue
      for(const pct of y>0?[chance,y]:[chance]){
        rolls.push(pct+'% → '+z+'% SA')
        additional.push([pct,z])
        if(pct>0&&z>0) possible++
        if(pct===100&&z===100) guaranteed++
      }
      continue
    }
    const late=time===3||time===4||afterSuper
    if(chance!==100){
      procs.push({kind,x,y,chance,late,flat:calc===0&&kind<=3})
      continue
    }
    if(time===6&&kind===2&&calc===2){
      receivingDef+=x
      if(duration>0) lastingDef+=x
      continue
    }
    const stats=late?attack:start
    if(kind===61) applyBonus(stats,3,x*data.orbs,y*data.orbs)
    else if(kind===68){
      const count=sphereCount(x,data)
      if(count===null){unknown++;continue}
      applyBonus(stats,y===1?1:2,z*count,0)
    }else applyBonus(calc===0&&kind<=3?(late?lateFlat:flat):stats,kind,x,y)
  }
  const aa=Math.min(50,Math.max(0,+slot.aa||0))
  const evade=Math.min(100,Math.max(0,+slot.evade||0))
  if(aa) possible++
  function combo(random,policy){
    let extras=0,attacks=1
    for(const [chance,sa] of additional){
      const roll=p=>policy==='sample'?random()*100<p:policy==='possible'?p>0:p===100
      if(roll(chance)){attacks++;if(roll(sa)) extras++}
    }
    if(aa&&(policy==='possible'||(policy==='guaranteed'&&aa===50)||(policy==='sample'&&random()<1-(1-aa/50)**attacks))){
      attacks++
      if(policy==='possible'||(policy==='sample'&&random()<0.5)) extras++
    }
    return {extras,attacks}
  }
  if(data.historyOnly){
    const fixed=combo(null,'guaranteed')
    const supers=first?1+fixed.extras:0
    return {supers,normal:fixed.attacks-supers}
  }
  const main=Math.min(1,current.count)
  stackDef+=main*(first?.defense||0)+(current.count-main)*(extra?.defense||0)
  stackAtk+=main*(first?.atk||0)+(current.count-main)*(extra?.atk||0)
  const before={received:0,evaded:0,attacks:0,extras:0,attacked:false}
  const afterState=n=>({...before,attacked:true,attacks:1+n,extras:n})
  function changes(state){
    const bonus=bonusStats(),added=bonusStats(),initial=bonusStats()
    for(const p of state.procs||[]){
      if(p.late&&!state.attacked) continue
      applyBonus(p.flat?added:p.late?bonus:initial,p.kind,p.x,p.y)
    }
    for(const e of onSuper){
      if(e.active||state.incomingSuper) applyBonus(bonus,e.kind,e.x,e.y)
    }
    for(const e of onHit){
      const triggered=h=>e.onGuard?h.guards:e.either?h.evaded+h.received:e.onEvade?h.evaded:h.received
      if(triggered({...state,guards:state.guarded})||triggered(current)||history.some(h=>inWindow(h,e.duration)&&triggered(h))) applyBonus(e.flat?added:bonus,e.kind,e.x,e.y)
    }
    for(const e of growth){
      const past=history.filter(h=>inWindow(h,e.duration))
      let count
      if(e.time===1) count=past.filter(h=>h.turn&&(data.turn-h.turn)%interval===0).length+1
      if(e.time===5){
        const performed=h=>e.afterSuper?h.count:h.attacks
        count=performed(current)+past.reduce((n,h)=>n+performed(h),0)+
          (e.afterSuper?(state.attacked&&first?1:0)+state.extras:state.attacks)
      }
      if(e.time===7){
        const taken=h=>e.either?h.received+h.evaded:e.onEvade?h.evaded:h.received
        count=taken(current)+taken(state)+past.reduce((n,h)=>n+taken(h),0)
      }
      const amount=Math.min(e.y,count*e.x)
      bonus[['ATK','DEF','','dodge','dr'][e.z]]+=amount
    }
    bonus.guard||=initial.guard
    bonus.dr+=initial.dr
    bonus.dodge+=initial.dodge
    return {bonus,added,initial}
  }
  function base(k,state,receiving=false){
    const {bonus,added,initial:proc}=changes(state)
    const initial=Math.floor(final[k]*(100+start[k]+proc[k])/100)+flat[k]
    const onImpact=k==='DEF'?(receiving?receivingDef:(state.received||current.received)?lastingDef:0):0
    const phase=Math.floor(initial*(1+(onImpact+bonus[k]+(state.attacked?attack[k]:0))/100))+added[k]+(state.attacked?lateFlat[k]:0)
    const linked=Math.max(0,Math.floor(phase*(1+(links[k]+(state.attacked&&first?superLinks[k]:0))/100)*(1+(item[k.toLowerCase()]||0)/100)))
    return Math.floor(linked*(100+manual[k])/100)
  }
  function defense(state,receiving=false){
    const raises=stackDef+(state.attacked?(first?.defense||0)+state.extras*(extra?.defense||0):0)
    return Math.floor(base('DEF',state,receiving)*(100+raises)/100)
  }
  const def=defense(before),after=n=>defense(afterState(n)),atk=base('ATK',before)
  const power=first?Math.floor(base('ATK',afterState(0))*(p.kiMax||100)/100*(first.power+first.atk+stackAtk)/100):null
  const passive=(slot.eza&&!slot.seza&&p.intermediatePassive)||(slot.eza&&card.eza_passive_skill_description)||card.passive_skill_description||''
  function evasion(state){
    if(data.noDodge&&!manual.cancelLock) return 0
    const chance=Math.max(0,Math.min(100,manual.dodge+start.dodge+changes(state).bonus.dodge+(state.attacked?attack.dodge:0)))
    return Math.round((chance+(100-chance)*evade/100)*100)/100
  }
  function mitigation(state){
    const {bonus}=changes(state)
    return {guard:manual.guard||start.guard||bonus.guard||(state.attacked&&attack.guard),
      dr:Math.max(0,Math.min(100,dr+start.dr+bonus.dr+(state.attacked?attack.dr:0)))}
  }
  function receive(value,state,def){
    const hit=loss({type:data.type,side:data.side,player:types[card.element%10],group:card.element>=20?'EXTREME':'SUPER',
      ...mitigation(state),off:0,res:0,def},value)
    return hit===132?hit:Math.floor(hit*(100+manual.received)/100)
  }
  // Compare identical supers after one landed hit before attacking.
  const guarded=state=>mitigation(state).guard||beats[types[card.element%10]]===data.type
  const hit={...before,received:1}
  hit.guarded=guarded(hit)
  const afterHit=n=>defense({...afterState(n),received:1,guarded:hit.guarded})
  const firstHitDef=defense(before,true),postHitDef=defense(hit)
  const hitChangesDef=firstHitDef!==def||postHitDef!==def||afterHit(0)!==after(0)||afterHit(possible)!==after(possible)
  function normalHit(atk,afterSuper,incomingSuper=false){
    const state={...(afterSuper?afterState(0):before),incomingSuper}
    return receive(atk,state,defense(state,true))
  }
  return {normalHit,card,active,links,superLinks,atk,power,def,after,possible,guaranteed,rolls,passive,...mitigation(before),
    dodge:evasion(before),afterDodge:evasion(afterState(0)),unknown,stackDef,stackAtk,history,
    current,sources:[...aura.sources,...manual.sources],firstHitDef,postHitDef,afterHit,hitChangesDef,defense,evasion,receive,combo,procs,
    guarded,afterMitigation:mitigation(afterState(0))}
}

function attackRange(unit,additional=false){
  const min=unit.combo(null,'guaranteed').attacks-Number(additional)
  const max=unit.combo(null,'possible').attacks-Number(additional)
  if(additional) return min===max?String(min):min+'–'+max
  if(min===max) return min===1?t('1 ataque','1 attack'):min+t(' ataques',' attacks')
  return t(min+' a '+max+' ataques',min+'–'+max+' attacks')
}

const quickSettings={turn:1,hpPercent:100,enemyPercent:100,orbs:0}
let quickBossCounts={}
function showOpponent(box,boss,add){
  const card=add(box,'article','','opponent')
  const heading=add(card,'div','','opponentTitle')
  const art=cardArtwork(boss.resourceId)
  if(art){
    const img=add(heading,'img','')
    img.alt=''
    img.src=art
  }
  const title=add(heading,'div','')
  add(title,'p',t('Fase ','Phase ')+boss.phase+' · '+boss.side+' '+boss.type)
  add(title,'h2',localName(boss.name))
  const value=n=>Number.isFinite(n)?fmt(n):'—'
  add(card,'p','HP '+value(boss.hp)+' · DEF '+value(boss.defense)+
    (boss.hits?' · '+boss.hits+t(' acciones por turno',' actions per turn'):''))
  const attacks=add(card,'div','','opponentAttacks')
  function attack(label,atk){
    const row=add(attacks,'div','')
    add(row,'span',label)
    add(row,'strong',value(atk))
  }
  attack(t('Ataque normal','Normal attack'),boss.atk)
  for(const [name,atk] of boss.attacks) attack(t('Súper · ','Super · ')+localName(name),atk)
  if(!boss.attacks.length) attack(t('Súper sin datos','Super unavailable'),null)
  add(card,'p',t('ATK base por golpe, antes de objetos, tipo y defensa.','Base ATK per hit before items, typing and defense.'))
  const translations={
    'Stun Immunity':'Inmunidad al aturdimiento',
    'Disable Super Attack Sealing':'No se puede sellar su súper',
    'Disable ATK & DEF Reduction':'Inmune a bajadas de ATK y DEF',
    'Disable ATK Reduction':'Inmune a bajadas de ATK',
    'Disable DEF Reduction':'Inmune a bajadas de DEF',
    'Guaranteed Hit':'Anula la esquiva',
    'Invisible Attack':'Anula la esquiva'
  }
  function skillText(s){
    let text=t(translations[s.name]||'', '')
    if(s.efficacy_type===7&&Number.isFinite(s.eff_value1)){
      text=t('Reducción de daño ','Damage reduction ')+s.eff_value1+'%'
    }
    if(!text) text=[s.name,s.description].filter(Boolean).join(' · ').replace(/\s+/g,' ')
    if(s.probability>0&&s.probability<100) text+=' · '+s.probability+'%'
    if(s.causality_conditions||s.causality_rows?.length) text+=t(' (condicional)',' (conditional)')
    return text
  }
  add(card,'h4',t('Habilidades','Skills'))
  const list=add(card,'ul','')
  for(const skill of boss.skills||[]) add(list,'li',skillText(skill))
  if(boss.specialOnly) add(list,'li',t('Solo un súper puede rematar al jefe.','Only a super can finish this boss.'))
  if(!list.children.length||boss.skillIds?.length>boss.skills?.length)
    add(list,'li',t('Sin más habilidades registradas.','No further skills listed.'))
  if(boss.domainId){
    add(card,'h4',t('Campo de la fase','Phase domain')+' #'+boss.domainId)
    const effects=add(card,'ul','')
    for(const effect of boss.domain||[]) add(effects,'li',skillText(effect))
    add(card,'p',t('Activación sin confirmar. Los efectos del campo no se aplican al cálculo.','Activation unconfirmed. Domain effects are excluded from calculations.'),'amber')
  }else add(card,'p',t('Sin campo registrado en esta fase.','No domain listed for this phase.'))
}

function verificationPanel(box,add,data,boss,rows,hp){
  const panel=add(box,'details','','validation')
  add(panel,'summary',t('Comparar con el juego','Compare with the game'))
  add(panel,'p',t('Introduce la DEF observada antes de atacar. El porcentaje mide la diferencia de la estimación respecto al juego.','Enter DEF before attacking. The percentage compares the estimate to the game.'))
  const entries=[]
  rows.forEach(({unit,slot,r,i})=>{
    const row=add(panel,'div','','pair')
    const label=add(row,'label','R'+r+' · S'+(i+1)+' · '+unit.card.name)
    const input=add(label,'input','')
    input.type='number'
    input.min=1
    input.placeholder=t('DEF en el juego','In-game DEF')
    const output=add(row,'p',fmt(unit.def))
    const id=[data.eventId,data.boss,data.turn,data.hpPercent,slot.id,slot.potential,slot.eza,slot.seza,r,i,unit.def,...teamSlots.map(s=>s.id+'-'+s.pos)].join('/')
    input.value=observedDef.get(id)||''
    input.oninput=()=>{
      const actual=+input.value
      if(actual>0) observedDef.set(id,actual)
      else observedDef.delete(id)
      output.textContent=fmt(unit.def)+(actual>0?' · '+((unit.def-actual)*100/actual).toFixed(2)+'%':'')
    }
    input.oninput()
    entries.push({unit,slot,r,i,input})
  })
  const exportButton=button(t('Descargar registro de prueba','Download test record'),()=>{
    const record={boss:boss.name,path:boss.path,phase:boss.phase,turn:data.turn,hp,settings:{...quickSettings,bossCounts:quickBossCounts},
      item:data.item,itemDef:data.itemDef,team:teamSlots,rotations:entries.map(({unit,slot,r,i,input})=>({
        rotation:r,position:i+1,id:slot.id,name:unit.card.name,observedDEF:+input.value||null,
        DEF:unit.def,firstHitDef:unit.firstHitDef,postHitDef:unit.postHitDef,afterSuperWithHit:unit.afterHit(0),withExtrasAndHit:unit.afterHit(unit.possible),afterSuper:unit.after(0),withExtras:unit.after(unit.possible),ATK:unit.atk,superATK:unit.power,
        guard:unit.guard,dr:unit.dr,dodge:unit.dodge,links:unit.active.map(a=>a[0]),support:unit.sources,
        history:unit.history,unresolved:unit.unknown}))}
    const link=document.createElement('a')
    link.href=URL.createObjectURL(new Blob([JSON.stringify(record,null,2)],{type:'application/json'}))
    link.download='dokal-turno-'+data.turn+'.json'
    link.click()
    setTimeout(()=>URL.revokeObjectURL(link.href),1000)
  })
  panel.append(exportButton)
}
const observedDef=new Map()

function actionControls(detail,add,slot,unit,r,i,turn){
  const panel=add(detail,'div','','actionHistory')
  const label=add(panel,'label',t('Historial de ataques','Attack history'))
  const select=add(label,'select','')
  const id='history-'+r+'-'+i
  select.id=id
  for(let n=turn;n>=0;n--){
    const title=n===0?t('Antes de esta fase','Before this phase'):t('Turno ','Turn ')+n+
      (n===turn?t(' · Ya realizados',' · So far'):slot.actions?.[n]?t(' · Manual',' · Manual'):'')
    select.add(new Option(title,n))
  }
  const grid=add(panel,'div','','actionGrid')
  function show(){
    const n=+select.value
    const h=n===turn?unit.current:unit.history.find(x=>x.turn===n)||turnRecord(slot,n)
    grid.replaceChildren()
    add(grid,'span','')
    add(grid,'span',t('Normales','Normals'))
    add(grid,'span',t('Súper','Supers'))
    function input(key,title,value){
      const el=add(grid,'input','')
      el.type='number'
      el.min=0
      el.step=1
      el.inputMode='numeric'
      el.id=id+'-'+key
      el.setAttribute('aria-label',title)
      el.value=value
      el.oninput=e=>e.stopPropagation()
      el.onchange=e=>{
        e.stopPropagation()
        if(!el.value||!el.checkValidity()||!Number.isSafeInteger(el.valueAsNumber)){el.value=value;return}
        slot.actions??={}
        slot.actions[n]??={}
        slot.actions[n][key]=el.valueAsNumber
        refresh(el.id)
      }
    }
    function row(name,key,normal,special){
      add(grid,'span',name)
      input(key,name+t(' normales',' normals'),normal)
      input(key==='normal'?'supers':key+'Super',name+t(' súper',' supers'),special)
    }
    row(t('Realizados','Performed'),'normal',h.normals,h.count)
    row(t('Recibidos','Taken'),'hit',h.received-h.hitSuper,h.hitSuper)
    row(t('Esquivados','Dodged'),'dodge',h.evaded-h.dodgeSuper,h.dodgeSuper)
    if(passiveMode(slot).effects.some(e=>e[6]?.[0]===44&&e[6][1]===4)){
      add(grid,'span',t('Con guardia','Guarded'))
      input('guards',t('Recibidos con guardia','Guarded hits'),h.guards)
    }
    const note=n===0?t('Solo se conservan los aumentos de toda la batalla.','Only battle-long boosts carry over.'):
      n===turn?t('Cuenta solo lo ocurrido antes del próximo golpe. No incluyas las esquivas en recibidos.','Count only actions before the next hit. Exclude dodges from hits taken.'):
      t('Sin editar se estiman los ataques garantizados. Introduce 0 si no atacó.','Defaults to guaranteed attacks. Enter 0 if the character did not attack.')
    add(grid,'small',note,'historyNote')
    const reset=add(grid,'button',t('Restablecer este turno','Reset this turn'),'historyReset')
    reset.type='button'
    reset.onclick=()=>{
      delete slot.actions?.[n]
      delete slot.supers?.[n]
      if(n===0) delete slot.priorHits
      refresh(id)
    }
  }
  function refresh(focus){
    const value=select.value
    saveTeam()
    const next=document.getElementById(id)
    next.closest('details').open=true
    next.value=value
    next.onchange()
    document.getElementById(focus)?.focus({preventScroll:true})
  }
  select.oninput=e=>e.stopPropagation()
  select.onchange=show
  show()
}

function formControls(detail,add,slot,rotation,index,turn){
  const base=localProfiles[slot.id].card
  const profile=combatProfile(slot)
  const card=profile.card
  const id='manual-'+rotation+'-'+index+'-'
  function bind(input,key,change){
    input.id=id+key
    input.oninput=e=>e.stopPropagation()
    input.onchange=e=>{
      e.stopPropagation()
      change()
      saveTeam()
      const next=document.getElementById(input.id)
      if(next){
        next.closest('details').open=true
        next.focus({preventScroll:true})
      }
    }
  }
  function toggle(key,label,change){
    const row=add(detail,'label','','skillToggle')
    const input=add(row,'input','')
    input.type='checkbox'
    input.checked=!!slot[key]
    row.append(label)
    bind(input,key,()=>{
      if(input.checked) slot[key]=true
      else delete slot[key]
      change?.(input.checked)
    })
  }
  const info=text=>{if(text) add(detail,'p',text,'skillInfo')}
  const forms=(base.transformation_ids||[]).map(key=>localForms[key]?.card).filter(Boolean)
  if(forms.length){
    const select=add(add(detail,'label',t('Forma del personaje','Character form')),'select','')
    select.add(new Option(t('Base · ','Base · ')+localName(base.name),0,false,card===base))
    forms.forEach((f,n)=>select.add(new Option((n+1)+'. '+localName(f.name)+' · '+types[f.element%10]+' #'+f.id,f.id,false,f===card)))
    bind(select,'form',()=>{
      delete slot.activeSkill
      delete slot.formBonus
      if(+select.value){
        slot.form=+select.value
        slot.formTurn=turn
        if(formActivation(slot)?.activeEffects.some(([k,target])=>target===1&&[1,2].includes(k))) slot.formBonus=true
      }else{
        delete slot.form
        delete slot.formTurn
      }
    })
    const origin=formActivation(slot)
    if(origin?.activeEffects.some(([k,target])=>target===1&&[1,2].includes(k))){
      toggle('formBonus',t('Bono de transformación · ','Transformation boost · ')+origin.card.active_skill_name)
      info(origin.card.active_skill_effect)
    }
    if(card!==base&&turn>1){
      const since=add(add(detail,'label',t('Turno del cambio','Form change turn')),'select','')
      for(let n=1;n<=turn;n++) since.add(new Option(n,n,false,n===Math.min(turn,slot.formTurn||1)))
      bind(since,'since',()=>slot.formTurn=+since.value)
    }
    if(base.standby_skill_name) info(t('Espera · ','Standby · ')+base.standby_skill_name+' · '+base.standby_skill_effect)
  }
  if(base.dokkan_field_id){
    toggle('field',t('Campo activo · ','Active domain · ')+base.dokkan_field_name,enabled=>{
      if(enabled) for(const other of teamSlots) if(other!==slot) delete other.field
    })
    info(base.dokkan_field_description)
  }
  if(card.active_skill_name||card.active_skill_effect){
    const name=card.active_skill_name||t('Habilidad activa','Active skill')
    const changesForm=profile.activeEffects.some(([kind])=>kind===103||kind===79)
    if(changesForm&&forms.length) info(name+t(' · Selecciona la forma arriba.',' · Select the form above.'))
    else if(!base.dokkan_field_id||profile.activeEffects.length){
      toggle('activeSkill',t('Activa · ','Active · ')+name)
    }
    info(card.active_skill_effect)
    if(card.active_skill_condition) info(t('Requisito · ','Condition · ')+card.active_skill_condition)
    if(slot.activeSkill){
      const labels={1:'ATK',2:'DEF',4:'HP',78:t('guardia','guard'),91:t('esquiva','dodge'),129:t('anulación del bloqueo de esquiva','dodge lock immunity')}
      const applied=[...new Set(profile.activeEffects.filter(([k,target])=>labels[k]&&[1,2,12,13,16,20].includes(target)).map(([k])=>labels[k]))]
      if(profile.activeEffects.some(([k,target])=>k===1&&[3,4].includes(target))) applied.push(t('reducción de ATK si el jefe lo permite','enemy ATK reduction unless immune'))
      info(applied.length?t('Se calculan solo estos efectos según el objetivo · ','Only these effects are calculated per target · ')+applied.join(', '):t('Activación registrada sin cambios numéricos en la tabla.','Activation recorded without numerical changes to the table.'))
    }
  }
  for(const [n,name] of (card.finish_skill_names||[]).entries()){
    info(t('Remate (informativo) · ','Finisher (reference only) · ')+name+' · '+(card.finish_skill_effects?.[n]||''))
  }
}

function drawQuick(data,boss,moves){
  const box=$('#quick')
  box.replaceChildren()
  box.hidden=!!teamRun||!boss
  if(box.hidden) return
  function add(parent,tag,value,cls=''){
    const node=document.createElement(tag)
    node.textContent=value
    node.className=cls
    parent.append(node)
    return node
  }
  showOpponent(box,boss,add)
  if(teamSlots.some(s=>!s.id)) return
  const skills=(boss?.skillIds||[]).map(id=>localSkills[id]).filter(s=>s?.efficacy_type===9)
  const noDodge=data.cancel||skills.some(s=>!s.causality_conditions&&s.probability===100)
  const enemies=catalog[data.eventId]?.enemies?.filter(b=>b.path===boss?.path&&b.stage===boss?.stage&&b.phase===boss?.phase).length||1
  data={...data,...quickSettings,noDodge,enemies}
  const maxHP=teamSlots.reduce((sum,s)=>sum+member(s).final.HP,0)
  const hp=Math.ceil(maxHP*data.hpPercent/100)
  add(box,'h2',t('Vida disponible','Available health')+' · '+fmt(hp)+' HP')
  const options=add(box,'div','','pair')
  function choose(parent,key,label,count){
    const select=add(add(parent,'label',label),'select','')
    select.id='quick-'+key
    for(let n=key==='orbs'?0:1;n<=count;n++) select.add(new Option(n+(key.endsWith('Percent')?'%':''),n,false,n===data[key]))
    select.oninput=e=>{
      e.stopPropagation()
      quickSettings[key]=+select.value
      render()
      $('#quick-'+key).focus({preventScroll:true})
    }
  }
  choose(options,'turn',t('Turno de la fase','Phase turn'),30)
  choose(options,'hpPercent',t('Vida inicial','Starting HP'),100)
  choose(options,'orbs',t('Esferas por carta','Orbs per card'),23)
  if(noDodge) add(box,'p',t('Esquiva anulada salvo inmunidad','Dodge disabled unless immune'),'amber')
  else if(skills.length) add(box,'p',t('Anulación condicional de esquiva sin aplicar','Conditional dodge cancellation excluded'),'amber')
  if(boss?.complexAI) choose(box,'enemyPercent',t('Vida del jefe','Boss HP'),100)
  const rules=bossAtkRules(boss)
  const counters={}
  const phaseKey=[data.eventId,boss.path,boss.phase,boss.resourceId,boss.name].join('/')
  if(quickBossCounts.phaseKey!==phaseKey||data.turn<quickBossCounts.turn) quickBossCounts={phaseKey}
  if(quickBossCounts.turn!==data.turn){
    for(const key of Object.keys(quickBossCounts)){
      if(key.endsWith(':turn')||key.startsWith('chance:')) delete quickBossCounts[key]
    }
    quickBossCounts.turn=data.turn
  }
  for(const {key} of rules){
    if(key==='turn'||key in counters) continue
    const [direction,kind,scope]=key.split(':')
    if(direction==='chance'){
      const input=add(add(options,'label',t('Aumento de ATK aleatorio activo','Random ATK boost active')),'input','')
      input.type='checkbox'
      input.checked=!!quickBossCounts[key]
      counters[key]=Number(input.checked)
      input.oninput=e=>{
        e.stopPropagation()
        quickBossCounts[key]=Number(input.checked)
        render()
      }
      continue
    }
    const action={
      attack:t('Ataques','Attacks'),super:t('Súper','Supers'),
      'Ki Blast':t('Súper de ráfaga de Ki','Ki Blast supers'),
      Physical:t('Súper físicos','Physical supers'),Unarmed:t('Súper sin armas','Unarmed supers')
    }[kind]||t('Ataques ','Attacks ')+kind
    const label=action+(direction==='done'?t(' del jefe',' by boss'):t(' al jefe',' on boss'))+
      (scope==='turn'?t(' este turno',' this turn'):t(' en esta fase',' this phase'))
    const input=add(add(options,'label',label),'input','')
    input.type='number'
    input.min=0
    input.step=1
    input.value=counters[key]=quickBossCounts[key]||0
    input.oninput=e=>e.stopPropagation()
    input.onchange=e=>{
      e.stopPropagation()
      quickBossCounts[key]=Math.max(0,Math.floor(input.valueAsNumber||0))
      render()
    }
  }
  const bonus=bossAtkBonus(rules,data.turn,counters)
  const field=activeField()
  if(field){
    const opponent=(localProfiles[boss.resourceId]||localForms[boss.resourceId])?.card
    const effect=fieldBonus(field.dokkan_field_id,data.side,opponent?.category_names)
    bonus.pct+=effect.ATK
    add(box,'p',t('Campo activo · ','Active domain · ')+field.dokkan_field_name,'green')
    if(!opponent&&/Category/.test(field.dokkan_field_description))
      add(box,'p',t('Categorías del jefe desconocidas. Se omiten sus bonos por categoría.','Boss categories unknown. Its category bonuses are excluded.'),'amber')
  }
  if(rules.length){
    const summary=t('ATK del jefe ','Boss ATK ')+(bonus.pct>=0?'+':'')+bonus.pct+'%'+(bonus.flat?' +'+fmt(bonus.flat):'')
    add(box,'p',summary+(rules.some(r=>/^(done|taken):/.test(r.key))?t(' · Cuenta solo los ataques anteriores al golpe que quieres comprobar.',' · Count only attacks before the hit being checked.'):' '),'amber')
  }
  const normal=bossAtkValue(data.atk,bonus)
  const baseSuper=Math.max(0,...moves.map(m=>m[1]))
  const special=baseSuper?bossAtkValue(baseSuper,bonus):0
  let patterns=enemyPatterns(boss,data.turn,data.enemyPercent)
  const sequence=patterns[0]?.actions
  const missing=!patterns.length
  if(missing&&boss?.hits){
    const count=Math.min(boss.hits,boss.superCap??(special?1:0))
    patterns=[{normal:boss.hits-count,super:count,areas:[],samples:512}]
  }
  const supers=patterns.some(p=>p.super)
  const ready=Number.isFinite(normal)&&patterns.length&&(!supers||special>0)
  function counts(p){
    return p.normal+t(' normales · ',' normals · ')+p.super+t(' súper · ',' supers · ')+p.areas.length+t(' de área',' area')
  }
  if(ready){
    add(box,'p',boss.name+' · '+(patterns.length===1?counts(patterns[0]):t('512 simulaciones ponderadas','512 weighted trials')))
    if(sequence&&patterns.length===1&&!patterns[0].fallback) add(box,'p',t('Secuencia de IA · ','AI sequence · ')+sequence.map(k=>[t('Pausa','Skip'),'Normal',t('Súper','Super'),t('Área','Area'),t('Cura','Heal'),t('Cuenta atrás','Countdown')][k]).join(' → '))
    if(missing||patterns.some(p=>p.fallback)) add(box,'p',t('IA incompleta. Reparto aproximado.','Incomplete AI. Approximate attack distribution.'),'amber')
    if(patterns.length>1){
      const dist=add(box,'details','')
      add(dist,'summary',t('Repartos observados','Observed patterns'))
      for(const p of patterns) add(dist,'p',counts(p)+' · '+p.samples+'/512')
    }
    if(patterns.some(p=>p.areas.length)) add(box,'p',t('Cada ataque de área golpea a los tres. El objetivo principal depende del momento del golpe.','Each area attack hits all three. The main target depends on attack timing.'))
  }else add(box,'p',t('Faltan datos de golpes o ATK. Elige otro jefe para comparar.','Missing hit count or ATK. Pick another boss to compare.'),'amber')
  if(ready){
    const legend=add(box,'p','')
    add(legend,'span',t('Rojo indica KO de un golpe. ','Red means a one-hit KO. '),'red koLegend')
    legend.append(t('Antes → después de atacar. Se parte del historial indicado, sin esquiva ni crítico enemigo. 9–132 indica daño mínimo.','Before → after attacking. Uses recorded history without dodge or enemy critical hits. 9–132 means minimum damage.'))
    if(supers) legend.append(t(' En los slots 2 y 3 el daño de súper es posterior al ataque.',' In slots 2 and 3, super damage is shown after attacking.'))
  }
  const damageLabel=n=>n===132?'9–132':fmt(n)
  const comparisons=[]
  for(const [r,positions] of [[1,[0,1,4]],[2,[2,3,5]]]){
    const slots=positions.map(pos=>teamSlots.find(s=>s.pos===pos))
    const effects=rotationEffects(slots,boss,data.turn,data.hpPercent)
    const rotationHP=Math.ceil(maxHP*effects.hpPercent/100)
    const line=slots.map((s,i)=>quickMember(s,slots,i,{...data,hpPercent:effects.hpPercent}))
    add(box,'h3',t('Rotación ','Rotation ')+r)
    if(rotationHP!==hp) add(box,'p',t('Vida tras las activas · ','HP after actives · ')+fmt(rotationHP)+' HP')
    if(effects.blocked) add(box,'p',t('El jefe es inmune a la reducción de ATK.','Boss is immune to ATK reduction.'),'amber')
    if(effects.reduction) add(box,'p',t('ATK del jefe −','Boss ATK −')+effects.reduction+'%')
    const grid=add(box,'div','','rotationGrid')
    function defenseRows(parent,u){
      const list=add(parent,'div','','defStages')
      const row=(label,value,accent='')=>{
        const cell=add(list,'div','',accent)
        add(cell,'small',label)
        add(cell,'b',fmt(value))
      }
      const logged=u.current.attacks||u.current.received||u.current.evaded
      row(logged?t('DEF actual','Current DEF'):t('DEF inicial','Starting DEF'),u.def,'defStart')
      if(u.hitChangesDef){
        if(u.firstHitDef!==u.def&&u.firstHitDef!==u.postHitDef)
          row(t('Al recibir','On impact'),u.firstHitDef,'defHit')
        row(logged?t('Tras otro golpe','After another hit'):t('Tras 1 golpe','After 1 hit'),u.postHitDef,'defHit')
      }
      const supers=(label,n)=>{
        add(list,'span',label,'defStageTitle')
        if(u.hitChangesDef){
          row(t('Sin golpe','No hit'),u.after(n))
          row(t('Con 1 golpe','With 1 hit'),u.afterHit(n),'defHit')
        }else add(list,'b',fmt(u.after(n)))
      }
      supers(u.current.count?t('Tras otro súper','After another super'):t('Tras súper','After super'),0)
      if(u.possible) supers(t('Con extras','With extras'),u.possible)
    }
    let picked
    line.forEach((unit,i)=>{
      comparisons.push({unit,slot:slots[i],r,i})
      const tile=add(grid,'div','','rotationTile')
      const selectSlot=button('',()=>{
        if(picked===undefined){picked=i;selectSlot.setAttribute('aria-pressed','true');return}
        const a=slots[picked],b=slots[i]
        ;[a.pos,b.pos]=[b.pos,a.pos]
        saveTeam()
      })
      selectSlot.setAttribute('aria-pressed','false')
      const src=cardArtwork(unit.card.resource_id||unit.card.id)
      if(src){
        const img=add(selectSlot,'img','')
        img.src=src
        img.alt=''
      }
      add(selectSlot,'span',(i+1)+' · '+localName(unit.card.name))
      tile.append(selectSlot)
      if(slots[i].activeSkill||slots[i].formBonus||slots[i].field) add(tile,'small',[(slots[i].activeSkill||slots[i].formBonus)?t('Activa','Active'):null,slots[i].field?t('Campo','Domain'):null].filter(Boolean).join(' · '),'green')
      add(tile,'small',unit.active.length+(unit.active.length===1?t(' enlace',' link'):t(' enlaces',' links')))
      defenseRows(tile,unit)
      const attacks=add(tile,'div','','defStageTitle attackRange')
      add(attacks,'small',t('Adicionales','Additional attacks'))
      add(attacks,'b',attackRange(unit,true))
      add(attacks,'small',attackRange(unit)+t(' en total',' total'))
      if(ready){
        const hits=add(tile,'div','','normalHits')
        function damageRow(label,atk,showBefore,incomingSuper=false){
          add(hits,'small',label)
          const row=add(hits,'strong','')
          const value=post=>{
            const n=unit.normalHit(Math.floor(atk*(100-effects.reduction)/100),post,incomingSuper)
            const lethal=(n===132?9:n)>=rotationHP
            const amount=add(row,'span',damageLabel(n),lethal?'red':'')
            if(lethal) amount.title=t('KO de un golpe','One-hit KO')
          }
          if(showBefore){
            value(false)
            row.append(' → ')
          }
          value(true)
        }
        damageRow(t('Daño normal','Normal damage'),normal,true)
        if(supers) damageRow(t('Daño de súper','Super damage'),special,i===0,true)
      }
      add(tile,'small','DR '+unit.dr+'%'+(unit.guard?' · 🛡':''))
      add(tile,'small',t('Esquiva ','Dodge ')+unit.dodge+'%')
    })
    if(line.some(u=>u.hitChangesDef)) add(box,'p',t('Con 1 golpe añade un golpe al historial antes del próximo súper. Las esquivas se cuentan aparte.','With 1 hit adds one hit before the next super. Dodges count separately.'))
    add(box,'p',t('Ataques estimados: normales y súper, incluidos los adicionales. La DEF con extras supone el máximo de súper. Enlaces al nivel 10. Pulsa dos retratos para intercambiarlos.','Estimated attacks include normals, supers and additional attacks. DEF with extras assumes the maximum number of supers. Level 10 links. Tap two portraits to swap.'))
    const change=add(box,'details','')
    add(change,'summary',t('Cambiar cartas o usar la reserva','Change cards or use reserve'))
    line.forEach((unit,i)=>{
      const select=add(change,'select','')
      select.setAttribute('aria-label',positionName(positions[i]))
      teamSlots.forEach((s,j)=>select.add(new Option((i+1)+' · '+combatProfile(s).card.name+' #'+s.id+' · '+slotName(j),j,false,s===slots[i])))
      select.oninput=e=>{
        e.stopPropagation()
        const other=teamSlots[+select.value]
        slots[i].pos=other.pos
        other.pos=positions[i]
        saveTeam()
      }
    })
    line.forEach((u,i)=>{
      const detail=add(box,'details','')
      add(detail,'summary',(i+1)+'. '+localName(u.card.name)+t(' · Calculador manual',' · Manual calculator'))
      formControls(detail,add,slots[i],r,i,data.turn)
      defenseRows(detail,u)
      add(detail,'p','ATK '+fmt(u.atk)+' → '+(u.power==null?'—':fmt(u.power)))
      add(detail,'p',t('Esquiva ','Dodge ')+u.dodge+'% → '+u.afterDodge+'%')
      if(u.stackDef||u.stackAtk) add(detail,'p',t('Bonos de súper acumulados','Accumulated super boosts')+' · ATK +'+u.stackAtk+'% · DEF +'+u.stackDef+'%')
      const slot=slots[i]
      actionControls(detail,add,slot,u,r,i,data.turn)
      const advanced=add(detail,'div','','pair')
      const option=(key,label,max,values)=>{
        const select=add(add(advanced,'label',label),'select','')
        select.id='cfg-'+r+'-'+i+'-'+key
        const choices=values||Array.from({length:max+1},(_,n)=>[n,n])
        for(const [value,name] of choices) select.add(new Option(name,value,false,value===(slot[key]??(key==='orbs'?-1:0))))
        select.onchange=()=>{
          if(+select.value<0) delete slot[key]
          else slot[key]=+select.value
          saveTeam()
          const updated=document.getElementById(select.id)
          updated.closest('details').open=true
          updated.focus({preventScroll:true})
        }
      }
      option('aa',t('Nivel adicional','Additional level'),50)
      option('evade',t('Nivel de esquiva','Dodge level'),50)
      option('orbs',t('Esferas de esta carta','Orbs for this card'),0,[[-1,'Auto'],...Array.from({length:24},(_,n)=>[n,n])])
      option('rainbow',t('De ellas, arcoíris','Of which rainbow'),23)
      option('color',t('Color del resto','Other orbs color'),0,[[0,'—'],...types.map((name,j)=>[1<<j,name])])
      add(detail,'p',t('Los niveles de potencial son opcionales. Usa los valores de la ficha del juego.','Potential levels are optional. Use the values from the game.'))
      for(const source of u.sources){
        const values=Object.entries(source.stats).filter(([,n])=>n).map(([k,n])=>k+' +'+n+(source.flat?'':'%'))
        add(detail,'p',t('Apoyo de ','Support from ')+source.name+' · '+values.join(' · '),'green')
      }
      for(const proc of u.procs){
        const label={2:'DEF',3:'ATK + DEF',13:t('Reducción','Reduction'),78:t('Guardia','Guard'),91:t('Esquiva','Dodge')}[proc.kind]
        add(detail,'p',t('Probabilidad de activar ','Chance to trigger ')+label+' · '+proc.chance+'%')
      }
      if(u.unknown) add(detail,'p',t('Efectos pendientes · ','Unresolved effects · ')+u.unknown,'amber')
      add(detail,'p',t('Reducción ','Reduction ')+u.dr+'% → '+u.afterMitigation.dr+'%'+(u.guard?t(' · Guardia',' · Guard'):u.afterMitigation.guard?t(' · Guardia tras atacar',' · Guard after attack'):''))
      add(detail,'p',t('Súper extra seguros ','Guaranteed extra supers ')+u.guaranteed+t(' · Posibles hasta ',' · Up to ')+u.possible)
      if(u.rolls.length) add(detail,'p',t('Ataque extra → prob. de súper','Additional attack → super chance')+' · '+u.rolls.join(' / '))
      add(detail,'p','ATK +'+u.links.ATK+'% · DEF +'+u.links.DEF+'%')
      if(u.superLinks.ATK) add(detail,'p',t('Enlaces al lanzar súper · ATK +','Super links · ATK +')+u.superLinks.ATK+'%')
      for(const [name,desc] of u.active) add(detail,'p',name+' · '+desc)
      add(detail,'p',u.passive.replace(/\{passiveImg:[^}]*\}/g,''))
    })
  }
  verificationPanel(box,add,data,boss,comparisons,hp)
  add(box,'p',t('Ki máximo y enlaces al nivel 10. Ajusta la forma y las habilidades en el calculador manual. Desmarca los efectos cuando terminen.','Max Ki and level 10 links. Adjust forms and skills in the manual calculator. Uncheck effects when they expire.'))
}
