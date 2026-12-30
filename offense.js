function setupOffense(){
  $('form button:not([type])').insertAdjacentHTML('beforebegin',
    '<details id="attackPanel" open><summary>'+tr('Daño infligido','Damage dealt')+'</summary>'+
    '<p>'+tr('Usa el ATK mostrado al atacar, antes del objeto. Si introduces el súper directamente, deja su multiplicador al 100%.','Use displayed ATK before items. Leave the multiplier at 100% for a final Super ATK value.')+'</p>'+
    pair(num('superPower','ATK del súper (0 usa normal)','Super ATK (0 uses normal)',0,1e12),
         num('superRate','Multiplicador súper %','Super multiplier %',100,10000))+
    pair(num('allyNormals','Normales aliados','Ally normals',0,99),num('allySupers','Súper aliados','Ally supers',1,99))+
    pair(num('phaseTurn','Turno de esta fase','Phase turn',1,999,1),num('hpLeft','HP rival (0 usa máximo)','Enemy HP (0 uses max)',0,1e14))+
    check('allyCrit','Todos los golpes aliados son críticos','All ally hits are critical')+
    check('effective','Eficaz contra todos los tipos','Effective against all types')+
    '<div id="bossProfile"></div>'+
    panel('Campo y ajustes del jefe','Domain and boss settings',
      '<p>'+tr('Introduce solo efectos activos que no estén ya aplicados. Los porcentajes admiten valores negativos.','Enter only active effects not already applied. Percentages can be negative.')+'</p>'+
      check('fieldActive','Aplicar modificadores de campo','Apply domain modifiers')+
      pair(num('fieldAtk','ATK aliado %','Ally ATK %',0,999,-100),num('fieldDef','DEF rival %','Enemy DEF %',0,999,-100))+
      pair(num('fieldDamage','Daño infligido %','Damage dealt %',0,999,-100),num('drDelta','Reducción extra (puntos)','Extra reduction (points)',0,100,-100))+
      check('overrideBoss','Sustituir DEF, reducción y umbral del jefe','Override boss DEF, reduction and threshold')+
      pair(num('bossDef','DEF base rival','Base enemy DEF',0,1e12),num('bossDr','Reducción rival %','Enemy reduction %'))+
      num('bossFloor','Anular daño inferior a','Negate damage below',0,1e12))+
    '</details>')
  $('#bossProfile').onclick=e=>{
    if(e.target.id!=='retrySkills') return
    const boss=catalog[fields.eventId.value]?.enemies?.[fields.boss.value]
    if(boss){delete boss.skills; render()}
  }
}

function bossEffects(boss,turn){
  const result={dr:0,threshold:0,defPct:0,atkLock:false,defLock:false,other:[]}
  for(const s of boss?.skills||[]){
    const a=s.eff_value1,b=s.eff_value2
    if(s.causality_rows?.length || s.causality_conditions || (s.probability>0 && s.probability<100)){
      result.other.push(s)
    }else if(s.efficacy_type===7 && s.exec_timing_type===0 && !s.turn && Number.isFinite(a)){
      result.dr=100-(100-result.dr)*(100-a)/100
    }else if(s.efficacy_type===20 && a===3 && b>0 && s.probability===100 && s.turn<=1){
      result.threshold=Math.max(result.threshold,b)
    }else if(s.efficacy_type===13 && s.turn===-1){
      result.atkLock ||= !!(a&1)
      result.defLock ||= !!(a&2)
    }else if(s.name==='DEF Boost' && s.efficacy_type===23 && /from the character's entry turn/i.test(s.description) && b>0){
      if(turn<=s.turn) result.defPct+=b
    }else if(s.name==='DEF Boost' && s.efficacy_type===25 && /each turn passed/i.test(s.description)){
      result.defPct+=Math.min((turn-1)*a,b)
    }else result.other.push(s)
  }
  return result
}

