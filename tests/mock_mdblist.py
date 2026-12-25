"""Stand-in for the parts of the MDBList API the page uses. All data is made up.

The response shape follows what the page expects. Like the real service, it
refuses the browser's preflight check, and prints a line if it gets one.
"""
import json
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

KEY = 'test-mdblist-key'

PAGE_1 = {
    'movies': [{'id': 11, 'rank': 1, 'title': 'Film A', 'ids': {'imdb': 'tt0000011', 'tmdb': 11}}],
    'shows': [{'id': 500, 'rank': 4, 'title': 'Show One', 'ids': {'imdb': 'tt9000001', 'tmdb': 500}}],
    'seasons': [{'id': 1, 'show_id': 600, 'season_number': 1, 'rank': 3, 'title': 'Season 1'}],
    'episodes': [{'id': 2, 'show_id': 600, 'season_number': 2, 'episode_number': 2, 'rank': 2, 'title': 'Title 2-2'},
                 {'id': 3, 'show_id': 600, 'season_number': 0, 'episode_number': 1, 'rank': 5, 'title': 'Title 0-1'}],
    'pagination': {'next_cursor': 'c2', 'has_more': True},
}
PAGE_2 = {
    'movies': [{'id': 12, 'rank': 8, 'title': 'No IMDb film', 'ids': {'tmdb': 12}}],
    'shows': [],
    'seasons': [],
    # rank 6 has a title that belongs to a different episode number on the server
    'episodes': [{'id': 4, 'show_id': 600, 'season_number': 2, 'episode_number': 3, 'rank': 6, 'title': 'Title 1-4'},
                 {'id': 5, 'show_id': 777, 'season_number': 2, 'episode_number': 4, 'rank': 7, 'title': 'Title 2-4'},
                 {'id': 6, 'rank': 9, 'title': 'Orphan', 'season_number': 1, 'episode_number': 1}],
    'pagination': {'has_more': False},
}


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def send(self, code, body):
        data = json.dumps(body).encode()
        self.send_response(code)
        self.send_header('Access-Control-Allow-Origin', '*')
        self.send_header('Content-Length', str(len(data)))
        self.end_headers()
        self.wfile.write(data)

    def do_OPTIONS(self):
        print('PREFLIGHT', self.path, flush=True)
        self.send_response(405)
        self.end_headers()

    def do_GET(self):
        url = urlparse(self.path)
        query = {k: v[0] for k, v in parse_qs(url.query).items()}
        if query.get('apikey') != KEY:
            return self.send(401, {'error': 'Invalid API key'})
        if url.path == '/lists/me/mixed':
            return self.send(200, [{'id': 42, 'name': 'Mixed test list', 'items': 9}])
        if url.path == '/lists/42/items':
            return self.send(200, PAGE_2 if query.get('cursor') == 'c2' else PAGE_1)
        if url.path == '/tmdb/show/600/':
            return self.send(200, {'title': 'Show Two', 'ids': {'imdb': 'tt9000002', 'tmdb': 600}})
        self.send(404, {'error': 'not found'})


server = ThreadingHTTPServer(('127.0.0.1', 0), Handler)
print('PORT', server.server_port, flush=True)
server.serve_forever()
