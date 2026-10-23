# Seeds a THROWAWAY PocketBase database at the size of the event, for the load
# test (load.mjs): 450 participants with a place, all checked in, in 129 teams
# (63 of four and 66 of three) over 3 challenges, every team signed up to
# present, and 40 staff accounts. Straight through SQL, so no app hook runs and
# no email is even attempted. All accounts are @datathon.test.
#
#   python3 scripts/tickets/seed-load.py /tmp/<fresh dir>/pb_data/data.db
#
# Refuses anything that looks like a real database: a path under
# backend/pb_data, or a database that already has users.
import json
import os
import secrets
import sqlite3
import sys

db = os.path.realpath(sys.argv[1])
if '/backend/pb_data' in db:
    sys.exit('refusing: that is the project database, not a throwaway one')
c = sqlite3.connect(db)
if c.execute('select count(*) from users').fetchone()[0] > 0:
    sys.exit('refusing: this database already has users')

T = '2026-10-23 18:00:00.000Z'
key = lambda: secrets.token_hex(25)

for s in range(40):
    c.execute(
        'insert into admins (id,email,emailVisibility,password,tokenKey,verified,created,updated) values (?,?,?,?,?,?,?,?)',
        (f'loadstaff{s:06d}', f'staff{s:02d}@datathon.test', 0, '', key(), 1, T, T),
    )
for i in range(450):
    uid = f'load{i:011d}'
    c.execute(
        'insert into users (id,email,emailVisibility,password,tokenKey,verified,status,created,updated) values (?,?,?,?,?,?,?,?,?)',
        (uid, f'p{i:03d}@datathon.test', 0, '', key(), 1, 'VERIFIED', T, T),
    )
    c.execute('insert into attendance (id,uid,recorder,created) values (?,?,?,?)', (f'la{i:013d}', uid, 'loadstaff000000', T))
challenges = ['loadchal0000001', 'loadchal0000002', 'loadchal0000003']
for cid, name in zip(challenges, ['Challenge A', 'Challenge B', 'Challenge C']):
    c.execute('insert into challenges (id,name,description,link,created,updated) values (?,?,?,?,?,?)', (cid, name, '', '', T, T))
at = 0
for t in range(129):
    size = 4 if t < 63 else 3
    members = [f'load{k:011d}' for k in range(at, at + size)]
    at += size
    challenge = challenges[t % 3]
    c.execute(
        'insert into teams (id,code,name,leader,team_members,challenge,created,updated) values (?,?,?,?,?,?,?,?)',
        (f'loadteam{t:07d}', f'l{t:04d}', f'Equip {t}', members[0], json.dumps(members[1:]), challenge, T, T),
    )
    c.execute(
        'insert into pitch_registrations (id,team,challenge,registered_by,created,updated) values (?,?,?,?,?,?)',
        (f'loadreg{t:08d}', f'loadteam{t:07d}', challenge, members[0], T, T),
    )
assert at == 450
c.commit()
print('seeded a throwaway database: 450 participants, 129 teams, 40 staff')
