# Seeds a THROWAWAY PocketBase database for the tickets checks, straight through
# SQL, so no app hook runs: no profile is created and no welcome email is even
# attempted.
#
#   python3 scripts/tickets/seed.py /tmp/<fresh dir>/pb_data/data.db [--registered]
#
# --registered also signs every team up to present, for checks that start at the
# draw (test-notify.sh); test-local.sh signs them up through the endpoint instead.
#
# Refuses anything that looks like a real database: a path under
# backend/pb_data, or a database that already has users.
import json
import os
import secrets
import sqlite3
import sys

db = os.path.realpath(sys.argv[1])
registered = '--registered' in sys.argv[2:]
if '/backend/pb_data' in db:
    sys.exit('refusing: that is the project database, not a throwaway one')
c = sqlite3.connect(db)
if c.execute('select count(*) from users').fetchone()[0] > 0:
    sys.exit('refusing: this database already has users')

T = '2026-10-21 18:00:00.000Z'
key = lambda: secrets.token_hex(25)

c.execute(
    'insert into admins (id,email,emailVisibility,password,tokenKey,verified,created,updated) values (?,?,?,?,?,?,?,?)',
    ('staffadmin00001', 'staff@datathon.test', 0, '', key(), 1, T, T),
)
# 220 participants with a place, each with the first talk done.
for i in range(220):
    c.execute(
        'insert into users (id,email,emailVisibility,password,tokenKey,verified,status,created,updated) values (?,?,?,?,?,?,?,?,?)',
        (f'user{i:011d}', f'u{i:03d}@datathon.test', 0, '', key(), 1, 'VERIFIED', T, T),
    )
    c.execute(
        'insert into mission_scans (id,uid,mission,recorder,claimed_at,created,updated) values (?,?,?,?,?,?,?)',
        (f'ms{i:013d}', f'user{i:011d}', 'xerrada1', 'staffadmin00001', '', T, T),
    )
# One with a place who has already done the VR: no turn for them.
c.execute(
    'insert into users (id,email,emailVisibility,password,tokenKey,verified,status,created,updated) values (?,?,?,?,?,?,?,?,?)',
    ('userlocked00000', 'locked@datathon.test', 0, '', key(), 1, 'VERIFIED', T, T),
)
c.execute(
    'insert into mission_scans (id,uid,mission,recorder,claimed_at,created,updated) values (?,?,?,?,?,?,?)',
    ('mslocked0000000', 'userlocked00000', 'vr', 'staffadmin00001', '', T, T),
)
for cid, name in [('chal00000000001', 'Challenge A'), ('chal00000000002', 'Challenge B'), ('chal00000000003', 'Challenge C')]:
    c.execute('insert into challenges (id,name,description,link,created,updated) values (?,?,?,?,?,?)', (cid, name, '', '', T, T))
# Twelve teams of three: five on A, four on B, three on C.
challenges = ['chal00000000001'] * 5 + ['chal00000000002'] * 4 + ['chal00000000003'] * 3
for t in range(12):
    members = [f'user{3 * t + k:011d}' for k in range(3)]
    c.execute(
        'insert into teams (id,code,name,leader,team_members,challenge,created,updated) values (?,?,?,?,?,?,?,?)',
        (f'team{t:011d}', f'c{t:04d}', f'Equip {t}', members[0], json.dumps(members[1:]), challenges[t], T, T),
    )
    if registered:
        c.execute(
            'insert into pitch_registrations (id,team,challenge,registered_by,created,updated) values (?,?,?,?,?,?)',
            (f'reg{t:012d}', f'team{t:011d}', challenges[t], members[0], T, T),
        )
    # Team 11 has nobody through the door: the draw must leave it out.
    if t != 11:
        for m in members:
            c.execute('insert into attendance (id,uid,recorder,created) values (?,?,?,?)', (f'at{m[4:]}', m, 'staffadmin00001', T))
c.commit()
print('seeded a throwaway database')
