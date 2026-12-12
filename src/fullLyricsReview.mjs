import {reviewDetail,reviewDecision} from './lyrics-review.mjs';

const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[1-5][a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/iu;
const TRACK=/^\d{1,20}$/u;
const SHA=/^[a-f0-9]{64}$/u;

/**
 * Full listening admission is separate from permission to publish.
 * Only call this with a response to the authenticated owner detail route.
 * The server owns the proof and revalidates it on every decision.
 */
export function fullReviewDetail(value,id,trackId){
 if(typeof id!=='string'||!UUID.test(id)||typeof trackId!=='string'||!TRACK.test(trackId)||
    value?.kind!=='full'||value.ownerReviewRequired!==true||value.trackId!==trackId||typeof value.pairId!=='string'||!UUID.test(value.pairId)||
    !SHA.test(value.resultSha??'')||!SHA.test(value.vocalsSha??'')||!SHA.test(value.sourceSha??''))throw Error('invalid full review identity');
 return {...reviewDetail(value,id), trackId, pairId:value.pairId, resultSha:value.resultSha,
   sourceSha:value.sourceSha, vocalsSha:value.vocalsSha};
}

export function matchFullReviewAudio(detail,{trackId,pairId,durationMs}){
 if(detail.trackId!==trackId||detail.pairId!==pairId||!Number.isSafeInteger(durationMs)||
    Math.abs(detail.durationMs-durationMs)>250||detail.draft.at(-1)?.startMs>=durationMs)throw Error('review media changed');
 return true;
}

export function matchesFullReviewDecisionReceipt(value,choice){
 return value?.accepted===true&&value.id===choice.id&&value.pairId===choice.pairId&&
  value.resultSha===choice.resultSha&&value.version===choice.version+1&&value.action===choice.action;
}

export function fullReviewDecision(detail,action,reason){
 const choice=reviewDecision(detail,action,reason);
 if(!UUID.test(detail.id)||!UUID.test(detail.pairId)||!SHA.test(detail.resultSha))throw Error('invalid revision lock');
 return {...choice,pairId:detail.pairId,resultSha:detail.resultSha,...(action==='publish'?{confirmFullRevision:true}:{})};
}
