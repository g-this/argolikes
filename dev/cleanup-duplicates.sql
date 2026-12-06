-- Hides duplicate stories (nothing is deleted: status becomes 'skipped').
-- Safe to run again.

-- Earlier duplicates (weather, Argos fire)
UPDATE articles SET status = 'skipped', skip_reason = 'duplicate_manual'
WHERE status = 'published' AND (
  instr(title, 'ισχυρό παγετό') > 0 OR
  instr(title, 'βροχές και χιόνια') > 0 OR
  instr(title, 'Πυρκαγιά προκάλεσε') > 0
);

-- Άγιος Νικόλαος: keep the first published story, hide the rest
UPDATE articles SET status = 'skipped', skip_reason = 'duplicate_manual'
WHERE status = 'published' AND instr(title, 'Νικόλα') + instr(title, 'Νικολά') + instr(title, 'Νικολα') > 0
  AND id <> (SELECT id FROM articles
             WHERE status = 'published' AND instr(title, 'Νικόλα') + instr(title, 'Νικολά') + instr(title, 'Νικολα') > 0
             ORDER BY published_at ASC LIMIT 1);

-- What is still on the site
SELECT substr(published_at, 1, 16) AS published, category, title
FROM articles WHERE status = 'published' ORDER BY published_at DESC;
