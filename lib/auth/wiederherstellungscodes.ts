// lib/auth/wiederherstellungscodes.ts
//
// Erzeugen, Normalisieren und Hashen der Einmal-Codes. Kein IO, kein Log.

import 'server-only'

import { randomBytes, scrypt } from 'node:crypto'

export const CODE_ANZAHL = 10
const CODE_ZEICHEN = 16

// Crockford-Base32: 32 Zeichen, also genau 5 Bit je Zeichen und 80 Bit je Code.
// I, L, O und U fehlen, damit ein abgeschriebener Code eindeutig bleibt.
const ALPHABET = '0123456789ABCDEFGHJKMNPQRSTVWXYZ'

const SCRYPT = { N: 16384, r: 8, p: 1 } as const
const HASH_BYTES = 32
export const VERFAHREN = 'scrypt-16384-8-1-32'

function codeErzeugen(): string {
  // 256 ist durch 32 teilbar: `& 31` ist gleichverteilt.
  return Array.from(randomBytes(CODE_ZEICHEN), (byte) => ALPHABET[byte & 31]).join('')
}

function codeAnzeigen(code: string): string {
  return code.match(/.{4}/g)?.join('-') ?? code
}

/** `null` heisst: Das kann keiner unserer Codes sein. */
export function codeNormalisieren(eingabe: string): string | null {
  const code = eingabe
    .toUpperCase()
    .replace(/[\s\-\u2010-\u2015]/g, '')
    .replaceAll('O', '0')
    .replace(/[IL]/g, '1')
  if (code.length !== CODE_ZEICHEN) return null
  return [...code].every((zeichen) => ALPHABET.includes(zeichen)) ? code : null
}

export function codeHashen(code: string, salz: string): Promise<string> {
  return new Promise((fertig, fehler) => {
    scrypt(code, Buffer.from(salz, 'hex'), HASH_BYTES, SCRYPT, (problem, hash) => {
      if (problem) fehler(problem)
      else fertig(hash.toString('hex'))
    })
  })
}

export async function codesatzErzeugen(): Promise<{ codes: string[]; salz: string; hashes: string[] }> {
  const codes = new Set<string>()
  while (codes.size < CODE_ANZAHL) codes.add(codeErzeugen())
  const salz = randomBytes(16).toString('hex')
  const liste = [...codes]
  return {
    codes: liste.map(codeAnzeigen),
    salz,
    hashes: await Promise.all(liste.map((code) => codeHashen(code, salz))),
  }
}
