"""Construye los scripts locales que también funcionan desde file://."""
from collections import defaultdict
import json
from hashlib import sha256
from actualizar import compact, data, read, root, save


def pick(row, keys):
    return {k: row[k] for k in keys.split() if k in row}


def script(name, obj):
    content = b''.join(b'const '+key.encode()+b'='+compact(value)+b'\n'
                       for key, value in obj.items())
    save(root/name, content)
    return content


def images(folder):
    return {p.name.split('-')[0]: p.relative_to(root).as_posix()
            for p in sorted((root/'imagenes'/folder).rglob('*')) if p.suffix in ('.png','.webp')}


def condition(row):
    tests = {c['id']:[c['causality_type'], c['cau_val1'], c['cau_val2'], c['cau_val3']]
             for c in row.get('causality_rows') or []}
    raw = row.get('causality_conditions')
    if not raw:
        return False if not tests else True
    def expand(node):
        if isinstance(node, list):
            return [node[0], *(expand(n) for n in node[1:])]
        return tests.get(node, True)
    return expand(json.loads(raw)['compiled'])


def effect_route(r):
    """Criterios compartidos por el catálogo y su auditoría."""
    k, target, time = r['efficacy_type'], r['target_type'], r['exec_timing_type']
    if target in (2,12,13):
        if k not in (1, 2, 3, 13, 82, 91) or time not in (1, 11, 15):
            return None
        if any(t['target_value_type'] != 1 for t in r['sub_target_types']):
            return None
        if r.get('sub_target_type_set_id') and not r['sub_target_types']:
            return None
    elif target != 1 or k not in (1, 2, 3, 13, 61, 68, 78, 81, 91, 98):
        return None
    if k == 98 and (r['eff_value3'] not in (0,1,3,4) or time not in (1,5,7)):
        return None
    if k == 68 and r['eff_value2'] not in (1,3):
        return None
    if k != 81 and r['probability'] != 100:
        if not (target == 1 and k in (2,3,13,78,91) and 0 < r['probability'] < 100 and time in (1,3,4,6,11,15)):
            return None
    if k not in (78,81) and r['calc_option'] != 2:
        if r['calc_option'] != 0 or k not in (1,2,3,13,91):
            return None
    return 'supports' if target != 1 else 'effects'


def combat(card, suffix):
    def values(key):
        return card.get(key+suffix) or []
    moves = []
    for i, key in enumerate(values('special_ids')):
        def at(field, default=0):
            seq = values(field)
            return (seq[i] or default) if i < len(seq) else default
        if at('special_styles', 'Normal') not in ('Normal', 'Hyper'):
            continue
        level = card.get('eza_skill_lv_max' if suffix else 'skill_lv_max') or 1
        power = 100 + at('special_increase_rates') + (level-1)*at('special_lv_bonuses')
        atk = defense = 0
        boosts = []
        for row in values('specials_rows'):
            if (row['card_special_id'] != key or row['target_type'] != 1 or
                    row['prob'] != 100 or row['calc_option'] != 2 or row.get('causality_rows')):
                continue
            kind = row['efficacy_type']
            if kind in (1,2,3) and row['turn'] > 1:
                boosts.append([row['turn'], row['eff_value1'] if kind != 2 else 0,
                               row['eff_value2'] if kind == 3 else row['eff_value1'] if kind == 2 else 0])
            if kind in (1, 3):
                atk += row['eff_value1']
            if kind in (2, 3):
                defense += row['eff_value2' if kind == 3 else 'eff_value1']
        moves.append(dict(ki=at('special_kis'), power=power, atk=atk, defense=defense, boosts=boosts))
    out = dict(moves=sorted(moves,key=lambda m:m['ki']), effects=[], supports=[], skipped=0)
    for r in values('passive_skills_rows'):
        route = effect_route(r)
        if not route:
            if r['efficacy_type'] in (1,2,3,13,61,68,78,81,82,91,98):
                out['skipped'] += 1
            continue
        out[route].append([r['efficacy_type'],r['exec_timing_type'],r['eff_value1'],r['eff_value2'],
                            r['eff_value3'],r['probability'],condition(r),r['turn'],r['is_once'],
                            r['calc_option'],[t['target_value'] for t in r['sub_target_types']],r['target_type']])
    return out


