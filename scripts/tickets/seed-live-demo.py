# Prepares a THROWAWAY local backend for trying tickets by hand in the browser,
# in live mode: verified@datathon.test gets a team, a challenge, a check-in and
# the first talk done, and a few invented teams
# fill the queues. Straight through SQL: no hook runs, nobody is written to.
#
#   python3 scripts/tickets/seed-live-demo.py /tmp/datathon-prueba/pb_data/data.db
#
# Run it once, with the server stopped, after a first start with PB_DEV_SEED=true
# and ADMIN_EMAILS=staff@datathon.test (which create the accounts it builds on).
# Refuses anything that looks like a real database: a path under
# backend/pb_data, or any account that is not a @datathon.test one.
import json
import os
import secrets
import sqlite3
import sys

db = os.path.realpath(sys.argv[1])
if '/backend/pb_data' in db:
    sys.exit('refusing: that is the project database, not a throwaway one')
c = sqlite3.connect(db)
emails = [r[0] for r in c.execute('select email from users')] + [r[0] for r in c.execute('select email from admins')]
if not emails or any(not e.endswith('@datathon.test') for e in emails):
    sys.exit('refusing: this database has accounts that are not @datathon.test test accounts')
me = c.execute("select id from users where email = 'verified@datathon.test'").fetchone()
staff = c.execute("select id from admins where email = 'staff@datathon.test'").fetchone()
if not me or not staff:
    sys.exit('start the server once with PB_DEV_SEED=true ADMIN_EMAILS=staff@datathon.test first')
if c.execute('select count(*) from teams').fetchone()[0]:
    sys.exit('already prepared')
me, staff = me[0], staff[0]

T = '2026-10-21 18:00:00.000Z'
key = lambda: secrets.token_hex(25)


def user(uid, email):
    c.execute(
        'insert into users (id,email,emailVisibility,password,tokenKey,verified,status,created,updated) values (?,?,?,?,?,?,?,?,?)',
        (uid, email, 0, '', key(), 1, 'VERIFIED', T, T),
    )


def checked_in(uid):
    c.execute('insert into attendance (id,uid,recorder,created) values (?,?,?,?)', ('at' + uid[-13:], uid, staff, T))


for cid, name in [('demochal0000001', 'Challenge A'), ('demochal0000002', 'Challenge B')]:
    c.execute('insert into challenges (id,name,description,link,created,updated) values (?,?,?,?,?,?)', (cid, name, '', '', T, T))

# Your team: you and two invented teammates, on Challenge A.
mates = []
for k in (1, 2):
    uid = f'demomate0000{k:03d}'
    user(uid, f'company{k}@datathon.test')
    mates.append(uid)
c.execute(
    'insert into teams (id,code,name,leader,team_members,challenge,created,updated) values (?,?,?,?,?,?,?,?)',
    ('demoteam0000000', 'DEMO0', 'El meu equip', me, json.dumps(mates), 'demochal0000001', T, T),
)
for uid in [me] + mates:
    checked_in(uid)
# The first talk done.
c.execute(
    'insert into mission_scans (id,uid,mission,recorder,claimed_at,created,updated) values (?,?,?,?,?,?,?)',
    ('demoscan0000000', me, 'xerrada1', staff, '', T, T),
)

# Five invented teams, so both juries have a queue.
for t in range(1, 6):
    members = []
    for k in range(3):
        uid = f'demo{t:02d}user{k:05d}'
        user(uid, f'equip{t}.{k}@datathon.test')
        checked_in(uid)
        members.append(uid)
    c.execute(
        'insert into teams (id,code,name,leader,team_members,challenge,created,updated) values (?,?,?,?,?,?,?,?)',
        (f'demoteam{t:07d}', f'DEMO{t}', f'Equip {t}', members[0], json.dumps(members[1:]),
         'demochal0000001' if t <= 2 else 'demochal0000002', T, T),
    )
    # Signed up to present; yours is not, so you can try it (staff keep it open).
    c.execute(
        'insert into pitch_registrations (id,team,challenge,registered_by,created,updated) values (?,?,?,?,?,?)',
        (f'demoreg{t:08d}', f'demoteam{t:07d}', 'demochal0000001' if t <= 2 else 'demochal0000002', members[0], T, T),
    )
c.commit()
print('ready: log in as verified@datathon.test (datathon123) and as staff@datathon.test (code by email)')
