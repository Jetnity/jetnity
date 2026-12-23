-- Liest nur. Rollout-Tor vor JETNITY_MFA_AAL2_ENFORCEMENT.
-- Zählt Konten, keine Kennungen und keine Adressen.
--
-- "gültige Codes" heisst wie in der App: mindestens ein offener Code, und der
-- Satz ist nicht älter als jeder bestätigte Faktor des Kontos.

WITH faktoren AS (
  SELECT f.user_id, min(f.created_at) AS aeltester
  FROM auth.mfa_factors f
  WHERE f.status = 'verified'
  GROUP BY f.user_id
), bereit AS (
  SELECT f.user_id
  FROM faktoren f
  JOIN mfa_wiederherstellung_private.saetze s
    ON s.user_id = f.user_id AND s.erstellt_um >= f.aeltester
  WHERE EXISTS (
    SELECT 1 FROM mfa_wiederherstellung_private.codes c
    WHERE c.satz_id = s.satz_id AND c.eingeloest_um IS NULL
  )
)
SELECT
  (SELECT count(*) FROM faktoren) AS konten_mit_2fa,
  (SELECT count(*) FROM bereit) AS davon_mit_gueltigen_codes,
  (SELECT count(*) FROM faktoren) - (SELECT count(*) FROM bereit) AS davon_ohne_codes;
