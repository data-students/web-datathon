# Seeds a THROWAWAY PocketBase database for the k6 tests: 500 participants with
# a place, in 130 teams, 40 staff, and every team signed up to present. Straight
# through SQL, so no app hook runs and no email is even attempted. Every account
# is @datathon.test, a domain that cannot receive mail (RFC 6761).
#
#   python3 seed.py <fresh dir>/pb_data/data.db [checked-in people]
#
# Refuses a database under backend/pb_data, or one that already has users.
import json
import os
import secrets
import sqlite3
import sys

db = os.path.realpath(sys.argv[1])
checked_in = int(sys.argv[2]) if len(sys.argv) > 2 else 500
if '/backend/pb_data' in db or '/deploy/' in db:
    sys.exit('refusing: that is not a throwaway database')
c = sqlite3.connect(db)
if c.execute('select count(*) from users').fetchone()[0] > 0:
    sys.exit('refusing: this database already has users')

T = '2026-11-09 09:00:00.000Z'
key = lambda: secrets.token_hex(25)

for s in range(40):
    c.execute(
        'insert into admins (id,email,emailVisibility,password,tokenKey,verified,created,updated) values (?,?,?,?,?,?,?,?)',
        (f'loadstaff{s:06d}', f'staff{s:02d}@datathon.test', 0, '', key(), 1, T, T),
    )
for i in range(500):
    uid = f'load{i:011d}'
    c.execute(
        'insert into users (id,email,emailVisibility,password,tokenKey,verified,status,submitted_at,created,updated) values (?,?,?,?,?,?,?,?,?,?)',
        (uid, f'p{i:03d}@datathon.test', 0, '', key(), 1, 'VERIFIED', T, T, T),
    )
    c.execute(
        'insert into profiles (id,uid,name) values (?,?,?)',
        (f'lp{i:013d}', uid, f'Persona {i}'),
    )
    if i < checked_in:
        c.execute('insert into attendance (id,uid,recorder,created) values (?,?,?,?)', (f'la{i:013d}', uid, 'loadstaff000000', T))

challenges = ['loadchal0000001', 'loadchal0000002', 'loadchal0000003']
for cid, name in zip(challenges, ['Challenge A', 'Challenge B', 'Challenge C']):
    c.execute('insert into challenges (id,name,description,link,created,updated) values (?,?,?,?,?,?)', (cid, name, '', '', T, T))

at = 0
for t in range(130):
    size = 4 if t < 110 else 3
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
assert at == 500
c.commit()
print(f'seeded a throwaway database: 500 participants ({checked_in} checked in), 130 teams, 40 staff')