function offensiveHit(atk,d,target){
  const same=d.group===d.side
  const strong=beats[d.player]===d.type, weak=beats[d.type]===d.player
  const affinity=d.allyCrit?1.9:d.effective?1.5:strong?(same?1.25:1.5):weak?(same?0.9:1):same?1:1.15
  const power=atk*(100+(itemEffect(d).atk||0))/100*(100+(d.fieldActive?Number(d.fieldAtk):0))/100
  const net=power*affinity*(100-target.dr)/100-(d.allyCrit?0:target.def)
  const guard=weak&&!d.allyCrit&&!d.effective?0.5:1
  const hit=Math.floor(net*guard*(100+(d.fieldActive?Number(d.fieldDamage):0))/100)
  return hit<target.threshold?0:Math.max(0,hit)
}

function describeSkill(s){
  const name=s.name||s.skill_name||s.effect_name||s.effect?.name||'#'+(s.id||'?')
  const description=s.description||s.skill_description||s.effect_description||s.effect?.description||s.desc||s.text
  const values=[s.eff_value1,s.eff_value2,s.eff_value3].filter(v=>v!=null)
  return name+(values.length?' ['+values.join(' / ')+']':'')+' · '+(description||[s.efficacy_type,s.eff_value1,s.eff_value2,s.efficacy_values].filter(v=>v!=null).join(' / '))
}

