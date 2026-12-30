const $ = selector=>document.querySelector(selector)
const tr = (es,en)=>'<span data-en="'+en+'">'+es+'</span>'
const num = (name,es,en,value=0,max=100,min=0)=>'<label>'+tr(es,en)+'<input type="number" required name="'+name+'" min="'+min+'" max="'+max+'" value="'+value+'"></label>'
const action = (id,es,en)=>'<button type="button" id="'+id+'">'+tr(es,en)+'</button>'
const check = (name,es,en)=>'<label><input type="checkbox" name="'+name+'">'+tr(es,en)+'</label>'
const pair = (...parts)=>'<div class="pair">'+parts.join('')+'</div>'
const panel = (es,en,body)=>'<details><summary>'+tr(es,en)+'</summary>'+body+'</details>'
const playerKeys = 'alias player group allyAtk def dr off res guard stack stacks dodge leader friend passive support potential eza seza cardId'.split(' ')
let rotation = [null,null,null]
let currentCard, cardRequest, installPrompt
const cardCache = new Map()

const supportItems = [
  ['0','Ninguno','None',{}],
  ['40','Whis · −40% daño','Whis · −40% damage',{dr:40}],
  ['35','Icarus · −35% daño','Icarus · −35% damage',{dr:35}],
  ['50','King Yemma · −50% daño','King Yemma · −50% damage',{dr:50}],
  ['bulma20','Bulma · ATK y DEF +20% · 3 turnos','Bulma · ATK & DEF +20% · 3 turns',{atk:20,def:20}],
  ['bulma25','Bulma · ATK +25% · 5 turnos','Bulma · ATK +25% · 5 turns',{atk:25}],
  ...['AGL','TEQ','INT','STR','PHY'].map(type=>['wt'+type,
    'Locutor '+type+' · ATK +30% · 1 turno','Announcer '+type+' · ATK +30% · 1 turn',{atk:30,type}]),
  ['shamo','Shamo · ATK y DEF rival −30% · 2 turnos','Shamo · Enemy ATK & DEF −30% · 2 turns',{enemy:30}],
  ['custom','Otro objeto de DEF','Other DEF item',{}]
]
function itemEffect(data){
  const effect=supportItems.find(([id])=>id===data.item)?.[3] || {}
  if(effect.type && effect.type!==data.player) return {}
  return data.item==='custom'?{def:+data.itemDef}:effect
}

