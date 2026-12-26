"""Stand-in for the parts of the AIOStreams Jellyfin API the page uses. All data is made up.

Flags: --nocors (send no CORS headers), --throttle (answer one request with 429),
--slow (delay adding items, so Stop can be tested), --quick (Quick Connect sign-in),
--aiometadata (Quick Connect, IDs written back with dashes, unknown movies left out
of playlists, and an address that must include the user's ID).
"""
import json, re, sys, time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

KEY = 'test-jellyfin-key'
PLAYLISTS, HITS, COUNT = {}, [], {'playlist': 0, 'request': 0}
META = '--aiometadata' in sys.argv
SIGN_IN = META or '--quick' in sys.argv
QUICK = {'polls': 0}


def dashed(i):
    return '-'.join((i[:8], i[8:12], i[12:16], i[16:20], i[20:])) if META else i


def playable(ids):
    ids = [i.replace('-', '') for i in ids]
    return [i for i in ids if not (META and bytes.fromhex(i)[1] >> 4 == 1 and decode(i) in UNKNOWN_MOVIES)]

# show: {season: number of episodes}
SHOWS = {
    'tt9000001': {0: 2, 1: 4, 2: 4},
    'tt9000002': {0: 2, 1: 4, 2: 4},
    'tmdb:777': {0: 2, 1: 4, 2: 4},
    'tt9000003': {1: 4},                 # episode 3 is missing
    'tt9000004': {1: 4, 2: 4},           # season 2 episodes 3 and 4 have not aired
    'tt9000005': {},                     # no metadata
    'tt9100001': {1: 450}, 'tt9100002': {1: 450}, 'tt9100003': {1: 450},
    'tt9200001': {1: 1200},              # longer than one playlist
}
UNKNOWN_MOVIES = {'tt0000086'}
ERRORS = {'tt9300001': 404, 'tt9300002': 500}


def decode(item_id):
    b = bytes.fromhex(item_id)
    number = int.from_bytes(b[3:9], 'big')
    return 'tmdb:%d' % number if b[1] & 15 == 2 else 'tt%07d' % number


def episode_id(ref, season, episode):
    tmdb = ref.startswith('tmdb:')
    head = bytes([0xa1, (4 << 4) | (2 if tmdb else 1), 2])
    number = int(ref[5:] if tmdb else ref[2:])
    return (head + number.to_bytes(6, 'big') + season.to_bytes(2, 'big') + episode.to_bytes(2, 'big')).ljust(16, b'\0').hex()


