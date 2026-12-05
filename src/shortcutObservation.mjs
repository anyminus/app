// Independent of the reminder campaign: unknown never changes definite history.
export function observeShortcutStatus(previous,everAdded,status){
 const events=[];
 if(status==='added'){
  if(previous==='missed')events.push(everAdded?'observed_reinstall':'observed_install');
  return {previous:'added',everAdded:true,events};
 }
 if(status==='missed'){
  if(previous==='added')events.push('observed_removal');
  return {previous:'missed',everAdded,events};
 }
 return {previous,everAdded,events};
}
