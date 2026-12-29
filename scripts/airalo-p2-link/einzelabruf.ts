import { einmalig } from './operator'

if (process.argv[2] === '--tl-freigegeben' && process.env.AIRALO_P2_SNAPSHOT) {
  einmalig(process.env.AIRALO_P2_SNAPSHOT).then(() => {
    console.log('LIVE → SNAPSHOT')
  }).catch(() => {
    console.error('Einzelabruf gesperrt oder fehlgeschlagen.')
    process.exitCode = 1
  })
} else {
  process.exitCode = 1
}
