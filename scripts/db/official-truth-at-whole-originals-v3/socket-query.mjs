import { connect } from 'node:net'
import { join } from 'node:path'

// Extended-query messages over a local socket. Parameter bytes stay in the
// bind message. A closed or unknown transaction state is not retried.
// Server log redaction is OFFEN until a hosted check exists; this client does
// not print parameter bytes or raw server text.

function frame(type, body) {
  const length = Buffer.alloc(4)
  length.writeInt32BE(body.length + 4)
  return Buffer.concat([Buffer.from(type), length, body])
}

function int16(value) {
  const buf = Buffer.alloc(2)
  buf.writeInt16BE(value)
  return buf
}

function int32(value) {
  const buf = Buffer.alloc(4)
  buf.writeInt32BE(value)
  return buf
}

function errorText(payload) {
  let text = 'QUERY_FAILED'
  let index = 0
  while (index < payload.length && payload[index] !== 0) {
    const code = String.fromCharCode(payload[index])
    const end = payload.indexOf(0, index + 1)
    if (end < 0) break
    if (code === 'M') text = payload.subarray(index + 1, end).toString('utf8').split('\n')[0].slice(0, 200).match(/^[A-Z][A-Z0-9_]{2,80}/)?.[0] ?? 'QUERY_FAILED'
    index = end + 1
  }
  return text
}

function startup(user, database) {
  const body = Buffer.concat([
    int32(196608),
    Buffer.from(`user\0${user}\0database\0${database}\0\0`),
  ])
  return Buffer.concat([int32(body.length + 4), body])
}

export function openLocalQuery({ socketDir, port, user, database }) {
  const socket = connect(join(socketDir, `.s.PGSQL.${port}`))
  socket.setTimeout(15000)
  let buffer = Buffer.alloc(0)
  let phase = 'connecting'
  let awaitingTerminal = false
  /** @type {{ resolve: (msg: {type: number, payload: Buffer}) => void, reject: (error: Error) => void }[]} */
  const waiters = []
  const fail = (code) => {
    phase = 'closed'
    const error = new Error(awaitingTerminal ? 'TX_STATUS_UNKNOWN' : code)
    awaitingTerminal = false
    while (waiters.length > 0) waiters.shift()?.reject(error)
    socket.destroy()
  }
  socket.on('timeout', () => fail('QUERY_TIMEOUT'))
  socket.on('data', (chunk) => {
    buffer = Buffer.concat([buffer, chunk])
    pump()
  })
  socket.on('error', () => fail('SOCKET_FAILED'))
  socket.on('end', () => fail('SOCKET_CLOSED'))
  socket.on('close', () => {
    if (phase !== 'closed') fail('SOCKET_CLOSED')
  })

  function pump() {
    while (waiters.length > 0 && buffer.length >= 5) {
      const length = buffer.readInt32BE(1)
      if (length < 4 || length > 1000000) {
        fail('FRAME_REJECTED')
        return
      }
      if (buffer.length < 1 + length) return
      const message = { type: buffer[0], payload: buffer.subarray(5, 1 + length) }
      buffer = buffer.subarray(1 + length)
      waiters.shift()?.resolve(message)
    }
  }
  const next = () => new Promise((resolve, reject) => {
    if (phase === 'closed') {
      reject(new Error('SESSION_CLOSED'))
      return
    }
    waiters.push({ resolve, reject })
    pump()
  })

  async function untilReady(expect) {
    awaitingTerminal = expect.command === 'COMMIT' || expect.command === 'ROLLBACK'
    let failure = null
    let command = null
    try {
    for (;;) {
      const message = await next()
      if (message.type === 0x43) command = message.payload.toString('utf8').replace(/\0+$/, '').split(' ')[0]
      if (message.type === 0x5a) {
        if (failure) {
          phase = 'aborted'
          throw failure
        }
        const status = message.payload[0]
        if (status !== expect.status || (expect.command && command !== expect.command)) {
          phase = 'closed'
          socket.destroy()
          throw new Error('TX_STATUS_UNKNOWN')
        }
        phase = status === 0x49 ? 'idle' : 'open'
        awaitingTerminal = false
        return status
      }
      if (message.type === 0x45) failure = new Error(errorText(message.payload))
      if (message.type === 0x52 && message.payload.readInt32BE(0) !== 0) failure = new Error('AUTH_REFUSED')
    }
    } finally {
      awaitingTerminal = false
    }
  }

  const ready = new Promise((resolve, reject) => {
    socket.once('connect', () => {
      socket.write(startup(user, database))
      untilReady({ status: 0x49, command: null }).then(resolve, reject)
    })
    socket.once('error', () => reject(new Error('SOCKET_FAILED')))
  })

  return {
    async query(sql, params = [], oids = [], expect = { status: 0x54, command: null }) {
      if (phase === 'closed') throw new Error('SESSION_CLOSED')
      if (phase === 'aborted' && expect.command !== 'ROLLBACK') throw new Error('SESSION_CLOSED')
      await ready
      if (phase === 'closed') throw new Error('SESSION_CLOSED')
      if (params.length === 0) {
        socket.write(frame('Q', Buffer.from(`${sql}\0`)))
      } else {
        const parseBody = Buffer.concat([
          Buffer.from(`\0${sql}\0`),
          int16(oids.length),
          ...oids.map(int32),
        ])
        const bindBody = Buffer.concat([
          Buffer.from('\0\0'),
          int16(params.length),
          ...params.map(() => int16(1)),
          int16(params.length),
          ...params.flatMap((param) => {
            const bytes = Buffer.isBuffer(param) ? param : Buffer.from(String(param), 'utf8')
            return [int32(bytes.length), bytes]
          }),
          int16(0),
        ])
        socket.write(Buffer.concat([
          frame('P', parseBody),
          frame('B', bindBody),
          frame('E', Buffer.concat([Buffer.from('\0'), int32(0)])),
          frame('S', Buffer.alloc(0)),
        ]))
      }
      await untilReady(expect)
    },
    end() {
      phase = 'closed'
      socket.end()
    },
  }
}
