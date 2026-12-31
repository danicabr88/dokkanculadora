"""Audita la copia local sin regenerar ni alterar la calculadora."""
from collections import Counter, defaultdict
from hashlib import sha256
import json
from actualizar import data, root, read, save
from generar import combat, condition, effect_route

NAMES = {1:'ATK', 2:'DEF', 3:'ATK y DEF', 13:'Reducción de daño', 78:'Guardia',
         81:'Ataque adicional', 90:'Crítico', 91:'Esquiva', 61:'ATK y DEF por esfera', 68:'Efecto por esfera',
         82:'Apoyo por tipo', 98:'Acumulación', 5:'Ki', 4:'Recuperación de HP'}
SUPPORT = 'Apoyo a aliados'
UNKNOWN = 'Condición sin resolver'
TIMING = 'Momento sin resolver'
PROB = 'Activación probabilística'


def unsupported(test, time):
    if not test:
        return set()
    if test is True:
        return {'?'}
    k, *args = test
    if k in ('&', '|'):
        return set().union(*(unsupported(t, time) for t in args))
    if k in (1, 2, 5, 15, 16, 19, 51) or (k == 3 and time in (3,4,6)) or (k == 40 and time == 5):
        return set()
    if k == 55 and args[0] > 0 or k == 67 and (args[0] == 0 or args[0] == 2 and args[1] in (32,64)):
        return set()
    if k == 42 or (k == 34 and args[0] in (0,2)):
        return set()
    if k == 46 and args[0] in (0,2) and args[1] in (32, 64):
        return set()
    return {str(k)}


def passive(r):
    k, time = r['efficacy_type'], r['exec_timing_type']
    test = condition(r)
    route = effect_route(r)
    if not route:
        if r['target_type'] != 1:
            return 2, SUPPORT if r['target_type'] in (2,12,13) and k in (1,2,3,13,78,81,82,91) else 'Otro objetivo'
        if k not in (1,2,3,13,61,68,78,81,91,98):
            return 2, 'Tipo de efecto no importado'
        if r['probability'] != 100:
            return 2, PROB
        return 2, 'Fórmula no importada'
    event = test[0] if isinstance(test,list) else None
    hit = time == 7 and (event in (24,43) or (event == '|' and len(test)==3 and
                          all(isinstance(t,list) and t[0] in (24,43) for t in test[1:])))
    missing = set() if hit or (event == 30 and time == 6) else unsupported(test,time)
    if missing:
        return (1 if event in ('&','|') else 2), UNKNOWN+' · '+','.join(sorted(missing))
    if time not in (1,3,4,6,11,15) and not (time == 5 and (event == 40 or k == 98)) and not (hit and k != 81):
        return 2, TIMING+' · '+str(time)
    if k == 98 and time == 7 or (r.get('is_once') and test) or (k != 98 and (r.get('turn') or 0)>1 and not r.get('is_once')):
        return 1, 'Historial anterior aproximado'
    if route == 'supports':
        return 0, 'Apoyo en la rotación'
    if k == 81:
        return 0, 'Adicional simulado'
    if r['probability'] != 100:
        return 1, 'Activación simulada una vez por turno'
    return 0, 'Ruta de cálculo reconocida'


def special(r, selected):
    if r['card_special_id'] not in selected:
        return 2, 'Variante de súper no elegida'
    if r['target_type'] != 1:
        return 2, 'Otro objetivo'
    if r['efficacy_type'] not in (1,2,3):
        return 2, 'Otro efecto de súper'
    if r['prob'] != 100 or r['calc_option'] != 2 or r.get('causality_rows'):
        return 2, 'Súper con condición, probabilidad o fórmula no admitida'
    return 0, 'Mejora personal del súper'


def analyze(key, card, profile, suffix):
    mode = profile['awakened' if suffix else 'combat']
    assert combat(card, suffix) == mode, f'Catálogo desactualizado: {key}{suffix}'
    ids = card.get('special_ids'+suffix) or []
    styles = card.get('special_styles'+suffix) or []
    ki = card.get('special_kis'+suffix) or []
    order = sorted((ki[i] or 0, i, sid) for i,sid in enumerate(ids)
                   if (styles[i] or 'Normal') in ('Normal','Hyper'))
    selected = {v[2] for v in order[:1]+order[-1:]}
    rows = []
    for group, field in [('Pasiva','passive_skills_rows'),('Súper','specials_rows')]:
        for pos, r in enumerate(card.get(field+suffix) or [], 1):
            status, reason = passive(r) if group == 'Pasiva' else special(r, selected)
            k = r['efficacy_type']
            name = NAMES.get(k) if group == 'Pasiva' or k in (1,2,3) else None
            rows.append([group, pos, name or 'Efecto '+str(k), status, reason, k,
                         r['target_type'], r.get('exec_timing_type'), r.get('probability',r.get('prob')),
                         [r.get('eff_value'+str(n)) for n in (1,2,3)]])
    return dict(id=key, name=card['name'], title=card['subname'], mode='EZA' if suffix else 'Base',
                text=card.get('eza_passive_skill_description' if suffix else 'passive_skill_description') or '',
                supers=card.get('special_descriptions'+suffix) or [], rows=rows)


