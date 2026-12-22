"""Auth column skeleton SOCK-01. UI last, calls interface only.
Rules: one email one account (alias-normalised), dual auth OAuth-main/token-backup,
read-only scope first, management never public, admin superset same path,
passwords/tokens stored as hashes only, never plaintext. No gw/credential exposure.
"""
import hashlib, secrets, time

class AuthError(Exception): pass

PUBLIC_SCOPES = {"read", "write_own"}
MANAGEMENT_SCOPES = {"manage", "admin", "credentials", "gw"}
ROLES = {"user", "developer", "vendor", "team", "admin"}

def normalize_email(email):
    e = email.strip().lower()
    if "@" not in e: raise AuthError("BAD_EMAIL")
    local, domain = e.rsplit("@", 1)
    local = local.split("+", 1)[0]          # plus-alias folds to base
    if domain in ("gmail.com", "googlemail.com"):
        local = local.replace(".", ""); domain = "gmail.com"
    if not local or not domain: raise AuthError("BAD_EMAIL")
    return f"{local}@{domain}"

def _hash(secret, salt):
    return hashlib.sha256((salt + secret).encode()).hexdigest()

class AuthSkeleton:
    def __init__(self, session_ttl=3600):
        self.users = {}      # norm_email -> {role, salt, pw_hash, status}
        self.sessions = {}   # token_hash -> {email, expires, via}
        self.tokens = {}     # token_hash -> {email, scopes, revoked}
        self.audit = []
        self.ttl = session_ttl

    def _log(self, event, email, detail=""):
        self.audit.append({"event": event, "email": email, "detail": detail, "ts": time.time()})

    def register(self, email, password, role="user"):
        if role not in ROLES: raise AuthError("BAD_ROLE")
        if role in ("admin", "team"): raise AuthError("ROLE_NOT_SELF_SERVE")  # granted, never self-registered
        norm = normalize_email(email)
        if norm in self.users: raise AuthError("EMAIL_ALREADY_REGISTERED")  # one email one account
        if len(password) < 8: raise AuthError("WEAK_PASSWORD")
        salt = secrets.token_hex(8)
        self.users[norm] = {"role": role, "salt": salt, "pw_hash": _hash(password, salt), "status": "active"}
        self._log("register", norm, role)
        return {"email": norm, "role": role}

    def grant_role(self, actor_email, email, role):
        actor = self.users.get(normalize_email(actor_email))
        if not actor or actor["role"] != "admin": raise AuthError("PERMISSION_DENIED")
        if role not in ROLES: raise AuthError("BAD_ROLE")
        norm = normalize_email(email)
        if norm not in self.users: raise AuthError("NO_SUCH_USER")
        self.users[norm]["role"] = role
        self._log("grant_role", norm, role)
        return {"email": norm, "role": role}

    def login(self, email, password, via="oauth"):
        if via not in ("oauth", "password"): raise AuthError("BAD_VIA")  # OAuth external main line
        norm = normalize_email(email)
        u = self.users.get(norm)
        if not u or _hash(password, u["salt"]) != u["pw_hash"]: raise AuthError("BAD_CREDENTIALS")
        if u["status"] != "active": raise AuthError("ACCOUNT_FROZEN")
        token = secrets.token_urlsafe(24)
        self.sessions[_hash(token, "")] = {"email": norm, "expires": time.time() + self.ttl, "via": via}
        self._log("login", norm, via)
        return {"session": token, "email": norm, "role": u["role"]}

    def verify_session(self, token):
        s = self.sessions.get(_hash(token, ""))
        if not s: raise AuthError("NO_SESSION")
        if time.time() > s["expires"]: raise AuthError("SESSION_EXPIRED")
        u = self.users[s["email"]]
        if u["status"] != "active": raise AuthError("ACCOUNT_FROZEN")
        return {"email": s["email"], "role": u["role"], "via": s["via"]}

    def logout(self, token):
        self.sessions.pop(_hash(token, ""), None)
        return {"ok": True}

    def issue_token(self, session_token, scopes=("read",)):
        """Developer/backup token, self-generatable public layer. Read-only first;
        management scopes never issued to public layer."""
        who = self.verify_session(session_token)
        scopes = set(scopes)
        if scopes & MANAGEMENT_SCOPES: raise AuthError("MANAGEMENT_SCOPE_NOT_PUBLIC")
        if not scopes <= PUBLIC_SCOPES: raise AuthError("BAD_SCOPE")
        token = "tok_" + secrets.token_urlsafe(24)
        self.tokens[_hash(token, "")] = {"email": who["email"], "scopes": scopes, "revoked": False}
        self._log("issue_token", who["email"], ",".join(sorted(scopes)))
        return {"token": token, "scopes": sorted(scopes)}

    def revoke_token(self, session_token, token):
        who = self.verify_session(session_token)
        rec = self.tokens.get(_hash(token, ""))
        if not rec or rec["email"] != who["email"]: raise AuthError("NO_SUCH_TOKEN")
        rec["revoked"] = True
        self._log("revoke_token", who["email"])
        return {"ok": True}

    def authorize(self, credential, scope):
        """Session or API token -> allow/deny. Admin is public-user superset, same path."""
        if scope in MANAGEMENT_SCOPES:
            who = self.verify_session(credential)  # tokens can never carry management
            if who["role"] != "admin": raise AuthError("PERMISSION_DENIED")
            return {"email": who["email"], "role": who["role"], "scope": scope}
        try:
            who = self.verify_session(credential)
            return {"email": who["email"], "role": who["role"], "scope": scope}
        except AuthError:
            rec = self.tokens.get(_hash(credential, ""))
            if not rec or rec["revoked"]: raise AuthError("PERMISSION_DENIED")
            if scope not in rec["scopes"]: raise AuthError("PERMISSION_DENIED")
            if self.users[rec["email"]]["status"] != "active": raise AuthError("ACCOUNT_FROZEN")
            return {"email": rec["email"], "role": self.users[rec["email"]]["role"], "scope": scope}

    def freeze(self, actor_email, email):
        actor = self.users.get(normalize_email(actor_email))
        if not actor or actor["role"] != "admin": raise AuthError("PERMISSION_DENIED")
        norm = normalize_email(email)
        if norm not in self.users: raise AuthError("NO_SUCH_USER")
        self.users[norm]["status"] = "frozen"  # data kept, read-only freeze rung
        self._log("freeze", norm)
        return {"email": norm, "status": "frozen"}

    def audit_log(self):
        return list(self.audit)
