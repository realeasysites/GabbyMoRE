# Gabby & Mo — Rochester Real Estate

Team site for Gabrielle DiMauro and Mike "Mo" Moriarty (Revolution Real Estate, Rochester, NY). Built by [Real Easy Sites](https://getrealeasysites.com).

## What's in it
- One-page site: magazine-cover hero, the two agents, their year-end letter, Sell (home value) and Buy forms, reviews, live Instagram feeds for both, contact form, brokerage + fair-housing footer.
- Leads saved to SQLite; `/admin` dashboard (password only): filter, status, private notes, delete, CSV export, Instagram connection.
- Email alerts for every lead (optional).
- All editable copy lives in `data/site.json`; backup Instagram posts and an optional Facebook Page in `data/social.json`.

## Run
```
npm install
ADMIN_PASSWORD=... SESSION_SECRET=... npm start
```

## Render
Web service · build `npm install` · start `npm start` · Node 22.

| Env var | What |
|---|---|
| `ADMIN_PASSWORD` | 8+ chars. Dashboard is locked without it. |
| `SESSION_SECRET` | 16+ random chars. |
| `DB_PATH` | `/var/data/gabbymo.db` once a persistent disk is attached. |
| `SITE_URL` | Public URL (used in share tags + email links). |
| `SMTP_USER` / `SMTP_PASS` / `NOTIFY_EMAIL` | Lead email alerts (Gmail app password). |
| `IG_TOKEN_GABBY` / `IG_TOKEN_MO` | Optional; tokens can also be pasted in `/admin`. |

## Live Instagram
Each account must be Business or Creator. Create a Meta app with "Instagram API with Instagram login", add both accounts as testers (or go live), generate a long-lived token for each, and paste it in `/admin → Instagram feeds`. The site refreshes the tokens daily, so they don't expire while the site is running.
