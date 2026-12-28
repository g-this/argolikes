-- D1 schema. Safe to run repeatedly (deploy workflow applies it on every deploy).

-- One row per source article we have seen.
-- status = 'published' -> shown on the site (our own title + summary, never the source text)
-- status = 'skipped'   -> not about Argolida, or failed the copy check; kept so we don't re-process it
CREATE TABLE IF NOT EXISTS articles (
  id            TEXT PRIMARY KEY,          -- sha1(url)
  url           TEXT NOT NULL UNIQUE,      -- original article (always linked)
  source        TEXT NOT NULL,             -- source key, e.g. 'argolika'
  source_name   TEXT NOT NULL,             -- display name, e.g. 'argolika.gr'
  published_at  TEXT NOT NULL,             -- ISO 8601 UTC, from the source feed
  fetched_at    TEXT NOT NULL,
  status        TEXT NOT NULL,             -- 'published' | 'skipped'
  skip_reason   TEXT,
  title         TEXT,                      -- OUR headline
  summary       TEXT,                      -- OUR 2-4 sentence summary
  category      TEXT,                      -- see ingest/config.py CATEGORIES
  municipality  TEXT,                      -- 'argous-mykinon' | 'nafplieon' | 'epidavrou' | 'ermionidas' | 'argolida'
  place         TEXT,                      -- locality, e.g. 'Τολό'
  event_date    TEXT,                      -- YYYY-MM-DD for events, else NULL
  ai_model      TEXT
);
CREATE INDEX IF NOT EXISTS idx_articles_pub ON articles(status, published_at DESC);
CREATE INDEX IF NOT EXISTS idx_articles_mun ON articles(status, municipality, published_at DESC);

-- On-duty pharmacies, one row per pharmacy per day.
CREATE TABLE IF NOT EXISTS pharmacies (
  date          TEXT NOT NULL,             -- YYYY-MM-DD (Europe/Athens)
  name          TEXT NOT NULL,
  area          TEXT NOT NULL,             -- locality, e.g. 'Άργος'
  municipality  TEXT NOT NULL,
  address       TEXT,
  phone         TEXT,
  hours         TEXT,
  fetched_at    TEXT NOT NULL,
  PRIMARY KEY (date, name)
);

-- Latest weather per town.
CREATE TABLE IF NOT EXISTS weather (
  place         TEXT PRIMARY KEY,
  municipality  TEXT NOT NULL,
  temp_c        REAL,
  code          INTEGER,                   -- WMO weather code
  temp_max      REAL,
  temp_min      REAL,
  fetched_at    TEXT NOT NULL
);

-- Small key/value store: last run times, etc.
CREATE TABLE IF NOT EXISTS meta (
  key   TEXT PRIMARY KEY,
  value TEXT NOT NULL
);

-- Scheduled power outages (ΔΕΔΔΗΕ), replaced on every successful fetch.
CREATE TABLE IF NOT EXISTS power_outages (
  id            TEXT PRIMARY KEY,          -- ΔΕΔΔΗΕ notice number + start
  starts_at     TEXT NOT NULL,             -- as shown, 'DD/MM/YYYY HH:MM'
  ends_at       TEXT NOT NULL,
  start_iso     TEXT NOT NULL,             -- sortable YYYY-MM-DDTHH:MM (Athens time)
  end_iso       TEXT NOT NULL,
  municipality  TEXT NOT NULL,             -- our slug, or 'argolida' if unknown
  muni_label    TEXT NOT NULL,             -- as written by ΔΕΔΔΗΕ
  area          TEXT NOT NULL,             -- streets / area description
  reason        TEXT,
  fetched_at    TEXT NOT NULL
);

