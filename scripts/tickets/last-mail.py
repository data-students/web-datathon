# Shows the newest message in the local test mailbox (smtp_sink.py) as plain
# text: who it was for, the subject and the words — e.g. the staff login code.
#
#   python3 scripts/tickets/last-mail.py /tmp/datathon-prueba/correu [how many]
import email
import email.header
import html
import os
import re
import sys

folder = sys.argv[1]
count = int(sys.argv[2]) if len(sys.argv) > 2 else 1
files = sorted(f for f in os.listdir(folder) if f.endswith('.eml'))
if not files:
    sys.exit('the mailbox is empty')
for name in files[-count:]:
    message = email.message_from_bytes(open(os.path.join(folder, name), 'rb').read())
    subject = str(email.header.make_header(email.header.decode_header(message['Subject'] or '')))
    text = ''
    for part in message.walk():
        if part.get_content_type() == 'text/html':
            raw = part.get_payload(decode=True).decode(errors='replace')
            raw = re.sub(r'<style.*?</style>', '', raw, flags=re.S)
            text = re.sub(r'\s+', ' ', html.unescape(re.sub(r'<[^>]+>', ' ', raw))).strip()
    print(f'[{name}] to {message["X-Sink-To"]}\n  {subject}\n  {text[:600]}\n')
