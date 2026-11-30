# Samples one process's CPU and memory once a second until it is told to stop.
#   python3 sampler.py <pid> <out.json>
import json
import os
import signal
import sys
import time

pid, out = sys.argv[1], sys.argv[2]
tick = os.sysconf('SC_CLK_TCK')
stop = False
def on_term(*_):
    global stop
    stop = True
signal.signal(signal.SIGTERM, on_term)

def cpu():
    with open(f'/proc/{pid}/stat') as f:
        parts = f.read().rsplit(')', 1)[1].split()
    return (int(parts[11]) + int(parts[12])) / tick

def rss():
    with open(f'/proc/{pid}/status') as f:
        for line in f:
            if line.startswith('VmRSS:'):
                return int(line.split()[1]) / 1024
    return 0

samples = []
last, at = cpu(), time.time()
peak = 0
while not stop:
    time.sleep(1)
    try:
        now, t = cpu(), time.time()
        peak = max(peak, rss())
    except (FileNotFoundError, ProcessLookupError):
        break
    samples.append((now - last) / max(t - at, 0.001))
    last, at = now, t
busy = sorted(samples)
with open(out, 'w') as f:
    json.dump({
        'cores_avg': round(sum(samples) / max(len(samples), 1), 2),
        'cores_p95': round(busy[int(len(busy) * 0.95)] if busy else 0, 2),
        'cores_max': round(busy[-1] if busy else 0, 2),
        'rss_max_mb': round(peak),
    }, f)