def main():
    profiles = json.loads(next(l for l in (data/'personajes.js').read_bytes().splitlines()
                               if l.startswith(b'const localProfiles=')).split(b'=',1)[1])
    cards = json.loads(next(l for l in (root/'events.js').read_bytes().splitlines()
                            if l.startswith(b'const localCards=')).split(b'=',1)[1])
    lookup = {str(c['id']):c.get('real_id') for c in cards}
    results = []
    for key,p in profiles.items():
        raw = read(data/f'fichas/{key}.json') or read(data/f'fichas/{lookup[key]}.json')
        assert raw and str(raw[0]['id']) == key, key
        results.append(analyze(key,raw[0],p,''))
        if p['stats'].get('def_max_eza'):
            results.append(analyze(key,raw[0],p,'_eza'))
    digest = sha256()
    for path in [root/'team.js',root/'simulation.js',root/'generar.py',data/'personajes.js']:
        digest.update(path.read_bytes())
    version = digest.hexdigest()[:12]
    report = ['# Auditoría de efectos de las rotaciones', '',
              f'{len(profiles)} cartas y {len(results)-len(profiles)} versiones EZA seleccionables. Copia `{version}`.',
              '', '[Consultar por personaje](auditoria.html)', '',
              'La unidad es una fila de efecto de DokkanDB. Una frase puede generar varias filas. La cobertura de código no mide la precisión en el juego.',
              '', '| Versión | Origen | Interpretadas | Parciales | Omitidas | Total |',
              '|---|---|---:|---:|---:|---:|']
    counts = defaultdict(Counter)
    issues = defaultdict(set)
    kinds = defaultdict(Counter)
    for v in results:
        for group, pos, name, status, reason, k, *_ in v['rows']:
            counts[v['mode'],group][status]+=1
            kinds[group,k,name][status]+=1
            if status:
                issues[reason.split(' · ')[0]].add(v['id'])
    for (mode,group), c in sorted(counts.items()):
        report.append(f'| {mode} | {group} | {c[0]} | {c[1]} | {c[2]} | {c.total()} |')
    report += ['', '## Cartas afectadas por motivo', '',
               'Cada ID cuenta una sola vez por motivo, aunque aparezca también en EZA. Los motivos pueden coincidir en la misma carta. Cada fila se asigna al primer obstáculo encontrado.',
               '', '| Motivo | Cartas |','|---|---:|']
    for reason,ids in sorted(issues.items(),key=lambda x:-len(x[1])):
        report.append(f'| {reason} | {len(ids)} |')
    report += ['', '## Cómo leer el informe', '',
               '- Interpretada significa que el motor reconoce la operación. Su activación depende del combate.',
               '- Parcial indica que se pierde parte del efecto o que solo se muestra como posibilidad.',
               '- Omitida indica que la fila no contribuye al cálculo. Algunas afectan al rival o a otras mecánicas ajenas a la supervivencia.',
               '- Se revisan las filas de pasiva y efectos de súper. Quedan fuera el multiplicador base del súper, líderes, enlaces, potencial, transformaciones, activas y reglas de jefes.',
               '', '## Comprobación en el juego', '',
               'Para investigar una diferencia de DEF inicial, busca los tres IDs de la rotación con su versión Base o EZA. Revisa primero el motivo «Apoyo en la rotación» o «Apoyo a aliados» en los compañeros y después «Condición sin resolver» en la carta afectada.',
               '', 'Ejemplo de control: Piccolo #1005581, A True Master’s Dignity, sin EZA. Su pasiva indica +70 % de DEF a todos los aliados. La comparación rápida incluye ese apoyo si Piccolo está en la rotación. El porcentaje de diferencia en la DEF final puede variar al combinarse con otras bonificaciones.',
               '', 'Registra los dos líderes, las siete cartas, potencial y EZA, orden de la rotación, enlaces activos y niveles, turno, HP, esferas, objetos y campo. Compara primero la DEF antes de recoger esferas. Para un golpe anota si fue normal o súper y si llegó antes o después del ataque. Un único golpe no valida una probabilidad.',
               '', '## Desglose por código de efecto', '',
               '| Origen | Código | Efecto | Interpretadas | Parciales | Omitidas |',
               '|---|---:|---|---:|---:|---:|']
    for (group,k,name), c in sorted(kinds.items()):
        report.append(f'| {group} | {k} | {name} | {c[0]} | {c[1]} | {c[2]} |')
    print('\n'.join(report[:29]))
    template=(root/'auditoria.template.html').read_text('utf8')
    payload=json.dumps(results,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c')
    save(root/'auditoria.html',template.replace('VERSION_ID',version).replace('AUDIT_DATA',payload).encode())
    save(root/'AUDITORIA.md', ('\n'.join(report)+'\n').encode())


if __name__ == '__main__':
    main()
