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
