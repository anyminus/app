// Presentation only: never change catalog records, URLs, search terms or IDs.
// Bind standalone short conjunctions/prepositions to the following word.
// Replacing spaces rather than wrapping elements retains native ellipsis and line-clamp.
const glue = /(^|[\s([{«“„"'])((?:а|и|в|во|к|ко|с|со|у|о|об|от|до|за|из|на|по|не|ни|но|да|же|ли|или|для|без|под|над|при|про|через|and|or|of|to|in|on|at|a|an|the|und|oder|im|am|zu|von|mit|y|e|o|de|del|en|a|el|la|los|las|και|ή|σε|με|το|τη|τα|του|της|των))([ \t]+)(?=\S)/giu;
// Look behind using a separate pass per whitespace boundary so adjacent short words
// are handled as well (e.g. "и в лесу").
export function keepTitleWords(value){
 if(typeof value!=='string')return value;
 return value.replace(glue,(_,prefix,word)=>prefix+word+'\u00a0')
  .replace(glue,(_,prefix,word)=>prefix+word+'\u00a0');
}
