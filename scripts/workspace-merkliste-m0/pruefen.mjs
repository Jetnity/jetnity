#!/usr/bin/env node
import { spawnSync } from 'node:child_process'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const DIR = dirname(fileURLToPath(import.meta.url))
for (const skript of ['inventar.mjs', 'hashes.mjs', 'korridor.mjs']) {
  const lauf = spawnSync(process.execPath, [join(DIR, skript)], { stdio: 'inherit' })
  if (lauf.status !== 0) process.exit(lauf.status ?? 1)
}