def episodes(ref):
    out = []
    for season, count in SHOWS.get(ref, {}).items():
        for e in range(1, count + 1):
            if ref == 'tt9000003' and e == 3:
                continue
            unaired = ref == 'tt9000004' and season == 2 and e > 2
            out.append({'Id': dashed(episode_id(ref, season, e)), 'Name': 'Title %d-%d' % (season, e),
                        'ParentIndexNumber': season, 'IndexNumber': e, 'LocationType': 'FileSystem',
                        'PremiereDate': '2099-01-01T00:00:00Z' if unaired else '2020-01-01T00:00:00Z'})
    return out


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def send(self, code, body=None, headers={}):
        self.send_response(code)
        if '--nocors' not in sys.argv:
            self.send_header('Access-Control-Allow-Origin', self.headers.get('Origin') or '*')
            self.send_header('Access-Control-Allow-Methods', 'GET,POST,DELETE,OPTIONS')
            self.send_header('Access-Control-Allow-Headers', 'Content-Type, Authorization')
            self.send_header('Access-Control-Expose-Headers', 'Retry-After')
        for key, value in headers.items():
            self.send_header(key, value)
        data = b'' if body is None else json.dumps(body).encode()
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):
        self.send(204)

    def do_GET(self):
        self.handle_api('GET')

    def do_POST(self):
        self.handle_api('POST')

    def do_DELETE(self):
        self.handle_api('DELETE')

    def handle_api(self, method):
        url = urlparse(self.path)
        query = {k.lower(): v[0] for k, v in parse_qs(url.query).items()}
        path = url.path.replace('/jellyfin', '', 1)
        if META:
            if not path.startswith('/test-user/'):
                return self.send(404, {'Message': 'unknown'})
            path = path.replace('/test-user', '', 1)
        length = int(self.headers.get('Content-Length') or 0)
        body = json.loads(self.rfile.read(length)) if length else {}

        if path == '/System/Info/Public':
            return self.send(200, {'ServerName': 'AIOMetadata' if META else 'AIOStreams',
                                   'ProductName': 'Stand-in', 'Version': '0'})
        if SIGN_IN and path == '/QuickConnect/Initiate':
            QUICK['polls'] = 0
            return self.send(200, {'Code': '123456', 'Secret': 'test-secret', 'Authenticated': False})
        if SIGN_IN and path == '/QuickConnect/Connect':
            QUICK['polls'] += 1          # approved on the second look
            return self.send(200, {'Authenticated': QUICK['polls'] > 1})
        if SIGN_IN and path == '/Users/AuthenticateWithQuickConnect':
            return self.send(200, {'AccessToken': KEY, 'User': {'Id': 'a' * 32, 'Name': 'Owner'}})
        if self.headers.get('Authorization') != 'MediaBrowser Token="%s"' % KEY:
            return self.send(401, {'Message': 'no'})
        COUNT['request'] += 1
        if '--throttle' in sys.argv and COUNT['request'] == 10:
            return self.send(429, {}, {'Retry-After': '1'})
        if path == '/_hits':             # for tests only: what was asked since last time
            seen = HITS[:]
            HITS.clear()
            return self.send(200, seen)
        HITS.append('%s %s' % (method, path))
        if '--slow' in sys.argv and method == 'POST' and path.endswith('/Items'):
            time.sleep(0.3)

        if path == '/Users':
            return self.send(200, [{'Id': 'a' * 32, 'Name': 'Owner'}, {'Id': 'b' * 32, 'Name': 'Kiddo'}])
        if path == '/Items' and query.get('includeitemtypes') == 'Playlist':
            return self.send(200, {'Items': [{'Id': dashed(k), 'Name': v['name']} for k, v in PLAYLISTS.items()]})
        if path == '/Items' and method == 'GET':
            return self.send(200, {'Items': [{'Id': dashed(i), 'Name': 'A movie', 'Type': 'Movie'} for i in query['ids'].split(',')
                                             if decode(i) not in UNKNOWN_MOVIES]})
        if method == 'DELETE':
            PLAYLISTS.pop(path.split('/')[-1].replace('-', ''), None)
            return self.send(204)
        match = re.match(r'/Shows/(\w+)/Episodes', path)
        if match:
            ref = decode(match[1])
            if ref in ERRORS:
                return self.send(ERRORS[ref], {'Message': 'made-up error'})
            return self.send(200, {'Items': episodes(ref)})
        if path == '/Playlists':
            COUNT['playlist'] += 1
            new_id = '%032x' % COUNT['playlist']
            PLAYLISTS[new_id] = {'name': body['Name'], 'items': []}
            return self.send(200, {'Id': dashed(new_id)})
        match = re.match(r'/Playlists/([\w-]+?)(/Items)?$', path)
        if match:
            match = (None, match[1].replace('-', ''), match[2])
        if match and match[1] in PLAYLISTS:
            playlist = PLAYLISTS[match[1]]
            if match[2] and method == 'POST':
                playlist['items'] += [i for i in playable(query['ids'].split(',')) if i not in playlist['items']]
                return self.send(204)
            if method == 'POST':
                playlist['items'] = list(dict.fromkeys(playable(body['Ids'])))[:1000]
                return self.send(204)
            return self.send(200, {'ItemIds': [dashed(i) for i in playlist['items']]})
        self.send(404, {'Message': 'unknown'})


server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
print('PORT', server.server_port, flush=True)
server.serve_forever()
