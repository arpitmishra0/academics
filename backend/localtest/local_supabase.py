"""Local stand-in for the parts of Supabase that the academics app and the office tool use. FOR TESTING ON THIS PC ONLY.

It runs every request on the local PostgreSQL (started by start_local.ps1) with the real academics_schema.sql, as the
signed-in person (role "authenticated" + request.jwt.claim.sub), so the same security rules apply as on Supabase.
  - Auth:  /auth/v1/token (password, refresh_token), /auth/v1/user (GET, PUT), /auth/v1/logout,
           /auth/v1/admin/users (GET, POST), /auth/v1/admin/users/<id> (PUT)    (admin = the local secret key)
  - Data:  /rest/v1/<table>  GET / POST / PATCH / DELETE with col=eq.value filters, select, offset/limit or Range,
           on_conflict + Prefer: resolution=merge-duplicates, Prefer: return=representation
  - Functions: /rest/v1/rpc/<name>
Standard Python only. The keys below are fixed local test values, not real secrets.
"""
import base64, csv, hashlib, hmac, json, os, re, subprocess, sys, time, uuid
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qsl

PSQL = os.environ.get("LOCAL_PSQL", r"D:\DevTools\pgsql\bin\psql.exe")
PGPORT = os.environ.get("LOCAL_PG_PORT", "5546")
PORT = int(os.environ.get("LOCAL_API_PORT", "54321"))
PUBLISHABLE = "local-publishable-key"
SECRET = "local-secret-key"
JWT_KEY = b"local-jwt-signing-key-for-testing-only"
IDENT = re.compile(r"^[a-z_][a-z0-9_]*$")
REFRESH = {}                      # refresh token -> user id (in memory; a restart signs everyone out)
NOT_FILTERS = {"select", "offset", "limit", "order", "on_conflict", "columns"}


class ApiError(Exception):
    def __init__(self, status, msg, code=""):
        super().__init__(msg); self.status, self.msg, self.code = status, msg, code


def lit(v):
    if v is None:
        return "null"
    return "'" + str(v).replace("'", "''") + "'"


def dollar(s):
    tag = "$q" + uuid.uuid4().hex[:10] + "$"
    return tag + s + tag


def ident(s):
    if not IDENT.match(s or ""):
        raise ApiError(400, f"bad name {s!r}", "PGRST100")
    return s


def run_sql(sql, uid=None, service=False):
    head = "begin;\n"
    if not service:
        head += "set local role authenticated;\n" if uid else "set local role anon;\n"
        if uid:
            head += f'set local "request.jwt.claim.sub" = {lit(uid)};\n'
    env = {**os.environ, "PGOPTIONS": "-c client_min_messages=warning", "PGCLIENTENCODING": "UTF8"}
    p = subprocess.run([PSQL, "-h", "localhost", "-p", PGPORT, "-U", "postgres", "-d", "postgres", "-X", "-q", "-A", "-t",
                        "-v", "ON_ERROR_STOP=1"], input=head + sql + ";\ncommit;\n", capture_output=True, text=True,
                       encoding="utf-8", env=env)
    if p.returncode:
        err = p.stderr.strip()
        m = re.search(r"ERROR:\s+(.*)", err)
        msg = m.group(1) if m else err
        if "row-level security" in msg or "permission denied" in msg:
            raise ApiError(403, msg, "42501")
        if "duplicate key" in msg:
            raise ApiError(409, msg, "23505")
        raise ApiError(400, msg, "P0001")
    return p.stdout.strip()


# ---------- tokens ----------
def b64(b):
    return base64.urlsafe_b64encode(b).rstrip(b"=").decode()


def make_jwt(uid, email):
    now = int(time.time())
    h = b64(json.dumps({"alg": "HS256", "typ": "JWT"}).encode())
    p = b64(json.dumps({"sub": uid, "email": email, "role": "authenticated", "aud": "authenticated", "iat": now, "exp": now + 3600}).encode())
    s = b64(hmac.new(JWT_KEY, f"{h}.{p}".encode(), hashlib.sha256).digest())
    return f"{h}.{p}.{s}"


def read_jwt(tok):
    try:
        h, p, s = tok.split(".")
        if not hmac.compare_digest(s, b64(hmac.new(JWT_KEY, f"{h}.{p}".encode(), hashlib.sha256).digest())):
            return None
        d = json.loads(base64.urlsafe_b64decode(p + "=" * (-len(p) % 4)))
        return d if d.get("exp", 0) > time.time() else None
    except Exception:
        return None


