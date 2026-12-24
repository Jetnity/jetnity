// Actual owned PostgreSQL 17 only. All original bytes/accounts below are local
// fixtures. This is neither a hosted upgrade, an official HTTP import nor cron.
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import type { TestContext } from 'node:test'
import { performance } from 'node:perf_hooks'
import { startLocalProofCluster } from '../official-truth-integrated-pilot-1/local-cluster'
import { LocalPgConnection, LocalPgError, pgText, type PgRows } from '../official-truth-integrated-pilot-1/pg-wire'
import { OwnedTestLifetime } from '../official-truth-atomic-version-refresh-1/test-lifetime'
import { createBg1LocalPredecessor, createBg1LocalHrsExecutors } from '../official-truth-v3-hosted-result-store-1/native'
import { M04_FIXED_SQL, createM04NativeExecutors } from '../official-truth-v3-durable-jobs-1/native-adapter'
import { createMa1NativeExecutor } from '../official-truth-v3-method-authority-1/native-adapter'
import { AA_BERN_CH_DE_REVIEWED_PROGRAM as program } from '../../../lib/readiness/official-truth-product-v3/source/aa-ch-de-reviewed-program'
import { AA_CH_DE_DELIVERY_PRODUCER } from '../../../lib/readiness/official-truth-product-v3/source/aa-ch-de-delivery-producer'
import { readV3RetainableProposal } from '../../../lib/readiness/official-truth-product-v3/storage/proposal-bytes'
import { createV3WorkIdentity, createV3TransitionIdempotencyKey } from '../../../lib/readiness/official-truth-product-v3/contract'
import { createV3QueueCoordinator, createV3DiscoveryQueueCoordinator, type V3ManagedJobRecord,
  type V3QueueCommit, type V3QueueStoragePort } from '../../../lib/readiness/official-truth-product-v3/monitor/queue'
import { readM04Command, createM04SubjectIdentity, type M04Operation, type M04NativeReply } from '../../../lib/readiness/official-truth-product-v3/jobs/contract'
import { createV3PostgresMethodAuthority, createV3PostgresResultJobs } from '../../../lib/readiness/official-truth-product-v3/method/authority-postgres'
import { MA1_LIMITS } from '../../../lib/readiness/official-truth-product-v3/method/contract'
import { HRS1_SQL, hrs1Canonical, hrs1Hash, hrs1Ref, hrs1Clock, type Hrs1Operation, type Hrs1Reply } from '../../../lib/readiness/official-truth-product-v3/result/contract'
import { readDevGuardReview } from '../../../lib/readiness/official-truth-product-v3/runtime/guard-contract'
import { fixtureId, fixtureVerification, fixturePrepared } from './fixtures'

const binding = program.binding
const params = (values: readonly unknown[]) => values.map(value => pgText(value == null ? '' : typeof value === 'string' ? value : String(value)))
function json<T>(rows: PgRows, key = 'result'): T { assert.equal(rows.length, 1); assert.ok(rows[0]?.[key]); return JSON.parse(rows[0]![key]!) as T }
const stateError = (code: string) => (error: unknown) => error instanceof LocalPgError && error.code === code
async function envelope(value: unknown, current: V3ManagedJobRecord | null) {
  const command = readM04Command(value); assert.ok(command)
  let commit: V3QueueCommit | undefined
  const storage: V3QueueStoragePort = { async read() { return { status: 'ok', record: current } },
    async confirm() { return { status: 'not_attempted' } }, async compareAndSwap(value) { commit = value; return { status: 'unconfirmed' } } }
  // Pure prospective envelope only. This object supplies no database authority;
  // the actual unchanged SQL validates tuple, lease and retained transition.
  const options = { storage, methodAuthority: { async resolveCurrent() { return { status: 'approved' as const, receipt: {} } },
    async reproveAtCommit() { return { status: 'current' as const } } }, now: () => new Date().toISOString(), invocationMilliseconds: 5000,
    backoffBaseMilliseconds: 1000, backoffMaxMilliseconds: 60000 }
  const queue = command.kind === 'combination_discovery' ? createV3DiscoveryQueueCoordinator(options) : createV3QueueCoordinator(options)
  if (command.action === 'enqueue') await queue.enqueue(command.value.input)
  else if (command.action === 'claim') await queue.claim(command.value.input)
  else if (command.action === 'fail') await queue.fail(command.value.input)
  else await queue.complete(command.value.input)
  assert.ok(commit)
  const next = commit.next
  const subject = createM04SubjectIdentity(command.kind, next.kind === 'research_job_record'
    ? { context: next.context, method: next.method, factKind: next.research.factKind, researchReason: next.research.researchReason }
    : { destinationCountryCode: next.identity.destinationCountryCode, citizenshipCountryCode: next.identity.citizenshipCountryCode, method: next.identity.method })
  assert.ok(subject)
  return { operation: 'queue_cas' as const, body: { command: command.value, commit, subjectText: subject.subjectText, disposition: { kind: 'regular' as const } } }
}

/** Additional real SQL cases use separate owned databases before the main
 * proof resumes at or after its already selected next five-minute due time.
 * No fixture clock, certificate reissue, source issuer or held Dev token exists. */
