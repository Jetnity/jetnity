-- True only if the reviewed element replaces exactly one array element and
-- every other byte of the transport entry equals the predecessor. No wildcard,
-- no tolerance list. The contract names the object, never a schema or owner.
CREATE FUNCTION official_v3_guard_private.bg1_provider_change_exact_v1(pre jsonb,post jsonb,contract jsonb)
 RETURNS boolean LANGUAGE plpgsql STABLE SET search_path TO 'pg_catalog' AS $exact$
DECLARE target oid; hits bigint; pos integer; old_element jsonb; new_element jsonb;
 list_path constant text[]:=ARRAY['native','stored_transport_consumers'];
BEGIN
 target:=to_regprocedure(contract#>>'{object,identity}')::oid;
 IF target IS NULL OR jsonb_typeof(pre#>list_path) IS DISTINCT FROM 'array'
 OR jsonb_typeof(post#>list_path) IS DISTINCT FROM 'array' THEN RETURN false; END IF;
 SELECT count(*),min(item.ord)::integer-1 INTO hits,pos
 FROM jsonb_array_elements(pre#>list_path) WITH ORDINALITY AS item(value,ord)
 WHERE item.value->>'oid'=target::text;
 IF hits<>1 THEN RETURN false; END IF;
 old_element:=(pre#>list_path)->pos;
 new_element:=(post#>list_path)->pos;
 IF new_element IS NULL OR new_element->>'oid' IS DISTINCT FROM target::text
 OR encode(sha256(convert_to(old_element::text,'UTF8')),'hex') IS DISTINCT FROM contract#>>'{change,predecessor,elementSha256}'
 OR encode(sha256(convert_to(new_element::text,'UTF8')),'hex') IS DISTINCT FROM contract#>>'{change,successor,elementSha256}'
 OR old_element->>'definition' IS DISTINCT FROM contract#>>'{change,predecessor,definitionSha256}'
 OR new_element->>'definition' IS DISTINCT FROM contract#>>'{change,successor,definitionSha256}'
 OR old_element->'proconfig' IS DISTINCT FROM contract#>'{change,predecessor,proconfig}'
 OR new_element->'proconfig' IS DISTINCT FROM contract#>'{change,successor,proconfig}'
 OR old_element-ARRAY['definition','proconfig'] IS DISTINCT FROM new_element-ARRAY['definition','proconfig']
 OR pg_get_userbyid((new_element->>'proowner')::oid)::text IS DISTINCT FROM contract#>>'{unchanged,owner}'
 OR new_element->'proacl' IS DISTINCT FROM contract#>'{unchanged,acl}'
 OR new_element->'prosecdef' IS DISTINCT FROM contract#>'{unchanged,securityDefiner}'
 OR (SELECT l.lanname::text FROM pg_language l WHERE l.oid=(new_element->>'prolang')::oid) IS DISTINCT FROM contract#>>'{unchanged,language}'
 THEN RETURN false; END IF;
 RETURN jsonb_set(pre,list_path||pos::text,new_element,false) IS NOT DISTINCT FROM post;
END $exact$;
REVOKE ALL ON FUNCTION official_v3_guard_private.bg1_provider_change_exact_v1(jsonb,jsonb,jsonb)
 FROM PUBLIC,anon,authenticated,service_role;
