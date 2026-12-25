// Isolated PostgreSQL proof of the UNAPPLIED admin security_events audit package.
// Never a hosted connection. Reconstructs the current security_events contract
// from the repository migrations, then applies only the local SQL files.
import assert from 'node:assert/strict'
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test } from 'node:test'

import {
  assertIsolatedConnectionEnvironment,
  cleanChildEnv,
  psqlSafeArgs,
  startePrivatesCluster,
  stoppePrivatesCluster,
} from '@/scripts/db/admin-account-counts-1-local-proof.mjs'

const wurzel = process.cwd()
const prepareSql = readFileSync(join(wurzel, 'scripts/db/admin-security-events-audit-1/10-prepare-unapplied.sql'), 'utf8')
const rollbackSql = readFileSync(join(wurzel, 'scripts/db/admin-security-events-audit-1/20-rollback-unapplied.sql'), 'utf8')

const ACTOR = '20000000-0000-4000-8000-000000000001'
const TARGET = '20000000-0000-4000-8000-000000000002'

const bootstrap = `
create extension if not exists pgcrypto;
do $$ begin
  create role anon nologin;
exception when duplicate_object then null;
end $$;
do $$ begin
  create role authenticated nologin;
exception when duplicate_object then null;
end $$;
do $$ begin
  create role service_role nologin bypassrls;
exception when duplicate_object then null;
end $$;
grant anon, authenticated, service_role to current_user;
create schema if not exists auth;
create or replace function auth.uid()
returns uuid
language sql
stable
as $$
  select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid
$$;
grant usage on schema auth to anon, authenticated, service_role;
grant execute on function auth.uid() to anon, authenticated, service_role;
create or replace function public.darf_betrieb_lesen()
returns boolean
language sql
stable
as $$ select true $$;
create table public.profiles (
  user_id uuid primary key,
  role text not null,
  status text not null,
  display_name text,
  email text
);
create table public.security_events (
  id uuid default gen_random_uuid() not null primary key,
  type text not null,
  ip text,
  user_id uuid,
  extra jsonb,
  created_at timestamptz default now() not null,
  metadata jsonb
);
alter table public.security_events enable row level security;
revoke all on table public.security_events from public, anon, authenticated;
grant select on table public.security_events to authenticated;
grant all on table public.security_events to service_role;
create policy security_events_lesen on public.security_events
  for select to authenticated using (public.darf_betrieb_lesen());
grant select, insert, update, delete on table public.profiles to authenticated;
grant usage on schema public to anon, authenticated, service_role;
`

function refused(execute: (sql: string) => string, sql: string, pattern: RegExp): void {
  let failure: unknown
  try {
    execute(sql)
  } catch (error) {
    failure = error
  }
  assert.ok(failure, 'expected refusal')
  const stderr = (failure as { stderr?: Buffer | string }).stderr?.toString() ?? String(failure)
  assert.match(stderr, pattern)
}

