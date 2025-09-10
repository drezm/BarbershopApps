\set ON_ERROR_STOP on
\ir schema.sql
\ir data.sql
-- проверки
SELECT 'Database initialized successfully!' AS status;
SELECT COUNT(*) AS masters_count  FROM masters;
SELECT COUNT(*) AS services_count FROM services;
SELECT COUNT(*) AS clients_count  FROM clients;
SELECT COUNT(*) AS bookings_count FROM bookings;
