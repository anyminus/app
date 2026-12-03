import {test} from 'node:test';
import assert from 'node:assert/strict';
import {summarizeEngagement} from '../src/engagementProgress.mjs';
function verify(assert, summarize){
 const e=(id,track,completedAt,extra={})=>({playbackId:id,trackId:track,completedAt,mode:"karaoke",kind:"complete",...extra});
 const opts={asOf:"2026-12-04T12:00:00Z",timeZone:"Europe/Prague"};
 const a=e("a","12","2026-11-29T23:30:00Z"), b=e("b","12","2026-12-01T10:00:00Z"), c=e("c","13","2026-12-01T11:00:00Z");
 let s=summarize([a,a,b,c,e("d","14","2026-12-05T00:00:00Z"),e("f","15","2026-12-02T00:00:00Z",{mode:"original"}),e("g","16","2026-12-02T00:00:00Z",{kind:"start"}),null],opts);
 assert.deepEqual(s,{completedPerformances:3,uniqueSongs:2,activeDays:2,week:[true,true,false,false,false,false,false],weeklyActiveDays:2,weeklyGoal:4,weeklyGoalReached:false,achievements:["first-song"]});
 assert.equal(summarize([a,e("a","99",a.completedAt)],opts).completedPerformances,0);
 assert.equal(summarize([a,b,c],{...opts,weeklyGoal:2}).weeklyGoalReached,true);
 assert.equal(summarize([a],{...opts,timeZone:"UTC"}).weeklyActiveDays,0);
 assert.equal(summarize([],opts).completedPerformances,0);
 assert.deepEqual(summarize(Array.from({length:10},(_,i)=>e("id"+i,String(i+1),"2026-12-01T10:00:00Z")),opts).achievements,["first-song","ten-songs"]);
 assert.throws(()=>summarize([],{...opts,weeklyGoal:8}));
 assert.throws(()=>summarize([],{...opts,asOf:"bad"}));
}
test('engagement progress: account completion, deduplication, calendar and milestones',()=>verify(assert,summarizeEngagement));
