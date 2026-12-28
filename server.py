"""Local CarMarket server. Run with python3 server.py."""
import base64
import binascii
import hashlib
import hmac
import json
import os
import re
import secrets
import sqlite3
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent
DB = Path(os.environ.get("CARMARKET_DB", ROOT / "carmarket.sqlite3"))
SESSION_SECONDS = 8 * 60 * 60
LIMIT = 1_100_000


def password_hash(password, salt):
    return hashlib.scrypt(password.encode(), salt=salt, n=16384, r=8, p=1).hex()


def initialize():
    with sqlite3.connect(DB) as db:
        db.executescript("""
            CREATE TABLE IF NOT EXISTS users (
                id TEXT PRIMARY KEY, name TEXT NOT NULL, salt BLOB NOT NULL,
                digest TEXT NOT NULL, role TEXT NOT NULL
            );
            CREATE TABLE IF NOT EXISTS sessions (
                token TEXT PRIMARY KEY, user TEXT NOT NULL, expires INTEGER NOT NULL
            );
            CREATE TABLE IF NOT EXISTS market (id INTEGER PRIMARY KEY, data TEXT NOT NULL);
        """)
        if db.execute("SELECT 1 FROM market").fetchone():
            return
        for user, name, role in [('alex', 'Alex', 'member'), ('sam', 'Sam', 'member'),
                                 ('moderator', 'Moderator', 'admin')]:
            salt = secrets.token_bytes(16)
            db.execute("INSERT INTO users VALUES (?, ?, ?, ?, ?)",
                       (user, name, salt, password_hash('CarMarketDemo26!', salt), role))
        data = dict(cars=json.loads((ROOT / 'inventory.json').read_text()),
                    favorites={}, inquiries=[], reports=[])
        db.execute("INSERT INTO market VALUES (1, ?)", (json.dumps(data),))


def text(value, length, minimum=1):
    if not isinstance(value, str) or not minimum <= len(value.strip()) <= length:
        raise ValueError(f'Enter text between {minimum} and {length} characters.')
    return value.strip()


def number(value, low, high):
    if type(value) is not int or not low <= value <= high:
        raise ValueError(f'Enter a whole number from {low:,} to {high:,}.')
    return value


def photo(value):
    if not isinstance(value, str):
        raise ValueError('Select a JPEG, PNG, or WebP photo.')
    match = re.fullmatch(r'data:image/(jpeg|png|webp);base64,([A-Za-z0-9+/=]+)', value or '')
    if not match:
        raise ValueError('Select a JPEG, PNG, or WebP photo.')
    try:
        raw = base64.b64decode(match[2], validate=True)
    except binascii.Error as error:
        raise ValueError('The photo data is invalid.') from error
    signatures = {'jpeg': raw.startswith(b'\xff\xd8\xff'),
                  'png': raw.startswith(b'\x89PNG\r\n\x1a\n'),
                  'webp': raw.startswith(b'RIFF') and raw[8:12] == b'WEBP'}
    if len(raw) > 750_000 or not signatures[match[1]]:
        raise ValueError('Select a valid image up to 750 KB.')
    return value


def market_view(db, market, user):
    uid = user['id'] if user else None
    profiles = {row['id']: row['name'] for row in db.execute("SELECT id, name FROM users")}
    cars = []
    for car in market['cars']:
        if car.get('active', True) or car['owner'] == uid:
            cars.append({**car, 'seller': profiles[car['owner']]})
    inquiries = [item for item in market['inquiries'] if uid in (item['buyer'], item['seller'])]
    reports = market['reports'] if user and user['role'] == 'admin' else []
    contacts = {participant for item in inquiries for participant in (item['buyer'], item['seller'])}
    contacts.update(item['buyer'] for item in reports)
    return dict(user=dict(user) if user else None, cars=cars,
                favorites=market['favorites'].get(uid, []), inquiries=inquiries,
                reports=reports, profiles={key: profiles[key] for key in contacts})


