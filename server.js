// Gabby & Mo — Rochester real estate team site. Built by Real Easy Sites.
const path = require('path');
const fs = require('fs');
const express = require('express');
const { db, DB_PATH } = require('./lib/db');
const auth = require('./lib/auth');
const ig = require('./lib/instagram');
const { notifyLead, emailEnabled } = require('./lib/mailer');

const app = express();
const PORT = process.env.PORT || 3000;
const SITE_URL = (process.env.SITE_URL || '').replace(/\/$/, '');

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));
app.set('trust proxy', 1);
app.disable('x-powered-by');

const loadSite = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'site.json'), 'utf8'));
const loadSocial = () => JSON.parse(fs.readFileSync(path.join(__dirname, 'data', 'social.json'), 'utf8'));

app.use(express.urlencoded({ extended: false, limit: '50kb' }));
app.use(express.json({ limit: '50kb' }));
app.use(express.static(path.join(__dirname, 'public'), { maxAge: '7d' }));

app.use((req, res, next) => {
  res.locals.siteUrl = SITE_URL || `${req.protocol}://${req.get('host')}`;
  next();
});

// ---------- public ----------
app.get('/', (req, res) => {
  res.render('index', { site: loadSite(), social: loadSocial(), sent: req.query.sent === '1' });
});

app.get('/healthz', (req, res) => res.json({ ok: true }));

app.get('/robots.txt', (req, res) => {
  res.type('text/plain').send(`User-agent: *\nAllow: /\nDisallow: /admin\nSitemap: ${res.locals.siteUrl}/sitemap.xml\n`);
});
app.get('/sitemap.xml', (req, res) => {
  res.type('application/xml').send(`<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${res.locals.siteUrl}/</loc></url></urlset>`);
});

app.get('/api/instagram/:agent', async (req, res) => {
  const site = loadSite();
  const agent = site.agents.find(a => a.id === req.params.agent);
  if (!agent) return res.status(404).json({ error: 'unknown agent' });
  const feed = await ig.getPosts(agent.id);
  res.set('Cache-Control', 'public, max-age=300');
  res.json({ handle: agent.instagram, posts: feed.posts, connected: feed.error !== 'not_connected' });
});

const clean = (v, max = 200) => String(v || '').trim().slice(0, max);
const KINDS = ['buy', 'sell', 'value', 'hello'];
const AGENTS = ['gabby', 'mo', 'either'];

app.post('/lead', async (req, res) => {
  const b = req.body || {};
  const wantsJson = (req.get('accept') || '').includes('application/json');
  if (b.website) return wantsJson ? res.json({ ok: true }) : res.redirect('/?sent=1#contact'); // honeypot
  const lead = {
    kind: KINDS.includes(b.kind) ? b.kind : 'hello',
    agent: AGENTS.includes(b.agent) ? b.agent : 'either',
    name: clean(b.name, 120),
    email: clean(b.email, 160),
    phone: clean(b.phone, 40),
    address: clean(b.address, 240),
    timeline: clean(b.timeline, 80),
    budget: clean(b.budget, 80),
    message: clean(b.message, 3000)
  };
  if (!lead.name || (!lead.email && !lead.phone)) {
    const msg = 'Please add your name and a phone number or email.';
    return wantsJson ? res.status(400).json({ ok: false, error: msg }) : res.status(400).send(msg);
  }
  const info = db.prepare(`INSERT INTO leads (kind, agent, name, email, phone, address, timeline, budget, message)
    VALUES (@kind, @agent, @name, @email, @phone, @address, @timeline, @budget, @message)`).run(lead);
  notifyLead({ id: info.lastInsertRowid, ...lead });
  return wantsJson ? res.json({ ok: true }) : res.redirect('/?sent=1#contact');
});

// ---------- admin ----------
app.get('/admin/login', (req, res) => {
  if (auth.isAuthed(req)) return res.redirect('/admin');
  res.render('login', { error: null, configured: auth.configured() });
});
app.post('/admin/login', (req, res) => {
  if (auth.login(req, res, req.body.password)) return res.redirect('/admin');
  res.status(401).render('login', { error: 'That password didn’t work.', configured: auth.configured() });
});
app.post('/admin/logout', (req, res) => { auth.logout(res); res.redirect('/admin/login'); });

app.get('/admin', auth.requireAdmin, (req, res) => {
  const filter = KINDS.includes(req.query.kind) ? req.query.kind : null;
  const leads = filter
    ? db.prepare('SELECT * FROM leads WHERE kind = ? ORDER BY id DESC').all(filter)
    : db.prepare('SELECT * FROM leads ORDER BY id DESC').all();
  const site = loadSite();
  res.render('admin', {
    leads, filter, site,
    igStatus: Object.fromEntries(site.agents.map(a => [a.id, ig.status(a.id)])),
    emailOn: emailEnabled(),
    persistent: DB_PATH.startsWith('/var/data'),
    saved: req.query.saved
  });
});

app.post('/admin/lead/:id', auth.requireAdmin, (req, res) => {
  const status = ['new', 'contacted', 'active', 'closed', 'not a lead'].includes(req.body.status) ? req.body.status : 'new';
  db.prepare('UPDATE leads SET status = ?, notes = ? WHERE id = ?').run(status, clean(req.body.notes, 2000), req.params.id);
  res.redirect('/admin#lead-' + req.params.id);
});
app.post('/admin/lead/:id/delete', auth.requireAdmin, (req, res) => {
  db.prepare('DELETE FROM leads WHERE id = ?').run(req.params.id);
  res.redirect('/admin');
});
app.get('/admin/leads.csv', auth.requireAdmin, (req, res) => {
  const rows = db.prepare('SELECT * FROM leads ORDER BY id DESC').all();
  const cols = ['id', 'created_at', 'kind', 'agent', 'name', 'email', 'phone', 'address', 'timeline', 'budget', 'message', 'status', 'notes'];
  const esc = v => `"${String(v ?? '').replace(/"/g, '""')}"`;
  res.type('text/csv').attachment('gabby-mo-leads.csv').send([cols.join(','), ...rows.map(r => cols.map(c => esc(r[c])).join(','))].join('\n'));
});
app.post('/admin/instagram', auth.requireAdmin, (req, res) => {
  const site = loadSite();
  const agent = site.agents.find(a => a.id === req.body.agent);
  if (agent && req.body.token) ig.setToken(agent.id, clean(req.body.token, 600));
  res.redirect('/admin?saved=ig#instagram');
});

app.use((req, res) => res.status(404).render('404', { site: loadSite() }));

app.listen(PORT, () => {
  console.log(`Gabby & Mo site on :${PORT} (db: ${DB_PATH})`);
  if (!auth.configured()) console.warn('ADMIN_PASSWORD (8+) and SESSION_SECRET (16+) are not set: /admin is locked.');
});
