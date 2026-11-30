# What the throwaway server left behind after one run: errors it logged, mail
# it handed to the sink and the rows that prove a notice was recorded.
#   python3 collect.py <run dir> <out.json> <k6 exit> <rules> <venue> <cpus>
import collections
import json
import os
import sqlite3
import sys

run, out, rc, rules, venue, cpus = sys.argv[1:7]
meta = {'k6_exit': int(rc), 'rules': rules, 'venue_ip': venue == '1', 'cpus': cpus}

logs = sqlite3.connect(os.path.join(run, 'pb_data/auxiliary.db'))
rows = logs.execute("select message, data from _logs where level >= 8").fetchall()
meta['server_error_logs'] = len(rows)
meta['server_error_top'] = collections.Counter(m for m, _ in rows).most_common(5)
meta['database_locked_logs'] = sum('locked' in (d or '') or 'busy' in (d or '') for _, d in rows)

data = sqlite3.connect(os.path.join(run, 'pb_data/data.db'))
def count(table):
    return data.execute(f'select count(*) from {table}').fetchone()[0]
meta['rows'] = {t: count(t) for t in ('vr_tickets', 'attendance', 'mission_scans', 'mission_notifications', 'ticket_notifications', '_externalAuths')}
meta['notice_rows'] = [r[0] for r in data.execute('select mission from mission_notifications')]

box = os.path.join(run, 'mailbox')
mails = sorted(os.listdir(box)) if os.path.isdir(box) else []
to = set()
for name in mails:
    with open(os.path.join(box, name), errors='replace') as f:
        first = f.readline()
    to.update(a.strip() for a in first.split(':', 1)[1].split(','))
meta['mails'] = len(mails)
meta['mail_outside_test_domain'] = sorted(a for a in to if not a.endswith('@datathon.test'))
if mails:
    times = [os.path.getmtime(os.path.join(box, n)) for n in mails]
    meta['mail_seconds'] = round(max(times) - min(times), 1)

json.dump(meta, open(out, 'w'), indent=1)
