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

// UI prose extends the title rules; never use on data, links, or raw translations.
const proseGlue=/(^|[\s([{«“„"'])((?:а|и|в|во|к|ко|с|со|у|о|об|от|до|за|из|на|по|не|ни|но|да|же|ли|или|для|без|под|над|при|про|через|что|как|чем|если|чтобы|когда|хотя|пока|ведь|либо|зато|после|перед|между|около|вокруг|кроме|среди|возле|вместо|внутри|вне|из-за|из-под|with|for|from|by|as|if|but|nor|than|into|onto|over|under|after|before|about|without|through|der|die|das|den|dem|des|ein|eine|einer|einem|einen|für|auf|aus|bei|bis|nach|über|unter|vor|ohne|durch|gegen|aber|weil|wenn|dass|zu|zum|zur|por|para|con|sin|al|un|una|unos|unas|que|si|pero|aunque|desde|hasta|entre|sobre|tras|según|προς|από|για|στο|στη|στην|στον|στα|στις|στους|τον|την|τις|τους|των|ένα|μια|μία|αν|ότι|πως|που|να|θα|δεν|μη|ή|αλλά|όταν|χωρίς|κατά|μετά|πριν))([ \t]+)(?=\S)/giu;
export function keepUiWords(value){
 if(typeof value!=='string')return value;
 return keepTitleWords(value).replace(proseGlue,(_,prefix,word)=>prefix+word+'\u00a0').replace(proseGlue,(_,prefix,word)=>prefix+word+'\u00a0');
}