def build_profile(card, stats=None, partial=False):
    profile = dict(card=pick(card, 'id name subname element resource_id category_ids category_names leader_skill '
        'eza_leader_skill passive_skill_description eza_passive_skill_description '
        'active_skill_name active_skill_effect active_skill_condition active_skill_turn '
        'standby_skill_name standby_skill_effect standby_skill_condition finish_skill_names finish_skill_effects '
        'dokkan_field_id dokkan_field_name dokkan_field_description transformation_ids special_descriptions special_descriptions_eza'), stats=stats,
        partial=partial, combat=combat(card, ''), awakened=combat(card, '_eza'),
        **(dict(intermediate=combat(dict(card, passive_skills_rows_eza=card['passive_skills_rows_eza_pre']), '_eza'),
                intermediatePassive=card.get('eza_passive_skill_description_pre'),
                intermediateLeader=card.get('eza_leader_skill_pre'))
           if (card.get('rarity'), card.get('step')) in ((4, 8), (5, 4))
           and card.get('passive_skills_rows_eza_pre') else {}),
        kiMax=card.get('eball_mod_max'),
        links=[[card[f'link_skill_name_{n}'], card.get(f'link_skill_description_10_{n}') or '']
               for n in range(1,8) if card.get(f'link_skill_name_{n}')])
    profile['activeEffects'] = [
        [r['efficacy_type'], r['target_type'], r['eff_val1'], r['calc_option'],
         [[t['target_value_type'], t['target_value']] for t in card.get('active_skill_sub_target_types') or []
          if t['sub_target_type_set_id']==r['sub_target_type_set_id']]]
        for r in card.get('active_skills_rows') or []]
    return profile


