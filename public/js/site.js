(() => {
  // header border on scroll
  const top = document.querySelector('.top');
  const onScroll = () => top.classList.toggle('scrolled', window.scrollY > 10);
  onScroll(); window.addEventListener('scroll', onScroll, { passive: true });

  // gentle reveal
  const els = document.querySelectorAll('.sec-head, .agent, .story-cover, .story-copy, .letter-card, .path, .rev-photo, .rev-copy, .contact-copy, .contact-form');
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    els.forEach(el => { el.classList.add('reveal'); io.observe(el); });
  }

  // "Message Gabby / Mo" preselects the agent in the contact form
  document.querySelectorAll('[data-pick-agent]').forEach(a => a.addEventListener('click', () => {
    const r = document.querySelector(`#contact-form input[name="agent"][value="${a.dataset.pickAgent}"]`);
    if (r) r.checked = true;
  }));

  // lead forms submit without leaving the page
  document.querySelectorAll('form[data-lead]').forEach(form => {
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const msg = form.querySelector('.form-msg');
      const btn = form.querySelector('button[type="submit"]');
      const data = Object.fromEntries(new FormData(form));
      // "phone or email" fields: route an email into the email column
      if (data.phone && data.phone.includes('@') && !data.email) { data.email = data.phone; data.phone = ''; }
      if (!data.phone && !data.email) { msg.className = 'form-msg err'; msg.textContent = 'Add a phone number or email so we can reach you.'; return; }
      btn.disabled = true; const label = btn.textContent; btn.textContent = 'Sending…';
      try {
        const r = await fetch('/lead', { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(data) });
        const j = await r.json();
        if (!j.ok) throw new Error(j.error || 'Something went wrong.');
        form.reset();
        msg.className = 'form-msg ok';
        msg.textContent = data.kind === 'value' ? 'Got it! We’ll pull the numbers on your home and reach out.' : 'Got it! We’ll be in touch soon.';
      } catch (err) {
        msg.className = 'form-msg err'; msg.textContent = err.message || 'Something went wrong. Please call us instead.';
      } finally { btn.disabled = false; btn.textContent = label; }
    });
  });

  // gallery lightbox
  const lb = document.querySelector('.lightbox');
  if (lb && lb.showModal) {
    const lbImg = lb.querySelector('img');
    document.querySelectorAll('.gal-item').forEach(b => b.addEventListener('click', () => {
      lbImg.src = b.dataset.full; lbImg.alt = b.querySelector('img').alt; lb.showModal();
    }));
    lb.addEventListener('click', () => lb.close());
  }

  // review posts: load Instagram's embed script once the reviews come into view
  const revEmb = document.querySelector('.rev-embeds');
  if (revEmb) {
    const go = () => { if (window.instgrm) return window.instgrm.Embeds.process(); const s = document.createElement('script'); s.async = true; s.src = 'https://www.instagram.com/embed.js'; document.body.appendChild(s); };
    if ('IntersectionObserver' in window) { const ro = new IntersectionObserver(es => { if (es[0].isIntersecting) { go(); ro.disconnect(); } }, { rootMargin: '600px' }); ro.observe(revEmb); } else go();
  }

  // ---------- live Instagram feeds ----------
  const loaded = {};
  const esc = s => String(s || '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

  function loadEmbedScript() {
    if (window.instgrm) return window.instgrm.Embeds.process();
    const s = document.createElement('script'); s.async = true; s.src = 'https://www.instagram.com/embed.js'; document.body.appendChild(s);
  }

  async function loadFeed(id) {
    if (loaded[id]) return; loaded[id] = true;
    if (id === 'fb') {
      const w = document.querySelector('.fb-wrap');
      w.innerHTML = `<iframe title="Gabby on Facebook" src="${w.dataset.src}" width="500" height="700" style="border:none;overflow:hidden;max-width:100%" scrolling="no" allow="encrypted-media" loading="lazy"></iframe>`;
      return;
    }
    const panel = document.querySelector(`.feed-panel[data-panel="${id}"]`);
    const grid = panel.querySelector('.feed-grid');
    const handle = panel.dataset.handle;
    let posts = [];
    try { const r = await fetch(`/api/instagram/${id}`); posts = (await r.json()).posts || []; } catch (_) {}
    if (posts.length) {
      grid.innerHTML = posts.map(p => `<a href="${esc(p.url)}" target="_blank" rel="noopener" aria-label="Instagram post by @${esc(handle)}">
        <img src="${esc(p.image)}" alt="${esc(p.caption.slice(0, 100)) || 'Instagram post'}" loading="lazy">
        ${p.isVideo ? '<span class="vid">▶ Reel</span>' : ''}<span class="cap">${esc(p.caption)}</span></a>`).join('');
      return;
    }
    // backup 1: hand-picked post links, shown as official Instagram embeds
    const backup = JSON.parse(panel.querySelector('.feed-backup').textContent || '[]');
    if (backup.length) {
      grid.className = 'feed-embeds';
      grid.innerHTML = backup.map(u => `<blockquote class="instagram-media" data-instgrm-permalink="${esc(u)}" data-instgrm-version="14"></blockquote>`).join('');
      loadEmbedScript();
      return;
    }
    // backup 2: a clean follow card
    grid.innerHTML = `<div class="feed-card"><strong>@${esc(handle)}</strong><span>New listings, open houses and life behind the deals.</span></div>`;
  }

  document.querySelectorAll('.tab').forEach(t => t.addEventListener('click', () => {
    document.querySelectorAll('.tab').forEach(x => { x.classList.toggle('on', x === t); x.setAttribute('aria-selected', x === t); });
    document.querySelectorAll('.feed-panel').forEach(p => p.hidden = p.dataset.panel !== t.dataset.feed);
    loadFeed(t.dataset.feed);
  }));

  const feed = document.getElementById('feed');
  const first = document.querySelector('.tab.on');
  if (feed && first) {
    if ('IntersectionObserver' in window) {
      const fo = new IntersectionObserver(es => { if (es[0].isIntersecting) { loadFeed(first.dataset.feed); fo.disconnect(); } }, { rootMargin: '400px' });
      fo.observe(feed);
    } else loadFeed(first.dataset.feed);
  }
})();