function setupPlanner(){
  $('#team').innerHTML = pair(num('life','Vida del equipo','Team HP',700000,1e9,1),
    '<label>'+tr('Objeto activo','Active item')+'<select name="item">'+
      supportItems.map(([id,es,en])=>'<option value="'+id+'" data-en="'+en+'">'+es+'</option>').join('')+'</select></label>')+
    '<div id="itemDefBox" hidden>'+num('itemDef','DEF del objeto %','Item DEF %',0,999)+'</div>'+
    '<p id="itemNote" hidden></p>'
  $('#cards').innerHTML = num('allyAtk','ATK normal aliado antes del objeto','Normal ally ATK before item',0,99999999999)+'<label>'+tr('Nombre del personaje','Character name')+'<input type="text" name="alias" maxlength="80"></label>'+
    panel('Buscar personaje local','Search local cards',
      '<label>'+tr('Nombre en inglés o ID','English name or ID')+'<input type="search" id="search" placeholder="Goku / 1029001" maxlength="80"></label>'+
      action('find','Buscar','Search')+'<p role="status" id="feedback"></p><div id="matches"></div>')+
    '<input type="hidden" name="cardId"><div id="profile"></div>'+
    panel('Potencial, líderes y DEF','Potential, leaders and DEF',
      pair('<label>'+tr('Potencial oculto','Hidden potential')+'<select name="potential">'+[55,69,79,90,100].map(n=>'<option value="'+n+'">'+n+'%</option>').join('')+'</select></label>',check('eza','Usar EZA','Use EZA')+'<label hidden><input type="checkbox" name="seza" disabled>Super EZA</label>'))
  $('#cards details:last-child').insertAdjacentHTML('beforeend',
    pair(num('leader','Líder DEF %','Leader DEF %',0,1000),num('friend','Amigo DEF %','Friend DEF %',0,1000))+
    pair(num('passive','Pasiva DEF %','Passive DEF %',0,9999),num('support','Apoyo DEF %','Support DEF %',0,9999))+
    '<p>'+tr('Introduce los efectos activos. Se suman ambos líderes y, por separado, pasiva y apoyo. El potencial requiere una ficha.','Enter active effects. Both leaders add together, as do passive and support. Potential requires a card.')+'</p>'+
    pair(num('stack','DEF por súper %','DEF per super %',0,999),num('stacks','Súper acumulados','Supers stacked',0,999)))
  $('#manual').insertAdjacentHTML('beforeend',num('special','ATK especial (opcional, 0 para omitir)','Super ATK (0 to skip)',0,99999999999))
  $('.flags').insertAdjacentHTML('afterend',
    panel('Efectos del jefe y esquiva','Boss effects and dodge',
      pair(num('debuff','Pérdida de DEF %','DEF loss %'),num('growth','ATK extra %','Extra ATK %',0,1000))+
      pair(num('dodge','Esquiva %','Dodge %'),check('cancel','Anula esquiva','Disable dodge'))) +
    '<h2>'+tr('Simular turno','Simulate turn')+'</h2>'+
    pair(num('normals','Golpes normales','Normal hits',1,99),num('supers','Superataques','Super attacks',0,99))+
    '<label>'+tr('Especial del turno','Turn super attack')+'<select name="move"></select></label>'+
    panel('Comparar y montar rotación','Compare and build rotation',
      '<p>'+tr('Guarda tu personaje en una posición. Los golpes de cada posición se suman en orden.','Save your character in a slot. Hits in each slot are added in order.')+'</p>'+
      [1,2,3].map(i=>'<div class="slot"><strong id="slot'+i+'"></strong>'+pair(action('put'+i,'Asignar','Assign'),action('edit'+i,'Editar','Edit'))+
        pair(num('n'+i,'Normales','Normals',1,99),num('s'+i,'Especiales','Supers',0,99))+action('clear'+i,'Vaciar','Clear')+'</div>').join('')))
  setupOffense()
  $('#library').innerHTML=pair(action('save','☆ Favorito','☆ Favorite'),action('share','Compartir','Share'))+
    '<p id="notice" role="status"></p><input type="text" id="link" aria-label="URL" readonly hidden>'+
    panel('Favoritos','Favorites','<div id="favorites"></div>')+panel('Historial','History','<div id="history"></div>')+
    action('install','Instalar aplicación','Install app')
  for(const node of document.querySelectorAll('[data-en]')){
    if(!labels.some(([el])=>el===node)) labels.push([node,node.textContent])
  }
  applyLanguage()
  $('#find').onclick=searchCards
  $('#search').onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();searchCards()}}
  for(let i=1;i<=3;i++){
    $('#put'+i).onclick=()=>{
      if(!form.reportValidity()) return
      if(teamRun && +fields.cardId.value!==teamSlots[turnOrder()[i-1]].id){
        notice(t('Cambia el personaje en Equipo y rotaciones.','Change this character in Team and rotations.'))
        return
      }
      rotation[i-1]=pick(readForm(),playerKeys)
      fields['n'+i].value=fields.normals.value
      fields['s'+i].value=fields.supers.value
      render()
    }
    $('#clear'+i).onclick=()=>{if(!teamRun){rotation[i-1]=null;render()}}
    $('#edit'+i).onclick=()=>{
      fill(rotation[i-1])
      fields.normals.value=fields['n'+i].value
      fields.supers.value=fields['s'+i].value
      restoreCard()
      render()
    }
  }
  $('#save').onclick=()=>{if(form.reportValidity()) saveTurn('favorites')}
  $('#share').onclick=shareTurn
  $('#install').onclick=()=>{
    if(installPrompt) installPrompt.prompt()
    else notice(t('Abre la página con HTTPS o localhost y usa «Instalar» o «Añadir a inicio» en el menú del navegador.','Open over HTTPS or localhost and choose Install or Add to Home Screen in your browser.'))
  }
  window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();installPrompt=e})
  if('serviceWorker' in navigator && location.protocol!=='file:') navigator.serviceWorker.register('./sw.js').catch(()=>notice(t('Sin caché sin conexión','Offline cache unavailable')))
  showLibrary()
}

