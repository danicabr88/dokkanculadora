import http.client
import json
import re
import sys
import os
import threading
import time
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path

root = Path(__file__).resolve().parent
data = root / 'datos'
data.mkdir(exist_ok=True)
local = threading.local()
errors = []
limited = set()
retry_after = {}
refresh = '--actualizar' in sys.argv


def save(path, content):
    path.parent.mkdir(parents=True, exist_ok=True)
    tmp = path.with_suffix(f'.{os.getpid()}.{threading.get_ident()}.tmp')
    tmp.write_bytes(content)
    tmp.replace(path)


def download(path, url, renew=False):
    endpoint = url.split('?')[0] if url.startswith('api/') else 'assets'
    if endpoint not in limited and (not path.exists() or renew):
        for attempt in range(3):
            try:
                if not getattr(local, 'conn', None):
                    local.conn = http.client.HTTPSConnection('api.dokkandb.com', timeout=25)
                local.conn.request('GET', '/' + url, headers={
                    'User-Agent': 'Mozilla/5.0', 'Origin': 'https://www.dokkandb.com',
                    'Referer': 'https://www.dokkandb.com/'})
                response = local.conn.getresponse()
                content = response.read()
                if response.status != 200:
                    raise ValueError(response.status)
                if path.suffix == '.png':
                    if content.startswith(b'RIFF') and content[8:12] == b'WEBP':
                        path = path.with_suffix('.webp')
                    elif not content.startswith(b'\x89PNG') or b'IEND' not in content[-12:]:
                        raise ValueError('PNG')
                elif not json.loads(content):
                    raise ValueError('vacío')
                elif path.parent.name == 'formas' and str(json.loads(content)[0]['id']) != path.stem:
                    raise ValueError('ID de forma incorrecto')
                elif path.parent.name == 'etapas':
                    content = compact(battles(json.loads(content)[0]))
                save(path, content)
                break
            except Exception as exc:
                local.conn = None
                if str(exc) == '429':
                    limited.add(endpoint)
                    wait = response.getheader('Retry-After', '60')
                    retry_after[endpoint] = max(60, int(wait) if wait.isdigit() else 60)
                    errors.append([endpoint, '429'])
                    break
                if str(exc) in ('400', '404', '504', 'vacío') or attempt == 2:
                    errors.append([url, str(exc)])
                    break
                time.sleep(1)
    if path.suffix == '.json' and path.exists():
        return json.loads(path.read_bytes())
    return []


def api(key, route, renew=False):
    return download(data / (key + '.json'), 'api/' + route, renew)


def slug(name):
    return re.sub('[^a-z0-9]+', '-', name.lower()).strip('-')[:60]


def detail(event):
    i = event['id']
    return api(f'eventos/{i}', f'event-details?code={i}&search_term=', refresh)


def stage(pair):
    i, j = pair
    return api(f'etapas/{i}-{j}', f'event-stats?code={i}&code2={j}')


def profile(i):
    api(f'fichas/{i}', f'card?code={i}')
    api(f'estadisticas/{i}', f'card-stats-with-hp?p_card_id={i}')


def update_forms(changed=()):
    forms = {}
    renew = set()
    for path in (data/'fichas').glob('*.json'):
        for card in read(path):
            names = card.get('transformation_names') or []
            for n, key in enumerate(card.get('transformation_ids') or []):
                forms[key] = names[n] if n < len(names) else None
                if card['id'] in changed:
                    renew.add(key)
    def fetch(i):
        rows = api(f'formas/{i}', f'card?code={i}', i in renew)
        if rows and rows[0]['id'] == i:
            picture((str(i)[:-1]+'0', forms[i] or rows[0]['name']))
    with ThreadPoolExecutor(4) as pool:
        list(pool.map(fetch, sorted(forms, reverse=True)))


def picture(pair):
    i, name = pair
    download(root / f'imagenes/personajes/{i}-{slug(name)}.png',
             f'assets/character/thumb/card_{i}_thumb_folder/card_{i}_thumb.png')


def banner(event):
    label = f"{event['id']}-{slug(event['name'])}"
    target = root / f'imagenes/eventos/{label}/{label}.png'
    for key in ('banner_image_path', 'listbutton_image_path', 'event_image_path'):
        path = event.get(key)
        if path and 'dummy_image' not in path:
            download(target, 'assets/mirror/' + path, refresh)
            if target.exists() or target.with_suffix('.webp').exists():
                return


def compact(value):
    return json.dumps(value, separators=(',', ':')).encode()


def battles(stats):
    events = ((stats.get('payload') or {}).get('sugoroku') or {}).get('events') or {}
    values = events.values() if isinstance(events, dict) else events
    result = []
    for obj in values:
        content = (obj or {}).get('content')
        if isinstance(content, dict) and isinstance(content.get('enemies'), list):
            result.append(content['enemies'])
    if not result and stats.get('enemy_info'):
        info = stats['enemy_info']
        if isinstance(info, str):
            info = json.loads(info)
        for battle in (info or {}).get('battles') or []:
            result.append([r.get('enemies') or [] for r in battle['rounds']])
    return {'battles': result}


def read(path, default=None):
    return json.loads(path.read_bytes()) if path.exists() else default


def collect():
    ai = set()
    ids, skills, domains = set(), set(), set()
    for path in (data/'etapas').glob('*.json'):
        rows = read(path)
        if isinstance(rows, list):
            rows = battles(rows[0])
            save(path, compact(rows))
        for battle in rows['battles']:
            for phase in battle:
                for enemy in phase:
                    ids.add(enemy['card_id'])
                    if enemy.get('ai_type') is not None:
                        ai.add(enemy['ai_type'])
                    skills.update(enemy.get('enemy_skill_ids') or [])
                    if enemy.get('enemy_round_skill_set_id'):
                        domains.add(enemy['enemy_round_skill_set_id'])
    return ids, skills, domains, sorted(ai)


