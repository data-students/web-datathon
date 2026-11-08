# What the tickets work must never change: every row of every collection that
# existed before it, and their schema, hashed.
#
#   python3 snapshot.py <data.db> <out.json>             take a snapshot
#   python3 snapshot.py --compare <a.json> <b.json> [allowed,...]
#
# The comparison fails (exit 1) on any collection that changed and is not in
# the allowed list.
import hashlib
import json
import sqlite3
import sys

TICKETS = {
    'ticket_settings', 'vr_slots', 'vr_tickets', 'pitch_juries', 'pitch_presenters',
    'pitch_slots', 'ticket_audit', 'ticket_notifications', 'pitch_registrations', 'pitch_extra_slots',
    'vr_scores',
}


def snapshot(db, out):
    c = sqlite3.connect(db)
    result = {}
    for (name,) in c.execute('select name from _collections order by name'):
        if name in TICKETS or name.startswith('_'):
            continue
        rows = c.execute(f'select * from "{name}" order by id').fetchall()
        schema = c.execute(
            'select fields, indexes, listRule, viewRule, createRule, updateRule, deleteRule from _collections where name = ?',
            (name,),
        ).fetchone()
        digest = lambda x: hashlib.sha256(json.dumps(x, default=str).encode()).hexdigest()[:16]
        result[name] = {'rows': len(rows), 'data': digest(rows), 'schema': digest(schema)}
    result['_tickets_tables'] = sorted(
        TICKETS & {r[0] for r in c.execute("select name from sqlite_master where type = 'table'")}
    )
    json.dump(result, open(out, 'w'), indent=1, sort_keys=True)


def compare(a, b, allowed):
    a, b = json.load(open(a)), json.load(open(b))
    ok = True
    for name in sorted(k for k in a if not k.startswith('_')):
        same = a[name] == b.get(name)
        if not same and name not in allowed:
            ok = False
        print(f"  {'same   ' if same else 'CHANGED'} {name} ({a[name]['rows']} -> {b.get(name, {}).get('rows')} rows)"
              + ('' if same or name not in allowed else '   [expected]'))
    return ok


if sys.argv[1] == '--compare':
    sys.exit(0 if compare(sys.argv[2], sys.argv[3], set(sys.argv[4].split(',')) if len(sys.argv) > 4 else set()) else 1)
snapshot(sys.argv[1], sys.argv[2])
