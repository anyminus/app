import {test,expect,type Page} from '@playwright/test';
import {mockApi,songs} from '../tests/e2e/fixture';
import {readFileSync,mkdirSync,writeFileSync} from 'node:fs';
const seed=JSON.parse(readFileSync('tutorial-series/qa-profile.json','utf8'));
async function isolated(p:Page){
 // Context fallback denies every outbound request not fulfilled by an explicit local fixture.
 // Production endpoints never receive simulated credentials. This test never plays a song.
 await p.context().route('**/*',r=>{const u=new URL(r.request().url());return u.origin==='http://127.0.0.1:4173'?r.continue():r.abort()});
 songs.splice(0,songs.length); // The shared auth fixture must not supply invented catalog entries.
}
test('isolated QA profile signs in using the existing browser auth fixture',async({page:p})=>{
 await isolated(p);
 const profile={identity:{username:null as string|null,avatar:null as string|null},exists:true,revision:1,values:{'anyminus:name':JSON.stringify(seed.displayName),'anyminus:real-favorites':JSON.stringify(seed.favoriteTrackIds),'anyminus:real-history':JSON.stringify(seed.history)}};
 await mockApi(p,'accepted',false,undefined,undefined,profile);
 await p.goto('/#/profile');
 await expect(p.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 await expect(p.getByText(seed.displayName,{exact:true})).toBeVisible();
 await expect(p.getByRole('button',{name:'Выйти из аккаунта',exact:true})).toBeVisible();
 mkdirSync('qa-profile-evidence',{recursive:true});
 await p.screenshot({path:'qa-profile-evidence/profile.png'});
 writeFileSync('qa-profile-evidence/receipt.json',JSON.stringify({profile:seed.profileKey,displayName:seed.displayName,source:'private Supabase seed snapshot',auth:'local simulated only',productionAuth:false,syntheticSongs:false},null,2));
});
test('rejected mock login does not authenticate',async({page:p})=>{
 await isolated(p);await mockApi(p,'rejected');await p.goto('/#/profile');
 await expect(p.getByRole('button',{name:'Выйти из аккаунта',exact:true})).toHaveCount(0);
 await expect(p.getByText('Telegram · вход подтверждён')).toHaveCount(0);
});
