/** Build identity follows the publishing workflow, not source commit count. */
export function buildVersion(version,run,attempt){
 const valid=x=>typeof x==='string'&&/^[1-9]\d{0,14}$/.test(x)&&Number.isSafeInteger(Number(x));
 return valid(run)&&valid(attempt)?version+'+'+run+'.'+attempt:version;
}
