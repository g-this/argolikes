-- Business guide: pending entries (approved = 0).
--   Approve:   UPDATE businesses SET approved = 1 WHERE id = <id>;
--   Reject:    DELETE FROM businesses WHERE id = <id>;
--   Sponsor:   UPDATE businesses SET featured = 1 WHERE id = <id>;   (shown first, with ★)
SELECT id, substr(created_at, 1, 16) AS sent, name, category, municipality, place, phone, website, contact, description
FROM businesses WHERE approved = 0 ORDER BY created_at;
