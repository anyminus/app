/** Date is the first recorded transition to ready, never the order request date. */
/** @param {unknown} value @returns {value is number} */
export function validReadyAt(value){return typeof value==='number'&&Number.isSafeInteger(value)&&value>0&&value<=8640000000000000}
/** @param {unknown} value @returns {string|null} */
export function readyAtIso(value){return validReadyAt(value)?new Date(/** @type {number} */(value)).toISOString():null}
/** Legacy entries use request time only for relative placement; never display it as completion time.
 * @template {{state:string,requestedAt:number,readyAt?:number}} T
 * @param {readonly T[]} entries
 * @returns {T[]}
 */
export function sortReadyInbox(entries){return entries.filter(e=>e.state==='ready').sort((a,b)=>(validReadyAt(b.readyAt)?b.readyAt:b.requestedAt)-(validReadyAt(a.readyAt)?a.readyAt:a.requestedAt)||b.requestedAt-a.requestedAt)}