test('unapplied admin security_events audit matches the current contract', { timeout: 120_000 }, async (t) => {
  assertIsolatedConnectionEnvironment()
  let started = false
  try {
    const cluster = startePrivatesCluster()
    started = true
    const execute = (sql: string) =>
      execFileSync(cluster.psql, psqlSafeArgs('postgres', ['-At', '-q', '-f', '-']), {
        encoding: 'utf8',
        input: sql,
        env: cleanChildEnv(),
        timeout: 30_000,
        stdio: ['pipe', 'pipe', 'pipe'],
        maxBuffer: 1_048_576,
      }).trim()

    t.diagnostic(`Observed native engine: PostgreSQL ${execute("select current_setting('server_version');")}`)
    execute(bootstrap)
    execute(`
      insert into public.profiles (user_id, role, status, display_name, email)
      values
        ('${ACTOR}', 'admin', 'active', 'Actor Name', 'actor@example.test'),
        ('${TARGET}', 'user', 'active', 'Target Name', 'target@example.test');
    `)

    assert.equal(execute("select has_table_privilege('authenticated', 'public.security_events', 'select')::text;"), 'true')
    assert.equal(execute("select has_table_privilege('authenticated', 'public.security_events', 'insert')::text;"), 'false')
    assert.equal(execute("select has_table_privilege('anon', 'public.security_events', 'select')::text;"), 'false')
    refused(
      execute,
      `set role authenticated; insert into public.security_events (type, user_id, extra) values ('forged', '${TARGET}', '{}'::jsonb);`,
      /permission denied/,
    )

    execute(prepareSql)
    assert.equal(
      execute("select (to_regprocedure('public.admin_konten_aenderung_auditieren_v1()') is not null)::text;"),
      'true',
    )
    assert.equal(
      execute("select has_function_privilege('authenticated', 'public.admin_konten_aenderung_auditieren_v1()', 'execute')::text;"),
      'false',
    )
    assert.equal(
      execute("select has_function_privilege('anon', 'public.admin_konten_aenderung_auditieren_v1()', 'execute')::text;"),
      'false',
    )
    assert.equal(
      execute("select has_function_privilege('service_role', 'public.admin_konten_aenderung_auditieren_v1()', 'execute')::text;"),
      'false',
    )

    execute(`
      select set_config('request.jwt.claim.sub', '${ACTOR}', false);
      update public.profiles set role = 'moderator' where user_id = '${TARGET}';
    `)
    assert.equal(execute("select count(*)::text from public.security_events;"), '1')
    assert.equal(
      execute(`
        select type || '|' || user_id::text || '|' || (extra->>'actor_id') || '|' || (extra->>'from') || '|' || (extra->>'to')
        from public.security_events;
      `),
      `admin_profile_role_changed|${TARGET}|${ACTOR}|user|moderator`,
    )
    assert.equal(
      execute(`
        select (extra - 'actor_id' - 'from' - 'to' = '{}'::jsonb
          and extra::text !~* 'email|display_name|token|secret|example\\.test')::text
        from public.security_events;
      `),
      'true',
    )

    execute(`
      select set_config('request.jwt.claim.sub', '${ACTOR}', false);
      update public.profiles set role = 'moderator' where user_id = '${TARGET}';
      update public.profiles set display_name = 'Renamed' where user_id = '${TARGET}';
    `)
    assert.equal(execute("select count(*)::text from public.security_events;"), '1')

    execute(`
      select set_config('request.jwt.claim.sub', '${ACTOR}', false);
      update public.profiles set role = 'user', status = 'banned' where user_id = '${TARGET}';
    `)
    assert.equal(execute("select count(*)::text from public.security_events;"), '3')
    assert.equal(
      execute(`
        select string_agg(type, ',' order by type)
        from public.security_events
        where extra->>'to' in ('user', 'banned');
      `),
      'admin_profile_role_changed,admin_profile_status_changed',
    )

    refused(
      execute,
      `
        select set_config('request.jwt.claim.sub', '', false);
        update public.profiles set status = 'active' where user_id = '${TARGET}';
      `,
      /admin_audit_actor_missing/,
    )
    assert.equal(execute(`select status from public.profiles where user_id = '${TARGET}';`), 'banned')
    assert.equal(execute("select count(*)::text from public.security_events;"), '3')
    assert.equal(
      execute("select count(*)::text from public.security_events where extra->>'actor_id' is null;"),
      '0',
    )

    execute(`
      begin;
      select set_config('request.jwt.claim.sub', '${ACTOR}', false);
      update public.profiles set status = 'active' where user_id = '${TARGET}';
      rollback;
    `)
    assert.equal(execute(`select status from public.profiles where user_id = '${TARGET}';`), 'banned')
    assert.equal(execute("select count(*)::text from public.security_events;"), '3')

    execute(`
      select set_config('request.jwt.claim.sub', '${ACTOR}', false);
      update public.profiles set status = 'active' where user_id = '${TARGET}';
    `)
    assert.equal(execute(`select status from public.profiles where user_id = '${TARGET}';`), 'active')
    assert.equal(execute("select count(*)::text from public.security_events;"), '4')

    execute(rollbackSql)
    assert.equal(
      execute("select (to_regprocedure('public.admin_konten_aenderung_auditieren_v1()') is null)::text;"),
      'true',
    )
    execute(`
      select set_config('request.jwt.claim.sub', '${ACTOR}', false);
      update public.profiles set role = 'moderator' where user_id = '${TARGET}';
    `)
    assert.equal(execute(`select role from public.profiles where user_id = '${TARGET}';`), 'moderator')
    assert.equal(execute("select count(*)::text from public.security_events;"), '4')

    execute(prepareSql)
    execute(`
      select set_config('request.jwt.claim.sub', '${ACTOR}', false);
      update public.profiles set role = 'user' where user_id = '${TARGET}';
    `)
    assert.equal(execute("select count(*)::text from public.security_events;"), '5')
  } finally {
    const cleanup = stoppePrivatesCluster()
    if (started) assert.equal(cleanup.cleaned, true, JSON.stringify(cleanup))
  }
})