def user_json(u):
    return {"id": u["id"], "aud": "authenticated", "role": "authenticated", "email": u["email"],
            "email_confirmed_at": u.get("created_at"), "app_metadata": {"provider": "email", "providers": ["email"]},
            "user_metadata": u.get("raw_user_meta_data") or {}, "created_at": u.get("created_at"), "updated_at": u.get("created_at")}


def get_users(where):
    out = run_sql(f"select coalesce(json_agg(u order by u.created_at),'[]') from (select id, email, raw_user_meta_data, created_at from auth.users where {where}) u", service=True)
    return json.loads(out or "[]")


def session_for(u):
    rt = uuid.uuid4().hex
    REFRESH[rt] = u["id"]
    return {"access_token": make_jwt(u["id"], u["email"]), "token_type": "bearer", "expires_in": 3600,
            "expires_at": int(time.time()) + 3600, "refresh_token": rt, "user": user_json(u)}


# ---------- data ----------
def where_clause(params, alias="tt"):
    parts = []
    for k, v in params:
        if k in NOT_FILTERS:
            continue
        col = f"{alias}.{ident(k)}"
        if v.startswith("eq."):
            parts.append(f"{col} = {lit(v[3:])}")
        elif v.startswith("neq."):
            parts.append(f"{col} <> {lit(v[4:])}")
        elif v == "is.null":
            parts.append(f"{col} is null")
        elif v[:4] in ("gte.", "lte.") or v[:3] in ("gt.", "lt."):
            op, val = v.split(".", 1)
            parts.append(f"{col} {({'gte': '>=', 'lte': '<=', 'gt': '>', 'lt': '<'})[op]} {lit(val)}")
        elif v.startswith("in.(") and v.endswith(")"):
            vals = [x.strip() for x in next(csv.reader([v[4:-1]], skipinitialspace=True), []) if x.strip()]
            parts.append(f"{col} in ({','.join(lit(x) for x in vals)})" if vals else "false")
        else:
            raise ApiError(400, f"filter {k}={v} is not supported by the local server", "PGRST100")
    return " and ".join(parts) or "true"


def cols_of(sel, alias="tt"):
    if not sel or sel.strip() == "*":
        return f"{alias}.*"
    return ", ".join(f"{alias}.{ident(c.strip())}" for c in sel.split(","))


