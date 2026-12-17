import test from 'node:test';
import assert from 'node:assert/strict';
import {collectionArtwork} from '../src/collectionArtwork.mjs';
test('semantic motifs combine ranking and theme without treating grammatical variants as generic hits',()=>{
 const winter=collectionArtwork('ym-7-8','Хиты Нового года');
 const rock=collectionArtwork('ym-9-10','Лучшие песни русского рока');
 assert.equal(winter.theme,'winter');assert.deepEqual(winter.motifs,['tree','ornament','gift']);
 assert.equal(rock.theme,'rock');assert.deepEqual(rock.motifs,['drums','lightning','vinyl']);
 assert.notEqual(winter.base,rock.base);
});
test('route aliases, normalization and repeat visits retain identical artwork; distinct IDs vary',()=>{
 const id='ym-7-8', title='Хиты Нового года';
 const spec=collectionArtwork(id,title);
 for(const prefix of ['external-','saved-external-'])assert.deepEqual(collectionArtwork(prefix+id,title),spec);
 assert.deepEqual(collectionArtwork(id,'  ХИТЫ   НОВОГО ГОДА  '),spec);
 assert.notEqual(collectionArtwork('ym-7-9',title).seed,spec.seed);
 const uuid='22000000-0000-4000-8000-000000000003';
 assert.deepEqual(collectionArtwork('public-'+uuid,title),collectionArtwork(uuid,title));
});

test('year and evergreen collections have distinct editorial heroes and palettes, never a generic trophy',()=>{
 const year=collectionArtwork('one','Лучшее за 2026'),evergreen=collectionArtwork('two','Вечные караоке-хиты');
 assert.equal(year.theme,'year');assert.equal(evergreen.theme,'timeless');
 assert.notEqual(year.base,evergreen.base);assert.notDeepEqual(year.motifs,evergreen.motifs);
 assert.equal(collectionArtwork('rap','Русский рэп: лучшее').theme,'rap');
});
