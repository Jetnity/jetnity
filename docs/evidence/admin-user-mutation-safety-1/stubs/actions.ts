export type MutationCall = {
  name: 'setUserRole' | 'setUserStatus'
  userId: string
  value: string
  seen?: unknown
}

type Mode = 'resolve' | 'reject' | 'transport' | 'throw' | 'hang'

type Result = { kind: 'written' } | { kind: 'rejected'; code: 'rank' }

type Hang = {
  resolve: () => void
  reject: (error: Error) => void
}

type Store = {
  calls: MutationCall[]
  hangs: Hang[]
  mode: Mode
  message: string
}

function store(): Store {
  const win = globalThis as { __mutationActionStore?: Store }
  if (!win.__mutationActionStore) {
    win.__mutationActionStore = { calls: [], hangs: [], mode: 'resolve', message: 'Abgelehnt.' }
  }
  return win.__mutationActionStore
}

async function settle(): Promise<Result> {
  const current = store()
  if (current.mode === 'reject') return { kind: 'rejected', code: 'rank' }
  if (current.mode === 'throw') throw new Error(current.message)
  if (current.mode === 'transport') throw new TypeError('Failed to fetch')
  if (current.mode === 'hang') {
    await new Promise<void>((resolve, reject) => {
      current.hangs.push({ resolve, reject })
    })
  }
  return { kind: 'written' }
}

export async function setUserRole(userId: string, role: string, seen?: unknown): Promise<Result> {
  store().calls.push({ name: 'setUserRole', userId, value: role, seen })
  return settle()
}

export async function setUserStatus(userId: string, status: string, seen?: unknown): Promise<Result> {
  store().calls.push({ name: 'setUserStatus', userId, value: status, seen })
  return settle()
}

export function mutationCalls(): MutationCall[] {
  return store().calls.map((call) => ({ ...call }))
}

export function setMutationMode(mode: Mode, message?: string) {
  store().mode = mode
  if (message) store().message = message
}

export function resolveOldestHang() {
  store().hangs.shift()?.resolve()
}

export function rejectOldestHang(message: string) {
  store().hangs.shift()?.reject(new Error(message))
}