async function recoveryCases(t: TestContext, lifetime: OwnedTestLifetime, allocated: () => void) {
  async function fixture(jobMilliseconds: number, intakeMilliseconds: number, oldProofCheck: boolean) {
    const cluster = lifetime.startCluster(startLocalProofCluster); allocated()
    const bootstrap = await LocalPgConnection.connect(cluster)
    await bootstrap.query('CREATE ROLE supabase_read_only_user LOGIN NOINHERIT NOSUPERUSER BYPASSRLS NOCREATEROLE NOCREATEDB NOREPLICATION')
    bootstrap.close()
    const base = await createBg1LocalPredecessor(lifetime, cluster, binding)
    const owner = base.bootstrap.connection, creator = base.creator.connection, observer = base.observer.connection
    let serial = 0
    const operation = () => fixtureId('op3', 'recovery-case-' + (++serial))
    async function absent(pid: string, birth: string) {
      const until = performance.now() + 2000
      for (;;) {
        if ((await observer.query('SELECT NOT EXISTS(SELECT 1 FROM pg_stat_activity WHERE pid=$1::integer AND backend_start=$2::timestamptz) AS absent', params([pid,birth])))[0]!.absent === 't') return
        assert.ok(performance.now() < until, 'real recovery fixture backend drains'); await lifetime.wait(2)
      }
    }
    async function human(name: string, values: readonly unknown[] = [], actor?: Awaited<ReturnType<typeof base.humanAs>>) {
      const selected = actor ?? await base.humanAs(1)
      const casts = name === 'official_v3_method_stage_draft_v1' ? ['text','text','integer','text','text','integer']
        : name === 'official_v3_method_approve_v1' ? ['text','text','integer','text','text','integer','text','text','integer','text','text','text']
          : name === 'official_v3_method_confirm_operation_v1' ? ['text','text','text','integer','text','text','integer','integer','text','text','integer','text','text','text']
            : values.map(() => 'text')
      try {
        return json(await selected.connection.query('SELECT public.' + name + '(' + casts.map((type,i) => `NULLIF($${i+1}::text,'')::${type}`).join(',') + ') AS result', params(values)))
      } finally { if (!actor) { selected.connection.close(); await absent(selected.identity.pid,selected.identity.birth) } }
    }
    for (const action of ['stage','approve'] as const) {
      const id = 'maop1_' + hrs1Hash({ localRecovery: action }).slice(0,32)
      const tuple = [id,binding.methodId,1,binding.methodDigest,binding.packageDigest]
      const before = [null,null,null,0,null]
      const receipt = await human('official_v3_method_' + (action === 'stage' ? 'stage_draft' : action) + '_v1',
        action === 'stage' ? [...tuple,null] : [...tuple,...before,'until_revoked',null])
      assert.equal((receipt as { status: string }).status,'recorded')
      assert.deepEqual(await human('official_v3_method_confirm_operation_v1', [id,action,binding.methodId,1,binding.methodDigest,binding.packageDigest,null,
        ...(action === 'stage' ? [null,null,null,null,null] : before),action === 'approve' ? 'until_revoked' : null,null]),receipt)
    }
    async function jobs(request: M04Operation, connection: LocalPgConnection) {
      return json<M04NativeReply>(await connection.query(M04_FIXED_SQL, params([hrs1Canonical({...request,phase:'authorized'}),
        binding.methodId,1,binding.methodDigest,binding.packageDigest,1,5000,new Date(Date.now()+5000).toISOString()])))
    }
    // The used-state upgrade is already proved by the main cluster. Here
    // install before creating the independently bounded real leases: added
    // migration work must not consume R01/R04's unchanged expiry windows.
    for (const entry of base.runtime) { entry.connection.close(); await absent(entry.identity.pid,entry.identity.birth) }
    await creator.query("SET jetnity.bg1_target='dev:yfvbxvijcorffwxbxahl:BG1'")
    await creator.query(readFileSync(new URL('./upgrade-candidate.sql',import.meta.url),'utf8'))
    await creator.query('BEGIN')
    try {
      await creator.query(readFileSync(new URL('./status-rpc-provider-migration-body.sql',import.meta.url),'utf8'))
      await creator.query('COMMIT')
    } catch(error) { await creator.query('ROLLBACK'); throw error }
    for (const [file,baseline] of [
      ['recovery-provider-migration-body.sql','recovery_baseline_v1'],
      ['recovery-gap-provider-migration-body.sql','gap_recovery_baseline_v1'],
    ] as const) {
      const recoveryBody = readFileSync(new URL('./'+file,import.meta.url),'utf8')
      if(oldProofCheck) {
        const originalState=json(await creator.query('SELECT to_jsonb(s) AS result FROM official_v3_guard_private.state_v1 s'))
        const originalCatalog=json(await creator.query('SELECT official_v3_guard_private.catalog_status_v1() AS result'))
        await creator.query('BEGIN')
        try {
          assert.equal(json<{status:string}>(await creator.query('SELECT official_v3_guard_private.audit_v1() AS result')).status,'current')
          await creator.query('SELECT official_v3_guard_private.require_open_v1()')
          const oldProof=json(await creator.query('SELECT to_jsonb(s) AS result FROM official_v3_guard_private.state_v1 s'))
          await creator.query(recoveryBody)
          assert.deepEqual(json(await creator.query('SELECT to_jsonb(s) AS result FROM official_v3_guard_private.state_v1 s')),oldProof)
          assert.deepEqual(json(await creator.query('SELECT public.official_v3_guard_alarm_status_v1() AS result')),{schema:1,status:'unavailable'})
          await assert.rejects(creator.query('SELECT official_v3_guard_private.require_open_v1()'),stateError('P7902'))
        } finally { await creator.query('ROLLBACK') }
        assert.deepEqual(json(await creator.query('SELECT to_jsonb(s) AS result FROM official_v3_guard_private.state_v1 s')),originalState)
        assert.deepEqual(json(await creator.query('SELECT official_v3_guard_private.catalog_status_v1() AS result')),originalCatalog,
          'rollback preserves original membership OIDs/options, every ACL and the full installed predecessor graph')
        assert.equal((await creator.query("SELECT to_regclass('official_v3_guard_private."+baseline+"') IS NULL AS absent"))[0]!.absent,'t')
      }
      await creator.query('BEGIN')
      try { await creator.query(recoveryBody); await creator.query('COMMIT') }
      catch(error) { await creator.query('ROLLBACK'); throw error }
    }
    await creator.query("SET statement_timeout='25s'")
    assert.equal(json<{status:string}>(await creator.query('SELECT official_v3_guard_private.audit_v1() AS result')).status,'current')
    const runtimeJobs = await LocalPgConnection.connect(cluster,base.bound[0]!.login)
    const runtimeIntake = await LocalPgConnection.connect(cluster,base.bound[1]!.login)
    await runtimeJobs.query('SET ROLE ot_v3_jobs_caller'); await runtimeIntake.query('SET ROLE ot_v3_intake_caller')
    const enqueued = await envelope({action:'enqueue',kind:'rule_research',input:{context:program.context,method:program.method,
      factKind:'requirement_effect',researchReason:{status:'missing'},operationId:operation(),jobId:fixtureId('job3','recovery'),attemptLimit:4}},null)
    assert.equal((await jobs(enqueued,runtimeJobs)).status,'committed')
    const claim = {operationId:operation(),jobKey:enqueued.body.commit.jobKey,leaseId:fixtureId('lease3','recovery-first'),leaseMilliseconds:jobMilliseconds}
    const claimed = await envelope({action:'claim',input:claim},enqueued.body.commit.next)
    assert.equal((await jobs(claimed,runtimeJobs)).status,'committed')
    const leased = claimed.body.commit.next; assert.ok(leased.lease)
    const startedReply = await jobs({operation:'execution_start',body:{claim,leasedJob:leased,subjectText:claimed.body.subjectText}},runtimeJobs)
    assert.ok(startedReply.status === 'reserved')
    const start = startedReply
    const delivery = await AA_CH_DE_DELIVERY_PRODUCER.produce({job:leased,fence:{jobId:leased.jobId,revision:leased.revision,
      leaseId:leased.lease.leaseId,generation:leased.lease.generation}},lifetime.signal)
    assert.ok(delivery.status === 'delivered')
    const item = delivery.deliveries[0]!, uploaded = readV3RetainableProposal(item.text,program.registry); assert.ok(uploaded.ok)
    const upload = uploaded.value
    const intake = runtimeIntake
    assert.equal(json<{status:string}>(await intake.query('SELECT official_v3_intake_api.capture_v1($1::jsonb,$2::text,$3::text) AS result',params([JSON.stringify(item.binding),item.text,upload.digest]))).status,'recorded')
    // These independently selected local lease lengths exercise both expiry
    // orders of the existing S1 API. Application I1/S1 remains five seconds.
    const reservation = json<{status:string;generation:number;leaseToken:string;expiresAt:string}>(await intake.query(
      'SELECT official_v3_intake_api.reserve_v1($1::jsonb,$2::text,$3::integer,$4::integer) AS result',
      params([JSON.stringify(item.binding),upload.digest,upload.bytes,intakeMilliseconds])))
    assert.equal(reservation.status,'acquired')
    const verification = fixtureVerification(new Date().toISOString(),hrs1Ref('source-decision',{operationId:item.binding.operationId,
      proposalDigest:upload.digest,contextKey:binding.contextKey,method:program.method,predecessor:null}))
    const verifier = await LocalPgConnection.connect(cluster,'ot_v3_result_verifier')
    try {
      const clock = hrs1Clock(new Date().toISOString(),binding.legalTimeZone); assert.ok(clock)
      assert.equal(json<{status:string}>(await verifier.query(HRS1_SQL.attest,params([hrs1Canonical({schema:1,operation:'attest',bindingHash:hrs1Hash(binding),body:{kind:'verification',verification}}),
        hrs1Hash(binding),binding.methodId,1,binding.methodDigest,binding.packageDigest,1,5000,new Date(Date.now()+5000).toISOString(),clock.legalDate]))).status,'recorded')
    } finally { verifier.close() }
    const prepared = fixturePrepared(upload,verification).prepared
    const oldFail = await envelope({action:'fail',input:{operationId:operation(),jobKey:claim.jobKey,
      fence:{jobId:leased.jobId,revision:leased.revision,leaseId:leased.lease.leaseId,generation:leased.lease.generation},reason:'verification_unavailable'}},leased)
    const failed: M04Operation = {...oldFail,body:{...oldFail.body,disposition:{kind:'settled_failure',attemptKey:start.attemptKey,token:start.token}}}
    async function identity(connection: LocalPgConnection) {
      return (await connection.query('SELECT pg_backend_pid()::text AS pid,backend_start::text AS birth FROM pg_stat_activity WHERE pid=pg_backend_pid()'))[0]!
    }
    const jobsIdentity = await identity(runtimeJobs), intakeIdentity = await identity(runtimeIntake)
    async function waitUntil(value: string) {
      while (Date.now() <= Date.parse(value)) await lifetime.wait(Math.min(100,Math.max(1,Date.parse(value)+5-Date.now())))
    }
    async function state() {
      return json<{open:boolean;job:string;retired:number;later:number;receipts:number;completions:number;results:number;dispositions:number}>(await observer.query(`SELECT jsonb_build_object(
        'open',s.open_attempt IS NOT NULL,'job',md5(s.current_job::text),
        'retired',(SELECT count(*) FROM official_v3_guard_private.retired_attempts_v1),
        'later',(SELECT count(*) FROM official_v3_guard_private.retired_later_attempts_v1),
        'receipts',(SELECT count(*) FROM official_v3_guard_private.owner_operations_v1),
        'completions',(SELECT count(*) FROM official_v3_intake_private.completions_v1),
        'results',(SELECT count(*) FROM official_v3_jobs_private.execution_results_v1),
        'dispositions',(SELECT count(*) FROM official_v3_jobs_private.execution_dispositions_v1)) AS result
        FROM official_v3_jobs_private.subjects_v1 s WHERE job_key=$1`,params([claim.jobKey])))
    }
    async function refused(code: string) {
      const before = await state()
      // A deliberately nonmatching selection is not the negative oracle:
      // the real prerequisite/read path must itself refuse this exact state.
      if (code === 'P7905') {
        await assert.rejects(human('official_v3_guard_review_v1'),stateError(code))
      } else {
        await assert.rejects(owner.query('SELECT official_v3_guard_private.recovery_snapshot_v1() AS result'),stateError(code))
        const review = readDevGuardReview(await human('official_v3_guard_review_v1'))
        assert.ok(review); assert.equal(review.retirement.status,'unavailable')
      }
      await assert.rejects(human('official_v3_guard_retire_v1',[operation(),'0'.repeat(64)]),stateError(code))
      assert.deepEqual(await state(),before,'refused recovery creates no receipt/retirement and does not change the retained open attempt')
      assert.equal(before.retired,0); assert.equal(before.receipts,0)
    }
    async function finish() {
      const audit = {schema:3,kind:'import_attempt_record',operationId:item.binding.operationId,proposalDigest:upload.digest,
        jobId:leased.jobId,contextKey:binding.contextKey,method:program.method,recordedAt:verification.decision.evaluatedAt,
        result:'prepared',decisionRef:prepared.decision.reference,escalationKey:null}
      return json<{status:string}>(await runtimeIntake.query('SELECT official_v3_intake_api.finish_v1($1::jsonb,$2::text,$3::integer,$4::integer,$5::uuid,$6::jsonb,$7::jsonb) AS result',
        params([JSON.stringify(item.binding),upload.digest,upload.bytes,reservation.generation,reservation.leaseToken,
          JSON.stringify({status:'prepared',value:prepared}),JSON.stringify(audit)])))
    }
    async function prepare() {
      return jobs({operation:'execution_prepare',body:{claim,attemptKey:start.attemptKey,token:start.token,
        result:{kind:'rule_research',jobId:leased.jobId,operationId:leased.operationId,jobKey:claim.jobKey,
          preparedAt:verification.decision.evaluatedAt,decisionRef:prepared.decision.reference},
        references:[{binding:item.binding,proposalDigest:upload.digest,bytes:upload.bytes}]}},runtimeJobs)
    }
    async function blocked(pid: string, blocker: string) {
      const until = performance.now()+1000
      for (;;) {
        if ((await observer.query('SELECT ($2::integer=ANY(pg_blocking_pids($1::integer))) AS blocked',params([pid,blocker])))[0]!.blocked === 't') return
        assert.ok(performance.now()<until,'actual common-lock acquisition order must be observed'); await lifetime.wait(2)
      }
    }
    async function commonLock(holder: string, waiter?: string) {
      const until = performance.now()+1000
      for (;;) {
        const observed = await observer.query(`WITH locks AS (
          SELECT pid,granted FROM pg_locks WHERE locktype='advisory'
            AND database=(SELECT oid FROM pg_database WHERE datname=current_database())
            AND classid=771106::oid AND objid=1::oid AND objsubid=2 AND mode='ExclusiveLock'
        ) SELECT EXISTS(SELECT 1 FROM locks WHERE pid=$1::integer AND granted)
          AND (NULLIF($2::text,'') IS NULL OR (
            EXISTS(SELECT 1 FROM locks WHERE pid=NULLIF($2::text,'')::integer AND NOT granted)
            AND $1::integer=ANY(pg_blocking_pids(NULLIF($2::text,'')::integer)))) AS observed`,params([holder,waiter]))
        if (observed[0]!.observed==='t') return
        assert.ok(performance.now()<until,'actual common advisory-lock holder and waiter must be observed'); await lifetime.wait(2)
      }
    }
    async function reviewed() {
      const review = readDevGuardReview(await human('official_v3_guard_review_v1')); assert.ok(review?.retirement.status==='reviewable')
      return review.retirement.selection
    }
    async function resultCall(operationValue:Hrs1Operation,body:Record<string,unknown>,channel:'attest'|'execute'|'read') {
      const connection=await LocalPgConnection.connect(cluster,channel==='attest'?'ot_v3_result_verifier':'ot_v3_result_writer')
      const who=await identity(connection)
      try {
        const clock=hrs1Clock(new Date().toISOString(),binding.legalTimeZone);assert.ok(clock)
        return json<Hrs1Reply>(await connection.query(HRS1_SQL[channel],params([hrs1Canonical({schema:1,operation:operationValue,bindingHash:hrs1Hash(binding),body}),
          hrs1Hash(binding),binding.methodId,1,binding.methodDigest,binding.packageDigest,1,5000,new Date(Date.now()+5000).toISOString(),clock.legalDate])))
      } finally {connection.close();await absent(who.pid!,who.birth!)}
    }
    async function skippedThirdClaim() {
      const previous=json<V3ManagedJobRecord>(await observer.query('SELECT current_job AS result FROM official_v3_jobs_private.subjects_v1 WHERE job_key=$1',params([claim.jobKey])))
      assert.equal(previous.attempt,2)
      const skippedClaim={...claim,operationId:operation(),leaseId:fixtureId('lease3',operation()),leaseMilliseconds:6000}
      const skipped=await envelope({action:'claim',input:skippedClaim},previous)
      assert.equal((await jobs(skipped,runtimeJobs)).status,'committed')
      const job=skipped.body.commit.next;assert.equal(job.attempt,3);assert.ok(job.lease)
      // This claim intentionally never calls execution_start. The native
      // journal, not a manufactured start/retirement, is the negative proof.
      const delivered=await AA_CH_DE_DELIVERY_PRODUCER.produce({job,fence:{jobId:job.jobId,revision:job.revision,
        leaseId:job.lease.leaseId,generation:job.lease.generation}},lifetime.signal)
      assert.ok(delivered.status==='delivered')
      const skippedItem=delivered.deliveries[0]!,read=readV3RetainableProposal(skippedItem.text,program.registry);assert.ok(read.ok)
      const retained=read.value
      const startRequest:M04Operation={operation:'execution_start',body:{claim:skippedClaim,leasedJob:job,subjectText:skipped.body.subjectText}}
      const capture=(connection:LocalPgConnection)=>connection.query('SELECT official_v3_intake_api.capture_v1($1::jsonb,$2::text,$3::text) AS result',
        params([JSON.stringify(skippedItem.binding),skippedItem.text,retained.digest]))
      async function absence() {
        return json(await observer.query(`SELECT jsonb_build_object(
          'starts',(SELECT count(*) FROM official_v3_jobs_private.execution_starts_v1 WHERE claim_operation_id=$1),
          'operations',(SELECT count(*) FROM official_v3_intake_private.operations_v1 WHERE operation_id=$2),
          'reservations',(SELECT count(*) FROM official_v3_intake_private.reservations_v1 WHERE operation_id=$2),
          'completions',(SELECT count(*) FROM official_v3_intake_private.completions_v1 WHERE operation_id=$2)) AS result`,params([skippedClaim.operationId,skippedItem.binding.operationId])))
      }
      async function capturedGapRefuses(actualJob:unknown) {
        await owner.query('BEGIN; SET LOCAL ROLE ot_v3_intake_caller')
        try {
          assert.equal(json<{status:string}>(await capture(owner)).status,'recorded')
          await owner.query('RESET ROLE')
          await assert.rejects(owner.query('SELECT official_v3_guard_private.recovery_intake_v1($1::jsonb) AS result',params([JSON.stringify(actualJob)])),stateError('P7906'))
        } finally {await owner.query('ROLLBACK')}
        assert.deepEqual(await absence(),{starts:0,operations:0,reservations:0,completions:0})
      }
      async function lateAdmissionRefuses() {
        assert.equal((await jobs(startRequest,runtimeJobs)).status,'blocked')
        assert.equal(json<{status:string}>(await capture(runtimeIntake)).status,'unconfirmed')
        assert.equal(json<{status:string}>(await runtimeIntake.query('SELECT official_v3_intake_api.reserve_v1($1::jsonb,$2::text,$3::integer,$4::integer) AS result',
          params([JSON.stringify(skippedItem.binding),retained.digest,retained.bytes,6000]))).status,'unconfirmed')
        assert.deepEqual(await absence(),{starts:0,operations:0,reservations:0,completions:0})
      }
      async function normalNextCycle() {
        const current=json<V3ManagedJobRecord>(await observer.query('SELECT current_job AS result FROM official_v3_jobs_private.subjects_v1 WHERE job_key=$1',params([claim.jobKey])))
        assert.equal(current.attempt,4)
        const exhaust=await envelope({action:'claim',input:{...claim,operationId:operation(),leaseId:fixtureId('lease3',operation()),leaseMilliseconds:6000}},current)
        assert.equal(exhaust.body.commit.next.state,'exhausted')
        assert.equal((await jobs(exhaust,runtimeJobs)).status,'committed')
        await creator.query('SELECT official_v3_guard_private.check_retirements_v1(); SELECT official_v3_guard_private.check_certificates_v1()')
        const nextCycle=await envelope({action:'enqueue',kind:'rule_research',input:{context:program.context,method:program.method,
          factKind:'requirement_effect',researchReason:{status:'missing'},operationId:operation(),jobId:fixtureId('job3','recovery-following-cycle'),attemptLimit:4}},exhaust.body.commit.next)
        assert.equal(nextCycle.body.commit.next.attempt,0);assert.notEqual(nextCycle.body.commit.next.jobId,current.jobId)
        assert.equal((await jobs(nextCycle,runtimeJobs)).status,'committed')
        await creator.query('SELECT official_v3_guard_private.check_retirements_v1(); SELECT official_v3_guard_private.check_certificates_v1()')
        assert.deepEqual(await absence(),{starts:0,operations:0,reservations:0,completions:0})
      }
      assert.deepEqual(await absence(),{starts:0,operations:0,reservations:0,completions:0})
      await waitUntil(job.lease.expiresAt)
      return {capturedGapRefuses,lateAdmissionRefuses,normalNextCycle,intake:skippedItem.binding.operationId}
    }
    async function laterAttempt(qualify:boolean) {
      const previous=json<V3ManagedJobRecord>(await observer.query('SELECT current_job AS result FROM official_v3_jobs_private.subjects_v1 WHERE job_key=$1',params([claim.jobKey])))
      const nextClaim={...claim,operationId:operation(),leaseId:fixtureId('lease3',operation()),leaseMilliseconds:6000}
      const next=await envelope({action:'claim',input:nextClaim},previous)
      assert.equal((await jobs(next,runtimeJobs)).status,'committed')
      const nextJob=next.body.commit.next;assert.ok(nextJob.lease);assert.equal(nextJob.attempt,previous.attempt+1)
      const nextStart=await jobs({operation:'execution_start',body:{claim:nextClaim,leasedJob:nextJob,subjectText:next.body.subjectText}},runtimeJobs)
      assert.ok(nextStart.status==='reserved')
      const {attemptKey:nextAttemptKey,token:nextToken}=nextStart
      const delivered=await AA_CH_DE_DELIVERY_PRODUCER.produce({job:nextJob,fence:{jobId:nextJob.jobId,revision:nextJob.revision,
        leaseId:nextJob.lease.leaseId,generation:nextJob.lease.generation}},lifetime.signal)
      assert.ok(delivered.status==='delivered')
      const nextItem=delivered.deliveries[0]!,read=readV3RetainableProposal(nextItem.text,program.registry);assert.ok(read.ok)
      const nextUpload=read.value
      assert.equal(json<{status:string}>(await runtimeIntake.query('SELECT official_v3_intake_api.capture_v1($1::jsonb,$2::text,$3::text) AS result',
        params([JSON.stringify(nextItem.binding),nextItem.text,nextUpload.digest]))).status,'recorded')
      const nextReservation=json<{status:string;generation:number;leaseToken:string;expiresAt:string}>(await runtimeIntake.query(
        'SELECT official_v3_intake_api.reserve_v1($1::jsonb,$2::text,$3::integer,$4::integer) AS result',
        params([JSON.stringify(nextItem.binding),nextUpload.digest,nextUpload.bytes,6000])))
      assert.equal(nextReservation.status,'acquired')
      const nextVerification=qualify?fixtureVerification(new Date().toISOString(),hrs1Ref('source-decision',{
        operationId:nextItem.binding.operationId,proposalDigest:nextUpload.digest,contextKey:binding.contextKey,method:program.method,predecessor:null})):null
      if(nextVerification) assert.equal((await resultCall('attest',{kind:'verification',verification:nextVerification},'attest')).status,'recorded')
      const retainedPrepared=nextVerification?fixturePrepared(nextUpload,nextVerification):null
      const nextPrepared=retainedPrepared?.prepared
      async function nextFinish(connection=runtimeIntake) {
        const outcome=nextPrepared?{status:'prepared',value:nextPrepared}:{status:'unavailable',reason:'verification_unavailable'}
        const audit={schema:3,kind:'import_attempt_record',operationId:nextItem.binding.operationId,proposalDigest:nextUpload.digest,
          jobId:nextJob.jobId,contextKey:binding.contextKey,method:program.method,
          recordedAt:nextVerification?.decision.evaluatedAt??new Date().toISOString(),result:nextPrepared?'prepared':'unavailable',
          decisionRef:nextPrepared?.decision.reference??null,escalationKey:null}
        return json<{status:string}>(await connection.query('SELECT official_v3_intake_api.finish_v1($1::jsonb,$2::text,$3::integer,$4::integer,$5::uuid,$6::jsonb,$7::jsonb) AS result',
          params([JSON.stringify(nextItem.binding),nextUpload.digest,nextUpload.bytes,nextReservation.generation,nextReservation.leaseToken,JSON.stringify(outcome),JSON.stringify(audit)])))
      }
      async function nextPrepare(connection=runtimeJobs) {
        assert.ok(nextPrepared&&nextVerification)
        return jobs({operation:'execution_prepare',body:{claim:nextClaim,attemptKey:nextAttemptKey,token:nextToken,
          result:{kind:'rule_research',jobId:nextJob.jobId,operationId:nextJob.operationId,jobKey:nextClaim.jobKey,
            preparedAt:nextVerification.decision.evaluatedAt,decisionRef:nextPrepared.decision.reference},
          references:[{binding:nextItem.binding,proposalDigest:nextUpload.digest,bytes:nextUpload.bytes}]}},connection)
      }
      async function reserveRetired() {
        const retained=async()=>json<{generation:number;operationDigest:string;reservationCount:number;reservationsDigest:string}>(await observer.query(`
          SELECT jsonb_build_object('generation',o.generation,'operationDigest',md5(to_jsonb(o)::text),
            'reservationCount',(SELECT count(*) FROM official_v3_intake_private.reservations_v1),
            'reservationsDigest',(SELECT md5(COALESCE(jsonb_agg(to_jsonb(r) ORDER BY operation_id,generation),'[]'::jsonb)::text)
              FROM official_v3_intake_private.reservations_v1 r)) AS result
          FROM official_v3_intake_private.operations_v1 o WHERE operation_id=$1`,params([nextItem.binding.operationId])))
        const before=await retained();assert.equal(before.generation,nextReservation.generation)
        // An expired non-retired reservation would be acquired again. This
        // actual API call isolates the permanent later-intake tombstone.
        assert.equal(json<{status:string}>(await runtimeIntake.query(
          'SELECT official_v3_intake_api.reserve_v1($1::jsonb,$2::text,$3::integer,$4::integer) AS result',
          params([JSON.stringify(nextItem.binding),nextUpload.digest,nextUpload.bytes,6000]))).status,'unconfirmed')
        assert.deepEqual(await retained(),before,'retired later intake cannot advance its generation or change the reservation history')
      }
      const failure=await envelope({action:'fail',input:{operationId:operation(),jobKey:nextClaim.jobKey,
        fence:{jobId:nextJob.jobId,revision:nextJob.revision,leaseId:nextJob.lease.leaseId,generation:nextJob.lease.generation},reason:'verification_unavailable'}},nextJob)
      const nextFailed:M04Operation={...failure,body:{...failure.body,disposition:{kind:'settled_failure',attemptKey:nextAttemptKey,token:nextToken}}}
      async function genuineTerminalRefusal(kind:'s1'|'m04') {
        const before=await state()
        assert.equal((await observer.query('SELECT clock_timestamp()<$1::timestamptz AS active',params([nextJob.lease!.expiresAt])))[0]!.active,'t')
        await assert.rejects(owner.query('SELECT official_v3_guard_private.recovery_snapshot_v1() AS result'),stateError('P7906'))
        // Actual existing APIs produce the negative state inside an isolated
        // transaction. No fabricated completion/result row or token is used.
        await owner.query('BEGIN; SET LOCAL ROLE ot_v3_intake_caller')
        try {
          assert.equal((await nextFinish(owner)).status,'recorded')
          if(kind==='m04') {
            await owner.query('SET LOCAL ROLE ot_v3_jobs_caller')
            assert.equal((await nextPrepare(owner)).status,'prepared')
          }
          await owner.query('RESET ROLE')
          await waitUntil(nextJob.lease!.expiresAt);await waitUntil(nextReservation.expiresAt)
          if(kind==='m04') await assert.rejects(owner.query('SELECT official_v3_guard_private.recovery_jobs_v1() AS result'),stateError('P7906'))
          else {
            const actualJob=json(await owner.query('SELECT official_v3_guard_private.recovery_jobs_v1() AS result'))
            await assert.rejects(owner.query('SELECT official_v3_guard_private.recovery_intake_v1($1::jsonb) AS result',params([JSON.stringify(actualJob)])),stateError('P7906'))
          }
        } finally {await owner.query('ROLLBACK')}
        assert.deepEqual(await state(),before,'genuine terminal negative transaction rolls back without replacing any evidence')
      }
      async function publish() {
        assert.ok(retainedPrepared&&nextPrepared&&nextVerification)
        assert.equal((await nextFinish()).status,'recorded')
        const key=createV3TransitionIdempotencyKey(nextPrepared.transition);assert.ok(key.ok)
        const intakeReference={binding:nextItem.binding,proposalDigest:nextUpload.digest,bytes:nextUpload.bytes}
        const transition={operationKey:hrs1Ref('version-commit',{planKey:key.value,prepared:nextPrepared}),prepared:nextPrepared,
          expectedHead:{pointer:nextPrepared.transition.expected,sourceDecisionRef:null,historyArchive:null},verificationRef:nextVerification.reference,intake:intakeReference}
        assert.equal((await resultCall('transition',transition,'execute')).status,'committed')
        const publication={operationId:nextPrepared.transition.operationId,
          operationKey:hrs1Ref('projection-publish',{operationId:nextPrepared.transition.operationId,prepared:nextPrepared,projection:retainedPrepared.projection}),
          prepared:nextPrepared,projection:retainedPrepared.projection,verificationRef:nextVerification.reference,intake:intakeReference}
        assert.equal((await resultCall('publication',publication,'execute')).status,'reported')
        assert.equal((await resultCall('publication_confirm',publication,'read')).status,'confirmed')
        await creator.query('SELECT official_v3_guard_private.check_retirements_v1(); SELECT official_v3_guard_private.check_certificates_v1()')
      }
      return {leased:nextJob,reservation:nextReservation,finish:nextFinish,prepare:nextPrepare,failed:nextFailed,
        genuineTerminalRefusal,reserveRetired,publish,intake:nextItem.binding.operationId,attempt:nextAttemptKey}
    }
    async function retireRace(kind: 's1'|'m04', first: 'old'|'owner',later?:Awaited<ReturnType<typeof laterAttempt>>) {
      const selected=later??{leased,reservation,finish,failed}
      await waitUntil(selected.leased.lease!.expiresAt); await waitUntil(selected.reservation.expiresAt)
      const selection = await reviewed(), id = operation(), before = await state()
      if(later) {
        const review=readDevGuardReview(await human('official_v3_guard_review_v1'));assert.ok(review?.retirement.status==='reviewable')
        assert.equal(review.retirement.attempt,selected.leased.attempt)
        await assert.rejects(human('official_v3_guard_retire_v1',[operation(),'0'.repeat(64)]),stateError('P7906'))
        assert.deepEqual(await state(),before)
      }
      const actor = await base.humanAs(1)
      let old: Promise<unknown> | undefined, retirement: Promise<unknown> | undefined
      let receipt: unknown
      let barrierTransaction=false, actorTransaction=false, actorClosed=false
      const failures: unknown[]=[]
      const retain = (error: unknown) => { if(!failures.includes(error)) failures.push(error) }
      const cleanup = async (action:()=>unknown|Promise<unknown>) => { try { await action() } catch(error) { retain(error) } }
      const closeActor = () => { actorClosed=true; actor.connection.close() }
      const writer = kind==='s1' ? intakeIdentity : jobsIdentity
      const runOld = () => kind==='s1' ? selected.finish() : jobs(selected.failed,runtimeJobs)
      try {
        if (first==='old') {
          // This relation is first needed by check_certificate, after the
          // common lock. Entry-API rowtype compilation cannot reach it early.
          await owner.query('BEGIN'); barrierTransaction=true
          await owner.query('LOCK TABLE official_v3_guard_private.certificates_v1 IN ACCESS EXCLUSIVE MODE')
          old=runOld(); void Promise.allSettled([old])
          await blocked(writer.pid!,base.bootstrap.identity.pid)
          await commonLock(writer.pid!)
          retirement=human('official_v3_guard_retire_v1',[id,selection],actor); void Promise.allSettled([retirement])
          await commonLock(writer.pid!,actor.identity.pid)
          await owner.query('ROLLBACK'); barrierTransaction=false
        } else {
          await actor.connection.query('BEGIN'); actorTransaction=true
          retirement=human('official_v3_guard_retire_v1',[id,selection],actor); void Promise.allSettled([retirement])
          receipt=await retirement
          await commonLock(actor.identity.pid)
          old=runOld(); void Promise.allSettled([old])
          await commonLock(actor.identity.pid,writer.pid!)
          assert.deepEqual(await state(),before,'uncommitted retirement is not visible to the independent observer')
          await actor.connection.query('COMMIT'); actorTransaction=false
        }
      } catch(error) { retain(error)
      } finally {
        // Release only transactions this race owns, before joining their
        // dependants. The old-first Owner request is autocommit and may be busy.
        if(barrierTransaction) {
          try { await owner.query('ROLLBACK') } catch(error) { retain(error); await cleanup(()=>owner.close()) }
        }
        if(actorTransaction) {
          try { await actor.connection.query('ROLLBACK') } catch(error) { retain(error); await cleanup(closeActor) }
        }
        await cleanup(async()=>{
          const settled=await lifetime.drain([...(old?[old]:[]),...(retirement?[retirement]:[])])
          if(old) await cleanup(()=>{
            const result=settled[0]!
            if(result.status==='rejected') {
              if(kind==='m04'&&stateError('P7605')(result.reason)) return
              throw result.reason
            }
            assert.equal(kind,'s1','the actual expired old M04 request cannot record settled_failure')
            assert.deepEqual(result.value,{status:'unconfirmed'})
          })
          if(retirement) {
            const result=settled[old?1:0]!
            if(result.status==='rejected') retain(result.reason)
            else receipt=result.value
          }
        })
        if(!actorClosed) await cleanup(closeActor)
        await cleanup(()=>absent(actor.identity.pid,actor.identity.birth))
      }
      if(failures.length===1) throw failures[0]
      if(failures.length) throw new AggregateError(failures,'recovery race and cleanup failed')
      assert.ok(old)
      assert.equal((receipt as {result:string}).result,'unknown_retired')
      assert.deepEqual(await human('official_v3_guard_confirm_v1',[id,'retire_unknown',selection]),receipt)
      assert.deepEqual(await state(),{...before,open:false,retired:before.retired+(later?0:1),later:before.later+(later?1:0),receipts:before.receipts+1})
      await creator.query('SELECT official_v3_guard_private.check_certificates_v1(); SELECT official_v3_guard_private.check_retirements_v1()')
      return {id,selection,receipt}
    }
    return {cluster,base,owner,creator,observer,human,jobs,runtimeJobs,claim,claimed,leased,start,failed,item,upload,
      prepared,reservation,operation,state,refused,finish,prepare,blocked,reviewed,retireRace,laterAttempt,skippedThirdClaim,waitUntil,jobsIdentity}
  }
  type Fixture = Awaited<ReturnType<typeof fixture>>
  async function run(name: string,jobMs: number,intakeMs: number,body: (f:Fixture)=>Promise<void>,oldProofCheck=false) {
    let actual: Promise<void> | undefined
    await t.test(name,async()=>{
      actual=lifetime.run(async()=>{
        const f=await fixture(jobMs,intakeMs,oldProofCheck)
        try { await body(f) } finally { lifetime.stopCluster(f.cluster) }
      })
      await actual
    })
    assert.ok(actual); const [settled]=await lifetime.drain([actual]); if(settled.status==='rejected') throw settled.reason
  }
  await run('R01 actual active job/S1 leases and a real S1 completion refuse Owner recovery',10000,15000,async f=>{
    assert.equal((await f.observer.query('SELECT clock_timestamp()<$1::timestamptz AS active',params([f.leased.lease!.expiresAt])))[0]!.active,'t')
    await assert.rejects(f.owner.query('SELECT official_v3_guard_private.recovery_jobs_v1() AS result'),stateError('P7906'))
    await f.refused('P7906')
    await f.waitUntil(f.leased.lease!.expiresAt)
    assert.equal((await f.observer.query('SELECT clock_timestamp()<$1::timestamptz AS active',params([f.reservation.expiresAt])))[0]!.active,'t')
    const job = json<{attemptKey:string}>(await f.owner.query('SELECT official_v3_guard_private.recovery_jobs_v1() AS result'))
    assert.equal(job.attemptKey,f.start.attemptKey)
    await assert.rejects(f.owner.query('SELECT official_v3_guard_private.recovery_intake_v1($1::jsonb) AS result',params([JSON.stringify(job)])),stateError('P7906'))
    await f.refused('P7906')
    assert.equal((await f.finish()).status,'recorded')
    await f.waitUntil(f.reservation.expiresAt)
    assert.equal((await f.state()).completions,1); assert.equal((await f.state()).results,0)
    assert.deepEqual(json(await f.owner.query('SELECT official_v3_guard_private.recovery_jobs_v1() AS result')),job)
    await assert.rejects(f.owner.query('SELECT official_v3_guard_private.recovery_intake_v1($1::jsonb) AS result',params([JSON.stringify(job)])),stateError('P7906'))
    await f.refused('P7906')
  },true)
  await run('R02 a real PREPARED result refuses recovery after both leases expire',12000,10000,async f=>{
    assert.equal((await f.finish()).status,'recorded'); assert.equal((await f.prepare()).status,'prepared')
    await f.waitUntil(f.leased.lease!.expiresAt); await f.waitUntil(f.reservation.expiresAt)
    const state = await f.state(); assert.equal(state.results,1); assert.equal(state.dispositions,0)
    await assert.rejects(f.owner.query('SELECT official_v3_guard_private.recovery_jobs_v1() AS result'),stateError('P7906'))
    await f.refused('P7906')
  })
  await run('R02 a regular M04 complete winning the common lock refuses recovery',30000,20000,async f=>{
    assert.equal((await f.finish()).status,'recorded'); assert.equal((await f.prepare()).status,'prepared')
    const ended=await envelope({action:'complete',kind:'rule_research',input:{operationId:f.operation(),jobKey:f.claim.jobKey,
      fence:{jobId:f.leased.jobId,revision:f.leased.revision,leaseId:f.leased.lease!.leaseId,generation:f.leased.lease!.generation},decisionRef:f.prepared.decision.reference}},f.leased)
    const request:M04Operation={...ended,body:{...ended.body,disposition:{kind:'completed',attemptKey:f.start.attemptKey}}}
    const actor=await f.base.humanAs(1)
    let refused: Promise<unknown> | undefined
    try {
      await f.runtimeJobs.query('BEGIN'); assert.equal((await f.jobs(request,f.runtimeJobs)).status,'committed')
      refused=f.human('official_v3_guard_retire_v1',[f.operation(),'0'.repeat(64)],actor); void Promise.allSettled([refused])
      await f.blocked(actor.identity.pid,f.jobsIdentity.pid!)
      await f.runtimeJobs.query('COMMIT')
      await assert.rejects(refused,stateError('P0002'))
      const after=await f.state(); assert.equal(after.retired,0); assert.equal(after.receipts,0)
      assert.equal(after.open,false); assert.equal(after.results,1); assert.equal(after.dispositions,1)
      await f.refused('P0002')
    } finally { await f.runtimeJobs.query('ROLLBACK'); if(refused) await lifetime.drain([refused]); actor.connection.close() }
  })
  await run('R03 an actual terminal failure and a different normal claim/attempt refuse recovery',30000,5000,async f=>{
    // The local producer above has actually returned and owns no child work.
    // This known terminal fixture is distinct from the ambiguous Dev attempt.
    const fresh = await envelope({action:'fail',input:{operationId:f.operation(),jobKey:f.claim.jobKey,
      fence:{jobId:f.leased.jobId,revision:f.leased.revision,leaseId:f.leased.lease!.leaseId,generation:f.leased.lease!.generation},reason:'verification_unavailable'}},f.leased)
    const failed:M04Operation = {...fresh,body:{...fresh.body,disposition:{kind:'settled_failure',attemptKey:f.start.attemptKey,token:f.start.token}}}
    assert.equal((await f.jobs(failed,f.runtimeJobs)).status,'committed'); await f.refused('P0002')
    const prior=failed.body.commit.next; assert.ok(prior.nextAttemptAt)
    await f.waitUntil(prior.nextAttemptAt)
    const claim={...f.claim,operationId:f.operation(),leaseId:fixtureId('lease3','actual-second'),leaseMilliseconds:1500}
    const next=await envelope({action:'claim',input:claim},prior)
    assert.equal((await f.jobs(next,f.runtimeJobs)).status,'committed'); assert.equal(next.body.commit.next.attempt,2)
    const second=await f.jobs({operation:'execution_start',body:{claim,leasedJob:next.body.commit.next,subjectText:next.body.subjectText}},f.runtimeJobs)
    assert.ok(second.status==='reserved'); assert.notEqual(second.attemptKey,f.start.attemptKey)
    assert.ok(next.body.commit.next.lease); await f.waitUntil(next.body.commit.next.lease.expiresAt)
    await f.refused('P7906'); assert.equal((await f.state()).open,true)
  })
  for(const kind of ['s1','m04'] as const) for(const first of ['old','owner'] as const) {
    await run(`R04 ${kind} ${first}-first real lock race leaves only the confirmed retirement`,6000,6000,async f=>{
      if(kind==='s1'&&first==='old') {
        const before=await f.state(), certificates=(await f.observer.query('SELECT md5(jsonb_agg(to_jsonb(c) ORDER BY component)::text) AS digest FROM official_v3_guard_private.certificates_v1 c'))[0]!.digest
        await f.owner.query("BEGIN; SET LOCAL session_replication_role='replica'")
        await f.owner.query("UPDATE official_v3_intake_private.operations_v1 SET original_bytes=original_bytes||decode('20','hex'),proposal_digest=encode(sha256(original_bytes||decode('20','hex')),'hex')")
        await f.owner.query('COMMIT')
        try { await f.refused('P7905') }
        finally {
          await f.owner.query("BEGIN; SET LOCAL session_replication_role='replica'")
          await f.owner.query('UPDATE official_v3_intake_private.operations_v1 SET original_bytes=convert_to($1::text,\'UTF8\'),proposal_digest=$2::text',params([f.item.text,f.upload.digest]))
          await f.owner.query('COMMIT')
        }
        assert.deepEqual(await f.state(),before)
        assert.equal((await f.observer.query('SELECT md5(jsonb_agg(to_jsonb(c) ORDER BY component)::text) AS digest FROM official_v3_guard_private.certificates_v1 c'))[0]!.digest,certificates)
        await f.creator.query('SELECT official_v3_guard_private.check_certificates_v1()')
      }
      const original=await f.retireRace(kind,first)
      const firstEvidence=json(await f.observer.query('SELECT jsonb_build_object(\'retirement\',to_jsonb(r),\'operation\',to_jsonb(o)) AS result FROM official_v3_guard_private.retired_attempts_v1 r JOIN official_v3_guard_private.owner_operations_v1 o ON o.operation_id=r.owner_operation_id'))
      // Both a real early interruption without another qualification and the
      // qualified interruption are recoverable; no 2*attempt count is assumed.
      const second=await f.laterAttempt(!(kind==='s1'&&first==='old'))
      await second.genuineTerminalRefusal(kind)
      await f.retireRace(kind,first,second)
      assert.deepEqual(await f.human('official_v3_guard_confirm_v1',[original.id,'retire_unknown',original.selection]),original.receipt)
      assert.deepEqual(json(await f.observer.query('SELECT jsonb_build_object(\'retirement\',to_jsonb(r),\'operation\',to_jsonb(o)) AS result FROM official_v3_guard_private.retired_attempts_v1 r JOIN official_v3_guard_private.owner_operations_v1 o ON o.operation_id=r.owner_operation_id')),firstEvidence)
      await second.reserveRetired()
      assert.equal((await second.finish()).status,'unconfirmed')
      if(kind==='m04') assert.equal((await second.prepare()).status,'blocked')
      if(kind==='m04'&&first==='owner') {
        const third=await f.laterAttempt(true)
        await third.publish()
        assert.equal((await f.state()).later,1,'a new genuine intake can publish without replacing either retired attempt')
      }
      if(kind==='s1'&&first==='owner') {
        const retainedHistory=json(await f.observer.query("SELECT jsonb_build_object('first',(SELECT to_jsonb(r) FROM official_v3_guard_private.retired_attempts_v1 r),'second',(SELECT to_jsonb(r) FROM official_v3_guard_private.retired_later_attempts_v1 r WHERE attempt_number=2)) AS result"))
        const gap=await f.skippedThirdClaim(), fourth=await f.laterAttempt(true)
        assert.equal(fourth.leased.attempt,4)
        await f.waitUntil(fourth.leased.lease!.expiresAt);await f.waitUntil(fourth.reservation.expiresAt)
        const actualJob=json<{startCount:number;preceding:unknown[];skippedClaims:{intakeOperationId:string}[]}>(await f.owner.query('SELECT official_v3_guard_private.recovery_jobs_v1() AS result'))
        assert.equal(actualJob.startCount,3);assert.equal(actualJob.preceding.length,2)
        assert.equal(actualJob.skippedClaims.length,1);assert.equal(actualJob.skippedClaims[0]!.intakeOperationId,gap.intake)
        await gap.capturedGapRefuses(actualJob)
        await f.retireRace(kind,first,fourth)
        const retired=json<{before_state:{job:typeof actualJob}}>(await f.observer.query('SELECT to_jsonb(r) AS result FROM official_v3_guard_private.retired_later_attempts_v1 r WHERE attempt_number=4'))
        assert.deepEqual(retired.before_state.job,actualJob)
        for(const changed of [
          {...actualJob,startCount:4},
          {...actualJob,skippedClaims:[]},
          {...actualJob,skippedClaims:[{...actualJob.skippedClaims[0],intakeOperationId:fourth.intake}]},
          {...actualJob,preceding:actualJob.preceding.slice(1)},
        ]) await assert.rejects(f.owner.query('SELECT official_v3_guard_private.check_retired_jobs_v1($1::jsonb)',
          params([JSON.stringify({...retired.before_state,job:changed})])),stateError('P7906'))
        await gap.lateAdmissionRefuses();await fourth.reserveRetired()
        assert.deepEqual(json(await f.observer.query("SELECT jsonb_build_object('first',(SELECT to_jsonb(r) FROM official_v3_guard_private.retired_attempts_v1 r),'second',(SELECT to_jsonb(r) FROM official_v3_guard_private.retired_later_attempts_v1 r WHERE attempt_number=2)) AS result")),retainedHistory)
        assert.equal((await f.observer.query('SELECT count(*)::text AS n FROM official_v3_guard_private.retired_later_attempts_v1 WHERE attempt_number=3'))[0]!.n,'0')
        assert.equal((await f.observer.query('SELECT count(*)::text AS n FROM official_v3_jobs_private.execution_starts_v1'))[0]!.n,'3')
        await f.creator.query('SELECT official_v3_guard_private.check_retirements_v1(); SELECT official_v3_guard_private.check_certificates_v1()')
        await gap.normalNextCycle()
      }
    })
  }
}

