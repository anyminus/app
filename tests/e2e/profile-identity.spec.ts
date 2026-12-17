import {test,expect} from '@playwright/test';import {mockApi,createMockProfileState} from './fixture';
test('profile identity persists and rejects a taken username',async({page})=>{
 await mockApi(page,'accepted');await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 await expect(page.locator('.profile-card h2')).toHaveText('Test Telegram');await expect(page.locator('.profile-card .ds-profile-username')).toHaveCount(0);
 const edit=page.getByRole('button',{name:'Редактировать профиль',exact:true});await edit.click();
 let dialog=page.getByRole('dialog',{name:'Редактировать профиль'});
 await expect(dialog.getByRole('textbox',{name:'Username'})).toBeVisible();
 await dialog.getByRole('textbox',{name:'Username'}).fill('taken_user');await dialog.getByRole('button',{name:'Сохранить',exact:true}).click();
 await expect(dialog.getByRole('alert')).toHaveText('Этот username уже занят');
 await dialog.getByRole('textbox',{name:'Username'}).fill('Singer_42');
 await dialog.getByLabel('Выбрать фото',{exact:true}).setInputFiles({name:'avatar.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFElEQVR4nGOcppHCgA0wYRUdtBIA54YBMulAnr4AAAAASUVORK5CYII=','base64')});
 const crop=page.getByRole('dialog',{name:'Кадрирование фото'});await expect(crop).toBeVisible();await expect(crop.getByRole('slider')).toHaveCount(0);await crop.getByRole('button',{name:'Использовать фото'}).click();await expect(dialog.locator('.ds-identity-photo img')).toBeVisible();
 await dialog.getByRole('button',{name:'Сохранить',exact:true}).click();
 await expect(dialog).toHaveCount(0);await expect(page.locator('.profile-card h2')).toHaveText('Test Telegram');await expect(page.locator('.profile-card .ds-profile-username')).toHaveText('@Singer_42');await expect(page.locator('.ds-profile-summary').getByText('@Singer_42',{exact:true})).toHaveCount(1);
 await expect(page.getByText('Telegram · вход подтверждён',{exact:true})).toHaveCSS('clip-path','inset(50%)');await expect(page.getByText('Профиль сохранён в облаке',{exact:true})).toHaveCSS('clip-path','inset(50%)');
 const avatarBox=(await page.locator('.profile-card .avatar').boundingBox())!,identityBox=(await page.locator('.ds-profile-identity').boundingBox())!,nameBox=(await page.locator('.profile-card h2').boundingBox())!,usernameBox=(await page.locator('.ds-profile-username').boundingBox())!,editBox=(await edit.boundingBox())!;expect(Math.abs(avatarBox.y+avatarBox.height/2-identityBox.y-identityBox.height/2)).toBeLessThanOrEqual(1);expect(usernameBox.y).toBeGreaterThanOrEqual(nameBox.y+nameBox.height);expect(usernameBox.x).toBeCloseTo(nameBox.x,0);expect(editBox.y).toBeGreaterThanOrEqual(usernameBox.y+usernameBox.height);expect(editBox.x).toBeCloseTo(nameBox.x,0);expect(editBox.height).toBeGreaterThanOrEqual(44);await expect(page.locator('.ds-profile-identity').getByRole('button',{name:'Редактировать профиль',exact:true})).toBeVisible();await expect(page.locator('.ds-profile-menu').getByRole('button',{name:'Мои исправления текстов',exact:true})).toHaveCount(0);await expect(page.locator('.ds-profile-summary').getByRole('button',{name:'Мои исправления текстов',exact:true})).toHaveCount(0);
 await page.reload();await expect(page.getByText('@Singer_42',{exact:true})).toBeVisible();await expect(page.locator('.ds-profile-summary .profile-avatar-photo')).toHaveAttribute('src',/^data:image\/jpeg;base64,/);
 await edit.click();dialog=page.getByRole('dialog',{name:'Редактировать профиль'});await dialog.getByRole('textbox',{name:'Username'}).fill('');await dialog.getByRole('button',{name:'Удалить фото'}).click();await dialog.getByRole('button',{name:'Сохранить',exact:true}).click();await expect(dialog).toHaveCount(0);await expect(page.getByText('@Singer_42',{exact:true})).toHaveCount(0);await expect(page.locator('.profile-card h2')).toHaveText('Test Telegram');await expect(page.locator('.profile-card .ds-profile-username')).toHaveCount(0);
});

