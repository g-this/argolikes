-- Latest reader tips. To mark one as handled: UPDATE tips SET done = 1 WHERE id = <id>;
SELECT id, substr(created_at, 1, 16) AS sent, area, message, link, contact
FROM tips WHERE done = 0 ORDER BY created_at DESC LIMIT 50;
