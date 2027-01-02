/** Private second mount of the required browser proof. No independent pass. */
import { runMountedSequence } from './browser'

if (!process.send) throw Error('native_browser_parent_required')
const send = process.send.bind(process)
void runMountedSequence({ diagnostic: message => { send(message) } }, 'races').then(
  () => { send('races-drained') },
  error => { console.error(error); process.exitCode = 1 },
)
