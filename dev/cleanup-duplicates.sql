-- One-time cleanup of duplicates published before duplicate detection existed (6/12/2026).
-- Keeps one weather story and one story about the Argos fire; hides the rest (not deleted).
-- instr() instead of LIKE: D1 limits LIKE pattern length, and Greek letters are 2 bytes each.
UPDATE articles SET status = 'skipped', skip_reason = 'duplicate_manual'
WHERE status = 'published' AND (
  instr(title, 'ισχυρό παγετό') > 0 OR
  instr(title, 'βροχές και χιόνια') > 0 OR
  instr(title, 'Πυρκαγιά προκάλεσε') > 0
);
SELECT title, category FROM articles WHERE status = 'published' ORDER BY published_at DESC;