test('avatar crop supports dragging, pinch and cancellation without uploading until profile save',async({page})=>{
 await mockApi(page,'accepted');await page.setViewportSize({width:390,height:844});await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 let posts=0;page.on('request',req=>{if(req.method()==='POST'&&req.url().endsWith('/v1/profile/identity'))posts++});
 await page.getByRole('button',{name:'Редактировать профиль',exact:true}).click();
 const edit=page.getByRole('dialog',{name:'Редактировать профиль'});await edit.getByRole('textbox',{name:'Username'}).fill('Crop_test');
 const photo=await page.evaluate(()=>{const c=document.createElement('canvas');c.width=800;c.height=400;const x=c.getContext('2d')!;x.fillStyle='#c33';x.fillRect(0,0,400,400);x.fillStyle='#36c';x.fillRect(400,0,400,400);return c.toDataURL('image/png').split(',')[1]});
 const file={name:'crop.png',mimeType:'image/png',buffer:Buffer.from(photo,'base64')};
 await edit.getByLabel('Выбрать фото',{exact:true}).setInputFiles(file);
 const crop=page.getByRole('dialog',{name:'Кадрирование фото'}),stage=crop.getByRole('group',{name:'Область кадрирования фото'});
 await expect(stage).toBeVisible();await expect(stage).toHaveAttribute('data-zoom','1.000');
 const b=(await stage.boundingBox())!;await page.mouse.move(b.x+b.width/2,b.y+b.height/2);await page.mouse.down();await page.mouse.move(b.x+b.width*.7,b.y+b.height/2,{steps:5});await page.mouse.up();await expect.poll(async()=>Number(await stage.getAttribute('data-crop-x'))).toBeLessThan(.5);
 await stage.evaluate(el=>{const r=el.getBoundingClientRect();const fire=(type:string,id:number,x:number)=>el.dispatchEvent(new PointerEvent(type,{bubbles:true,cancelable:true,pointerType:'touch',pointerId:id,clientX:r.left+r.width*x,clientY:r.top+r.height*.5}));fire('pointerdown',31,.35);fire('pointerdown',32,.65);fire('pointermove',32,.85);fire('pointerup',32,.85);fire('pointerup',31,.35)});
 await expect.poll(async()=>Number(await stage.getAttribute('data-zoom'))).toBeGreaterThan(1.4);
 await crop.getByRole('button',{name:'Отмена',exact:true}).click();await expect(edit.getByRole('textbox',{name:'Username'})).toHaveValue('Crop_test');await expect(edit.locator('.ds-identity-photo img')).toHaveCount(0);expect(posts).toBe(0);
 await edit.getByLabel('Выбрать фото',{exact:true}).setInputFiles(file);await expect(stage).toHaveAttribute('data-zoom','1.000');await crop.getByRole('button',{name:'Увеличить фото'}).click();await expect(stage).toHaveAttribute('data-zoom','1.250');await crop.getByRole('button',{name:'Использовать фото'}).click();await expect(edit.locator('.ds-identity-photo img')).toHaveAttribute('src',/^data:image\/jpeg;base64,/);expect(posts).toBe(0);
 await edit.getByRole('button',{name:'Сохранить',exact:true}).click();await expect(page.getByText('@Crop_test',{exact:true})).toBeVisible();expect(posts).toBe(1);
});

test('Safari-style JPEG metadata is stripped before saving the avatar',async({page})=>{
 await mockApi(page,'accepted');
 await page.addInitScript(()=>{
  const original=HTMLCanvasElement.prototype.toDataURL;
  HTMLCanvasElement.prototype.toDataURL=function(type?:string,quality?:any){
   const result=original.call(this,type,quality);if(type!=='image/jpeg')return result;
   const prefix='data:image/jpeg;base64,',raw=atob(result.slice(prefix.length));
   return prefix+btoa(raw.slice(0,2)+String.fromCharCode(255,225,0,8,69,120,105,102,0,0,255,237,0,5,1,2,3)+raw.slice(2));
  };
 });
 await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
 await page.getByRole('button',{name:'Редактировать профиль',exact:true}).click();
 const edit=page.getByRole('dialog',{name:'Редактировать профиль'});
 await edit.getByRole('textbox',{name:'Username'}).fill('Exif_test');
 await edit.getByLabel('Выбрать фото',{exact:true}).setInputFiles({name:'avatar.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFElEQVR4nGOcppHCgA0wYRUdtBIA54YBMulAnr4AAAAASUVORK5CYII=','base64')});
 await page.getByRole('button',{name:'Использовать фото'}).click();
 const request=page.waitForRequest(req=>req.method()==='POST'&&req.url().endsWith('/v1/profile/identity'));
 await edit.getByRole('button',{name:'Сохранить',exact:true}).click();
 const sent=(await request).postDataJSON().avatar as string;
 const raw=Buffer.from(sent.slice(23),'base64');let offset=2;
 while(offset+3<raw.length){expect(raw[offset++]).toBe(255);while(raw[offset]===255)offset++;const marker=raw[offset++];if(marker===218)break;expect([225,237,254]).not.toContain(marker);offset+=raw.readUInt16BE(offset)}
 await expect(page.getByText('@Exif_test',{exact:true})).toBeVisible();
});

