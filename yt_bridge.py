import http.server, socketserver, urllib.parse, subprocess, os, hashlib
CACHE_DIR = '/tmp/sb_cache'
os.makedirs(CACHE_DIR, exist_ok=True)

class Handler(http.server.BaseHTTPRequestHandler):
    def _prepare(elf):
        p = urllib.parse.urlparse(elf.path)
        if p.path != '/stream':
            elf.send_response(404); elf.end_headers(); return None
        q = urllib.parse.parse_qs(p.query).get('q', [''])[0].strip()
        if not q:
            elf.send_response(400); elf.end_headers(); return None
        key = hashlib.md5(q.encode('utf-8')).hexdigest()
        path = os.path.join(CACHE_DIR, f'{key}.mp3')
        if not os.path.exists(path) or os.path.getsize(path) < 10000:
            files = sorted([os.path.join(CACHE_DIR, f) for f in os.listdir(CACHE_DIR)], key=os.path.getmtime)
            for old in files[:-4]:
                try: os.remove(old)
                except OSError: pass
            tgt = q if q.startswith(('http://', 'https://')) else f'ytsearch1:{q}'
            cmd = ['/usr/local/bin/yt-dlp-real', '--extractor-args', 'youtube:player_client=android,web', '--no-playlist', '--match-filter', 'duration < 900', '-f', 'bestaudio[abr<=96]/bestaudio/best', '-x', '--audio-format', 'mp3', '--audio-quality', '5', '--postprocessor-args', 'ffmpeg:-ar 48000 -b:a 96k', '-o', path, tgt]
            subprocess.run(cmd, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        return path if os.path.exists(path) and os.path.getsize(path) > 10000 else None

    def do_HEAD(elf):
        p = elf._prepare()
        if p:
            elf.send_response(200); elf.send_header('Content-Type', 'audio/mpeg'); elf.send_header('Content-Length', str(os.path.getsize(p))); elf.end_headers()
        else: elf.send_response(500); elf.end_headers()

    def do_GET(elf):
        p = elf._prepare()
        if p:
            elf.send_response(200); elf.send_header('Content-Type', 'audio/mpeg'); elf.send_header('Content-Length', str(os.path.getsize(p))); elf.end_headers()
            with open(p, 'rb') as f: elf.wfile.write(f.read())
        else: elf.send_response(500); elf.end_headers()

    def log_message(elf, *a): pass

class Server(socketserver.ThreadingMixIn, http.server.HTTPServer): daemon_threads = True
Server(('127.0.0.1', 8099), Handler).serve_forever()