def batch(args):
    route, ids = args
    param = 'code' if route == 'super-attacks' else 'ids'
    if route == 'enemy-ai-conditions-by-ai-types':
        param = 'ai_types'
    url = route+'?'+param+'='+','.join(map(str, ids))
    from tempfile import TemporaryDirectory
    with TemporaryDirectory() as tmp:
        return download(Path(tmp)/'lote.json', 'api/'+url)


def enrich():
    ids, skills, domains, ai = collect()
    rules = {r['id']:r for r in read(data/'ia.json', [])}
    seen = set()
    while ai:
        group, ai = ai[:100], ai[100:]
        seen.update(group)
        rows = batch(('enemy-ai-conditions-by-ai-types', group))
        if rows:
            updated = {r['ai_type'] for r in rows}
            rules = {k:r for k,r in rules.items() if r['ai_type'] not in updated}
            rules.update({r['id']:r for r in rows})
        following = {r['next_ai_type'] for r in rules.values()
                     if r['ai_type'] in group and r.get('next_ai_type')}
        ai.extend(sorted(following - seen - set(ai)))
    save(data/'ia.json', compact(list(rules.values())))
    print('Enemigos, habilidades, dominios', len(ids), len(skills), len(domains), flush=True)
    with ThreadPoolExecutor(4) as pool:
        for route, keys in [('cards-by-ids', ids), ('super-attacks', ids), ('enemy-skills-by-ids', skills)]:
            path = data/(route+'.json')
            result = read(path, {})
            pending = sorted(keys - set(map(int, result)))
            groups = [pending[n:n+50] for n in range(0, len(pending), 50)]
            for rows in pool.map(batch, [(route, group) for group in groups]):
                for row in rows:
                    if route == 'super-attacks':
                        group = result.setdefault(str(row['card_id']), [])
                        if row not in group:
                            group.append(row)
                    else:
                        result[str(row['id'])] = row
            save(path, compact(result))
            print(route, len(result), flush=True)
        for i in domains:
            api(f'dominios/{i}', f'domain-effects?p_code={i}&revision=territory-calculator-v1')
        pics = {str(c.get('resource_id') or c['id'])[:-1]+'0': c['name']
                for c in read(data/'cards-by-ids.json').values()}
        done = {p.name.split('-')[0] for p in (root/'imagenes/personajes').glob('*.png')}
        list(pool.map(picture, [(i, n) for i, n in pics.items() if i not in done]))


def run():
    events = api('eventos', 'events-all', refresh)
    if not events or errors:
        raise SystemExit('Catálogo de eventos inaccesible. Se conserva la copia local.')
    previous = read(data/'versiones.json', {})
    cards = {}
    for page in range(1, 50):
        rows = api(f'catalogo/{page}', f'cards-catalog-with-transformations?chunk={page}&chunk_size=1000', refresh)
        if not rows or errors:
            raise SystemExit('Catálogo de personajes incompleto. Se conserva la versión publicada.')
        cards.update({c['id']: c for c in rows})
        if len(rows) < 1000:
            break
    print(len(events), len(cards), errors[:3], flush=True)
    pictures = {str(c.get('resource_id') or c['id'])[:-1]+'0': c['name'] for c in cards.values()}
    with ThreadPoolExecutor(4) as pool, ThreadPoolExecutor(4) as assets:
        banners = assets.map(banner, events)
        images = assets.map(picture, pictures.items())
        details = pool.map(detail, events)
        stages = [(d['id'], s['stage_id']) for rows in details for d in rows
                  for q in d['quests'] for s in q['stages']]
        print(len(stages), len(errors), errors[:3], flush=True)
        for n, _ in enumerate(pool.map(stage, stages)):
            if n % 500 == 0:
                print('etapas', n, len(errors), flush=True)
        versions = {str(i): c.get('open_at_update') for i,c in cards.items()}
        changed = {i for i in cards if str(i) in previous and previous[str(i)] != versions[str(i)]}
        def update_card(i):
            if i in changed:
                api(f'fichas/{i}', f'card?code={i}', True)
                api(f'estadisticas/{i}', f'card-stats-with-hp?p_card_id={i}', True)
            else:
                profile(i)
            real = cards[i].get('real_id')
            if real and real != i and not (data/f'fichas/{i}.json').exists():
                api(f'fichas/{real}', f'card?code={real}')
            if real and real != i and not (data/f'estadisticas/{i}.json').exists():
                api(f'referencias/{real}', f'cards-by-ids?ids={real}')
                api(f'estadisticas/{real}', f'card-stats-with-hp?p_card_id={real}')
        with ThreadPoolExecutor(2) as profiles:
            list(profiles.map(update_card, cards))
            for attempt in range(4):
                if 'api/card' not in limited:
                    break
                wait = retry_after['api/card']
                print('Pausa de', wait, 'segundos por límite de fichas', flush=True)
                time.sleep(wait)
                limited.remove('api/card')
                pending = [i for i in cards if not (data/f'fichas/{i}.json').exists()]
                list(profiles.map(profile, pending))
        update_forms(changed)
        if not any(url.startswith(('api/card',)) for url,_ in errors):
            save(data/'versiones.json', compact(versions))
        list(banners)
        list(images)



if __name__ == '__main__':
    from generar import generate
    run()
    enrich()
    save(data/'pendientes.json', compact(errors))
    generate()
    if limited:
        print('Límite de peticiones. Reanudar más tarde:', sorted(limited))
        sys.exit(1)
