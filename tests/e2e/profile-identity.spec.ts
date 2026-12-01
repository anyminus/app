import {test,expect} from '@playwright/test';import {mockApi} from './fixture';
test('profile identity persists and rejects a taken username',async({page})=>{
 await mockApi(page,'accepted');await page.goto('/#/profile');await expect(page.getByText('Telegram · вход подтверждён')).toBeVisible();
 const edit=page.getByRole('button',{name:'Редактировать профиль',exact:true});await edit.click();
 let dialog=page.getByRole('dialog',{name:'Редактировать профиль'});
 await expect(dialog.getByRole('textbox',{name:'Username'})).toBeVisible();
 await dialog.getByRole('textbox',{name:'Username'}).fill('taken_user');await dialog.getByRole('button',{name:'Сохранить',exact:true}).click();
 await expect(dialog.getByRole('alert')).toHaveText('Этот username уже занят');
 await dialog.getByRole('textbox',{name:'Username'}).fill('Singer_42');
 await dialog.getByLabel('Выбрать фото',{exact:true}).setInputFiles({name:'avatar.png',mimeType:'image/png',buffer:Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAgAAAAICAIAAABLbSncAAAAFElEQVR4nGOcppHCgA0wYRUdtBIA54YBMulAnr4AAAAASUVORK5CYII=','base64')});
 await expect(dialog.locator('.ds-identity-photo img')).toBeVisible();
 await dialog.getByRole('button',{name:'Сохранить',exact:true}).click();
 await expect(dialog).toHaveCount(0);await expect(page.getByText('@Singer_42',{exact:true})).toBeVisible();
 await page.reload();await expect(page.getByText('@Singer_42',{exact:true})).toBeVisible();await expect(page.locator('.ds-profile-summary .profile-avatar-photo')).toHaveAttribute('src',/^data:image\/jpeg;base64,/);
 await edit.click();dialog=page.getByRole('dialog',{name:'Редактировать профиль'});await dialog.getByRole('textbox',{name:'Username'}).fill('');await dialog.getByRole('button',{name:'Удалить фото'}).click();await dialog.getByRole('button',{name:'Сохранить',exact:true}).click();await expect(dialog).toHaveCount(0);await expect(page.getByText('@Singer_42',{exact:true})).toHaveCount(0);
});