function renderOffense(d,boss,valid){
  if(teamRun) teamRun.dealt=null
  const box=$('#dealt'),info=$('#bossProfile')
  box.replaceChildren()
  info.replaceChildren()
  const line=text=>{
    const p=document.createElement('p')
    p.textContent=text
    info.append(p)
  }
  if(boss && !boss.skills && !boss.loading){
    boss.loading=true
    resolveProfile(boss).then(()=>{
      if(!$('#results').hidden && catalog[fields.eventId.value]?.enemies?.[fields.boss.value]===boss) render()
    })
  }
  const effects=bossEffects(boss,+d.phaseTurn)
  d.blockAtkDown=effects.atkLock
  const partial=boss&&!Number.isFinite(boss.defense)
  const manual=!boss||partial||d.overrideBoss
  const incomplete=boss && (!boss.skillIds||
    boss.skillIds.some(id=>!boss.skills?.some(s=>s.id===id)))
  const missingDomain=boss?.domainId&&!boss.domain?.length
  if(boss?.loading) line(t('Consultando habilidades y campo…','Loading skills and domain…'))
  else if(incomplete||missingDomain){
    line(t('Faltan datos del jefe. Revisa los ajustes manuales.','Missing boss data. Check manual settings.'))
    info.insertAdjacentHTML('beforeend',action('retrySkills','Reintentar','Retry'))
  }
  if(partial) line(t('Estadísticas incompletas. Se usan el ATK manual y los ajustes manuales del jefe. Introduce también sus HP.','Incomplete stats. Using manual ATK and boss settings. Enter HP too.'))
  if(boss?.domainId){
    line(t('Campo de la fase','Phase domain')+' #'+boss.domainId+' · '+t('Confirma si está activo y aplica sus efectos en ajustes.','Check whether active and enter effects in settings.'))
    for(const s of boss.domain||[]) line(describeSkill(s))
  }else if(boss) line(t('Sin campo registrado en esta fase.','No domain listed for this phase.'))
  if(d.fieldActive) line(t('Campo aplicado según los porcentajes introducidos.','Domain applied using entered percentages.'))
  if(boss?.specialOnly) line(t('Solo un súper puede rematar al jefe.','Only a Super can finish this boss.'))
  if(effects.other.length){
    line(t('Otros efectos sin aplicar automáticamente','Other effects not applied automatically'))
    for(const s of effects.other) line(describeSkill(s))
  }
  if(effects.defLock||effects.atkLock) line(t('Inmune a bajadas de ','Immune to lowering ')+[effects.atkLock?'ATK':'',effects.defLock?'DEF':''].filter(Boolean).join(' / '))
  if(!manual&&(incomplete||boss.loading)) return
  if(!boss) line(t('Modo manual: introduce DEF, reducción y umbral en ajustes.','Manual mode: enter DEF, reduction and threshold in settings.'))
  const debuff=effects.defLock?0:itemEffect(d).enemy||0
  const target={
    dr:Math.min(100,Math.max(0,(manual?+d.bossDr:effects.dr)+Number(d.drDelta))),
    def:Math.floor((manual?+d.bossDef:boss.defense)*(100+(manual?0:effects.defPct))/100*(100+(d.fieldActive?Number(d.fieldDef):0))/100*(100-debuff)/100),
    threshold:manual?+d.bossFloor:effects.threshold
  }
  if(!valid) return
  if(partial&&!+d.hpLeft) return
  if(teamRun){
    const powers=rotation.map((p,i)=>Number($('#teamPower'+(i+1)).value))
    teamRun.hasSuper=powers.some(Boolean)
    teamRun.dealt=rotation.reduce((sum,p,i)=>sum+offensiveHit(powers[i]||+p.allyAtk,{...d,...p},target),0)
    const heading=document.createElement('h2')
    heading.textContent=t('Ataque de la rotación','Rotation attack')+' · '+fmt(teamRun.dealt)
    box.append(heading)
    return
  }
  if(boss&&!partial) line('HP '+(boss.hp?fmt(boss.hp):'—')+' · DEF '+fmt(boss.defense)+' · '+t('Reducción base ','Base reduction ')+effects.dr+'%')
  if(!manual&&effects.defPct) line(t('DEF de fase aplicada +','Phase DEF applied +')+effects.defPct+'%')
  line(t('En el cálculo','In calculation')+' · DEF '+fmt(target.def)+' · '+t('Reducción ','Reduction ')+target.dr+'% · '+t('Umbral ','Threshold ')+fmt(target.threshold))
  if(!+d.allyAtk&&!+d.superPower){
    line(t('Introduce el ATK aliado o del súper para calcular el daño.','Enter normal or Super ATK to calculate damage.'))
    return
  }
  if(+d.allyNormals&&!+d.allyAtk){
    line(t('Falta el ATK normal aliado.','Missing normal ally ATK.'))
    return
  }
  const hp=+d.hpLeft||boss?.hp
  const normal=offensiveHit(+d.allyAtk,d,target)
  const special=offensiveHit((+d.superPower||+d.allyAtk)*d.superRate/100,d,target)
  const total=normal*d.allyNormals+special*d.allySupers
  const left=Math.max(boss?.specialOnly&&special===0?1:0,hp-total)
  const row=(label,n)=>'<div class="hit"><span>'+label+'</span><output>'+n+'</output></div>'
  box.innerHTML='<h2>'+t('Daño infligido estimado','Estimated damage dealt')+'</h2>'+
    row(t('Normal','Normal')+' × '+d.allyNormals,fmt(normal))+
    row(t('Súper','Super')+' × '+d.allySupers,fmt(special))+
    row(t('Total del turno','Turn total'),fmt(total))+
    (hp?row(t('HP restante del jefe','Remaining boss HP'),left?fmt(left):'KO')+
      row(t('ATK de súper para KO¹','Super ATK for KO¹'),formatMinimum(hp,d,target))+
      '<p>'+t('¹ Antes del objeto, con el multiplicador del súper ya incluido.','¹ Before item, including Super multiplier.')+'</p>':'')+
    '<p>'+t('Daño por golpe sin variación aleatoria. Se asumen impactos y normales antes de los súper.','Per-hit damage without random variance. Assumes all hits land, normals first.')+'</p>'
}

function formatMinimum(hp,d,target){
  const n=required(1e14,atk=>offensiveHit(atk,d,target)>=hp)
  return n==='—'?n:fmt(n)
}
