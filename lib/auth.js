// Password-only admin login (Real Easy Sites standard). Signed cookie, no session store.
const crypto = require('crypto');

const PASSWORD = process.env.ADMIN_PASSWORD || '';
const SECRET = process.env.SESSION_SECRET || process.env.SECRET_SESSION || '';
const COOKIE = 'gm_admin';
const MAX_AGE_MS = 1000 * 60 * 60 * 24 * 14; // 14 days

const configured = () => PASSWORD.length >= 8 && SECRET.length >= 16;

function sign(value) {
  return crypto.createHmac('sha256', SECRET).update(value).digest('hex');
}

function safeEqual(a, b) {
  const ab = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ab.length !== bb.length) { crypto.timingSafeEqual(ab, ab); return false; }
  return crypto.timingSafeEqual(ab, bb);
}

function readCookie(req) {
  const raw = req.headers.cookie || '';
  const part = raw.split(';').map(s => s.trim()).find(s => s.startsWith(COOKIE + '='));
  return part ? decodeURIComponent(part.slice(COOKIE.length + 1)) : null;
}

function isAuthed(req) {
  if (!configured()) return false;
  const c = readCookie(req);
  if (!c) return false;
  const [exp, sig] = c.split('.');
  if (!exp || !sig || Date.now() > Number(exp)) return false;
  return safeEqual(sig, sign(exp));
}

function login(req, res, password) {
  if (!configured() || !safeEqual(password || '', PASSWORD)) return false;
  const exp = String(Date.now() + MAX_AGE_MS);
  const secure = req.secure || req.headers['x-forwarded-proto'] === 'https';
  res.setHeader('Set-Cookie', `${COOKIE}=${encodeURIComponent(exp + '.' + sign(exp))}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${MAX_AGE_MS / 1000}${secure ? '; Secure' : ''}`);
  return true;
}

function logout(res) {
  res.setHeader('Set-Cookie', `${COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0`);
}

function requireAdmin(req, res, next) {
  if (isAuthed(req)) return next();
  return res.redirect('/admin/login');
}

module.exports = { configured, isAuthed, login, logout, requireAdmin };
