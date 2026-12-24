-- Liest nur und braucht install.sql nicht. Vor dem Deploy: Wie viele Konten
-- betrifft das geänderte Verhalten? Nur Zahlen, keine Kennungen.
--
-- Die zweite Zahl ist ein Hinweis, kein Beweis: Konten, die gerade nur ohne
-- zweiten Faktor angemeldet sind, haben ihre App vielleicht nicht mehr. Wer
-- abgemeldet ist, erscheint dort nicht.

SELECT
  count(*) AS konten_mit_2fa,
  count(*) FILTER (WHERE s.nur_aal1) AS davon_nur_ohne_zweiten_faktor_angemeldet
FROM (SELECT DISTINCT user_id FROM auth.mfa_factors WHERE status = 'verified') f
CROSS JOIN LATERAL (
  SELECT count(*) > 0 AND bool_and(coalesce(aal::text, 'aal1') = 'aal1') AS nur_aal1
  FROM auth.sessions WHERE user_id = f.user_id
) s;