class H(BaseHTTPRequestHandler):
    server_version = "LocalSupabase/1"

    def log_message(self, fmt, *a):
        sys.stdout.write("%s %s\n" % (time.strftime("%H:%M:%S"), fmt % a)); sys.stdout.flush()

    def cors(self):
        self.send_header("Access-Control-Allow-Origin", self.headers.get("Origin") or "*")
        self.send_header("Access-Control-Allow-Credentials", "true")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", self.headers.get("Access-Control-Request-Headers") or
                         "authorization, apikey, content-type, prefer, range, range-unit, x-client-info, accept-profile, content-profile, x-supabase-api-version")
        self.send_header("Access-Control-Expose-Headers", "content-range, x-supabase-api-version")

    def reply(self, status, body=None, extra=None):
        data = b"" if body is None else (body if isinstance(body, bytes) else json.dumps(body).encode())
        self.send_response(status); self.cors()
        for k, v in (extra or {}).items():
            self.send_header(k, v)
        if body is not None:
            self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(data))); self.end_headers()
        if data:
            self.wfile.write(data)

    def do_OPTIONS(self):
        self.reply(204)

    def body(self):
        n = int(self.headers.get("Content-Length") or 0)
        raw = self.rfile.read(n).decode("utf-8") if n else ""
        return json.loads(raw) if raw.strip() else {}

    def caller(self):
        """('service', None) | ('user', uid) | ('anon', None)"""
        key = self.headers.get("apikey", "")
        auth = self.headers.get("Authorization", "")
        tok = auth[7:].strip() if auth.lower().startswith("bearer ") else ""
        if key not in (PUBLISHABLE, SECRET) and tok not in (PUBLISHABLE, SECRET):
            raise ApiError(401, "Invalid API key", "401")
        if tok == SECRET or (key == SECRET and tok in ("", SECRET)):
            return "service", None
        if tok and tok != PUBLISHABLE:
            d = read_jwt(tok)
            if not d:
                raise ApiError(401, "JWT expired or invalid", "PGRST301")
            return "user", d["sub"]
        return "anon", None

    def handle_any(self, method):
        try:
            u = urlparse(self.path)
            params = parse_qsl(u.query, keep_blank_values=True)
            path = u.path.rstrip("/")
            if path.startswith("/auth/v1"):
                return self.auth(method, path[len("/auth/v1"):], dict(params))
            if path.startswith("/rest/v1/rpc/"):
                return self.rpc(method, ident(path.split("/")[-1]))
            if path.startswith("/rest/v1/"):
                return self.rest(method, ident(path.split("/")[-1]), params)
            self.reply(404, {"message": "not found"})
        except ApiError as e:
            self.reply(e.status, {"message": e.msg, "msg": e.msg, "code": e.code, "error_description": e.msg, "details": None, "hint": None})
        except Exception as e:                       # noqa: BLE001 - report every other failure to the client
            self.reply(500, {"message": f"local server error: {e}", "msg": str(e)})

    do_GET = lambda self: self.handle_any("GET")
    do_POST = lambda self: self.handle_any("POST")
    do_PATCH = lambda self: self.handle_any("PATCH")
    do_PUT = lambda self: self.handle_any("PUT")
    do_DELETE = lambda self: self.handle_any("DELETE")

    # ----- auth -----
    def auth(self, method, path, q):
        who, uid = self.caller()
        if path == "/token" and method == "POST":
            b = self.body()
            if q.get("grant_type") == "password":
                us = get_users(f"lower(email) = lower({lit(b.get('email',''))}) and encrypted_password is not null "
                               f"and encrypted_password = public.crypt({lit(b.get('password',''))}, encrypted_password)")
                if not us:
                    return self.reply(400, {"error": "invalid_grant", "error_description": "Invalid login credentials",
                                            "msg": "Invalid login credentials", "code": "invalid_credentials"})
                return self.reply(200, session_for(us[0]))
            if q.get("grant_type") == "refresh_token":
                uid2 = REFRESH.pop(b.get("refresh_token", ""), None)
                us = get_users(f"id = {lit(uid2)}") if uid2 else []
                if not us:
                    return self.reply(400, {"error": "invalid_grant", "msg": "Invalid Refresh Token", "code": "refresh_token_not_found"})
                return self.reply(200, session_for(us[0]))
            raise ApiError(400, "unsupported grant_type")
        if path == "/logout":
            return self.reply(204)
        if path == "/user":
            if who != "user":
                raise ApiError(401, "not signed in")
            if method == "PUT":
                b = self.body()
                if b.get("password"):
                    run_sql(f"update auth.users set encrypted_password = public.crypt({lit(b['password'])}, public.gen_salt('bf')) where id = {lit(uid)}", service=True)
            us = get_users(f"id = {lit(uid)}")
            return self.reply(200, user_json(us[0])) if us else self.reply(404, {"msg": "User not found"})
        if path.startswith("/admin/users"):
            if who != "service":
                raise ApiError(403, "admin only (secret key)", "not_admin")
            rest = path[len("/admin/users"):].strip("/")
            if method == "GET" and not rest:
                page, per = int(q.get("page", 1)), int(q.get("per_page", 50))
                us = get_users("true")[(page - 1) * per: page * per]
                return self.reply(200, {"users": [user_json(x) for x in us], "aud": "authenticated"})
            if method == "POST" and not rest:
                b = self.body()
                if get_users(f"lower(email) = lower({lit(b.get('email',''))})"):
                    return self.reply(422, {"msg": "A user with this email address has already been registered", "code": "email_exists"})
                nid = str(uuid.uuid4())
                run_sql(f"insert into auth.users(id, email, encrypted_password, raw_user_meta_data) values ({lit(nid)}, {lit(b['email'].lower())}, "
                        f"public.crypt({lit(b.get('password',''))}, public.gen_salt('bf')), {dollar(json.dumps(b.get('user_metadata') or {}))}::jsonb)", service=True)
                return self.reply(200, user_json(get_users(f"id = {lit(nid)}")[0]))
            if method == "PUT" and rest:
                b = self.body()
                if b.get("password"):
                    run_sql(f"update auth.users set encrypted_password = public.crypt({lit(b['password'])}, public.gen_salt('bf')) where id = {lit(rest)}", service=True)
                us = get_users(f"id = {lit(rest)}")
                return self.reply(200, user_json(us[0])) if us else self.reply(404, {"msg": "User not found"})
        raise ApiError(404, f"auth path {path} not supported locally")

    # ----- tables -----
    def rest(self, method, table, params):
        who, uid = self.caller()
        run = lambda sql: run_sql(sql, uid=uid, service=(who == "service"))
        q = dict(params)
        prefer = self.headers.get("Prefer", "")
        want_rows = "return=representation" in prefer
        if method == "GET":
            off, lim = int(q.get("offset", 0) or 0), q.get("limit")
            rng = self.headers.get("Range", "")
            m = re.match(r"(\d+)-(\d+)", rng)
            if m:
                off, lim = int(m.group(1)), int(m.group(2)) - int(m.group(1)) + 1
            sql = (f"select coalesce(json_agg(r),'[]') from (select {cols_of(q.get('select'))} from public.{table} tt "
                   f"where {where_clause(params)}{f' limit {int(lim)}' if lim else ''} offset {off}) r")
            rows = json.loads(run(sql) or "[]")
            return self.reply(200, rows, {"Content-Range": f"{off}-{off + max(len(rows) - 1, 0)}/*"})
        if method == "POST":
            b = self.body()
            rows = b if isinstance(b, list) else [b]
            if not rows:
                return self.reply(201, [] if want_rows else None)
            cols = sorted({ident(k) for r in rows for k in r})
            c = ", ".join(cols)
            conflict = ""
            if q.get("on_conflict"):
                keys = ", ".join(ident(k.strip()) for k in q["on_conflict"].split(","))
                if "resolution=ignore-duplicates" in prefer:
                    conflict = f" on conflict ({keys}) do nothing"
                elif "resolution=merge-duplicates" in prefer:
                    upd = ", ".join(f"{x} = excluded.{x}" for x in cols if x not in keys.split(", ")) or f"{cols[0]} = excluded.{cols[0]}"
                    conflict = f" on conflict ({keys}) do update set {upd}"
            sql = (f"with r as (insert into public.{table} ({c}) select {c} from json_populate_recordset(null::public.{table}, "
                   f"{dollar(json.dumps(rows))}::json){conflict} returning {cols_of(q.get('select'), table)}) select coalesce(json_agg(r),'[]') from r")
            out = json.loads(run(sql) or "[]")
            return self.reply(201, out if want_rows else None)
        if method == "PATCH":
            b = self.body()
            cols = [ident(k) for k in b]
            sets = ", ".join(f"{x} = x.{x}" for x in cols)
            sql = (f"with r as (update public.{table} tt set {sets} from json_populate_record(null::public.{table}, {dollar(json.dumps(b))}::json) x "
                   f"where {where_clause(params)} returning {cols_of(q.get('select'))}) select coalesce(json_agg(r),'[]') from r")
            out = json.loads(run(sql) or "[]")
            return self.reply(200, out) if want_rows else self.reply(204)
        if method == "DELETE":
            sql = (f"with r as (delete from public.{table} tt where {where_clause(params)} returning tt.*) "
                   f"select coalesce(json_agg(r),'[]') from r")
            out = json.loads(run(sql) or "[]")
            return self.reply(200, out) if want_rows else self.reply(204)
        raise ApiError(405, "method not allowed")

    def rpc(self, method, fn):
        who, uid = self.caller()
        args = self.body() if method == "POST" else {}
        info = run_sql(f"select json_build_object('set', p.proretset, 'ret', p.prorettype::regtype::text) from pg_proc p "
                       f"join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname = {lit(fn)} limit 1", service=True)
        if not info:
            raise ApiError(404, f"function {fn} not found", "PGRST202")
        info = json.loads(info)
        a = ", ".join(f"{ident(k)} => {lit(v if isinstance(v, str) else json.dumps(v))}" for k, v in args.items())
        run = lambda sql: run_sql(sql, uid=uid, service=(who == "service"))
        if info["ret"] == "void":
            run(f"select public.{fn}({a})"); return self.reply(204)
        if info["set"]:
            return self.reply(200, json.loads(run(f"select coalesce(json_agg(t),'[]') from public.{fn}({a}) t") or "[]"))
        out = run(f"select to_json(public.{fn}({a}))")
        return self.reply(200, json.loads(out) if out else None)


class Server6(ThreadingHTTPServer):
    import socket
    address_family = socket.AF_INET6


if __name__ == "__main__":
    import threading
    # this PC only: 127.0.0.1 and ::1 ("localhost" on Windows tries ::1 first; without it every request waits ~2 s)
    servers = [ThreadingHTTPServer(("127.0.0.1", PORT), H)]
    try:
        servers.append(Server6(("::1", PORT), H))
    except OSError:
        pass
    for s in servers[1:]:
        threading.Thread(target=s.serve_forever, daemon=True).start()
    print(f"Local Supabase stand-in on http://localhost:{PORT} (database port {PGPORT}). Ctrl+C to stop.", flush=True)
    try:
        servers[0].serve_forever()
    except KeyboardInterrupt:
        pass
