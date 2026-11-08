# A local SMTP sink for tests: accepts every message on 127.0.0.1 and writes it
# to a folder. It relays nothing anywhere — mail handed to it goes no further.
#
#   python3 smtp_sink.py <port> <folder>
import socket, sys, threading, os, itertools

port, outdir = int(sys.argv[1]), sys.argv[2]
os.makedirs(outdir, exist_ok=True)
counter = itertools.count(len(os.listdir(outdir)) + 1)

def serve(conn):
    f = conn.makefile('rb')
    send = lambda s: conn.sendall((s + '\r\n').encode())
    send('220 sink ready')
    rcpt = []
    try:
        while True:
            line = f.readline()
            if not line:
                return
            cmd = line.decode(errors='replace').strip()
            up = cmd.upper()
            if up.startswith('EHLO') or up.startswith('HELO'):
                send('250 sink')
            elif up.startswith('MAIL FROM'):
                rcpt = []
                send('250 ok')
            elif up.startswith('RCPT TO'):
                rcpt.append(cmd.split(':', 1)[1].strip().strip('<>'))
                send('250 ok')
            elif up == 'DATA':
                send('354 go ahead')
                body = []
                while True:
                    l = f.readline()
                    if l in (b'.\r\n', b'.\n', b''):
                        break
                    body.append(l)
                n = next(counter)
                with open(os.path.join(outdir, f'{n:04d}.eml'), 'wb') as out:
                    out.write(('X-Sink-To: ' + ','.join(rcpt) + '\r\n').encode())
                    out.writelines(body)
                send('250 stored')
            elif up == 'QUIT':
                send('221 bye')
                return
            else:
                send('250 ok')
    finally:
        conn.close()

s = socket.socket()
s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
s.bind(('127.0.0.1', port))
s.listen(50)
print('sink listening', flush=True)
while True:
    c, _ = s.accept()
    threading.Thread(target=serve, args=(c,), daemon=True).start()
