-- Liest nur. Bricht mit einer Ausnahme ab, wenn Form, Rechte, Katalog oder
-- Funktionsrümpfe nicht zusammenpassen. Eine Vertragsversionsnummer allein ist kein Nachweis.
-- Derselbe Katalogvertrag wie install.sql und rollback.sql.

\ir katalog.sql

SELECT 'stripe-ereignisvertrag-1 stimmt' AS ergebnis;
