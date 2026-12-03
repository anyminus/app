import {validPairId} from './api.mjs';
/** @typedef {{id:string,trackId:string,parentRevision:string,proposalState:'pending'|'accepted'|'rejected',createdAt:string,active:boolean}} Proposal */
 /** @returns {Proposal[]} */
export function normalizeProposalHistory(value){
 if(!Array.isArray(value?.items)||value.items.length>50)throw Error('invalid history');
 const ids=new Set();
 return value.items.map(v=>{
  if(!validPairId(v?.id)||ids.has(v.id)||!validPairId(v.parentRevision)||typeof v.trackId!=='string'||!/^\d{1,20}$/.test(v.trackId)||!['pending','accepted','rejected'].includes(v.proposalState)||typeof v.createdAt!=='string'||!Number.isFinite(Date.parse(v.createdAt))||typeof v.active!=='boolean'||(v.active&&v.proposalState!=='accepted'))throw Error('invalid proposal');
  ids.add(v.id);return {id:v.id,trackId:v.trackId,parentRevision:v.parentRevision,proposalState:v.proposalState,createdAt:v.createdAt,active:v.active};
 });
}