export async function runBg1Native(t: TestContext) {
  const deadline = new AbortController(), timer = setTimeout(() => deadline.abort(), 675000)
  const lifetime = new OwnedTestLifetime(AbortSignal.any([t.signal, deadline.signal]))
  const originalConnect = LocalPgConnection.connect
  lifetime.installConnectOwnership()
  let failure: unknown, clusterCount = 0
  const dispose: (() => Promise<void> | void)[] = []
  const completed: string[] = []
  try {
    const cluster = lifetime.startCluster(startLocalProofCluster); clusterCount++
    const bootstrap = await LocalPgConnection.connect(cluster)
    // Exact provider-role properties observed by Root; no fabricated cron.
    await bootstrap.query('CREATE ROLE supabase_read_only_user LOGIN NOINHERIT NOSUPERUSER BYPASSRLS NOCREATEROLE NOCREATEDB NOREPLICATION')
    bootstrap.close()
    const base = await createBg1LocalPredecessor(lifetime, cluster, binding)
    const owner = base.bootstrap.connection, creator = base.creator.connection
    let epoch = 0, serial = 0
    const nextId = () => fixtureId('op3', 'human-' + (++serial))
    const nextMethodId = () => 'maop1_' + hrs1Hash({ fixture: 'BG1 human method', serial: ++serial }).slice(0, 32)
    async function observedAbsent(pid: string, birth: string) {
      const until = performance.now() + 5000
      for (;;) {
        const rows = await base.observer.connection.query('SELECT NOT EXISTS(SELECT 1 FROM pg_stat_activity WHERE pid=$1::integer AND backend_start=$2::timestamptz) AS absent', params([pid, birth]))
        if (rows[0]?.absent === 't' || rows[0]?.absent === 'true') return
        assert.ok(performance.now() < until, 'actual backend must drain'); await lifetime.wait(5)
      }
    }
    async function blockedBy(pid: string, blocker: string) {
      const until = performance.now() + 2000
      for (;;) {
        const rows = await base.observer.connection.query('SELECT ($2::integer=ANY(pg_blocking_pids($1::integer)))::text AS blocked', params([pid, blocker]))
        if (rows[0]?.blocked === 'true') return
        assert.ok(performance.now() < until, 'actual pg_locks wait must be observed'); await lifetime.wait(5)
      }
    }
    async function human(name: string, values: readonly unknown[] = [], person: 1 | 2 | 3 = 1,
      held?: Awaited<ReturnType<typeof base.humanAs>>): Promise<unknown> {
      const actor = held ?? await base.humanAs(person)
      try {
        const casts = name === 'official_v3_method_stage_draft_v1' ? ['text','text','integer','text','text','integer']
          : name === 'official_v3_method_approve_v1' ? ['text','text','integer','text','text','integer','text','text','integer','text','text','text']
          : name === 'official_v3_method_revoke_v1' ? ['text','text','integer','text','text','integer']
          : name === 'official_v3_method_confirm_operation_v1' ? ['text','text','text','integer','text','text','integer','integer','text','text','integer','text','text','text']
          : values.map(() => 'text')
        return json(await actor.connection.query('SELECT public.' + name + '(' + casts.map((type, i) => `NULLIF($${i + 1}::text,'')::${type}`).join(',') + ') AS result', params(values)))
      } finally { if (!held) { actor.connection.close(); await observedAbsent(actor.identity.pid, actor.identity.birth) } }
    }
    async function method(action: 'stage' | 'approve' | 'revoke') {
      const operation = nextMethodId(), tuple = [operation, binding.methodId, 1, binding.methodDigest, binding.packageDigest]
      const before = epoch === 0 ? [null, null, null, 0, null] : [1, binding.methodDigest, binding.packageDigest, epoch, action === 'revoke' ? 'approved' : 'revoked']
      const args = action === 'stage' ? [...tuple, null] : action === 'approve' ? [...tuple, ...before, 'until_revoked', null] : [...tuple, epoch]
      const receipt = await human('official_v3_method_' + (action === 'stage' ? 'stage_draft' : action) + '_v1', args)
      assert.ok(receipt && typeof receipt === 'object' && 'status' in receipt && receipt.status === 'recorded')
      const confirmation = [operation, action, binding.methodId, 1, binding.methodDigest, binding.packageDigest, null,
        ...(action === 'stage' ? [null,null,null,null,null] : before),
        action === 'approve' ? 'until_revoked' : null, null]
      assert.deepEqual(await human('official_v3_method_confirm_operation_v1', confirmation), receipt, 'separate actual Owner session confirms immutable method operation')
      if (action !== 'stage') epoch++
    }
    async function jobs(request: M04Operation, connection = base.runtime[0]!.connection): Promise<M04NativeReply> {
      return json(await connection.query(M04_FIXED_SQL, params([hrs1Canonical({ ...request, phase: 'authorized' }),
        binding.methodId, 1, binding.methodDigest, binding.packageDigest, epoch, 5000, new Date(Date.now() + 5000).toISOString()])))
    }
    async function hrs(operation: Hrs1Operation, body: Record<string, unknown>, channel: 'read' | 'attest' | 'execute', selectedEpoch = epoch): Promise<Hrs1Reply> {
      const login = channel === 'attest' ? 'ot_v3_result_verifier' : channel === 'read' && operation === 'ch_de_snapshot' ? 'ot_v3_result_reader' : 'ot_v3_result_writer'
      const connection = await LocalPgConnection.connect(cluster, login)
      const identity = (await connection.query('SELECT pg_backend_pid()::text AS pid,backend_start::text AS birth FROM pg_stat_activity WHERE pid=pg_backend_pid()'))[0]!
      try {
        const clock = hrs1Clock(new Date().toISOString(), binding.legalTimeZone); assert.ok(clock)
        return json(await connection.query(HRS1_SQL[channel], params([hrs1Canonical({ schema: 1, operation, bindingHash: hrs1Hash(binding), body }),
          hrs1Hash(binding), binding.methodId, 1, binding.methodDigest, binding.packageDigest, selectedEpoch,
          operation === 'ch_de_snapshot' ? 750 : 5000, new Date(Date.now() + (operation === 'ch_de_snapshot' ? 750 : 5000)).toISOString(), clock.legalDate])))
      } finally { connection.close(); await observedAbsent(identity.pid!, identity.birth!) }
    }
    const immutableTables = ['official_v3_method_private.revisions_v1','official_v3_method_private.operations_v1','official_v3_method_private.heads_v1',
      'official_v3_intake_private.operations_v1','official_v3_intake_private.reservations_v1','official_v3_intake_private.completions_v1',
      'official_v3_jobs_private.queue_operations_v1','official_v3_jobs_private.execution_starts_v1','official_v3_jobs_private.execution_results_v1',
      'official_v3_jobs_private.execution_dispositions_v1','official_v3_jobs_private.catalog_binding_v1',
      'official_v3_result_private.originals_v1','official_v3_result_private.extractions_v1',
      'official_v3_result_private.qualifications_v1','official_v3_result_private.binding_v1']
    async function retained(connection = owner) {
      const values: Record<string, string> = {}
      for (const table of immutableTables) values[table] = (await connection.query(`SELECT md5(COALESCE(jsonb_agg(to_jsonb(x) ORDER BY to_jsonb(x)::text)::text,'[]')) AS digest FROM ${table} x`))[0]!.digest!
      return values
    }
    async function oldStatusData(connection = owner) {
      const tables = await connection.query("SELECT n.nspname||'.'||c.relname AS name FROM pg_class c JOIN pg_namespace n ON n.oid=c.relnamespace WHERE c.relkind='r' AND n.nspname IN ('official_v3_method_private','official_v3_intake_private','official_v3_jobs_private','official_v3_result_private','official_v3_guard_private') AND c.relname NOT IN ('status_baseline_v1','recovery_baseline_v1','retired_later_attempts_v1','gap_recovery_baseline_v1') ORDER BY 1")
      assert.equal(tables.length, 33, 'all 25 old business tables plus all eight old Guard tables')
      const values: Record<string, PgRows> = {}
      for (const { name } of tables) {
        assert.ok(name && /^[a-z0-9_]+\.[a-z0-9_]+$/.test(name))
        values[name] = await connection.query(`SELECT count(*)::text AS n,encode(sha256(convert_to(COALESCE(jsonb_agg(to_jsonb(x) ORDER BY to_jsonb(x)::text)::text,'[]'),'UTF8')),'hex') AS digest FROM ${name} x`)
      }
      values.roles = await connection.query("SELECT encode(sha256(convert_to(jsonb_agg(to_jsonb(r)-'rolpassword' ORDER BY r.oid)::text,'UTF8')),'hex') AS digest FROM pg_roles r")
      values.memberships = await connection.query("SELECT encode(sha256(convert_to(jsonb_agg(to_jsonb(m) ORDER BY m.oid)::text,'UTF8')),'hex') AS digest FROM pg_auth_members m")
      return values
    }
    async function withAnonymous<T>(run: (connection: LocalPgConnection) => Promise<T>) {
      // Existing anon role, no new LOGIN or role edge. SET ROLE really removes
      // bootstrap rights for these statements; the fixed RPC remains a definer.
      const connection = await LocalPgConnection.connect(cluster)
      let identity: { pid: string; birth: string } | undefined, result: T | undefined
      const errors: unknown[] = []
      try {
        const row = (await connection.query('SELECT pg_backend_pid()::text AS pid,backend_start::text AS birth FROM pg_stat_activity WHERE pid=pg_backend_pid()'))[0]!
        assert.ok(row.pid && row.birth); identity = { pid: row.pid, birth: row.birth }
        await connection.query('SET ROLE anon')
        assert.equal((await connection.query("SELECT current_user='anon' AND NOT rolsuper AND NOT rolbypassrls AS restricted FROM pg_roles WHERE rolname=current_user"))[0]!.restricted, 't')
        result = await run(connection)
      } catch (error) { errors.push(error) }
      try { connection.close() } catch (error) { errors.push(error) }
      if (identity) {
        try { await observedAbsent(identity.pid, identity.birth) } catch (error) { errors.push(error) }
      }
      if (errors.length === 1) throw errors[0]
      if (errors.length) throw new AggregateError(errors, 'anonymous status proof and owned cleanup failed')
      return result as T
    }
    async function anonymousStatus(status: 'current' | 'unavailable') {
      await withAnonymous(async connection => assert.deepEqual(json(await connection.query('SELECT public.official_v3_guard_alarm_status_v1() AS result')), { schema: 1, status }))
    }
    async function proof(name: string, body: (subtest: TestContext) => Promise<void>) {
      let actual: Promise<void> | undefined
      await t.test(name, async subtest => { actual = lifetime.run(() => body(subtest)); await actual })
      assert.ok(actual); const [settled] = await lifetime.drain([actual])
      if (settled.status === 'rejected') throw settled.reason
      completed.push(name); t.diagnostic('BG1 ' + name + ' complete')
    }
    await method('stage'); await method('approve')
    const identity = createV3WorkIdentity({ context: program.context, method: program.method, factKind: 'requirement_effect', researchReason: { status: 'missing' } }); assert.ok(identity.ok)
    const enqueued = await envelope({ action: 'enqueue', kind: 'rule_research', input: { context: program.context, method: program.method,
      factKind: 'requirement_effect', researchReason: { status: 'missing' }, operationId: fixtureId('op3','enqueue'), jobId: fixtureId('job3','first'), attemptLimit: 4 } }, null)
    assert.equal((await jobs(enqueued)).status, 'committed')
    const claim = { operationId: fixtureId('op3','claim'), jobKey: identity.value.jobKey, leaseId: fixtureId('lease3','first'), leaseMilliseconds: 30000 }
    const claimed = await envelope({ action: 'claim', input: claim }, enqueued.body.commit.next)
    assert.equal((await jobs(claimed)).status, 'committed')
    const leased = claimed.body.commit.next
    const start = await jobs({ operation: 'execution_start', body: { claim, leasedJob: leased, subjectText: claimed.body.subjectText } })
    assert.equal(start.status, 'reserved'); if (start.status !== 'reserved') assert.fail('actual start required')
    assert.ok(leased.lease)
    const delivery = await AA_CH_DE_DELIVERY_PRODUCER.produce({ job: leased, fence: { jobId: leased.jobId, revision: leased.revision,
      leaseId: leased.lease.leaseId, generation: leased.lease.generation } }, lifetime.signal)
    assert.equal(delivery.status, 'delivered'); if (delivery.status !== 'delivered') assert.fail('fixed deterministic producer')
    const item = delivery.deliveries[0]!, upload = readV3RetainableProposal(item.text, program.registry); assert.ok(upload.ok)
    const intake = base.runtime[1]!.connection
    assert.equal(json<{ status: string }>(await intake.query('SELECT official_v3_intake_api.capture_v1($1::jsonb,$2::text,$3::text) AS result', params([JSON.stringify(item.binding), item.text, upload.value.digest]))).status, 'recorded')
    const reservation = json<Record<string, unknown>>(await intake.query('SELECT official_v3_intake_api.reserve_v1($1::jsonb,$2::text,$3::integer,$4::integer) AS result', params([JSON.stringify(item.binding), upload.value.digest, upload.value.bytes, 5000])))
    assert.equal(reservation.status, 'acquired')
    const verification = fixtureVerification(new Date().toISOString())
    assert.equal((await hrs('attest', { kind: 'verification', verification }, 'attest')).status, 'recorded')

    // A second, terminal key plus same-revision dedup is essential: the audit
    // must not inspect just the selected research key or sort by observedAt.
    const secondInput = { destinationCountryCode: 'DE', citizenshipCountryCode: 'CH', method: program.method,
      operationId: fixtureId('op3','second-enqueue'), jobId: fixtureId('job3','second'), attemptLimit: 1 }
    const second = await envelope({ action: 'enqueue', kind: 'combination_discovery', input: secondInput }, null)
    assert.equal((await jobs(second)).status, 'committed')
    const dedup = await envelope({ action: 'enqueue', kind: 'combination_discovery', input: { ...secondInput, operationId: fixtureId('op3','dedup') } }, second.body.commit.next)
    assert.equal((await jobs(dedup)).status, 'committed')
    const otherClaim = { operationId: fixtureId('op3','second-claim'), jobKey: second.body.commit.jobKey, leaseId: fixtureId('lease3','second'), leaseMilliseconds: 30000 }
    const otherLeased = await envelope({ action: 'claim', input: otherClaim }, second.body.commit.next)
    assert.equal((await jobs(otherLeased)).status, 'committed')
    const otherStart = await jobs({ operation: 'execution_start', body: { claim: otherClaim, leasedJob: otherLeased.body.commit.next, subjectText: otherLeased.body.subjectText } })
    assert.equal(otherStart.status, 'reserved'); if (otherStart.status !== 'reserved') assert.fail('actual second start')
    const otherJob = otherLeased.body.commit.next; assert.ok(otherJob.lease)
    const otherEnd = await envelope({ action: 'fail', input: { operationId: fixtureId('op3','second-fail'), jobKey: otherClaim.jobKey,
      fence: { jobId: otherJob.jobId, revision: otherJob.revision, leaseId: otherJob.lease.leaseId, generation: otherJob.lease.generation }, reason: 'unreachable' } }, otherJob)
    // This separate test producer is synchronously terminal and owns no child.
    assert.equal((await jobs({ ...otherEnd, body: { ...otherEnd.body, disposition: { kind: 'settled_failure', attemptKey: otherStart.attemptKey, token: otherStart.token } } })).status, 'committed')
    for (const entry of base.runtime) { entry.connection.close(); await observedAbsent(entry.identity.pid, entry.identity.birth) }
    // Only a local stand-in for the provider's migration-history transaction,
    // outside every protected namespace and owned by the existing postgres.
    await owner.query('CREATE SCHEMA bg1_provider_fixture AUTHORIZATION postgres; SET ROLE postgres; CREATE TABLE bg1_provider_fixture.history(body_sha256 text PRIMARY KEY); RESET ROLE')
    const before = await retained()
    const sql = readFileSync(new URL('./upgrade-candidate.sql', import.meta.url), 'utf8')
    const providerBody = readFileSync(new URL('./provider-migration-body.sql', import.meta.url), 'utf8')
    const providerHash = createHash('sha256').update(providerBody).digest('hex')
    const contextParts = readFileSync(new URL('./parts/upgrade-prefix.sql', import.meta.url), 'utf8').split('END $context$;')
    assert.equal(contextParts.length, 2)
    const contextSql = contextParts[0]! + 'END $context$;'
    assert.equal(sql.split(contextSql).length, 2, 'exact original context occurs once in standalone artifact')
    assert.equal(providerBody.split(contextSql).length, 2, 'exact original context occurs once in provider artifact')
    const quiescenceStart = contextSql.indexOf('IF EXISTS(WITH RECURSIVE inherited_roles(role_oid) AS (')
    const quiescenceEnd = contextSql.indexOf(' THEN\n    RAISE EXCEPTION', quiescenceStart)
    assert.ok(quiescenceStart >= 0 && quiescenceEnd > quiescenceStart)
    const quiescenceSql = contextSql.slice(quiescenceStart, quiescenceEnd)
    assert.equal(sql.split(quiescenceSql).length, 3, 'same exact predicate at both standalone gates')
    assert.equal(providerBody.split(quiescenceSql).length, 3, 'same exact predicate at both provider gates')
    async function installationState(connection: LocalPgConnection) {
      return json<{ installed: boolean; markers: string[]; memberships: string }>(await connection.query(`SELECT jsonb_build_object(
        'installed',to_regnamespace('official_v3_guard_private') IS NOT NULL,
        'markers',(SELECT COALESCE(jsonb_agg(body_sha256 ORDER BY body_sha256),'[]'::jsonb) FROM bg1_provider_fixture.history),
        'memberships',(SELECT md5(COALESCE(jsonb_agg(to_jsonb(m) ORDER BY m.oid)::text,'[]')) FROM pg_auth_members m)
      ) AS result`))
    }
    const uninstalled = await installationState(base.observer.connection)
    assert.equal(uninstalled.installed, false); assert.deepEqual(uninstalled.markers, [])
    async function rollbackObserved() {
      const fresh = await LocalPgConnection.connect(cluster)
      try {
        assert.deepEqual(await installationState(fresh), uninstalled, 'fresh backend sees no installed schema, marker or changed membership')
        assert.deepEqual(await retained(fresh), before, 'old approvals, original bytes and journals survive outer rollback')
      } finally { fresh.close() }
    }
    async function providerBegin(isolation: 'READ COMMITTED' | 'REPEATABLE READ' = 'READ COMMITTED') {
      await creator.query('BEGIN ISOLATION LEVEL ' + isolation)
      assert.equal((await creator.query('SELECT count(*)::text AS n FROM bg1_provider_fixture.history'))[0]!.n, '0',
        'provider has already read its migration metadata before receiving the body')
    }
    await creator.query("SET jetnity.bg1_target='dev:yfvbxvijcorffwxbxahl:BG1'")
    async function refusedUpgrade(expectedCode: string, provider = false) {
      try {
        if (provider) await providerBegin()
        await assert.rejects(creator.query(provider ? providerBody : sql), stateError(expectedCode))
      } finally { await creator.query('ROLLBACK') }
      await rollbackObserved()
    }
    async function withQuiescenceLogin(login: string, run: (connection: LocalPgConnection) => Promise<void>) {
      const connection = await LocalPgConnection.connect(cluster, login)
      let identity: Readonly<{ pid: string; birth: string }> | undefined
      const errors: unknown[] = []
      try {
        const row = (await connection.query('SELECT pg_backend_pid()::text AS pid,backend_start::text AS birth,session_user::text AS login FROM pg_stat_activity WHERE pid=pg_backend_pid()'))[0]!
        assert.equal(row.login, login); assert.ok(row.pid && row.birth)
        identity = { pid: row.pid, birth: row.birth }
        assert.equal((await base.observer.connection.query('SELECT state FROM pg_stat_activity WHERE pid=$1::integer AND backend_start=$2::timestamptz', params([identity.pid, identity.birth])))[0]!.state, 'idle')
        await run(connection)
      } catch (error) { errors.push(error) }
      try { connection.close() } catch (error) { errors.push(error) }
      if (identity) {
        try { await observedAbsent(identity.pid, identity.birth) } catch (error) { errors.push(error) }
      }
      if (errors.length === 1) throw errors[0]
      if (errors.length) throw new AggregateError(errors, 'quiescence fixture and backend drain failed')
    }
    async function contextProbe(blocked: boolean) {
      // This is the exact first block of both artifacts, not a duplicate
      // predicate. Temporary local role graphs must not get a false refusal
      // from the later, independently exact predecessor-catalog checks.
      const previous = await installationState(base.observer.connection)
      await creator.query('BEGIN ISOLATION LEVEL READ COMMITTED')
      try {
        await creator.query("SET LOCAL jetnity.bg1_target='dev:yfvbxvijcorffwxbxahl:BG1'")
        if (blocked) await assert.rejects(creator.query(contextSql), stateError('P7901'))
        else await creator.query(contextSql)
      } finally { await creator.query('ROLLBACK') }
      assert.deepEqual(await installationState(base.observer.connection), previous)
      assert.deepEqual(await retained(), before)
    }
    await proof('B01 used predecessor rollback and exact original journals', () => withQuiescenceLogin('postgres', async admin => {
      // Real second Creator session, with the same ADMIN-only caller edges as
      // the provider worker. Do not simulate a worker type/name or kill it.
      const adminRoles = await admin.query("SELECT rolname,pg_has_role(session_user,oid,'MEMBER WITH ADMIN OPTION')::text AS admin,pg_has_role(session_user,oid,'USAGE')::text AS usage,pg_has_role(session_user,oid,'SET')::text AS can_set FROM pg_roles WHERE rolname IN ('ot_v3_jobs_caller','ot_v3_intake_caller','ot_v3_method_reader')")
      assert.equal(adminRoles.length, 3)
      assert.ok(adminRoles.every(row => row.admin === 'true' && row.usage === 'false' && row.can_set === 'false'))
      await contextProbe(false)
      for (const login of ['ot_m04_jobs','ot_m04_intake','ot_ma1_reader','ot_v3_result_writer','ot_v3_result_reader','ot_v3_result_verifier']) {
        // Idle genuine bound LOGINs are refused even before they SET ROLE.
        // The complete provider body must leave no schema, marker or changed
        // old journal; only observed backend absence allows the next probe.
        await withQuiescenceLogin(login, async () => { await refusedUpgrade('P7901', true) })
        await contextProbe(false)
      }
      await owner.query('CREATE ROLE bg1_quiescence_probe LOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS NOCREATEROLE NOCREATEDB NOREPLICATION; CREATE ROLE bg1_quiescence_bridge NOLOGIN NOINHERIT NOSUPERUSER NOBYPASSRLS NOCREATEROLE NOCREATEDB NOREPLICATION; GRANT CONNECT ON DATABASE postgres TO bg1_quiescence_probe')
      let graphFailure: unknown
      try {
        const cases = [
          { label: 'direct SET', grants: 'GRANT ot_v3_method_reader TO bg1_quiescence_probe WITH ADMIN FALSE, INHERIT FALSE, SET TRUE', usage: 'false', canSet: 'true', setRole: 'ot_v3_method_reader', blocked: true },
          { label: 'direct INHERIT', grants: 'GRANT ot_v3_method_reader TO bg1_quiescence_probe WITH ADMIN FALSE, INHERIT TRUE, SET FALSE', usage: 'true', canSet: 'false', setRole: null, blocked: true },
          { label: 'transitive SET', grants: 'GRANT ot_v3_method_reader TO bg1_quiescence_bridge WITH ADMIN FALSE, INHERIT FALSE, SET TRUE; GRANT bg1_quiescence_bridge TO bg1_quiescence_probe WITH ADMIN FALSE, INHERIT FALSE, SET TRUE', usage: 'false', canSet: 'true', setRole: 'ot_v3_method_reader', blocked: true },
          { label: 'transitive INHERIT', grants: 'GRANT ot_v3_method_reader TO bg1_quiescence_bridge WITH ADMIN FALSE, INHERIT TRUE, SET FALSE; GRANT bg1_quiescence_bridge TO bg1_quiescence_probe WITH ADMIN FALSE, INHERIT TRUE, SET FALSE', usage: 'true', canSet: 'false', setRole: null, blocked: true },
          { label: 'SET then INHERIT', grants: 'GRANT ot_v3_method_reader TO bg1_quiescence_bridge WITH ADMIN FALSE, INHERIT TRUE, SET FALSE; GRANT bg1_quiescence_bridge TO bg1_quiescence_probe WITH ADMIN FALSE, INHERIT FALSE, SET TRUE', usage: 'false', canSet: 'false', setRole: 'bg1_quiescence_bridge', blocked: true },
          { label: 'INHERIT then SET is not callable', grants: 'GRANT ot_v3_method_reader TO bg1_quiescence_bridge WITH ADMIN FALSE, INHERIT FALSE, SET TRUE; GRANT bg1_quiescence_bridge TO bg1_quiescence_probe WITH ADMIN FALSE, INHERIT TRUE, SET FALSE', usage: 'false', canSet: 'false', setRole: null, blocked: false },
        ] as const
        for (const entry of cases) {
          await owner.query(entry.grants)
          await withQuiescenceLogin('bg1_quiescence_probe', async probe => {
            assert.deepEqual(await probe.query("SELECT pg_has_role(session_user,'ot_v3_method_reader','USAGE')::text AS usage,pg_has_role(session_user,'ot_v3_method_reader','SET')::text AS can_set"),
              [{ usage: entry.usage, can_set: entry.canSet }], entry.label)
            if (entry.setRole) await probe.query('SET ROLE ' + entry.setRole)
            const readCurrent = () => probe.query('SELECT status FROM official_v3_method_api.read_current_v1($1::text,$2::integer,$3::text,$4::text,$5::text)',
              params([binding.methodId, 1, binding.methodDigest, binding.packageDigest, new Date().toISOString()]))
            if (entry.blocked) assert.equal((await readCurrent())[0]!.status, 'approved', entry.label)
            else {
              await assert.rejects(probe.query('SET ROLE ot_v3_method_reader'), stateError('42501'))
              await assert.rejects(readCurrent(), stateError('42501'))
            }
            await contextProbe(entry.blocked)
          })
          await contextProbe(false) // same graph, now genuine backend absence
          await owner.query('REVOKE ot_v3_method_reader FROM bg1_quiescence_probe,bg1_quiescence_bridge; REVOKE bg1_quiescence_bridge FROM bg1_quiescence_probe')
        }
      } catch (error) { graphFailure = error }
      try {
        await owner.query('REVOKE CONNECT ON DATABASE postgres FROM bg1_quiescence_probe; DROP ROLE bg1_quiescence_probe; DROP ROLE bg1_quiescence_bridge')
      } catch (error) {
        if (graphFailure) throw new AggregateError([graphFailure, error], 'quiescence graph and cleanup failed')
        throw error
      }
      if (graphFailure) throw graphFailure
      await rollbackObserved()
      // Standalone still requires the operator's explicit exact target. Its
      // core must never silently repair a missing or incorrect selection.
      await creator.query('RESET jetnity.bg1_target'); await refusedUpgrade('P7901')
      await creator.query("SET jetnity.bg1_target='local-provider-fixture-unselected'"); await refusedUpgrade('P7901')
      await creator.query("SET jetnity.bg1_target='dev:yfvbxvijcorffwxbxahl:BG1'")
      await owner.query('ALTER TABLE public.profiles DISABLE TRIGGER profiles_autoritaet_integritaet_v1')
      await refusedUpgrade('P7905'); await refusedUpgrade('P7905', true)
      await owner.query('ALTER TABLE public.profiles ENABLE TRIGGER profiles_autoritaet_integritaet_v1')
      // This old mutable-head edit passes the historical single-transition
      // validator; the new full replay must abort the whole unchanged upgrade.
      await owner.query('UPDATE official_v3_jobs_private.subjects_v1 SET current_job=$2::jsonb WHERE job_key=$1', params([otherClaim.jobKey, hrs1Canonical(second.body.commit.next)]))
      await refusedUpgrade('P7905'); await refusedUpgrade('P7905', true)
      await owner.query('UPDATE official_v3_jobs_private.subjects_v1 SET current_job=$2::jsonb WHERE job_key=$1', params([otherClaim.jobKey, hrs1Canonical(otherEnd.body.commit.next)]))
      assert.deepEqual(await retained(), before)
      // The provider body alone supplies a transaction-local fixed Dev target.
      // The pre-existing operator setting is restored on rollback and commit.
      await creator.query("SET jetnity.bg1_target='local-provider-fixture-unselected'")
      try {
        await providerBegin('REPEATABLE READ')
        await assert.rejects(creator.query(providerBody), stateError('P7901'))
      } finally { await creator.query('ROLLBACK') }
      await rollbackObserved()
      try {
        await providerBegin()
        await creator.query(providerBody)
        await creator.query('INSERT INTO bg1_provider_fixture.history VALUES($1::text)', params([providerHash]))
        // These reads deliberately avoid old tables locked by the upgrade.
        assert.deepEqual(await installationState(base.observer.connection), uninstalled)
        await assert.rejects(creator.query('SELECT 1/0'), stateError('22012'))
      } finally { await creator.query('ROLLBACK') }
      await rollbackObserved()
      assert.equal((await creator.query("SELECT current_setting('jetnity.bg1_target') AS target"))[0]!.target, 'local-provider-fixture-unselected')
      try {
        await providerBegin()
        await creator.query(providerBody)
        await creator.query('INSERT INTO bg1_provider_fixture.history VALUES($1::text)', params([providerHash]))
        assert.deepEqual(await installationState(base.observer.connection), uninstalled)
        await creator.query('COMMIT')
      } catch (error) { await creator.query('ROLLBACK'); throw error }
      assert.deepEqual(await installationState(base.observer.connection), { ...uninstalled, installed: true, markers: [providerHash] })
      assert.equal((await creator.query("SELECT current_setting('jetnity.bg1_target') AS target"))[0]!.target, 'local-provider-fixture-unselected')
      assert.deepEqual(await retained(), before, 'used approvals, source bytes, claims and old baseline rows are byte-identical')
      assert.equal((await creator.query("SELECT count(*)::text AS n FROM pg_auth_members WHERE member='postgres'::regrole AND grantor='postgres'::regrole AND roleid IN ('ot_v3_result_owner'::regrole,'ot_v3_jobs_owner'::regrole,'ot_v3_intake_owner'::regrole)"))[0]!.n, '0')
      assert.equal(json<{ status: string }>(await creator.query('SELECT official_v3_guard_private.alarm_status_v1() AS result')).status, 'unchecked')
    }))
    await proof('B01 status successor preserves used BG1, provider atomicity and anonymous least privilege', async () => {
      const statusBody = readFileSync(new URL('./status-rpc-provider-migration-body.sql', import.meta.url), 'utf8')
      const statusHash = createHash('sha256').update(statusBody).digest('hex')
      const oldData = await oldStatusData(), oldCatalog = json(await creator.query('SELECT official_v3_guard_private.catalog_v1() AS result'))
      const previousInstallation = await installationState(base.observer.connection)
      async function statusObjects(connection = base.observer.connection) {
        return connection.query("SELECT to_regclass('official_v3_guard_private.status_baseline_v1') IS NOT NULL AS baseline,to_regprocedure('official_v3_guard_private.catalog_status_v1()') IS NOT NULL AS catalog,to_regprocedure('public.official_v3_guard_alarm_status_v1()') IS NOT NULL AS rpc")
      }
      const absentObjects = [{ baseline: 'f', catalog: 'f', rpc: 'f' }]
      assert.deepEqual(await statusObjects(), absentObjects)
      await creator.query("SET jetnity.bg1_status_target='local-status-unselected'")
      async function statusProviderBegin(isolation: 'READ COMMITTED' | 'REPEATABLE READ' = 'READ COMMITTED') {
        await creator.query('BEGIN ISOLATION LEVEL ' + isolation)
        try {
          assert.deepEqual(await creator.query('SELECT body_sha256 FROM bg1_provider_fixture.history ORDER BY body_sha256'),
            [{ body_sha256: providerHash }], 'provider sees the one genuine installed predecessor history marker')
        } catch (error) {
          try { await creator.query('ROLLBACK') }
          catch (cleanup) { throw new AggregateError([error, cleanup], 'status provider metadata and rollback failed') }
          throw error
        }
      }
      async function rolledBack() {
        assert.deepEqual(await statusObjects(), absentObjects)
        assert.deepEqual(await installationState(base.observer.connection), previousInstallation)
        assert.deepEqual(await oldStatusData(base.observer.connection), oldData)
        assert.deepEqual(json(await creator.query('SELECT official_v3_guard_private.catalog_v1() AS result')), oldCatalog)
        assert.equal((await creator.query("SELECT current_setting('jetnity.bg1_status_target') AS target"))[0]!.target, 'local-status-unselected')
      }
      // Same provider transaction owns metadata, DDL and its history marker.
      // Neither an altered old helper nor a broader old grant is relearned.
      for (const [beforeSql, code] of [
        ["CREATE OR REPLACE FUNCTION official_v3_guard_private.catalog_v1() RETURNS jsonb LANGUAGE sql STABLE SECURITY DEFINER SET search_path=pg_catalog SET jit=off AS $$ SELECT '{}'::jsonb $$", 'P7901'],
        ['GRANT EXECUTE ON FUNCTION official_v3_guard_private.alarm_status_v1() TO anon', 'P7905'],
      ] as const) {
        await statusProviderBegin()
        try { await creator.query(beforeSql); await assert.rejects(creator.query(statusBody), stateError(code)) }
        finally { await creator.query('ROLLBACK') }
        await rolledBack()
      }
      await statusProviderBegin('REPEATABLE READ')
      try { await assert.rejects(creator.query(statusBody), stateError('P7901')) }
      finally { await creator.query('ROLLBACK') }
      await rolledBack()
      // Separate client commands give both audits their own real statement
      // time. No pre-wait may add another slot to B04/B07's existing waits.
      // Only one observed next-slot crossing may restart the whole rolled-back
      // provider attempt; SQL, assertion and cleanup failures remain terminal.
      let sameSlotRollbackProved = false
      for (let attempt = 0; attempt < 2; attempt++) {
        await statusProviderBegin()
        try {
          // Actual old full audit, never fabricated proof rows. Its fresh
          // success cannot attest the newly bound object graph.
          assert.equal(json<{ status: string }>(await creator.query('SELECT official_v3_guard_private.audit_v1() AS result')).status, 'current')
          const oldProof = json<Record<string, unknown>>(await creator.query('SELECT to_jsonb(s) AS result FROM official_v3_guard_private.state_v1 s'))
          const oldDue = oldProof.last_due; assert.ok(typeof oldDue === 'string')
          await creator.query(statusBody)
          assert.deepEqual(json(await creator.query('SELECT to_jsonb(s) AS result FROM official_v3_guard_private.state_v1 s')), oldProof)
          assert.equal(json<{ status: string }>(await creator.query('SELECT official_v3_guard_private.alarm_status_v1() AS result')).status, 'current')
          assert.deepEqual(json(await creator.query('SELECT public.official_v3_guard_alarm_status_v1() AS result')), { schema: 1, status: 'unavailable' })
          // CASE and the audit share this command's statement_timestamp. A
          // separate prior clock read would have a slot-boundary race.
          const observed = json<{ due_at: string; same_slot: boolean; next_slot: boolean; audit: { status: string } | null }>(await creator.query(`
            WITH observed AS (SELECT date_bin(interval '5 minutes',statement_timestamp(),timestamptz '2000-01-01 00:00:00+00') AS due_at)
            SELECT jsonb_build_object('due_at',due_at,'same_slot',due_at=$1::timestamptz,
              'next_slot',due_at=$1::timestamptz+interval '5 minutes',
              'audit',CASE WHEN due_at=$1::timestamptz THEN official_v3_guard_private.audit_v1() ELSE NULL END) AS result
            FROM observed`, params([oldDue])))
          if (observed.same_slot) {
            assert.equal(observed.due_at, oldDue)
            assert.equal(observed.next_slot, false)
            assert.equal(observed.audit?.status, 'current')
            assert.deepEqual(json(await creator.query('SELECT to_jsonb(s) AS result FROM official_v3_guard_private.state_v1 s')), oldProof,
              'same-slot retry is not a post-successor proof')
            assert.deepEqual(json(await creator.query('SELECT public.official_v3_guard_alarm_status_v1() AS result')), { schema: 1, status: 'unavailable' })
            await creator.query('INSERT INTO bg1_provider_fixture.history VALUES($1::text)', params([statusHash]))
            assert.deepEqual(await statusObjects(), absentObjects)
            assert.deepEqual(await installationState(base.observer.connection), previousInstallation)
            await assert.rejects(creator.query('SELECT 1/0'), stateError('22012'))
            sameSlotRollbackProved = true
          } else {
            assert.equal(observed.audit, null, 'a different slot must not execute the second audit')
            assert.equal(observed.next_slot, true, 'backward clocks and multiple missed slots are not retryable')
            assert.equal(Date.parse(observed.due_at), Date.parse(oldDue) + 300000)
            assert.deepEqual(json(await creator.query('SELECT to_jsonb(s) AS result FROM official_v3_guard_private.state_v1 s')), oldProof,
              'observing the next slot cannot create or refresh proof rows')
          }
        } finally { await creator.query('ROLLBACK') }
        await rolledBack()
        if (sameSlotRollbackProved) break
        assert.equal(attempt, 0, 'a second slot crossing is terminal; the same-slot proof cannot be skipped')
      }
      assert.equal(sameSlotRollbackProved, true)
      // Commit the same exact provider body on the unchanged generation-zero
      // predecessor. The later B04 real audit supplies its first valid proof.
      await statusProviderBegin()
      try {
        await creator.query(statusBody)
        await creator.query('INSERT INTO bg1_provider_fixture.history VALUES($1::text)', params([statusHash]))
        assert.deepEqual(await statusObjects(), absentObjects)
        await creator.query('COMMIT')
      } catch (error) { await creator.query('ROLLBACK'); throw error }
      assert.deepEqual(await statusObjects(), [{ baseline: 't', catalog: 't', rpc: 't' }])
      assert.deepEqual(await installationState(base.observer.connection), { ...previousInstallation, markers: [providerHash, statusHash].sort() })
      assert.deepEqual(await oldStatusData(), oldData)
      assert.equal((await creator.query("SELECT current_setting('jetnity.bg1_status_target') AS target"))[0]!.target, 'local-status-unselected')
      await creator.query("BEGIN; SET LOCAL TIME ZONE 'Europe/Zurich'; SELECT official_v3_guard_private.assert_catalog_v1(); ROLLBACK")
      await assert.rejects(creator.query('UPDATE official_v3_guard_private.status_baseline_v1 SET required_generation=required_generation+1'), stateError('P7901'))
      await anonymousStatus('unavailable')
      await withAnonymous(async connection => {
        for (const query of [
          'SELECT * FROM official_v3_guard_private.status_baseline_v1',
          'SELECT * FROM official_v3_guard_private.state_v1',
          'SELECT * FROM official_v3_result_private.originals_v1',
          'SELECT official_v3_guard_private.alarm_status_v1()',
          'SELECT official_v3_guard_private.audit_v1()',
          'SELECT public.official_v3_guard_review_v1()',
          "SELECT public.official_v3_guard_retire_v1('op3_" + 'a'.repeat(32) + "','" + '0'.repeat(64) + "')",
          "SELECT public.official_v3_guard_resume_v1('op3_" + 'a'.repeat(32) + "','" + '0'.repeat(64) + "')",
        ]) await assert.rejects(connection.query(query), stateError('42501'))
        await assert.rejects(connection.query("SELECT public.official_v3_guard_alarm_status_v1('extra')"), stateError('42883'))
      })
      for (const role of ['authenticated', 'service_role', 'supabase_read_only_user']) {
        await owner.query('BEGIN; SET LOCAL ROLE ' + role)
        try { await assert.rejects(owner.query('SELECT public.official_v3_guard_alarm_status_v1()'), stateError('42501')) }
        finally { await owner.query('ROLLBACK') }
      }
      // Each genuine catalog deviation reaches the actual complete checker.
      // These isolated negative transactions roll back, so the existing B02
      // committed incident and subsequent Owner history stay exactly the same.
      for (const mutation of [
        'GRANT EXECUTE ON FUNCTION public.official_v3_guard_alarm_status_v1() TO authenticated',
        'REVOKE EXECUTE ON FUNCTION public.official_v3_guard_alarm_status_v1() FROM anon',
        'GRANT EXECUTE ON FUNCTION public.official_v3_guard_alarm_status_v1() TO anon WITH GRANT OPTION',
        "ALTER FUNCTION public.official_v3_guard_alarm_status_v1() SET search_path='pg_catalog,public'",
        "CREATE OR REPLACE FUNCTION public.official_v3_guard_alarm_status_v1() RETURNS jsonb LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path=pg_catalog AS $$ BEGIN RETURN jsonb_build_object('schema',1,'status','unavailable'); END $$",
      ]) {
        await creator.query('BEGIN')
        try {
          await creator.query(mutation)
          assert.equal(json<{ status: string }>(await creator.query('SELECT official_v3_guard_private.audit_v1() AS result')).status, 'incident')
          assert.equal((await creator.query('SELECT outcome FROM official_v3_guard_private.runs_v1'))[0]!.outcome, 'refused')
          assert.deepEqual(json(await creator.query('SELECT public.official_v3_guard_alarm_status_v1() AS result')), { schema: 1, status: 'unavailable' })
          await assert.rejects(creator.query('SELECT official_v3_guard_private.require_open_v1()'), stateError('P7902'))
        } finally { await creator.query('ROLLBACK') }
      }
      assert.deepEqual(await oldStatusData(), oldData, 'public reads and isolated catalog negatives never alter old data or heartbeat')
    })
    async function recoveryInstallation(gap=false) {
      const recoveryBody = readFileSync(new URL(gap?'./recovery-gap-provider-migration-body.sql':'./recovery-provider-migration-body.sql', import.meta.url), 'utf8')
      const recoveryHash = createHash('sha256').update(recoveryBody).digest('hex')
      const oldData = await oldStatusData(), originalInstallation = await installationState(base.observer.connection)
      const oldCatalog = json(await creator.query('SELECT official_v3_guard_private.catalog_status_v1() AS result'))
      const oldStatus = json(await creator.query('SELECT to_jsonb(b) AS result FROM official_v3_guard_private.status_baseline_v1 b'))
      const priorRecovery=gap?json(await creator.query("SELECT jsonb_build_object('baseline',(SELECT to_jsonb(b) FROM official_v3_guard_private.recovery_baseline_v1 b),'retirements',(SELECT COALESCE(jsonb_agg(to_jsonb(r) ORDER BY attempt_number),'[]'::jsonb) FROM official_v3_guard_private.retired_later_attempts_v1 r)) AS result")):null
      async function objects(connection = base.observer.connection) {
        if(gap) return connection.query("SELECT to_regclass('official_v3_guard_private.gap_recovery_baseline_v1') IS NOT NULL AS baseline")
        return connection.query("SELECT to_regclass('official_v3_guard_private.recovery_baseline_v1') IS NOT NULL AS baseline,to_regclass('official_v3_guard_private.retired_later_attempts_v1') IS NOT NULL AS retirements,to_regprocedure('official_v3_guard_private.recovery_canonical_v1(jsonb,integer)') IS NOT NULL AS helper")
      }
      const absentObjects = gap?[{baseline:'f'}]:[{ baseline: 'f', retirements: 'f', helper: 'f' }]
      async function rolledBack() {
        assert.deepEqual(await objects(), absentObjects)
        assert.deepEqual(await installationState(base.observer.connection), originalInstallation)
        assert.deepEqual(await oldStatusData(), oldData)
        assert.deepEqual(json(await creator.query('SELECT official_v3_guard_private.catalog_status_v1() AS result')), oldCatalog)
        assert.deepEqual(json(await creator.query('SELECT to_jsonb(b) AS result FROM official_v3_guard_private.status_baseline_v1 b')), oldStatus)
      }
      assert.deepEqual(await objects(), absentObjects)
      // Failure after the exact body also rolls back its provider marker.
      await creator.query('BEGIN')
      try {
        await creator.query(recoveryBody)
        await creator.query('INSERT INTO bg1_provider_fixture.history VALUES($1::text)', params([recoveryHash]))
        assert.deepEqual(await objects(), absentObjects)
        await assert.rejects(creator.query('SELECT 1/0'), stateError('22012'))
      } finally { await creator.query('ROLLBACK') }
      await rolledBack()
      await creator.query('BEGIN')
      try {
        await creator.query(recoveryBody)
        await creator.query('INSERT INTO bg1_provider_fixture.history VALUES($1::text)', params([recoveryHash]))
        await creator.query('COMMIT')
      } catch(error) { await creator.query('ROLLBACK'); throw error }
      assert.deepEqual(await objects(), gap?[{baseline:'t'}]:[{ baseline: 't', retirements: 't', helper: 't' }])
      assert.deepEqual(await oldStatusData(), oldData)
      assert.deepEqual(json(await creator.query('SELECT to_jsonb(b) AS result FROM official_v3_guard_private.status_baseline_v1 b')), oldStatus)
      if(gap) assert.deepEqual(json(await creator.query("SELECT jsonb_build_object('baseline',(SELECT to_jsonb(b) FROM official_v3_guard_private.recovery_baseline_v1 b),'retirements',(SELECT COALESCE(jsonb_agg(to_jsonb(r) ORDER BY attempt_number),'[]'::jsonb) FROM official_v3_guard_private.retired_later_attempts_v1 r)) AS result")),priorRecovery)
      assert.deepEqual(await installationState(base.observer.connection), { ...originalInstallation, markers: [...originalInstallation.markers, recoveryHash].sort() })
      await anonymousStatus('unavailable')
      await assert.rejects(creator.query('SELECT official_v3_guard_private.require_open_v1()'), stateError('P7902'))
      await creator.query("BEGIN; SET LOCAL TIME ZONE 'Europe/Zurich'; SELECT official_v3_guard_private.assert_catalog_v1(); ROLLBACK")
      for (const table of gap?['gap_recovery_baseline_v1']:['recovery_baseline_v1', 'retired_later_attempts_v1']) {
        await assert.rejects(creator.query('TRUNCATE official_v3_guard_private.' + table), stateError('P7901'))
        for (const role of ['anon','authenticated','service_role','supabase_read_only_user','ot_v3_jobs_owner','ot_v3_result_owner','ot_v3_intake_owner']) {
          await owner.query('BEGIN; SET LOCAL ROLE ' + role)
          try { await assert.rejects(owner.query('SELECT * FROM official_v3_guard_private.' + table), stateError('42501')) }
          finally { await owner.query('ROLLBACK') }
        }
      }
      assert.equal((await creator.query("SELECT count(*)::text AS n FROM pg_auth_members WHERE member='postgres'::regrole AND grantor='postgres'::regrole AND roleid IN ('ot_v3_jobs_owner'::regrole,'ot_v3_result_owner'::regrole,'ot_v3_intake_owner'::regrole)"))[0]!.n, '0')
      assert.equal((await creator.query("SELECT has_schema_privilege('ot_v3_jobs_owner','official_v3_guard_private','CREATE') OR has_schema_privilege('ot_v3_result_owner','official_v3_guard_private','CREATE') OR has_schema_privilege('ot_v3_intake_owner','official_v3_guard_private','CREATE') AS widened"))[0]!.widened, 'f')
      // The enclosing B04 full audit covers every addition. No new slot wait.
    }
    await proof('B02 original checksum, full key history, certificate chain and catalog tamper refuse', async () => {
      const probes = [
        "UPDATE official_v3_jobs_private.subjects_v1 SET current_job=(SELECT envelope_text::jsonb->'next' FROM official_v3_jobs_private.queue_operations_v1 WHERE operation_id='" + secondInput.operationId + "') WHERE job_key='" + otherClaim.jobKey + "'",
        "UPDATE official_v3_intake_private.operations_v1 SET original_bytes=original_bytes||decode('20','hex'),proposal_digest=encode(sha256(original_bytes||decode('20','hex')),'hex')",
        "UPDATE official_v3_method_private.heads_v1 SET epoch=epoch+2",
        "UPDATE official_v3_result_private.originals_v1 SET body_text=body_text||'x'",
        "UPDATE official_v3_guard_private.certificates_v1 SET generation=generation+1 WHERE component='jobs'",
      ]
      for (const query of probes) {
        await owner.query("BEGIN; SET LOCAL session_replication_role='replica'")
        try {
          await owner.query(query)
          await assert.rejects(owner.query('SELECT official_v3_guard_private.check_certificates_v1(); SELECT official_v3_guard_private.check_hrs_v1(); SELECT official_v3_guard_private.check_jobs_v1()'))
        } finally { await owner.query('ROLLBACK') }
      }
      await owner.query('BEGIN; ALTER TABLE public.profiles DISABLE TRIGGER profiles_autoritaet_integritaet_v1')
      try { await assert.rejects(owner.query('SELECT official_v3_guard_private.assert_catalog_v1()')) }
      finally { await owner.query('ROLLBACK') }
      // Timeout before the inner exception block cannot persist an incident;
      // no proof exists, so another connection still observes fail-closed.
      // The later committed incident and its same-slot retry must share one
      // due slot. Align only the remaining tail of the current five-minute
      // slot; this is not another full-slot wait and does not extend timeouts.
      for (;;) {
        const remaining = Number((await creator.query(`SELECT (extract(epoch FROM (
          date_bin(interval '5 minutes',clock_timestamp(),timestamptz '2000-01-01 00:00:00+00')
          + interval '5 minutes' - clock_timestamp()))*1000)::text AS remaining`))[0]!.remaining)
        if (remaining >= 15000) break
        await lifetime.wait(50)
      }
      await owner.query('BEGIN; SELECT pg_advisory_xact_lock(771106,1)')
      await creator.query("SET statement_timeout='400ms'")
      const outside = assert.rejects(creator.query('SELECT official_v3_guard_private.audit_v1()'), stateError('57014'))
      try { await blockedBy(base.creator.identity.pid, base.bootstrap.identity.pid); await outside }
      finally { await owner.query('ROLLBACK'); await outside }
      assert.equal(json<{ status: string }>(await base.observer.connection.query('SELECT official_v3_guard_private.alarm_status_v1() AS result')).status, 'unchecked')
      // Cancellation INSIDE the checker subtransaction is caught. Its negative
      // run and sticky incident must then really commit and be seen elsewhere.
      await owner.query('BEGIN; LOCK TABLE official_v3_method_private.revisions_v1 IN ACCESS EXCLUSIVE MODE')
      const inside = creator.query('SELECT official_v3_guard_private.audit_v1() AS result')
      const joined = Promise.allSettled([inside])
      try { await blockedBy(base.creator.identity.pid, base.bootstrap.identity.pid); assert.equal(json<{ status: string }>(await inside).status, 'incident') }
      finally { await owner.query('ROLLBACK'); await joined; await creator.query("SET statement_timeout='25s'") }
      const negative = json<Record<string, unknown>>(await base.observer.connection.query('SELECT to_jsonb(s) AS result FROM official_v3_guard_private.state_v1 s'))
      assert.equal(negative.generation, 0); assert.equal(negative.incident_generation, 1)
      assert.equal(json<{ status: string }>(await creator.query('SELECT official_v3_guard_private.alarm_status_v1() AS result')).status, 'incident')
      await anonymousStatus('unavailable')
      assert.equal((await creator.query("SELECT outcome FROM official_v3_guard_private.runs_v1"))[0]!.outcome, 'expired')
      const negativeDue = (await creator.query('SELECT due_at::text AS due_at FROM official_v3_guard_private.runs_v1'))[0]!.due_at
      assert.ok(negativeDue)
      // Same due slot is idempotent, including refused/late retries.
      // CASE and the retry share this command's statement_timestamp. A
      // separate prior clock read would have a slot-boundary race.
      const sameSlotRetry = json<{ due_at: string; same_slot: boolean; audit: { status: string } | null }>(await creator.query(`
        WITH observed AS (SELECT date_bin(interval '5 minutes',statement_timestamp(),timestamptz '2000-01-01 00:00:00+00') AS due_at)
        SELECT jsonb_build_object('due_at',due_at,'same_slot',due_at=$1::timestamptz,
          'audit',CASE WHEN due_at=$1::timestamptz THEN official_v3_guard_private.audit_v1() ELSE NULL END) AS result
        FROM observed`, params([negativeDue])))
      assert.equal(sameSlotRetry.same_slot, true, 'B02 retry must remain in the committed negative due slot')
      assert.equal(sameSlotRetry.audit?.status, 'incident')
      assert.deepEqual(json(await creator.query('SELECT to_jsonb(s) AS result FROM official_v3_guard_private.state_v1 s')), negative)
      await assert.rejects(creator.query('SELECT official_v3_guard_private.require_open_v1()'))
    })
    await proof('B03 exact expired unknown recovery, real Owner/AAL2 and separate confirmation', async () => {
      const until = Date.parse(leased.lease!.expiresAt) + 5
      while (Date.now() < until) await lifetime.wait(Math.min(1000, until - Date.now()))
      for (const person of [2,3] as const) await assert.rejects(human('official_v3_guard_review_v1', [], person))
      await assert.rejects(creator.query('SELECT public.official_v3_guard_review_v1()'))
      const reviewed = readDevGuardReview(await human('official_v3_guard_review_v1')); assert.ok(reviewed)
      assert.equal(reviewed.retirement.status, 'reviewable'); if (reviewed.retirement.status !== 'reviewable') assert.fail('precise original must be reviewable')
      const operation = nextId(), selection = reviewed.retirement.selection
      await assert.rejects(human('official_v3_guard_retire_v1', [operation, '0'.repeat(64)]))
      for (const person of [2,3] as const) await assert.rejects(human('official_v3_guard_retire_v1', [operation, selection], person))
      const actor = await base.humanAs(1)
      try {
        // Genuine method transactions, rolled back after the negative probe:
        // the original reviewed retirement cannot authorize an Epoch3 case.
        await actor.connection.query('BEGIN')
        await human('official_v3_method_revoke_v1', [nextMethodId(), binding.methodId, 1, binding.methodDigest, binding.packageDigest, 1], 1, actor)
        await human('official_v3_method_approve_v1', [nextMethodId(), binding.methodId, 1, binding.methodDigest, binding.packageDigest,
          1, binding.methodDigest, binding.packageDigest, 2, 'revoked', 'until_revoked', null], 1, actor)
        const newEpoch = readDevGuardReview(await human('official_v3_guard_review_v1', [], 1, actor)); assert.ok(newEpoch)
        assert.equal(newEpoch.incident.methodEpoch, 3); assert.equal(newEpoch.retirement.status, 'unavailable')
        await assert.rejects(human('official_v3_guard_retire_v1', [operation, selection], 1, actor))
        await actor.connection.query('ROLLBACK')
        const who = (await actor.connection.query("SELECT auth.uid()::text AS actor,auth.jwt()->>'session_id' AS session"))[0]!
        // A retained selection does not retain actor authority. The actual PG1
        // NOWAIT row locks refuse an in-flight session/profile revoke as well.
        for (const mutation of [
          'UPDATE auth.sessions SET aal=\'aal1\' WHERE id=$1::uuid',
          'DELETE FROM auth.sessions WHERE id=$1::uuid',
          'UPDATE auth.users SET deleted_at=clock_timestamp() WHERE id=$1::uuid',
          'UPDATE public.profiles SET role=\'moderator\' WHERE user_id=$1::uuid',
        ]) {
          await owner.query("BEGIN; SET LOCAL session_replication_role='replica'")
          try {
            await owner.query(mutation, params([mutation.includes('auth.sessions') ? who.session : who.actor]))
            await assert.rejects(human('official_v3_guard_retire_v1', [operation, selection], 1, actor))
          } finally { await owner.query('ROLLBACK') }
        }
      } finally { await actor.connection.query('ROLLBACK'); actor.connection.close(); await observedAbsent(actor.identity.pid, actor.identity.birth) }
      assert.deepEqual(await retained(), before)
      for (const role of ['anon', 'service_role', 'ot_v3_jobs_caller', 'ot_v3_intake_caller', 'ot_v3_result_writer', 'ot_v3_result_reader', 'ot_v3_result_verifier']) {
        await owner.query('BEGIN; SET LOCAL ROLE ' + role)
        try { await assert.rejects(owner.query('SELECT public.official_v3_guard_retire_v1($1::text,$2::text)', params([operation, selection]))) }
        finally { await owner.query('ROLLBACK') }
      }
      const receipt = await human('official_v3_guard_retire_v1', [operation, selection])
      assert.equal((receipt as { result: string }).result, 'unknown_retired')
      assert.deepEqual(await human('official_v3_guard_confirm_v1', [operation, 'retire_unknown', selection]), receipt)
      assert.deepEqual(await human('official_v3_guard_retire_v1', [operation, selection]), receipt)
      await assert.rejects(human('official_v3_guard_retire_v1', [operation, 'f'.repeat(64)]))
      assert.deepEqual(await retained(), before, 'retirement leaves every old immutable row and original byte unchanged')
      assert.equal((await owner.query('SELECT open_attempt IS NULL AS closed FROM official_v3_jobs_private.subjects_v1 WHERE job_key=$1', params([claim.jobKey])))[0]!.closed, 't')
      assert.equal((await owner.query('SELECT current_job=$2::jsonb AS same FROM official_v3_jobs_private.subjects_v1 WHERE job_key=$1', params([claim.jobKey, hrs1Canonical(leased)])))[0]!.same, 't')
      // General incident resume follows a legitimate new current method epoch;
      // exact first-import retirement is not broadened to that epoch.
      await method('revoke'); await method('approve'); assert.equal(epoch, 3)
      const changed = readDevGuardReview(await human('official_v3_guard_review_v1')); assert.ok(changed)
      assert.equal(changed.incident.methodEpoch, 3); assert.equal(changed.incident.canResume, false)
    })
    await proof('B04 genuine next due proof stays sticky until exact Owner resume', async subtest => {
      // Anchor to B02's committed negative slot. Crossing that boundary during
      // B03 must not schedule a needless additional five-minute wait.
      const negativeRuns = await creator.query("SELECT outcome,extract(epoch FROM due_at+interval '5 minutes')::text AS seconds FROM official_v3_guard_private.runs_v1 ORDER BY due_at")
      assert.equal(negativeRuns.length, 1)
      assert.equal(negativeRuns[0]!.outcome, 'expired')
      const due = negativeRuns[0]!.seconds!
      const waitUntil = Number(due) * 1000 + 20
      await subtest.test('RECOVERY2 preserves used state and exact authority within the existing proof wait',()=>recoveryInstallation())
      await subtest.test('RECOVERY3 preserves the installed predecessors within the same proof wait',()=>recoveryInstallation(true))
      await recoveryCases(subtest,lifetime,()=>{clusterCount++})
      while (Date.now() < waitUntil) await lifetime.wait(Math.min(1000, waitUntil - Date.now()))
      await creator.query('SELECT official_v3_guard_private.audit_v1()')
      const state = json<{ generation: number; incident_generation: number; resumed_generation: number }>(await creator.query('SELECT to_jsonb(s) AS result FROM official_v3_guard_private.state_v1 s'))
      assert.equal(state.generation, 1); assert.ok(state.incident_generation > state.resumed_generation)
      await assert.rejects(creator.query('SELECT official_v3_guard_private.require_open_v1()'))
      const reviewed = readDevGuardReview(await human('official_v3_guard_review_v1')); assert.ok(reviewed)
      assert.equal(reviewed.incident.canResume, true); assert.equal(reviewed.incident.methodEpoch, 3)
      const operation = nextId(), selection = reviewed.incident.selection
      await assert.rejects(human('official_v3_guard_resume_v1', [operation, '0'.repeat(64)]))
      for (const person of [2,3] as const) await assert.rejects(human('official_v3_guard_resume_v1', [operation, selection], person))
      const receipt = await human('official_v3_guard_resume_v1', [operation, selection])
      assert.deepEqual(await human('official_v3_guard_confirm_v1', [operation, 'resume', selection]), receipt)
      await creator.query('SELECT official_v3_guard_private.require_open_v1()')
      const beforePublicRead = await oldStatusData()
      await anonymousStatus('current')
      // A public status read does not wait on any source/history table: it
      // reads only the small baseline/state/current-proof rows, without writes.
      await owner.query('BEGIN; LOCK TABLE official_v3_method_private.revisions_v1 IN ACCESS EXCLUSIVE MODE')
      try { await anonymousStatus('current') }
      finally { await owner.query('ROLLBACK') }
      assert.deepEqual(await oldStatusData(), beforePublicRead)
    })
    await proof('B05 old operation tombstones, new normal claim and unchanged heartbeat', async () => {
      const beforeState = (await creator.query('SELECT valid_until::text AS cap FROM official_v3_guard_private.state_v1'))[0]!.cap
      const currentJobs = await LocalPgConnection.connect(cluster, base.bound[0]!.login)
      const currentIntake = await LocalPgConnection.connect(cluster, base.bound[1]!.login)
      try {
        await currentJobs.query('SET ROLE ot_v3_jobs_caller'); await currentIntake.query('SET ROLE ot_v3_intake_caller')
        assert.equal(json<{ status: string }>(await currentIntake.query('SELECT official_v3_intake_api.reserve_v1($1::jsonb,$2::text,$3::integer,$4::integer) AS result', params([JSON.stringify(item.binding), upload.value.digest, upload.value.bytes, 5000]))).status, 'unconfirmed')
        const oldReference = { binding: item.binding, proposalDigest: upload.value.digest, bytes: upload.value.bytes }
        const oldPrepare: M04Operation = { operation: 'execution_prepare', body: { claim, attemptKey: start.attemptKey, token: start.token,
          result: { kind: 'rule_research', jobId: leased.jobId, operationId: leased.operationId, jobKey: claim.jobKey,
            preparedAt: verification.decision.evaluatedAt, decisionRef: verification.decision.reference }, references: [oldReference] } }
        assert.equal((await jobs(oldPrepare, currentJobs)).status, 'blocked')
        // Isolate the new lowest tombstone with the ORIGINAL epoch and full
        // otherwise well-formed data, before ordinary later-epoch admission.
        assert.deepEqual(json(await owner.query('SELECT official_v3_jobs_private.tx_execution_prepare_v1($1::jsonb,$2::jsonb,1,5000,clock_timestamp()+interval \'5 seconds\') AS result',
          params([hrs1Canonical(oldPrepare), hrs1Canonical({ methodId: binding.methodId, revision: 1, methodDigest: binding.methodDigest, packageDigest: binding.packageDigest })]))),
          { reply: { status: 'blocked' }, authority: false })
        const oldPrepared = fixturePrepared(upload.value, verification).prepared
        await assert.rejects(owner.query('SELECT official_v3_result_private.consume_s1_v1($1::jsonb,$2::jsonb,$3::jsonb)',
          params([JSON.stringify(oldReference), JSON.stringify({ status: 'prepared', value: oldPrepared }), hrs1Canonical(binding)])), stateError('P7906'))
        const oldOutcome = { status: 'unavailable', reason: 'verification_unavailable' }
        const oldAudit = { schema: 3, kind: 'import_attempt_record', operationId: item.binding.operationId,
          proposalDigest: upload.value.digest, jobId: leased.jobId, contextKey: binding.contextKey, method: program.method,
          recordedAt: verification.decision.evaluatedAt, result: 'unavailable', decisionRef: null, escalationKey: null }
        assert.equal(json<{ status: string }>(await currentIntake.query('SELECT official_v3_intake_api.finish_v1($1::jsonb,$2::text,$3::integer,$4::integer,$5::uuid,$6::jsonb,$7::jsonb) AS result',
          params([JSON.stringify(item.binding), upload.value.digest, upload.value.bytes, reservation.generation, reservation.leaseToken,
            JSON.stringify(oldOutcome), JSON.stringify(oldAudit)]))).status, 'unconfirmed')
        const nextClaim = { ...claim, operationId: fixtureId('op3','next-claim'), leaseId: fixtureId('lease3','next') }
        const next = await envelope({ action: 'claim', input: nextClaim }, leased)
        assert.equal((await jobs(next, currentJobs)).status, 'committed'); assert.equal(next.body.commit.next.attempt, 2)
        const j = next.body.commit.next; assert.ok(j.lease)
        const nextDelivery = await AA_CH_DE_DELIVERY_PRODUCER.produce({ job: j, fence: { jobId: j.jobId, revision: j.revision,
          leaseId: j.lease.leaseId, generation: j.lease.generation } }, lifetime.signal)
        assert.equal(nextDelivery.status, 'delivered'); if (nextDelivery.status !== 'delivered') assert.fail('new delivery')
        assert.notEqual(nextDelivery.deliveries[0]!.binding.operationId, item.binding.operationId)
        // Actual authorized local APIs create the positive reader fixture.
        // These invented originals are NOT an official source-custody proof.
        const nextItem = nextDelivery.deliveries[0]!, nextUpload = readV3RetainableProposal(nextItem.text, program.registry); assert.ok(nextUpload.ok)
        const reference = { binding: nextItem.binding, proposalDigest: nextUpload.value.digest, bytes: nextUpload.value.bytes }
        assert.equal(json<{ status: string }>(await currentIntake.query('SELECT official_v3_intake_api.capture_v1($1::jsonb,$2::text,$3::text) AS result',
          params([JSON.stringify(nextItem.binding), nextItem.text, nextUpload.value.digest]))).status, 'recorded')
        const acquired = json<Record<string, unknown>>(await currentIntake.query('SELECT official_v3_intake_api.reserve_v1($1::jsonb,$2::text,$3::integer,$4::integer) AS result',
          params([JSON.stringify(nextItem.binding), nextUpload.value.digest, nextUpload.value.bytes, 5000])))
        assert.equal(acquired.status, 'acquired')
        const qualified = fixtureVerification(new Date().toISOString(), hrs1Ref('source-decision', {
          operationId: nextItem.binding.operationId, proposalDigest: nextUpload.value.digest, contextKey: binding.contextKey, method: program.method, predecessor: null }))
        assert.equal((await hrs('attest', { kind: 'verification', verification: qualified }, 'attest')).status, 'recorded')
        const { prepared, projection } = fixturePrepared(nextUpload.value, qualified)
        const outcome = { status: 'prepared', value: prepared }, audit = { ...oldAudit, operationId: nextItem.binding.operationId,
          proposalDigest: nextUpload.value.digest, recordedAt: new Date().toISOString(), result: 'prepared', decisionRef: prepared.decision.reference }
        assert.equal(json<{ status: string }>(await currentIntake.query('SELECT official_v3_intake_api.finish_v1($1::jsonb,$2::text,$3::integer,$4::integer,$5::uuid,$6::jsonb,$7::jsonb) AS result',
          params([JSON.stringify(nextItem.binding), nextUpload.value.digest, nextUpload.value.bytes, acquired.generation, acquired.leaseToken,
            JSON.stringify(outcome), JSON.stringify(audit)]))).status, 'recorded')
        const plan = createV3TransitionIdempotencyKey(prepared.transition); assert.ok(plan.ok)
        const transition = { operationKey: hrs1Ref('version-commit', { planKey: plan.value, prepared }), prepared,
          expectedHead: { pointer: prepared.transition.expected, sourceDecisionRef: null, historyArchive: null }, verificationRef: qualified.reference, intake: reference }
        assert.equal((await hrs('transition', transition, 'execute')).status, 'committed')
        const publication = { operationId: prepared.transition.operationId,
          operationKey: hrs1Ref('projection-publish', { operationId: prepared.transition.operationId, prepared, projection }),
          prepared, projection, verificationRef: qualified.reference, intake: reference }
        assert.equal((await hrs('publication', publication, 'execute')).status, 'reported')
        assert.equal((await hrs('publication_confirm', publication, 'read')).status, 'confirmed')
        assert.equal((await creator.query('SELECT valid_until::text AS cap FROM official_v3_guard_private.state_v1'))[0]!.cap, beforeState)
        await creator.query('SELECT official_v3_guard_private.check_certificates_v1(); SELECT official_v3_guard_private.check_jobs_v1(); SELECT official_v3_guard_private.check_retirements_v1()')
      } finally { currentJobs.close(); currentIntake.close() }
    })
    await proof('B06 real two-effect reader joins native drain and retains 750ms', async () => {
      const native = await createM04NativeExecutors(cluster, lifetime), methodNative = await createMa1NativeExecutor(cluster, lifetime)
      const resultNative = await createBg1LocalHrsExecutors(lifetime, cluster)
      dispose.push(() => native.dispose(), () => methodNative.closeObserver(), () => resultNative.dispose())
      let pauseMethod = false, methodArrived = false, releaseMethod: (() => void) | undefined
      const tuple = { methodId: binding.methodId, revision: 1, methodDigest: binding.methodDigest, packageDigest: binding.packageDigest }
      const facade = createV3PostgresResultJobs({ binding: tuple, registry: program.registry, clock: () => hrs1Clock(new Date().toISOString(), binding.legalTimeZone)!,
        methodExecutor: { async readCurrent(...args: Parameters<typeof methodNative.executor.readCurrent>) {
          const reply = await methodNative.executor.readCurrent(...args)
          if (pauseMethod) { methodArrived = true; await new Promise<void>(resolve => { releaseMethod = resolve }) }
          return reply
        } }, intakeExecutor: native.intake, jobsExecutor: native.jobs, producer: AA_CH_DE_DELIVERY_PRODUCER,
        result: { binding, writerExecutor: resultNative.writer, readerExecutor: resultNative.reader, verifierExecutor: resultNative.verifier,
          ids: () => ({ jobId: fixtureId('job3','public'), operationId: fixtureId('op3','public') }) } })
      const previous = await retained(), cap = (await creator.query('SELECT valid_until::text AS cap FROM official_v3_guard_private.state_v1'))[0]!.cap
      const started = performance.now()
      const answer = await facade.query({ destinationCountryCode: 'DE', citizenshipCountryCodes: ['CH'] }, lifetime.signal)
      assert.equal(answer.ok, true, answer.ok ? undefined : JSON.stringify({ outcome: answer.reason,
        elapsedMilliseconds: Math.round(performance.now() - started), callerAborted: lifetime.signal.aborted,
        method: { admitted: methodNative.evidence.admitted, dispatched: methodNative.evidence.dispatched,
          drained: methodNative.evidence.drained, completed: methodNative.evidence.calls.length,
          sqlCodes: methodNative.evidence.sqlCodes.filter(code => /^[0-9A-Z]{5}$/.test(code)).slice(-8) },
        hrs: { admitted: resultNative.evidence.admitted, dispatched: resultNative.evidence.dispatched,
          acknowledged: resultNative.evidence.acknowledged, drained: resultNative.evidence.drained,
          completed: resultNative.evidence.calls.length,
          sqlCodes: resultNative.evidence.sqlCodes.filter(code => /^[0-9A-Z]{5}$/.test(code)).slice(-8) },
        m04: { admitted: native.evidence.admitted, dispatched: native.evidence.dispatched,
          acknowledged: native.evidence.acknowledged, drained: native.evidence.drained, completed: native.evidence.calls.length,
          sqlCodes: native.evidence.sqlCodes.filter(code => /^[0-9A-Z]{5}$/.test(code)).slice(-8) } }))
      if (!answer.ok) assert.fail('actual 750ms selected reader did not complete')
      assert.equal(answer.answer.response.cells[0]!.results[0]!.status, 'accepted', 'actual accepted head; SQL error or unavailable can never satisfy this proof')
      assert.ok(performance.now() - started < 750)
      assert.equal(methodNative.evidence.admitted, 1); assert.equal(resultNative.evidence.admitted, 1)
      assert.equal(resultNative.evidence.drained, 1); assert.equal(native.evidence.admitted, 0)
      assert.equal(resultNative.evidence.acknowledged, 1); assert.equal(resultNative.evidence.dispatched, 1)
      assert.equal(resultNative.evidence.sqlCodes.length, 0)
      assert.ok(resultNative.evidence.calls.every(c => c.drained && c.committed && c.operation === 'ch_de_snapshot'))
      methodNative.assertHealthy()
      assert.ok(methodNative.evidence.calls.every(c => c.pending === 0 && c.joined && c.targetAbsent && c.controlAbsent))
      // A current read does not renew audit evidence or create results/jobs.
      assert.equal(json<{ status: string }>(await creator.query('SELECT official_v3_guard_private.alarm_status_v1() AS result')).status, 'current')
      assert.deepEqual(await retained(), previous)
      assert.equal((await creator.query('SELECT valid_until::text AS cap FROM official_v3_guard_private.state_v1'))[0]!.cap, cap)
      // Revoke commits after the actual MA1 read, before the lower HRS fence.
      // The real private receipt is constructed only by the existing authority.
      pauseMethod = true
      const pending = facade.query({ destinationCountryCode: 'DE', citizenshipCountryCodes: ['CH'] }, lifetime.signal)
      const joined = Promise.allSettled([pending])
      try {
        const until = performance.now() + 1000
        while (!methodArrived) { assert.ok(performance.now() < until); await lifetime.wait(2) }
        await method('revoke'); assert.ok(releaseMethod); releaseMethod()
        assert.equal((await pending).ok, false)
      } finally { pauseMethod = false; releaseMethod?.(); await joined }
      assert.ok(resultNative.evidence.sqlCodes.includes('P7504'), 'actual unchanged SQL method fence rejects the old epoch')
      await method('approve')
      // Abort a truly dispatched reader while it waits on the real guard row.
      await owner.query('BEGIN; SELECT singleton FROM official_v3_guard_private.state_v1 WHERE singleton FOR UPDATE')
      const stop = new AbortController(), abortRead = facade.query({ destinationCountryCode: 'DE', citizenshipCountryCodes: ['CH'] }, stop.signal)
      const abortJoined = Promise.allSettled([abortRead])
      try {
        const until = performance.now() + 1000
        for (;;) {
          const active = resultNative.activeIdentities().find(c => c.operation === 'ch_de_snapshot')
          if (active) { await blockedBy(active.target.pid, base.bootstrap.identity.pid); break }
          assert.ok(performance.now() < until); await lifetime.wait(2)
        }
        stop.abort(); assert.equal((await abortRead).ok, false)
      } finally { stop.abort(); await owner.query('ROLLBACK'); await abortJoined }
      assert.ok(resultNative.evidence.calls.every(c => c.drained))
      assert.equal(resultNative.snapshot().active, 0)
      // Genuine standalone MA1 receipt custody and expiry. Neither forged nor
      // another authority instance's receipt performs an extra database call.
      const first = createV3PostgresMethodAuthority(tuple, methodNative.executor), second = createV3PostgresMethodAuthority(tuple, methodNative.executor)
      const current = await first.resolveCurrent(program.method, new Date().toISOString()); assert.ok(current.status === 'approved')
      const calls = methodNative.evidence.admitted
      assert.equal((await first.reproveAtCommit({} as typeof current.receipt, program.method, new Date().toISOString())).status, 'unavailable')
      assert.equal((await second.reproveAtCommit(current.receipt, program.method, new Date().toISOString())).status, 'unavailable')
      assert.equal(methodNative.evidence.admitted, calls)
      await lifetime.wait(MA1_LIMITS.receiptMs + 5)
      assert.equal((await first.reproveAtCommit(current.receipt, program.method, new Date().toISOString())).status, 'expired')
      assert.equal(methodNative.evidence.admitted, calls)
      methodNative.assertHealthy()
    })
    await proof('B07 actual missed due, future evidence and late repair remain closed and idempotent', async () => {
      await owner.query("BEGIN; UPDATE official_v3_guard_private.state_v1 SET last_observed=clock_timestamp()+interval '1 minute'")
      try {
        assert.equal(json<{ status: string }>(await owner.query('SELECT official_v3_guard_private.alarm_status_v1() AS result')).status, 'clock')
        await assert.rejects(owner.query('SELECT official_v3_guard_private.require_open_v1()'), stateError('P7902'))
      } finally { await owner.query('ROLLBACK') }
      const cap = Number((await creator.query('SELECT extract(epoch FROM valid_until)::text AS cap FROM official_v3_guard_private.state_v1'))[0]!.cap) * 1000
      // Real database time, no p_now/GUC/fixture-clock bypass. No cron is mocked.
      while (Date.now() <= cap) await lifetime.wait(Math.min(1000, Math.max(1, cap + 5 - Date.now())))
      assert.equal(json<{ status: string }>(await creator.query('SELECT official_v3_guard_private.alarm_status_v1() AS result')).status, 'stale')
      await anonymousStatus('unavailable')
      await assert.rejects(creator.query('SELECT official_v3_guard_private.require_open_v1()'), stateError('P7902'))
      await creator.query('SELECT official_v3_guard_private.audit_v1()')
      const repaired = json<Record<string, unknown>>(await base.observer.connection.query('SELECT to_jsonb(s) AS result FROM official_v3_guard_private.state_v1 s'))
      assert.equal(repaired.generation, 2)
      assert.ok(Number(repaired.incident_generation) > Number(repaired.resumed_generation))
      assert.equal(json<{ status: string }>(await creator.query('SELECT official_v3_guard_private.alarm_status_v1() AS result')).status, 'incident')
      await anonymousStatus('unavailable')
      await creator.query('SELECT official_v3_guard_private.audit_v1()')
      assert.deepEqual(json(await creator.query('SELECT to_jsonb(s) AS result FROM official_v3_guard_private.state_v1 s')), repaired)
      await assert.rejects(creator.query('SELECT official_v3_guard_private.require_open_v1()'), stateError('P7902'))
    })
    t.diagnostic('BG1 core PG17 complete; real pg_cron/scheduler and hosted timing remain separate gates')
  } catch (error) { failure = error }
  finally {
    clearTimeout(timer)
    const results = await Promise.allSettled(dispose.map(async stop => stop()))
    const terminal = await lifetime.dispose()
    t.diagnostic('BG1 terminal ' + JSON.stringify({ completed, terminal, nativeScheduler: false }))
    assert.equal(terminal.started, terminal.settled); assert.equal(terminal.pending, 0)
    assert.equal(terminal.closed, terminal.connections); assert.equal(terminal.stoppedClusters, clusterCount)
    assert.equal(LocalPgConnection.connect, originalConnect)
    const errors = results.filter((r): r is PromiseRejectedResult => r.status === 'rejected').map(r => r.reason)
    if (failure || errors.length) throw new AggregateError([...(failure ? [failure] : []), ...errors], 'BG1 native proof failed')
  }
}
