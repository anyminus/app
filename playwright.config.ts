import {defineConfig,devices} from '@playwright/test';
export default defineConfig({
 testDir:'tests/e2e',
 retries:process.env.CI?1:0,
 use:{...devices['iPhone 13'],browserName:'chromium',locale:'ru-RU',baseURL:'http://127.0.0.1:4173',trace:process.env.CI?'on-first-retry':'off'},
 webServer:{command:'npm run preview -- --host 127.0.0.1',url:'http://127.0.0.1:4173',reuseExistingServer:!process.env.CI},
 reporter:process.env.CI?[['list'],['github']]: 'list'
});