def mutate(data, user, action, body):
    uid = user['id']
    car = next((car for car in data['cars'] if car['id'] == body.get('id')), None)
    if action in ('create', 'edit'):
        if action == 'edit' and (not car or car['owner'] != uid or not car.get('active', True)):
            raise PermissionError('Only the owner can edit an active listing.')
        fields = {key: text(body.get(key), size) for key, size in
                  [('make', 40), ('model', 50), ('location', 70), ('description', 400)]}
        fields.update(year=number(body.get('year'), 1980, 2027),
                      price=number(body.get('price'), 100, 10_000_000),
                      miles=number(body.get('miles'), 0, 10_000_000))
        fields['condition'] = body.get('condition')
        if fields['condition'] not in ('Excellent', 'Good', 'Fair'):
            raise ValueError('Choose a condition.')
        if body.get('photo'):
            fields['photo'] = photo(body['photo'])
        if action == 'create':
            car = dict(id=max((c['id'] for c in data['cars']), default=100) + 1,
                       owner=uid, color=['#5d8aaa', '#9bc5dc'], icon='🚗')
            data['cars'].insert(0, car)
        car.update(fields)
        return
    if action == 'moderate':
        if user['role'] != 'admin':
            raise PermissionError('A moderator account is required.')
        report = next((r for r in data['reports'] if r['id'] == body.get('report')), None)
        decision = body.get('decision')
        if not report or report['status'] != 'Pending' or decision not in ('Dismissed', 'Removed'):
            raise ValueError('Choose a pending report and a valid decision.')
        report['status'] = decision
        if decision == 'Removed':
            listing = next(c for c in data['cars'] if c['id'] == report['car'])
            listing['active'] = False
            for other in data['reports']:
                if other['car'] == listing['id'] and other['status'] == 'Pending':
                    other['status'] = 'Removed'
        return
    if not car or not car.get('active', True):
        raise ValueError('Listing unavailable.')
    if action in ('sold', 'deactivate'):
        if car['owner'] != uid:
            raise PermissionError('Only the owner can change listing status.')
        car['sold' if action == 'sold' else 'active'] = action == 'sold'
    elif action == 'favorite':
        favorites = data['favorites'].setdefault(uid, [])
        if car['id'] in favorites:
            favorites.remove(car['id'])
        else:
            favorites.append(car['id'])
    elif action == 'inquire':
        if car['owner'] == uid or car.get('sold'):
            raise ValueError('Select an available listing owned by another seller.')
        data['inquiries'].append(dict(car=car['id'], title=f"{car['year']} {car['make']} {car['model']}",
                                      buyer=uid, seller=car['owner'], message=text(body.get('message'), 500)))
    elif action == 'report':
        if car['owner'] == uid:
            raise ValueError('You cannot report your own listing.')
        if any(r['car'] == car['id'] and r['buyer'] == uid and r['status'] == 'Pending'
               for r in data['reports']):
            raise ValueError('You already have a pending report for this listing.')
        data['reports'].append(dict(id=secrets.token_hex(8), car=car['id'],
                                    title=f"{car['year']} {car['make']} {car['model']}",
                                    buyer=uid, reason=text(body.get('reason'), 500), status='Pending'))
    else:
        raise ValueError('Unknown action.')