function translatePlanner(){
  $('#notice').textContent=$('#feedback').textContent=''
  showLibrary()
  showCard()
}
function plannerInput(el){
  if(el.id==='search') return true
  if(el===fields.namedItem('item') && el.value!=='custom' && !fields.itemDef.validity.valid) fields.itemDef.value='0'
  if(el.name==='seza'&&el.checked) fields.eza.checked=true
  if(el.name==='eza'&&!el.checked) fields.seza.checked=false
  if(['potential','eza','seza'].includes(el.name) && currentCard) useStats()
  return $('#results').hidden
}

function adjusted(data){
  const effect=itemEffect(data)
  const def=Math.floor(data.def*(100+(effect.def||0))/100*(1+(+data.leader + +data.friend)/100)*(1+(+data.passive + +data.support)/100)*(1+data.stack*data.stacks/100)*(1-data.debuff/100))
  return {...data,def,dr:Math.min(100,+data.dr + (effect.dr||0))}
}
function loss(data,atk){
  const hit=damage({...data,atk},data.player,data.group)
  return hit<=150 ? 132 : hit
}
function required(max,passes){
  if(!passes(max)) return '—'
  let lo=0
  while(lo<max){
    const mid=Math.floor((lo+max)/2)
    if(passes(mid)) max=mid
    else lo=mid+1
  }
  return lo
}
function total(d,normal,special,n,s){
  return loss(d,normal)*n+loss(d,special)*s
}
function meter(hp,hits){
  const left=Math.max(0,hp-hits)
  const tone=left===0?'red':left/hp<0.3?'amber':'green'
  return '<div class="meter '+tone+'"><strong>'+ (left?t('Sobrevives','Survive'):t('Derrota','KO'))+' · '+fmt(left)+' HP</strong><div><i style="width:'+100*left/hp+'%"></i></div></div>'
}
function escaped(value){
  const span=document.createElement('span')
  span.textContent=value
  return span.innerHTML
}
let wantedMove
function turnMoves(data,boss){
  const factor=(1+data.growth/100)*(100-(data.blockAtkDown?0:itemEffect(data).enemy||0))/100
  data.atk*=factor
  return boss?boss.attacks.map(([name,atk])=>[localName(name),atk*(1+data.boost/100)*factor]):
    (+data.special?[[t('Especial','Super'),data.special*factor]]:[])
}
function applyTurn(data,moves,valid){
  showBattle()
  const effect=itemEffect(data)
  $('#itemDefBox').hidden=data.item!=='custom'
  const note=$('#itemNote')
  note.textContent=effect.enemy&&data.blockAtkDown?t('El jefe bloquea la bajada de ATK.','Boss blocks ATK reduction.'):effect.enemy?t('Usa Shamo solo si el jefe admite bajar ATK.','Use Shamo only if the boss allows ATK reduction.'):
    effect.atk?t('ATK aliado','Ally ATK')+' +'+effect.atk+'%'+(+data.allyAtk?' · '+fmt(Math.floor(data.allyAtk*(100+effect.atk)/100)):''):
    data.item?.startsWith('wt')?t('El tipo del locutor no coincide con el aliado.','Announcer type does not match the ally.'):''
  note.hidden=!note.textContent
  const move=fields.move
  const index=Number(wantedMove??move.value)||0
  wantedMove=undefined
  move.replaceChildren(...moves.map(([name],i)=>new Option(name,i)))
  move.parentElement.hidden=!moves.length
  move.value=String(moves[index]?index:0)
  const special=moves[+move.value]?.[1]??0
  const normal=data.atk
  const hp=+data.life
  const raw={...data}
  Object.assign(data,adjusted(raw))
  const box=$('#summary')
  box.replaceChildren()
  rotation.forEach((p,i)=>{
    $('#slot'+(i+1)).textContent=(i+1)+' · '+(p?playerName(p):'—')
    $('#edit'+(i+1)).disabled=!p
    $('#clear'+(i+1)).disabled=!p||!!teamRun
  })
  if(!valid) return
  const missing=!moves.length && ((!teamRun&&+data.supers) || rotation.some((p,i)=>p && +data['s'+(i+1)]))
  if(missing){
    box.textContent=t('Falta el ATK especial. Añádelo o pon los especiales a cero.','Missing super ATK. Add it or set super counts to zero.')
    return
  }
  const calculate=d=>total(d,normal,special,+data.normals,+data.supers)
  const hits=calculate(data)
  const defense=required(Math.ceil(Math.max(normal,special)*100+1),def=>calculate({...data,def})<hp)
  const reduction=required(100,dr=>calculate({...data,dr})<hp)
  const dodge=data.cancel?0:+data.dodge
  box.innerHTML='<div class="turn"><small>'+t('TURNO','TURN')+' · '+data.normals+' + '+data.supers+'</small><h2>'+fmt(hits)+' '+t('de daño','damage')+'</h2>'+meter(hp,hits)+
    '<p>DEF '+fmt(data.def)+' · '+t('Reducción','Reduction')+' '+data.dr+'%</p>'+
    pair('<div>'+t('DEF final mínima','Min. final DEF')+'<strong>'+ (defense==='—'?defense:fmt(defense))+'</strong></div>',
      '<div>'+t('Reducción total mínima','Min. total reduction')+'<strong>'+reduction+(reduction==='—'?'':'%')+'</strong></div>')+
    '<p>'+t('Cada mínimo mantiene el otro valor actual. — indica que no basta. Se asumen todos los golpes y 132 de daño mínimo.','Each minimum holds the other stat fixed. — means insufficient. Assumes all hits land and uses 132 for minimum damage.')+'</p>'+
    '<p>'+t('Esquiva','Dodge')+' '+dodge+'% · '+t('Daño medio','Mean damage')+' '+fmt(hits*(1-dodge/100))+'</p></div>'
  if(rotation.some(Boolean)){
    let sum=0
    let html='<h2>'+t('Comparativa y rotación','Comparison and rotation')+'</h2>'
    rotation.forEach((p,i)=>{
      if(!p) return
      const d=adjusted({...raw,...p})
      const n=+data['n'+(i+1)],s=+data['s'+(i+1)]
      const amount=total(d,normal,special,n,s)
      sum+=amount
      html+='<p><strong>'+(i+1)+' · '+escaped(playerName(p))+'</strong><br>'+t('Mismos golpes','Same hits')+' '+fmt(calculate(d))+'<br>'+t('Posición','Slot')+' ('+n+' + '+s+') · '+fmt(amount)+' → '+fmt(Math.max(0,hp-sum))+' HP</p>'
    })
    box.insertAdjacentHTML('beforeend',html+meter(hp,sum))
    if(teamRun) showBattle(sum)
  }
}
function playerName(p){return p.alias || p.group+' '+p.player+' · DEF '+fmt(+p.def)}

