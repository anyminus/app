import {test,expect,type Page} from '@playwright/test';
import {mockApi} from './fixture';

async function mockStorageEstimate(page:Page,quota:number,usage:number){
 await page.addInitScript(({quota,usage})=>{
  Object.defineProperty(navigator.storage,'estimate',{configurable:true,value:async()=>({quota,usage})});
 },{quota,usage});
}
async function openStorage(page:Page){
 await page.goto('/#/settings');
 await page.locator('[data-settings-group="storage"]>summary').click();
 return page.getByRole('region',{name:'Кеш аудиодорожек'});
}

test('Settings shows the real adaptive limit up to 1 GB',async({page})=>{
 await mockStorageEstimate(page,24_000_000_000,30_000_000);await mockApi(page);
 const storage=await openStorage(page);
 await expect(storage).toContainText('0.0 / 1000 МБ');
 await expect(storage.getByRole('progressbar',{name:'Кеш аудиодорожек'})).toHaveAttribute('max','1000000000');
});

test('adaptive cap evicts older IndexedDB entries and retains the most recent stem',async({page})=>{
 await mockStorageEstimate(page,1_000_000_000,948_000_000);await mockApi(page);await page.goto('/');
 const keys=await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{
   const r=indexedDB.open('anyminus-stems-v1',2);
   r.onupgradeneeded=()=>{for(const key of ['stems','metadata'])if(!r.result.objectStoreNames.contains(key))r.result.createObjectStore(key,{keyPath:'key'})};
   r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  });
  const keys=['instrumental','vocals'].map(s=>'https://example.com/demo/catalog/media/00000000-0000-4000-8000-000000000001/'+s);
  const data=new Blob([new Uint8Array(1_200_000)]);
  await new Promise<void>((resolve,reject)=>{
   const tx=db.transaction(['stems','metadata'],'readwrite');tx.oncomplete=()=>resolve();tx.onabort=()=>reject(tx.error);
   keys.forEach((key,index)=>{
    const entry={key,total:data.size,done:true,used:Date.now()-(1-index)*60_000};
    tx.objectStore('metadata').put({...entry,size:data.size});
    tx.objectStore('stems').put({...entry,data});
   });
  });
  db.close();return keys;
 });
 const storage=await openStorage(page);
 await expect(storage).toContainText('1.2 / 2 МБ');
 await expect(storage).toContainText('Сохранено дорожек: 1 / 1');
 const retained=await page.evaluate(async()=>{
  const db=await new Promise<IDBDatabase>((resolve,reject)=>{const r=indexedDB.open('anyminus-stems-v1',2);r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error)});
  const tx=db.transaction(['stems','metadata'],'readonly');
  const entries=await Promise.all(['stems','metadata'].map(name=>new Promise<IDBValidKey[]>((resolve,reject)=>{
   const r=tx.objectStore(name).getAllKeys();r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
  })));
  db.close();return entries;
 });
 expect(retained).toEqual([[keys[1]],[keys[1]]]);
});

test('no cache headroom shows network fallback without an invalid progress bar',async({page})=>{
 await mockStorageEstimate(page,1_000_000_000,995_000_000);const api=await mockApi(page);
 await page.goto('/');await page.getByRole('button',{name:'Test song one',exact:true}).click();
 await expect(page.getByRole('slider',{name:'Позиция песни'})).toBeEnabled();
 expect(api.media).toBe(2);
 const storage=await openStorage(page);
 await expect(storage.getByRole('status')).toContainText('Дорожки будут загружаться из сети');
 await expect(storage.getByRole('progressbar')).toHaveCount(0);
 await expect(storage).toContainText('Сохранено дорожек: 0 / 0');
 await expect(storage.getByRole('button',{name:'Очистить кеш'})).toBeDisabled();
});
