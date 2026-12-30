async function loadEnemies(event, signal){
  signal.throwIfAborted()
  const result=localBosses[event.id]
  if(!result?.enemies.length) throw Error('Sin datos locales')
  return result
}

async function resolveProfile(boss){
  boss.skills=(boss.skillIds||[]).map(id=>localSkills[id]).filter(Boolean)
  boss.domain=localDomains[boss.domainId]||[]
  boss.loading=false
}

function cardArtwork(resourceId){
  return resourceId ? portraits[String(resourceId).slice(0,-1)+'0']||'' : ''
}

function showArtwork(img,src,alt){
  img.alt=alt||''
  if(img.getAttribute('src')===src) return
  img.hidden=true
  img.onload=()=>{img.hidden=false}
  img.onerror=()=>{img.hidden=true}
  if(src) img.src=src
  else img.removeAttribute('src')
}

function localArtwork(id){
  try{return localStorage.getItem('dokal-art-'+id)}catch{return null}
}
