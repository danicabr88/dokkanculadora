const types = ['AGL','TEQ','INT','STR','PHY']
const beats = {AGL:'STR', STR:'PHY', PHY:'INT', INT:'TEQ', TEQ:'AGL'}

function damage(s, defender, side) {
  const advantage = beats[s.type] === defender
  const disadvantage = beats[defender] === s.type
  const same = s.side === side
  let base = same ? 1 : 1.15
  let bonus = 1
  if (advantage) {
    base = 1
    bonus = same ? 1.25 : 1.5
  } else if (disadvantage) {
    base = same ? 0.9 : 1
  }
  if (s.guard) base = 0.8
  if (s.crit) base = 1.5
  if (s.guard || s.crit) bonus = 1
  if (advantage) bonus += s.off / 100
  if (disadvantage) base = Math.max(0.1, base - s.res / 100)

  const bypass = s.crit || s.dokkan
  const guarded = s.guard || (disadvantage && !bypass)
  const power = s.atk * 1.015 * (base * bonus) * (1 - s.dr / 100)
  const net = power - (bypass ? 0 : s.def)
  const hit = Math.floor(net * (guarded ? 0.5 : 1) * (s.dokkan ? 2.3 : 1))
  return Math.max(0, s.crit ? Math.floor(hit * 1.25) : hit)
}
