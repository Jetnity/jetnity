-- UNAPPLIED. Letzter Schritt vor COMMIT. Der bestehende Assert bleibt in Kraft:
-- historische Pins, Generation, proof_not_before, Alarm und der Unsplash-Nachfolger.
-- Auf der synthetischen V8-Komposition schlägt dieser Assert schon vor Unsplash
-- fehl (P7905). Das ist kein Freifahrtschein. Eine echte Production-Sitzung,
-- in der der Assert vorher besteht, schreibt nur fest, wenn er danach besteht.

SELECT official_v3_guard_private.assert_catalog_v1();
