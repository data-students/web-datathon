# Turns one results folder into Markdown tables.
#   python3 report.py <results dir>
import glob
import json
import os
import sys

d = sys.argv[1]

def load(path):
    try:
        return json.load(open(path))
    except (OSError, ValueError):
        return {}

KINDS = ['read', 'write', 'auth', 'peak']
print('| Prueba | Reqs | RPS | Fallos | 429 | 5xx | p95 lectura | p95 escritura | p95 login | p95 pico | Umbrales | CPU media / pico (núcleos) | RSS máx |')
print('|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|---:|---:|')
for path in sorted(glob.glob(os.path.join(d, '*.json'))):
    name = os.path.basename(path)[:-5]
    if '.' in name:
        continue
    s, cpu, meta = load(path), load(f'{d}/{name}.cpu.json'), load(f'{d}/{name}.meta.json')
    m = s.get('metrics', {})
    val = lambda key, f: m.get(key, {}).get('values', {}).get(f)
    ms = lambda kind: (lambda v: f'{v:.0f} ms' if v is not None else '–')(val(f'http_req_duration{{kind:{kind}}}', 'p(95)'))
    broken = [f'{k}: {t}' for k, v in m.items() for t, r in v.get('thresholds', {}).items() if not r.get('ok')]
    failed = val('http_req_failed', 'rate') or 0
    print(f"| {name} | {val('http_reqs', 'count') or 0:.0f} | {val('http_reqs', 'rate') or 0:.0f} | {failed * 100:.2f} % | {val('rate_limited', 'count') or 0:.0f} | {val('server_errors', 'count') or 0:.0f} | "
          f"{ms('read')} | {ms('write')} | {ms('auth')} | {ms('peak')} | {'OK' if not broken else 'FALLA (' + str(len(broken)) + ')'} | {cpu.get('cores_avg', '–')} / {cpu.get('cores_max', '–')} | {cpu.get('rss_max_mb', '–')} MB |")

print('\n### Umbrales incumplidos\n')
for path in sorted(glob.glob(os.path.join(d, '*.json'))):
    name = os.path.basename(path)[:-5]
    if '.' in name:
        continue
    for k, v in load(path).get('metrics', {}).items():
        for t, r in v.get('thresholds', {}).items():
            if not r.get('ok'):
                print(f'- {name}: `{k}` `{t}`')

print('\n### Por endpoint\n')
print('| Prueba | Endpoint | Reqs | p50 | p95 | p99 | máx | Fallos |')
print('|---|---|---:|---:|---:|---:|---:|---:|')
for path in sorted(glob.glob(os.path.join(d, '*.json'))):
    name = os.path.basename(path)[:-5]
    if '.' in name:
        continue
    m = load(path).get('metrics', {})
    for key in sorted(m):
        if not key.startswith('http_req_duration{name:') or 'setup' in key:
            continue
        ep = key[len('http_req_duration{name:'):-1]
        v = m[key]['values']
        fail = m.get(f'http_req_failed{{name:{ep}}}', {}).get('values', {}).get('rate', 0)
        print(f"| {name} | {ep} | {v.get('count', 0):.0f} | {v['med']:.0f} | {v['p(95)']:.0f} | {v['p(99)']:.0f} | {v['max']:.0f} | {fail * 100:.2f} % |")

print('\n### Servidor y avisos\n')
for meta_path in sorted(glob.glob(os.path.join(d, '*.meta.json'))):
    name = os.path.basename(meta_path)[:-10]
    meta = load(meta_path)
    mock = load(f'{d}/{name}.mock.json')
    s = load(f'{d}/{name}.json').get('metrics', {})
    outcomes = {k[8:]: v['values'].get('count') for k, v in s.items() if k.startswith('outcome_')}
    print(f"- **{name}**: errores en log {meta.get('server_error_logs')} (bloqueos BD {meta.get('database_locked_logs')}), filas {meta.get('rows')}, correos {meta.get('mails')} "
          f"(fuera de .test: {meta.get('mail_outside_test_domain')}, en {meta.get('mail_seconds', '–')} s), posts mock {len(mock.get('posts') or [])}, resultados {outcomes or '–'}, top {meta.get('server_error_top')}")
    for post in mock.get('posts') or []:
        print(f"  - {post['at']} {post['status']} sin menciones={post['noMentions']}: {post['content']}")