-- Latest published drinking-water analyses (links to the provider's PDF/post).
CREATE TABLE IF NOT EXISTS water_tests (
  id            TEXT PRIMARY KEY,          -- sha1(url)
  provider      TEXT NOT NULL,             -- e.g. 'ΔΕΥΑ Ναυπλιέων'
  municipality  TEXT NOT NULL,
  title         TEXT NOT NULL,             -- provider's own post title (a factual label)
  url           TEXT NOT NULL,
  published_at  TEXT NOT NULL
);

-- Browsers subscribed to "Έκτακτο" push notifications (endpoint URL only; pushes carry no data).
CREATE TABLE IF NOT EXISTS push_subs (
  endpoint    TEXT PRIMARY KEY,
  created_at  TEXT NOT NULL
);

-- Which notifications each browser wants (comma list of: ektakta,kairos,diakopes,ekdiloseis,nea).
-- A browser in push_subs with no row here gets ektakta only, as before topics existed.
CREATE TABLE IF NOT EXISTS push_topics (
  endpoint  TEXT PRIMARY KEY,
  topics    TEXT NOT NULL
);

-- Notifications sent recently; the service worker shows the newest one for its topics. Kept 2 days.
CREATE TABLE IF NOT EXISTS push_msgs (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  topic       TEXT NOT NULL,
  title       TEXT NOT NULL,
  body        TEXT NOT NULL,
  url         TEXT NOT NULL,
  created_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS push_msgs_created ON push_msgs (created_at);

-- Traffic counter without cookies or personal data: daily totals only.
-- kind: page (path), ref (site that sent the visitor), entry (visits arriving from outside), device (mobile/desktop, per visit).
CREATE TABLE IF NOT EXISTS page_stats (
  day    TEXT NOT NULL,                    -- YYYY-MM-DD (Athens)
  kind   TEXT NOT NULL,
  key    TEXT NOT NULL,
  views  INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, kind, key)
);

-- Events sent by organisers ("Στείλτε μας εκδήλωση"); the owner publishes them from /admin/ekdiloseis.
-- Deleted after 12 months (ingest/cleanup.py), like the other forms.
CREATE TABLE IF NOT EXISTS event_submissions (
  id            INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at    TEXT NOT NULL,
  title         TEXT NOT NULL,
  event_date    TEXT NOT NULL,             -- YYYY-MM-DD
  event_time    TEXT,
  place         TEXT NOT NULL,
  municipality  TEXT NOT NULL,
  details       TEXT NOT NULL,
  link          TEXT,
  contact       TEXT,
  ip_hash       TEXT,                      -- daily-salted hash, only for the per-day limit
  status        TEXT NOT NULL DEFAULT 'new' -- 'new' | 'published' | 'rejected'
);

-- Benefits & applications: the last day to apply, when the article states one (YYYY-MM-DD).
CREATE TABLE IF NOT EXISTS deadlines (
  article_id  TEXT PRIMARY KEY,
  deadline    TEXT NOT NULL
);

-- Announced dates for the year calendar (elections, school closures...), found by the AI.
CREATE TABLE IF NOT EXISTS calendar_items (
  article_id  TEXT PRIMARY KEY,
  date        TEXT NOT NULL,
  title       TEXT NOT NULL
);

-- Payment day (pensions, benefits) found by the AI in e-ΕΦΚΑ/ΟΠΕΚΑ/ΔΥΠΑ announcements.
CREATE TABLE IF NOT EXISTS payments (
  article_id  TEXT PRIMARY KEY,
  pay_date    TEXT NOT NULL
);

-- "Στείλτε μας είδηση" form. Read with: npx wrangler d1 execute argolida-news --remote --file=dev/tips.sql
CREATE TABLE IF NOT EXISTS tips (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at  TEXT NOT NULL,
  message     TEXT NOT NULL,
  area        TEXT,
  link        TEXT,
  contact     TEXT,
  ip_hash     TEXT,                      -- daily-salted hash, only for the 5-per-day limit
  done        INTEGER NOT NULL DEFAULT 0
);

-- Weather details per town (JSON: feels-like, rain now, wind, next 12 hours, next days).
CREATE TABLE IF NOT EXISTS weather_detail (
  place       TEXT PRIMARY KEY,
  data        TEXT NOT NULL,
  fetched_at  TEXT NOT NULL
);

-- Recent earthquakes near Argolida (M2.5+, within 150 km), listed on /ektakta.
CREATE TABLE IF NOT EXISTS quakes (
  id     TEXT PRIMARY KEY,                 -- EMSC unid
  time   TEXT NOT NULL,                    -- UTC ISO
  mag    REAL NOT NULL,
  depth  REAL,
  km     INTEGER NOT NULL,                 -- distance from central Argolida
  title  TEXT NOT NULL,
  url    TEXT NOT NULL
);

-- ---------------------------------------------------------------------------------------------
-- Data migrations. Idempotent, safe on every deploy.
-- 2026-12: categories merged from 20 to 14.
UPDATE articles SET category = CASE category
    WHEN 'Αυτοδιοίκηση' THEN 'Αυτοδιοίκηση & Πολιτική'
    WHEN 'Πολιτική'      THEN 'Αυτοδιοίκηση & Πολιτική'
    WHEN 'Οικονομία'     THEN 'Οικονομία & Αγροτικά'
    WHEN 'Αγροτικά'      THEN 'Οικονομία & Αγροτικά'
    WHEN 'Πολιτισμός'    THEN 'Πολιτισμός & Τουρισμός'
    WHEN 'Ιστορία'       THEN 'Πολιτισμός & Τουρισμός'
    WHEN 'Τουρισμός'     THEN 'Πολιτισμός & Τουρισμός'
    WHEN 'Υγεία'         THEN 'Υγεία & Παιδεία'
    WHEN 'Παιδεία'       THEN 'Υγεία & Παιδεία'
    WHEN 'Καιρός'        THEN 'Καιρός & Περιβάλλον'
    WHEN 'Περιβάλλον'    THEN 'Καιρός & Περιβάλλον'
    WHEN 'Αστυνομικά'    THEN 'Αστυνομικά & Ατυχήματα'
    WHEN 'Ατυχήματα'     THEN 'Αστυνομικά & Ατυχήματα'
    ELSE category END
WHERE category IN ('Αυτοδιοίκηση','Πολιτική','Οικονομία','Αγροτικά','Πολιτισμός','Ιστορία','Τουρισμός',
                   'Υγεία','Παιδεία','Καιρός','Περιβάλλον','Αστυνομικά','Ατυχήματα');

-- Fuel prices, Argolida + national average (iMEdD open data, CC BY 4.0). Last 30 days.
CREATE TABLE IF NOT EXISTS fuel (
  date       TEXT PRIMARY KEY,
  unl95      REAL, unl100 REAL, diesel REAL, lpg REAL,
  unl95_gr   REAL, diesel_gr REAL
);

-- Map coordinates from OpenStreetMap Nominatim, looked up once per name (lat NULL = not found).
CREATE TABLE IF NOT EXISTS geo (
  name     TEXT PRIMARY KEY,               -- place name, or 'address|area' for pharmacies
  lat      REAL,
  lon      REAL,
  updated  TEXT NOT NULL
);

-- Local business guide. New entries wait for approval (approved = 1). featured = sponsor slot.
CREATE TABLE IF NOT EXISTS businesses (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  name         TEXT NOT NULL,
  category     TEXT NOT NULL,
  municipality TEXT NOT NULL,
  place        TEXT,
  address      TEXT,
  phone        TEXT,
  website      TEXT,
  description  TEXT,
  contact      TEXT,                     -- submitter's email/phone, never shown
  approved     INTEGER NOT NULL DEFAULT 0,
  featured     INTEGER NOT NULL DEFAULT 0,
  created_at   TEXT NOT NULL,
  ip_hash      TEXT
);
-- 2026-12: death notices are no longer published.
UPDATE articles SET status = 'skipped', skip_reason = 'removed_obituary' WHERE category = 'Πένθη' AND status = 'published';
-- Broken AI output (words glued without spaces) hidden; the reader now rejects it before publishing.
UPDATE articles SET status = 'skipped', skip_reason = 'malformed_text'
  WHERE status = 'published' AND length(summary) > 60
    AND (length(summary) - length(replace(summary, ' ', ''))) * 20 < length(summary);  -- average "word" over 20 letters

-- Business guide: paid listings, so businesses send an enquiry instead of a free listing.
CREATE TABLE IF NOT EXISTS business_leads (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at  TEXT NOT NULL,
  business    TEXT NOT NULL,
  name        TEXT,
  contact     TEXT NOT NULL,
  message     TEXT,
  done        INTEGER NOT NULL DEFAULT 0,
  ip_hash     TEXT
);

-- Cinema / theatre programme per venue (src/config.js VENUES), replaced on each read of the venue page.
CREATE TABLE IF NOT EXISTS shows (
  id          INTEGER PRIMARY KEY AUTOINCREMENT,
  venue       TEXT NOT NULL,
  title       TEXT NOT NULL,
  kind        TEXT NOT NULL,              -- film | theatre | music | kids | exhibition | workshop | other
  info        TEXT,
  date        TEXT NOT NULL,              -- YYYY-MM-DD (Athens)
  time        TEXT NOT NULL,              -- HH:MM
  fetched_at  TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS shows_date ON shows (date, time);

-- Official bathing beaches: samples, yearly rating, profile, Blue Flag, sea weather (JSON fields).
CREATE TABLE IF NOT EXISTS beaches (
  code          TEXT PRIMARY KEY,          -- sampling point code, e.g. GRBW039236079101
  name          TEXT NOT NULL,
  municipality  TEXT NOT NULL,
  lat           REAL,
  lon           REAL,
  blue_flag     INTEGER NOT NULL DEFAULT 0,
  rating        TEXT,                      -- latest yearly rating (Εξαιρετική/Καλή/Επαρκής/Ανεπαρκής)
  rating_year   INTEGER,
  samples       TEXT,                      -- JSON, newest first: [{date, ecoli, entero, ok}]
  info          TEXT,                      -- JSON: {type, facilities[], shade, amea}
  weather       TEXT,                      -- JSON: {air, code, is_day, wind_bft, wind_dir, sea, wave}
  water_at      TEXT,
  profile_at    TEXT,
  updated       TEXT NOT NULL
);

-- KTEL bus timetables, one row per route and day type (from KTEL's route pages, read by the AI).
CREATE TABLE IF NOT EXISTS timetables (
  page_id      INTEGER NOT NULL,           -- KTEL WordPress page id
  idx          INTEGER NOT NULL,
  page_title   TEXT,
  link         TEXT,
  modified     TEXT,                       -- page's last edit (re-read when it changes)
  origin       TEXT NOT NULL,
  destination  TEXT NOT NULL,
  via          TEXT,
  days         TEXT NOT NULL,              -- weekdays | mon_sat | saturday | sunday_holidays | weekend | daily
  times        TEXT NOT NULL,              -- JSON ["07:00", ...]
  notes        TEXT,
  valid_from   TEXT,
  valid_to     TEXT,
  fetched_at   TEXT NOT NULL,
  PRIMARY KEY (page_id, idx)
);

-- Snow and weather at the ski centres near Argolida (November–April). data = JSON from ingest/mountains.py.
CREATE TABLE IF NOT EXISTS mountains (
  key      TEXT PRIMARY KEY,
  data     TEXT NOT NULL,
  updated  TEXT NOT NULL
);

-- Snow reported by the ski centres (snowreport.gr), read by Gemini from the page text.
CREATE TABLE IF NOT EXISTS snow_reports (
  key      TEXT PRIMARY KEY,
  data     TEXT NOT NULL,
  updated  TEXT NOT NULL
);

-- fix-31: news sites now give only events, alerts (and, since fix-35, police & accident stories); hide their other stories already published,
-- and the police reports from Google News. Reversible: status back to 'published'.
UPDATE articles SET status = 'skipped', skip_reason = 'news_site_not_event'
  WHERE status = 'published'
    AND source IN ('argolika', 'anagnostis', 'argolikeseidhseis', 'argolida24', 'argolidaplanet', 'argonafplia', 'gnews-police')
    AND (category IS NULL OR category NOT IN ('Εκδηλώσεις', 'Έκτακτο', 'Αστυνομικά & Ατυχήματα'));

-- Daily fire risk category for Argolida (1-5) read from the Civil Protection map, May-October.
CREATE TABLE IF NOT EXISTS fire_risk (
  day         TEXT PRIMARY KEY,
  level       INTEGER NOT NULL,
  image       TEXT NOT NULL,
  confirmed   INTEGER NOT NULL DEFAULT 0,
  fetched_at  TEXT NOT NULL
);

-- Municipal decisions from Diavgeia (tenders, awards, contracts), with a plain-Greek title.
CREATE TABLE IF NOT EXISTS diavgeia (
  ada           TEXT PRIMARY KEY,
  municipality  TEXT NOT NULL,
  day           TEXT NOT NULL,
  type          TEXT,
  subject       TEXT NOT NULL,
  plain         TEXT,
  amount        REAL,
  fetched_at    TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_diavgeia_mun ON diavgeia(municipality, day DESC);

-- Readers' posts: lost & found ('lost' | 'found') and problems to report ('issue'). Shown after approval.
CREATE TABLE IF NOT EXISTS community_posts (
  id               INTEGER PRIMARY KEY AUTOINCREMENT,
  created_at       TEXT NOT NULL,
  kind             TEXT NOT NULL,
  category         TEXT,
  title            TEXT NOT NULL,
  details          TEXT NOT NULL,
  area             TEXT,
  municipality     TEXT NOT NULL,
  lat              REAL,
  lon              REAL,
  contact_public   TEXT,                  -- lost & found only: the phone/email the poster chose to show
  contact_private  TEXT,                  -- seen only by us
  status           TEXT NOT NULL DEFAULT 'new',  -- 'new' | 'published' | 'resolved' | 'rejected'
  resolved_at      TEXT,
  ip_hash          TEXT
);
CREATE INDEX IF NOT EXISTS idx_community ON community_posts(kind, status, created_at DESC);

-- Business guide extras (own tables: the guide's businesses table is never altered).
CREATE TABLE IF NOT EXISTS business_hours (
  business_id  INTEGER PRIMARY KEY,
  text         TEXT NOT NULL            -- as typed in the admin, e.g. "Δε-Πα 09:00-14:30, 17:30-21:00; Κυ κλειστά"
);
CREATE TABLE IF NOT EXISTS offers (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  business_id  INTEGER NOT NULL,
  title        TEXT NOT NULL,
  details      TEXT,
  code         TEXT,
  ends         TEXT NOT NULL,           -- YYYY-MM-DD, last day shown
  created_at   TEXT NOT NULL
);
-- Paid promotion of an event: first in the calendar and in the daily notification until `until`.
CREATE TABLE IF NOT EXISTS featured_events (
  article_id   TEXT PRIMARY KEY,
  until        TEXT NOT NULL,
  created_at   TEXT NOT NULL
);
-- Paid job ads from local businesses, shown on /douleies next to public-sector posts.
CREATE TABLE IF NOT EXISTS job_ads (
  id           INTEGER PRIMARY KEY AUTOINCREMENT,
  employer     TEXT NOT NULL,
  title        TEXT NOT NULL,
  details      TEXT,
  place        TEXT,
  contact      TEXT NOT NULL,           -- shown publicly (the employer's choice)
  ends         TEXT NOT NULL,
  created_at   TEXT NOT NULL
);

-- TMDB poster path per film title of the cinema programme (NULL = no match yet; retried after a week).
CREATE TABLE IF NOT EXISTS posters (
  title        TEXT PRIMARY KEY,
  poster_path  TEXT,
  tmdb_id      INTEGER,
  fetched_at   TEXT NOT NULL
);

-- Poster/photo of a show as the venue's own programme page shows it (linked to the venue's server, never copied);
-- used when TMDB has no poster (all theatre, music and kids' shows).
CREATE TABLE IF NOT EXISTS show_images (
  venue       TEXT NOT NULL,
  title       TEXT NOT NULL,
  url         TEXT NOT NULL,
  fetched_at  TEXT NOT NULL,
  PRIMARY KEY (venue, title)
);

-- Wikimedia Commons photo per place on /ekdromes (author and licence shown with it).
CREATE TABLE IF NOT EXISTS photos (
  name        TEXT PRIMARY KEY,
  url         TEXT NOT NULL,
  page        TEXT,
  artist      TEXT,
  license     TEXT,
  fetched_at  TEXT NOT NULL
);
