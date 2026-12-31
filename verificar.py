"""Comprobaciones sin red de la copia que consume el navegador."""
import json
from actualizar import data, read, root
from generar import build_profile


def verify_forms(db):
    bases, forms = db['localProfiles'], db['localForms']
    expected = {str(i) for p in bases.values() for i in p['card'].get('transformation_ids') or []}
    assert expected == set(forms), ('Formas ausentes o sobrantes', sorted(expected ^ set(forms)))
    for key, profile in forms.items():
        rows = read(data/f'formas/{key}.json')
        assert rows and str(rows[0]['id']) == key, f'Ficha de forma incorrecta: {key}'
        assert build_profile(rows[0]) == profile, f'Forma sin regenerar: {key}'
        assert key[:-1]+'0' in db['portraits'], f'Falta el retrato de la forma {key}'
    profiles = [*bases.values(), *forms.values()]
    fields = set()
    effects, targets = set(), set()
    for p in profiles:
        card = p['card']
        if card.get('dokkan_field_id'):
            fields.add(card['dokkan_field_id'])
        for kind, target, value, *_ in p['activeEffects']:
            effects.add(kind)
            targets.add(target)
            if kind in (79, 103):
                assert value in (card.get('transformation_ids') or []) and str(value) in forms, (card['id'], value)
    print('Formas:', len(forms), 'Fichas con activa:', sum(bool(p['card'].get('active_skill_name')) for p in profiles),
          'Campos de personaje:', len(fields))
    # Inventario conocido, no implica que todos los efectos tengan cálculo numérico.
    for label, unknown in (
        ('campos', fields - set(range(1, 15))),
        ('efectos de activa', effects - {1,2,4,5,9,22,48,51,52,76,78,79,90,91,92,101,103,105,107,111,123,129,1010}),
        ('objetivos de activa', targets - {1,2,3,4,12,13,16,20}),
    ):
        if unknown:
            print('REVISAR códigos nuevos de', label, sorted(unknown))


def verify():
    db = {}
    for path in (root/'events.js', data/'combates.js', data/'personajes.js'):
        for line in path.read_text('utf8').splitlines():
            name, value = line.removeprefix('const ').split('=', 1)
            db[name] = json.loads(value)
    verify_forms(db)
    ids = [1778] + [e['id'] for e in db['extraEvents']]
    assert len(set(ids)) == len(ids), 'Hay eventos duplicados'
    assert {e['id'] for e in read(data/'eventos.json')} <= set(ids)
    assert all(str(i) in db['localBosses'] for i in ids), 'Falta un evento'
    bosses = db['localBosses']
    raditz = bosses['1778']['enemies'][0]
    assert raditz['name'] == 'Raditz' and raditz['atk'] == 500000
    assert ['Weekend', 1250000] in raditz['attacks']
    assert (raditz['hits'], raditz['superCap']) == (5, 1)
    assert any(step[1] for rules in db['localAI'].values() for step in rules)
    assert all(len(step)==10 for rules in db['localAI'].values() for step in rules)
    assert any(step[0]==3 and step[6:8]==[100,40] for rules in db['localAI'].values() for step in rules)
    assert any(move['boosts'] for p in db['localProfiles'].values() for move in p['combat']['moves'])
    assert any(effect[0] == 91 for p in db['localProfiles'].values() for effect in p['combat']['effects'])
    assert any(p['links'] and len(p['combat']['moves']) >= 2 for p in db['localProfiles'].values())
    for event in bosses.values():
        for boss in event['enemies']:
            for skill in boss['skillIds'] or []:
                assert str(skill) in db['localSkills'], (boss['path'], skill)
            if boss['domainId']:
                assert str(boss['domainId']) in db['localDomains'], boss['path']
    for c in db['localCards']:
        profile = db['localProfiles'][str(c['id'])]
        assert profile['card']['id'] == c['id']
        assert profile['stats']['card_id'] in (c['id'], c['real_id'])
        assert profile['stats']['def_max'] > 0
    for group in ('portraits','eventBanners'):
        for path in db[group].values():
            assert path.startswith('imagenes/') and (root/path).is_file(), path
    print('Referencias verificadas. Eventos:', len(ids), 'Personajes:', len(db['localCards']))
    print('Revisar:', {k:len(v) for k,v in read(data/'faltantes.json').items()})


if __name__ == '__main__':
    verify()
