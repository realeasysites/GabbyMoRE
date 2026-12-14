// Live Instagram feeds for Gabby and Mo.
// Uses the Instagram API with Instagram Login (works with Business or Creator accounts).
// Each agent's long-lived token is pasted into /admin (or set as IG_TOKEN_GABBY / IG_TOKEN_MO).
// Tokens last 60 days; this module refreshes them automatically once a day while the site runs.
const { getSetting, setSetting } = require('./db');

const CACHE_MS = 30 * 60 * 1000;           // re-pull posts every 30 minutes
const REFRESH_EVERY_MS = 24 * 60 * 60 * 1000;
const FIELDS = 'id,caption,media_type,media_url,thumbnail_url,permalink,timestamp';
const cache = {};                           // agentId -> { at, posts, error }

function token(agentId) {
  return getSetting(`ig_token_${agentId}`) || process.env[`IG_TOKEN_${agentId.toUpperCase()}`] || '';
}

function setToken(agentId, value) {
  setSetting(`ig_token_${agentId}`, value.trim());
  setSetting(`ig_refreshed_${agentId}`, String(Date.now()));
  delete cache[agentId];
}

async function maybeRefresh(agentId) {
  const t = token(agentId);
  if (!t) return;
  const last = Number(getSetting(`ig_refreshed_${agentId}`) || 0);
  if (Date.now() - last < REFRESH_EVERY_MS) return;
  try {
    const r = await fetch(`https://graph.instagram.com/refresh_access_token?grant_type=ig_refresh_token&access_token=${encodeURIComponent(t)}`);
    const j = await r.json();
    if (j.access_token) setSetting(`ig_token_${agentId}`, j.access_token);
    setSetting(`ig_refreshed_${agentId}`, String(Date.now()));
  } catch (err) {
    console.error(`IG token refresh failed for ${agentId}:`, err.message);
  }
}

async function getPosts(agentId, limit = 9) {
  const hit = cache[agentId];
  if (hit && Date.now() - hit.at < CACHE_MS) return hit;
  const t = token(agentId);
  if (!t) return { at: Date.now(), posts: [], error: 'not_connected' };
  await maybeRefresh(agentId);
  try {
    const r = await fetch(`https://graph.instagram.com/me/media?fields=${FIELDS}&limit=${limit}&access_token=${encodeURIComponent(token(agentId))}`);
    const j = await r.json();
    if (j.error) throw new Error(j.error.message);
    const posts = (j.data || []).map(p => ({
      id: p.id,
      image: p.media_type === 'VIDEO' ? p.thumbnail_url : p.media_url,
      isVideo: p.media_type === 'VIDEO',
      caption: (p.caption || '').slice(0, 180),
      url: p.permalink,
      date: p.timestamp
    })).filter(p => p.image);
    cache[agentId] = { at: Date.now(), posts };
  } catch (err) {
    console.error(`IG feed failed for ${agentId}:`, err.message);
    // keep showing the last good posts if we have them
    cache[agentId] = { at: Date.now(), posts: hit ? hit.posts : [], error: 'fetch_failed' };
  }
  return cache[agentId];
}

function status(agentId) {
  return {
    connected: !!token(agentId),
    refreshedAt: Number(getSetting(`ig_refreshed_${agentId}`) || 0),
    lastError: cache[agentId] && cache[agentId].error
  };
}

module.exports = { getPosts, setToken, status };
