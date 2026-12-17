import test from 'node:test';
import assert from 'node:assert/strict';
import {contentAudienceHint} from '../src/contentAudience.mjs';
const scope=(timeZone,language,telegram)=>({Intl:{DateTimeFormat:()=>({resolvedOptions:()=>({timeZone})})},navigator:{language,languages:[language]},Telegram:{WebApp:{initDataUnsafe:{user:{language_code:telegram}}}}});
test('content audience does not use UI language and handles VPN hints',()=>{assert.equal(contentAudienceHint(scope('Europe/Moscow','en-US')),'cis');assert.equal(contentAudienceHint(scope('Europe/Berlin','ru')),'cis');assert.equal(contentAudienceHint(scope('Asia/Tashkent','en-US')),'cis');assert.equal(contentAudienceHint(scope('America/New_York','en-US')),undefined);assert.equal(contentAudienceHint(scope('Europe/Berlin','de','ru')),'cis');assert.equal(contentAudienceHint(scope('America/Mexico_City','es-MX')),undefined);});