let searchId=0
async function searchCards(){
  const term=$('#search').value.trim().toLowerCase()
  const id=++searchId
  $('#matches').replaceChildren()
  if(/^\d{1,9}$/.test(term)) return loadCard(term,true)
  if(term.length<2){$('#feedback').textContent=t('Escribe al menos dos letras.','Type at least two letters.');return}
  $('#feedback').textContent=t('Cargando catálogo…','Loading catalog…')
  try{
    const rows=localCards
    if(searchId!==id) return
    const matches=rows.filter(c=>(c.name+' '+c.subname).toLowerCase().includes(term))
    $('#feedback').textContent=t('Resultados','Matches')+' · '+matches.length
    let pos=0
    function more(){
      for(const c of matches.slice(pos,pos+20)){
        const button=document.createElement('button')
        button.type='button'
        button.textContent=[['N','R','SR','SSR','UR','LR'][c.rarity],types[c.element%10],c.name,c.subname,'#'+c.id].join(' · ')
        const thumb=document.createElement('img')
        button.prepend(thumb)
        showArtwork(thumb,localArtwork(c.id)||cardArtwork(c.resource_id||c.id),'')
        button.onclick=()=>loadCard(c.id,true)
        $('#matches').append(button)
      }
      pos+=20
      if(pos<matches.length){
        const next=document.createElement('button')
        next.type='button'
        next.textContent=t('Más','More')
        next.onclick=()=>{next.remove();more()}
        $('#matches').append(next)
      }
    }
    more()
  }catch{
    $('#feedback').textContent=t('Catálogo no disponible. Prueba con un ID.','Catalog unavailable. Try an ID.')
  }
}
async function loadCard(id,apply){
  cardRequest?.abort()
  const controller=cardRequest=new AbortController()
  const target=apply?$('#feedback'):$('#profile')
  target.textContent=t('Cargando ficha…','Loading card…')
  try{
    if(!cardCache.has(+id)){
      const profile=localProfiles[+id]
      if(!profile) throw Error()
      cardCache.set(+id,profile)
    }
    if(controller.signal.aborted) return
    currentCard=cardCache.get(+id)
    const {card}=currentCard
    target.textContent=''
    if(apply){
      fields.cardId.value=card.id
      fields.alias.value=card.name
      fields.player.value=types[card.element%10]
      fields.group.value=card.element>=20?'EXTREME':'SUPER'
      fields.eza.checked=false
      fields.seza.checked=false
      $('#cards details').open=false
      useStats()
      if(!$('#results').hidden) render()
    }else showCard()
  }catch{
    if(!controller.signal.aborted) target.textContent=t('Ficha no disponible. Puedes introducir la DEF manualmente.','Card unavailable. Enter DEF manually.')
  }
}
function statValue(key){
  const stats=currentCard.stats
  const mode=fields.eza.checked&&stats.def_max_eza?'eza':'max'
  return stats[key+'_table_'+mode]?.[fields.potential.value]??stats[key+'_max'+(mode==='eza'?'_eza':'')]
}
function useStats(){
  fields.def.value=statValue('def')
  showCard()
}
function showCard(){
  const profile=$('#profile')
  profile.replaceChildren()
  if(!currentCard) return
  const {card,stats}=currentCard
  fields.eza.disabled=!hasEza(currentCard)
  fields.seza.disabled=!currentCard.intermediate
  fields.seza.parentElement.hidden=fields.seza.disabled
  const image=document.createElement('a')
  image.href='https://dokkanapi.com/global/en/cards/'+card.id
  image.target='_blank'
  image.rel='noopener noreferrer'
  image.textContent=t('Ver imagen y ficha en DokkanAPI ↗','View artwork and card on DokkanAPI ↗')
  const text=document.createElement('p')
  text.textContent=card.name+' · '+card.subname+' #'+card.id+'\n'+['hp','atk','def'].map(k=>k.toUpperCase()+' '+fmt(statValue(k))).join(' · ')
  const skills=document.createElement('details')
  const title=document.createElement('summary')
  title.textContent=t('Habilidades de la ficha','Card skills')
  const desc=document.createElement('p')
  const eza=fields.eza.checked
  const intermediate=eza&&!fields.seza.checked&&currentCard.intermediate
  desc.textContent=[(intermediate&&currentCard.intermediateLeader)||(eza&&card.eza_leader_skill)||card.leader_skill,(intermediate&&currentCard.intermediatePassive)||(eza&&card.eza_passive_skill_description)||card.passive_skill_description,card.active_skill_effect,...((eza&&card.special_descriptions_eza)||card.special_descriptions||[])].filter(Boolean).join('\n\n').replaceAll('{passiveImg:up_g}','↑').replaceAll('{passiveImg:down_r}','↓')
  if(currentCard.partial){
    title.textContent=t('Descripciones no disponibles en la copia local','Descriptions unavailable locally')
  }
  skills.append(title,desc)
  const portrait=document.createElement('img')
  portrait.alt=card.name
  const key='dokal-art-'+card.id
  const upload=document.createElement('input')
  upload.type='file'
  upload.accept='image/png,image/jpeg,image/webp'
  const label=document.createElement('label')
  label.textContent=t('Imagen local de esta ficha','Local image for this card')
  const remove=document.createElement('button')
  remove.type='button'
  remove.textContent=t('Quitar imagen','Remove image')
  function display(src){
    remove.hidden=!src
    showArtwork(portrait,src||cardArtwork(card.resource_id||card.id),card.name)
  }
  display(localArtwork(card.id))
  remove.onclick=()=>{
    localStorage.removeItem(key)
    upload.value=''
    display(null)
  }
  upload.onchange=async()=>{
    if(!upload.files.length) return
    try{
      const bitmap=await createImageBitmap(upload.files[0])
      const canvas=document.createElement('canvas')
      canvas.width=canvas.height=192
      const scale=192/Math.max(bitmap.width,bitmap.height)
      const w=bitmap.width*scale,h=bitmap.height*scale
      canvas.getContext('2d').drawImage(bitmap,(192-w)/2,(192-h)/2,w,h)
      bitmap.close()
      const src=canvas.toDataURL('image/webp',0.85)
      localStorage.setItem(key,src)
      display(src)
    }catch{label.textContent=t('No se pudo guardar la imagen','Could not save image')}
  }
  profile.append(portrait,text,image,skills,label,upload,remove)
}
function restoreCard(){
  cardRequest?.abort()
  currentCard=null
  fields.eza.disabled=false
  fields.seza.parentElement.hidden=fields.seza.disabled=true
  showCard()
  if(fields.cardId.value) loadCard(fields.cardId.value,false)
}
function resetPlanner(){
  stopTeam()
  if(location.hash.startsWith('#turn=')) history.replaceState(null,'',location.href.split('#')[0])
  rotation=[null,null,null]
  fields.cardId.value=''
  wantedMove=0
  searchId++
  $('#matches').replaceChildren()
  $('#feedback').textContent=''
  $('#link').hidden=true
  restoreCard()
}

