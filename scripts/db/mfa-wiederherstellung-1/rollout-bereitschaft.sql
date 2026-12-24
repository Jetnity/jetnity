-- Liest nur. Zeigt die drei Angaben getrennt, die JETNITY_MFA_AAL2_ENFORCEMENT
-- voraussetzt: Installation, Bereitschaft der Konten, Freigabe. Nur Zahlen, keine
-- Kennungen und keine Adressen. Ein gutes Ergebnis allein schaltet nichts frei;
-- das macht erst freigabe.sql.

SELECT
  cardinality(mfa_wiederherstellung_private.abweichungen()) AS installation_abweichungen,
  b.konten_mit_2fa,
  b.davon_mit_gueltigen_codes,
  b.davon_ohne_codes,
  EXISTS (SELECT 1 FROM mfa_wiederherstellung_private.freigabe f WHERE f.widerrufen_um IS NULL) AS freigegeben
FROM mfa_wiederherstellung_private.bereitschaft() b;