def generate():
    ai = defaultdict(list)
    for r in read(data/'ia.json', []):
        if r['weight'] > 0:
            ai[r['ai_type']].append(r)
    events = read(data/'eventos.json')
    order = [x for x in read(data/'orden.json') if x['id'] != 1778]
    by_id = {x['id']: x for x in order}
    categories = {0:'quest', 20:'challenge', 10:'dokkan', 7:'story', 9000:'story',
                  4:'special', 12:'z', 5:'training', 6:'training', 9:'strike', 11:'strike'}
    dates = read(data/'fechas.json')
    enemies = read(data/'cards-by-ids.json')
    attacks = read(data/'super-attacks.json')
    skills = read(data/'enemy-skills-by-ids.json')
    domains = {p.stem: read(p) for p in (data/'dominios').glob('*.json')}
    bosses = {}
    gaps = defaultdict(list)
    portraits = images('personajes')
    banners = images('eventos')
    for event in events:
        i = event['id']
        if i != 1778 and i not in by_id:
            row = dict(id=i, name=event['name'], type=categories.get(event['category'], 'other'))
            order.append(row)
            by_id[i] = row
        if i != 1778:
            by_id[i]['name'] = event['name']
        if event.get('start_at'):
            dates[str(i)] = event['start_at'][:10]
        if str(i) not in banners:
            gaps['banners'].append(i)
        details = read(data/f'eventos/{i}.json')
        if not details:
            gaps['eventos'].append(i)
            continue
        stages = sorted((s['stage_id'], q['quest_name'] + (
            ' · Diff. '+str(s['difficulty']) if len(q['stages']) > 1 else ''))
            for q in details[0]['quests'] for s in q['stages'])
        rows = []
        missing = 0
        for j, title in stages:
            path = f'{i}/{j}'
            battles = read(data/f'etapas/{i}-{j}.json', {}).get('battles', [])
            before = len(rows)
            for num, battle in enumerate(battles, 1):
                stage = title + (f' · Battle {num}' if len(battles)>1 else '')
                for phase, group in enumerate(battle, 1):
                    for enemy in group:
                        key = str(enemy['card_id'])
                        card = enemies.get(key)
                        if not card or card['element'] % 10 > 4:
                            missing += 1
                            gaps['enemigos'].append(key)
                            continue
                        atk = enemy.get('attack')
                        if atk is None or enemy.get('defence') is None:
                            gaps['etapas_con_valores_manuales'].append(path)
                        if any(str(skill) not in skills for skill in enemy.get('enemy_skill_ids') or []):
                            gaps['habilidades'].append(path)
                        domain = enemy.get('enemy_round_skill_set_id')
                        if domain and not domains.get(str(domain)):
                            gaps['campos'].append(path)
                        supers = [[a['name'], int(atk*(100+a['increase_rate'])/100+.5)]
                                  for a in attacks.get(key, [])
                                  if atk is not None and isinstance(a.get('increase_rate'), (float,int))]
                        rules = ai.get(enemy.get('ai_type'), [])
                        cap = max((r['max_num_per_turn'] for r in rules if r['action_type']==2), default=0)
                        complex_ai = any(r.get('next_ai_type') or r['action_type'] in (3,5) or
                                         r['hp_rate_end'] < 100 or r['hp_rate_begin'] > 0 for r in rules)
                        rows.append(dict(resourceId=card.get('resource_id') or card['id'],
                            superCap=cap if rules else None, complexAI=complex_ai,
                            path=path, stage=stage, phase=phase, name=card['name'],
                            type=['AGL','TEQ','INT','STR','PHY'][card['element']%10],
                            side='EXTREME' if card['element']>=20 else 'SUPER',
                            hits=enemy.get('multi_atk_num'), ai=enemy.get('ai_type'),
                            atk=atk, attacks=supers, hp=enemy.get('hp'), defense=enemy.get('defence'),
                            skillIds=enemy.get('enemy_skill_ids'), domainId=enemy.get('enemy_round_skill_set_id'),
                            specialOnly=enemy.get('is_finish_special_only')))
            if before == len(rows):
                gaps['sin_enemigos'].append(path)
                missing += 1
        bosses[i] = dict(enemies=rows, missing=missing)
        if not rows:
            gaps['eventos_sin_combate'].append(i)
    save(data/'orden.json', compact(order))
    save(data/'fechas.json', compact(dates))
    cards = {}
    for p in sorted((data/'catalogo').glob('*.json'), key=lambda p:int(p.stem)):
        for c in read(p):
            cards[c['id']] = pick(c, 'id real_id name subname rarity element resource_id')
    profiles = {}
    for i in cards:
        card = read(data/f'fichas/{i}.json')
        stats = read(data/f'estadisticas/{i}.json')
        real = cards[i].get('real_id')
        if not card and real and real != i:
            alternate = read(data/f'fichas/{real}.json')
            if alternate and alternate[0]['id'] == i:
                card = alternate
        if not stats and real and real != i:
            ref = read(data/f'referencias/{real}.json')
            if ref and ref[0]['id'] == real and all(
                    ref[0][key] == cards[i][key] for key in ('name','subname','rarity','element')):
                stats = read(data/f'estadisticas/{real}.json')
        if not stats:
            gaps['estadisticas'].append(i)
            continue
        partial = not card
        if partial:
            gaps['fichas'].append(i)
            card = [cards[i]]
        profiles[i] = build_profile(card[0], stats[0], partial)
    forms = {}
    for profile in profiles.values():
        for key in profile['card'].get('transformation_ids') or []:
            rows = read(data/f'formas/{key}.json')
            if rows and rows[0]['id'] == key:
                forms[key] = build_profile(rows[0])
            else:
                gaps['formas'].append(key)
    for c in [*cards.values(), *enemies.values()]:
        resource = str(c.get('resource_id') or c['id'])[:-1]+'0'
        if resource not in portraits:
            gaps['retratos'].append(resource)
    digest = sha256(script('events.js', dict(eventStarts=dates, extraEvents=order,
        eventBanners=banners, portraits=portraits, localCards=list(cards.values()))))
    digest.update(script('datos/combates.js', dict(localBosses=bosses, localSkills=skills,
        localDomains=domains, localAI={key:[[r['action_type'],r['next_ai_type'],r['max_num_per_turn'],
            r['hp_rate_begin'],r['hp_rate_end'],r['weight'],r['atk_rate_1'],r['atk_rate_2'],
            r['min_interval'],r['max_number']] for r in rows] for key,rows in ai.items()})))
    digest.update(script('datos/personajes.js', dict(localProfiles=profiles, localForms=forms)))
    save(data/'faltantes.json', compact({k:sorted(set(v)) for k,v in gaps.items() if v}))
    print(len(events), 'eventos,', sum(len(b['enemies']) for b in bosses.values()),
          'enemigos,', len(profiles), 'fichas,', len(banners), 'banners,', len(portraits), 'retratos')
    print({k:len(set(v)) for k,v in gaps.items()})
    sw = root/'sw.js'
    for filename in ('index.html','planner.js','planner.css','team.js','simulation.js','offense.js','dokkan.js','damage.js','languages.js'):
        digest.update((root/filename).read_bytes())
    source = sw.read_text('utf8').split('\n',1)[1]
    save(sw, ("const cacheName='dokal-local-"+digest.hexdigest()[:16]+"'\n"+source).encode())


if __name__ == '__main__':
    generate()