test('two isolated browser contexts share identity and do not overwrite untouched profile fields',async({browser})=>{
 const shared=createMockProfileState(),a=await browser.newContext(),b=await browser.newContext();
 try{
  const first=await a.newPage(),second=await b.newPage();
  await mockApi(first,'accepted',false,undefined,undefined,shared);
  await mockApi(second,'accepted',false,undefined,undefined,shared);
  const open=async(page:typeof first)=>{
   await page.getByRole('button',{name:'Редактировать профиль',exact:true}).click();
   const dialog=page.getByRole('dialog',{name:'Редактировать профиль'});
   await expect(dialog.getByRole('textbox',{name:'Username'})).toBeVisible();return dialog;
  };
  await first.goto('/#/profile');await expect(first.getByText('Telegram · вход подтверждён')).toHaveClass('ds-visually-hidden');
  let dialog=await open(first);await dialog.getByLabel('Имя',{exact:true}).fill('Shared singer');await dialog.getByRole('textbox',{name:'Username'}).fill('Shared_singer');
  await dialog.getByLabel('Выбрать фото',{exact:true}).setInputFiles({name:'avatar.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFElEQVR4nGOcppHCgA0wYRUdtBIA54YBMulAnr4AAAAASUVORK5CYII=','base64')});
  await first.getByRole('button',{name:'Использовать фото'}).click();await dialog.getByRole('button',{name:'Сохранить',exact:true}).click();
  await expect(first.getByText('@Shared_singer',{exact:true})).toBeVisible();await expect.poll(()=>shared.values['anyminus:name']).toBe(JSON.stringify('Shared singer'));
  const savedAvatar=shared.identity.avatar;expect(savedAvatar).toMatch(/^data:image\/jpeg;base64,/);
  await second.goto('/#/profile');await expect(second.getByText('@Shared_singer',{exact:true})).toBeVisible();await expect(second.locator('.ds-profile-summary .profile-avatar-photo')).toHaveAttribute('src',savedAvatar!);
  const stale=await open(second);await expect(stale.getByLabel('Имя',{exact:true})).toHaveValue('Shared singer');
  dialog=await open(first);await dialog.getByLabel('Имя',{exact:true}).fill('Updated singer');await dialog.getByRole('button',{name:'Сохранить',exact:true}).click();
  await expect.poll(()=>shared.values['anyminus:name']).toBe(JSON.stringify('Updated singer'));
  const refresh=second.waitForResponse(r=>r.url().endsWith('/v1/profile/account')&&r.request().method()==='GET'&&r.ok());await second.evaluate(()=>window.dispatchEvent(new Event('focus')));const refreshed=await (await refresh).json();expect(refreshed.values['anyminus:name']).toBe(JSON.stringify('Updated singer'));await expect(second.locator('.profile-card h2')).toHaveText('Updated singer');
  await stale.getByRole('textbox',{name:'Username'}).fill('Shared_updated');await stale.getByRole('button',{name:'Сохранить',exact:true}).click();
  await expect(second.getByText('@Shared_updated',{exact:true})).toBeVisible();expect(shared.identity.avatar).toBe(savedAvatar);expect(shared.values['anyminus:name']).toBe(JSON.stringify('Updated singer'));
  await first.evaluate(()=>window.dispatchEvent(new Event('focus')));await expect(first.getByText('@Shared_updated',{exact:true})).toBeVisible();
  await second.getByRole('button',{name:'Выйти из аккаунта',exact:true}).click();await second.getByRole('dialog',{name:'Выйти из аккаунта'}).getByRole('button',{name:'Выйти',exact:true}).click();
  await expect(second.getByText('@Shared_updated',{exact:true})).toHaveCount(0);await expect(second.locator('.ds-profile-summary .profile-avatar-photo')).toHaveCount(0);
  await second.getByRole('button',{name:'Повторить',exact:true}).click();await expect(second.getByText('@Shared_updated',{exact:true})).toBeVisible();await expect(second.locator('.profile-card h2')).toHaveText('Updated singer');await expect(second.locator('.profile-card .ds-profile-username')).toHaveText('@Shared_updated');await expect(second.getByText('Профиль сохранён в облаке',{exact:true})).toHaveClass('ds-visually-hidden');await expect(second.locator('.ds-profile-summary .profile-avatar-photo')).toHaveAttribute('src',savedAvatar!);const restored=await open(second);await expect(restored.getByLabel('Имя',{exact:true})).toHaveValue('Updated singer');
 }finally{await Promise.all([a.close(),b.close()])}
});

test('profile privacy notice explains invitation retention and supports dismissal',async({page})=>{
 await mockApi(page,'accepted');await page.goto('/#/profile');const entry=page.getByRole('button',{name:'Конфиденциальность и приглашения',exact:true});await expect(entry).toBeVisible();await entry.click();const dialog=page.getByRole('dialog',{name:'Конфиденциальность и приглашения'});await expect(dialog).toBeVisible();await expect(dialog.getByText(/до 60 дней/)).toBeVisible();await expect(dialog.getByRole('button',{name:'Написать в поддержку'})).toBeVisible();await dialog.getByRole('button',{name:'Закрыть',exact:true}).click();await expect(dialog).toHaveCount(0);await expect(entry).toBeFocused();
});
