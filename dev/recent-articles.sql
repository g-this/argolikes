-- What happened to the latest articles? (published / skipped + reason)
-- Run: npx wrangler d1 execute argolida-news --remote --file=dev/recent-articles.sql
SELECT substr(fetched_at, 1, 16) AS fetched, source, status, skip_reason, title, url
FROM articles ORDER BY fetched_at DESC LIMIT 60;
