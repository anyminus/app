// Coarse discovery preference only. No raw timezone, locale, IP or account data is transmitted.
export function contentAudienceHint(scope=globalThis){
 const zones=new Set('Europe/Moscow Europe/Kaliningrad Europe/Kirov Europe/Astrakhan Europe/Volgograd Europe/Saratov Europe/Samara Europe/Ulyanovsk Europe/Minsk Europe/Chisinau Europe/Kyiv Europe/Kiev Europe/Uzhgorod Europe/Zaporozhye Europe/Simferopol Asia/Yekaterinburg Asia/Omsk Asia/Novosibirsk Asia/Barnaul Asia/Tomsk Asia/Novokuznetsk Asia/Krasnoyarsk Asia/Irkutsk Asia/Chita Asia/Yakutsk Asia/Khandyga Asia/Vladivostok Asia/Ust-Nera Asia/Magadan Asia/Sakhalin Asia/Srednekolymsk Asia/Kamchatka Asia/Anadyr Asia/Almaty Asia/Qostanay Asia/Aqtau Asia/Aqtobe Asia/Atyrau Asia/Oral Asia/Qyzylorda Asia/Bishkek Asia/Tashkent Asia/Samarkand Asia/Dushanbe Asia/Ashgabat Asia/Ashkhabad Asia/Yerevan Asia/Baku Asia/Tbilisi'.split(' '));
 let zone;
 try{zone=scope.Intl?.DateTimeFormat().resolvedOptions().timeZone}catch{}
 const nav=scope.navigator;
 const langs=[nav?.language,...(nav?.languages??[]),scope.Telegram?.WebApp?.initDataUnsafe?.user?.language_code];
 return zones.has(zone)||langs.some(lang=>typeof lang==='string'&&(/^(ru|be|kk|uk|ky|uz|tg|tk|hy|az|ka)(?:-|$)/i.test(lang)||/-(RU|BY|KZ|AM|AZ|KG|MD|TJ|TM|UZ|UA|GE)(?:-|$)/i.test(lang)))?'cis':undefined;
}
