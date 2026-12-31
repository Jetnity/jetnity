-- Nur nach separater Freigabe und Abgleich des installierten Funktionskörpers.
begin;
set local lock_timeout = '3s';
do $check$
begin
  if obj_description('public.reise_tagespositionen_v1(jsonb)'::regprocedure, 'pg_proc')
     is distinct from 'RP06-v1: geprüfte Tagespositionen, SECURITY INVOKER' then
    raise exception 'Unbekannter Stand, Rückbau abgebrochen';
  end if;
end
$check$;
drop function public.reise_tagespositionen_v1(jsonb) restrict;
commit;
