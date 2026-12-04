import {readFile,mkdir,writeFile,copyFile} from 'node:fs/promises';
import sharp from 'sharp';
const dir=new URL('../public/promo/',import.meta.url);await mkdir(dir,{recursive:true});
const brand=await readFile(new URL('../src/brand/app-icon-v1.3.svg',import.meta.url));await writeFile(new URL('brand.svg',dir),brand);
// Draft artwork uses the exact approved logo master. No fabricated screenshot; final artwork needs owner review.
for(const [file,w,h,size,left,top] of [['banner-v1.jpg',1200,628,300,840,164],['story-v1.jpg',1080,1920,440,320,350]]){
 const vertical=h>w,mark=await sharp(brand).resize(size,size).png().toBuffer();
 const text=vertical?'<text x="540" y="930" text-anchor="middle" font-size="52">AnyMinus Karaoke</text><text x="540" y="1060" text-anchor="middle" font-size="86">Твой голос.</text><text x="540" y="1170" text-anchor="middle" font-size="86">Твоя сцена.</text><text x="540" y="1320" text-anchor="middle" font-size="40">Пой прямо в Telegram</text>':'<text x="64" y="115" font-size="34">AnyMinus Karaoke</text><text x="64" y="260" font-size="78">Твой голос.</text><text x="64" y="352" font-size="78">Твоя сцена.</text><text x="64" y="470" font-size="35">Пой прямо в Telegram</text>';
 const svg=Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" width="'+w+'" height="'+h+'"><defs><linearGradient id="g" x2="1" y2="1"><stop stop-color="#101019"/><stop offset="1" stop-color="#44216a"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><g fill="#f7f4ff" font-family="DejaVu Sans,sans-serif" font-weight="700">'+text+'</g></svg>');
 await sharp(svg).composite([{input:mark,left,top}]).jpeg({quality:90}).toFile(new URL(file,dir).pathname);
}