class Handler(BaseHTTPRequestHandler):
    def send_data(self, payload, status=200, content_type='application/json', cookie=None):
        if not isinstance(payload, bytes):
            payload = json.dumps(payload).encode()
        self.send_response(status)
        self.send_header('Content-Type', content_type)
        self.send_header('Content-Length', str(len(payload)))
        self.send_header('Cache-Control', 'no-store')
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('X-Frame-Options', 'DENY')
        if cookie is not None:
            age = SESSION_SECONDS if cookie else 0
            secure = '; Secure' if os.environ.get('CARMARKET_SECURE_COOKIE') == '1' else ''
            self.send_header('Set-Cookie', f'cm_session={cookie}; HttpOnly; SameSite=Strict; Path=/; Max-Age={age}{secure}')
        self.end_headers()
        self.wfile.write(payload)

    def session(self, db):
        match = re.search(r'(?:^|;\s*)cm_session=([a-f0-9]{64})(?:;|$)', self.headers.get('Cookie', ''))
        token = hashlib.sha256(match[1].encode()).hexdigest() if match else ''
        user = db.execute("""SELECT u.id, u.name, u.role FROM users u JOIN sessions s
                             ON s.user = u.id WHERE s.token = ? AND s.expires > ?""",
                          (token, int(time.time()))).fetchone()
        return token, user

    def do_GET(self):
        path = urlsplit(self.path).path
        static = {'/': ('index.html', 'text/html; charset=utf-8'),
                  '/index.html': ('index.html', 'text/html; charset=utf-8'),
                  '/app.js': ('app.js', 'text/javascript; charset=utf-8'),
                  '/sprints.js': ('sprints.js', 'text/javascript; charset=utf-8')}
        if re.fullmatch(r'/assets/[a-z0-9-]+\.jpg', path) and (ROOT / path[1:]).is_file():
            static[path] = (path[1:], 'image/jpeg')
        if path in static:
            file, mime = static[path]
            self.send_data((ROOT / file).read_bytes(), content_type=mime)
        elif path == '/api/market':
            with sqlite3.connect(DB) as db:
                db.row_factory = sqlite3.Row
                _, user = self.session(db)
                data = json.loads(db.execute('SELECT data FROM market').fetchone()[0])
                response = market_view(db, data, user)
            self.send_data(response)
        else:
            self.send_data({'error': 'Not found.'}, 404)

    def do_POST(self):
        path = self.path
        try:
            if self.headers.get_content_type() != 'application/json' or self.headers.get('Sec-Fetch-Site') == 'cross-site':
                raise PermissionError('A same-site JSON request is required.')
            count = int(self.headers.get('Content-Length', 0))
            if not 0 < count <= LIMIT:
                raise ValueError('Request size is invalid.')
            body = json.loads(self.rfile.read(count))
            if not isinstance(body, dict):
                raise ValueError('Expected a JSON object.')
            cookie = None
            with sqlite3.connect(DB) as db:
                db.row_factory = sqlite3.Row
                db.execute('BEGIN IMMEDIATE')
                token, user = self.session(db)
                if path in ('/api/login', '/api/register'):
                    uid = text(body.get('username'), 32, 3).lower()
                    password = body.get('password')
                    if not isinstance(password, str) or not 1 <= len(password) <= 128:
                        raise ValueError('Enter a valid password.')
                    if path.endswith('register'):
                        if not re.fullmatch(r'[a-z0-9_]{3,32}', uid) or len(password) < 12:
                            raise ValueError('Use a 3–32 character username and a password of at least 12 characters.')
                        if db.execute('SELECT 1 FROM users WHERE id = ?', (uid,)).fetchone():
                            raise ValueError('That username is already in use.')
                        salt = secrets.token_bytes(16)
                        db.execute('INSERT INTO users VALUES (?, ?, ?, ?, ?)',
                                   (uid, text(body.get('name'), 60), salt, password_hash(password, salt), 'member'))
                    account = db.execute('SELECT * FROM users WHERE id = ?', (uid,)).fetchone()
                    salt = account['salt'] if account else bytes(16)
                    digest = password_hash(password, salt)
                    if not account or not hmac.compare_digest(account['digest'], digest):
                        raise PermissionError('Incorrect username or password.')
                    now = int(time.time())
                    db.execute('DELETE FROM sessions WHERE token = ? OR expires <= ?', (token, now))
                    cookie = secrets.token_hex(32)
                    db.execute('INSERT INTO sessions VALUES (?, ?, ?)',
                               (hashlib.sha256(cookie.encode()).hexdigest(), uid, now + SESSION_SECONDS))
                    user = dict(id=uid, name=account['name'], role=account['role'])
                elif path == '/api/logout':
                    db.execute('DELETE FROM sessions WHERE token = ?', (token,))
                    cookie, user = '', None
                else:
                    if not user:
                        raise PermissionError('Sign in to continue.')
                    if not path.startswith('/api/action/'):
                        raise ValueError('Unknown endpoint.')
                data = json.loads(db.execute('SELECT data FROM market').fetchone()[0])
                if path.startswith('/api/action/'):
                    mutate(data, user, path.rsplit('/', 1)[1], body)
                    db.execute('UPDATE market SET data = ? WHERE id = 1', (json.dumps(data),))
                response = market_view(db, data, user)
            self.send_data(response, cookie=cookie)
        except PermissionError as error:
            self.send_data({'error': str(error)}, 403)
        except ValueError as error:
            self.send_data({'error': str(error)}, 400)


if __name__ == '__main__':
    initialize()
    host = os.environ.get('CARMARKET_HOST', '127.0.0.1')
    # Hosting platforms such as Render assign the port through PORT.
    port = int(os.environ.get('CARMARKET_PORT') or os.environ.get('PORT') or 8765)
    print(f'CarMarket running at http://{host}:{port}', flush=True)
    ThreadingHTTPServer((host, port), Handler).serve_forever()
