-- One-time cleanup of duplicates published before duplicate detection existed (6/12/2026).
-- Keeps one weather story and one story about the Argos fire; hides the rest (not deleted).
UPDATE articles SET status = 'skipped', skip_reason = 'duplicate_manual'
WHERE status = 'published' AND (
  title LIKE 'Πρόγνωση για ισχυρό παγετό στην Αργολίδα%' OR
  title LIKE 'Πρόγνωση καιρού για βροχές και χιόνια στην Αργολίδα%' OR
  title LIKE 'Πυρκαγιά προκάλεσε υλικές ζημιές σε οικία στο Άργος%'
);
SELECT title, category FROM articles WHERE status = 'published' ORDER BY published_at DESC;
