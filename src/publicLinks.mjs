// Public deployment configuration. Set VITE_TELEGRAM_BOT_USERNAME before build.
// Never put a bot token or any credential in a frontend variable.
export const TELEGRAM_BOT_USERNAME=import.meta.env?.VITE_TELEGRAM_BOT_USERNAME||'anyminusbot';
if(!/^[A-Za-z][A-Za-z0-9_]{4,31}$/.test(TELEGRAM_BOT_USERNAME))throw Error('Invalid public Telegram bot username');
export const TELEGRAM_BOT_URL='https://t.me/'+TELEGRAM_BOT_USERNAME;