function pick(data,keys){return Object.fromEntries(keys.map(k=>[k,data[k]]))}
function readForm(){
  return Object.fromEntries([...form.elements].filter(el=>el.name).map(el=>[el.name,el.type==='checkbox'?el.checked:el.value]))
}
function fill(data){
  for(const el of form.elements){
    if(!el.name || !Object.hasOwn(data,el.name)) continue
    if(el.type==='checkbox') el.checked=data[el.name]
    else if(el.name==='move') wantedMove=data.move
    else if(el.name!=='boss') el.value=data[el.name]
  }
}
function snapshot(){
  return {values:readForm(),rotation:[...rotation]}
}
function notice(msg){$('#notice').textContent=msg}
function entries(key){
  try{return JSON.parse(localStorage.getItem('dokal-'+key)||'[]')}catch{return []}
}
function saveTurn(key){
  const list=entries(key)
  const state=snapshot()
  const title=playerName(state.values)+' · '+(fields.boss.selectedOptions[0]?.text||'Manual')
  list.unshift({state,title,date:Date.now()})
  try{
    localStorage.setItem('dokal-'+key,JSON.stringify(key==='history'?list.slice(0,30):list))
    showLibrary()
    notice(t('Guardado','Saved'))
  }catch{notice(t('No se pudo guardar en este navegador.','Browser storage unavailable.'))}
}
function recordTurn(){if(!$('#results').hidden) saveTurn('history')}
function showLibrary(){
  for(const key of ['history','favorites']){
    const box=$('#'+key)
    const list=entries(key)
    box.textContent=list.length?'':t('Sin cálculos guardados.','No saved calculations.')
    list.forEach(({title,date,state},i)=>{
      const row=document.createElement('div')
      const open=document.createElement('button')
      const remove=document.createElement('button')
      open.type=remove.type='button'
      open.textContent=title+' · '+new Date(date).toLocaleString(language.value)
      open.onclick=()=>restore(state)
      remove.textContent='×'
      remove.ariaLabel=t('Eliminar','Delete')
      remove.onclick=()=>{
        list.splice(i,1)
        localStorage.setItem('dokal-'+key,JSON.stringify(list))
        showLibrary()
      }
      row.append(open,remove)
      box.append(row)
    })
  }
}
function restore({values,rotation:slots}){
  for(const el of document.querySelectorAll('#attackPanel [name]')){
    if(values[el.name]===undefined) values[el.name]=el.type==='checkbox'?false:el.defaultValue
  }
  values.seza??=false
  for(const slot of slots) if(slot) slot.seza??=false
  values.allyAtk??='0'
  values.itemDef??='0'
  for(const slot of slots) if(slot) slot.allyAtk??='0'
  const valid=(data,keys)=>keys.every(k=>{
    const el=fields.namedItem(k), v=data[k]
    if(el.type==='checkbox') return typeof v==='boolean'
    if(typeof v!=='string') return false
    if(k==='eventId') return v==='manual'||(/^\d+$/.test(v)&&!!catalog[v])
    if(k==='cardId'||k==='move'||k==='boss') return /^\d{0,9}$/.test(v)
    if(el.type==='number') return (v===''&&!el.required)|| (v!==''&&Number.isFinite(+v)&&+v>=Number(el.min)&&+v<=Number(el.max||1e12))
    if(el.options) return [...el.options].some(o=>o.value===v)
    return v.length<=100
  })
  if(!valid(values,Object.keys(readForm()))||!Array.isArray(slots)||slots.length!==3||!slots.every(p=>p===null||valid(p,playerKeys))) throw Error()
  stopTeam()
  if(comparing()) setCalculatorMode(false)
  rotation=slots.map(p=>p&&pick(p,playerKeys))
  if(values.eventId!=='manual'){
    eventType.value=typeOfEvent(catalog[values.eventId])
    listEvents()
  }
  fill(values)
  restoreCard()
  changeEvent(values)
}
async function shareTurn(){
  if(!form.reportValidity()||$('#results').hidden) return
  const url=new URL(location.href)
  url.hash='turn='+encodeURIComponent(JSON.stringify(snapshot()))
  $('#link').value=url.href
  $('#link').hidden=false
  $('#link').select()
  const local=['localhost','127.0.0.1'].includes(location.hostname)||location.protocol==='file:'
  try{
    await navigator.clipboard.writeText(url.href)
    notice(local?t('Copiado. La dirección local solo funciona aquí.','Copied. Local address works here only.'):t('Enlace copiado','Link copied'))
  }catch{notice(t('Copia el enlace seleccionado.','Copy the selected link.'))}
}
function startPlanner(){
  window.addEventListener('hashchange',restoreLink)
  restoreLink()
}
function restoreLink(){
  if(location.hash.startsWith('#turn=')){
    try{return restore(JSON.parse(decodeURIComponent(location.hash.slice(6))))}
    catch{notice(t('Enlace no válido.','Invalid link.'))}
  }
  changeEvent()
}
