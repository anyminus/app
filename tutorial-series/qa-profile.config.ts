import {defineConfig,devices} from '@playwright/test';
export default defineConfig({testDir:'.',testMatch:'qa-profile.spec.ts',workers:1,retries:0,timeout:60000,use:{...devices['iPhone 13'],browserName:'chromium',locale:'ru-RU',baseURL:'http://127.0.0.1:4173',serviceWorkers:'block'},webServer:{command:'npm run preview -- --host 127.0.0.1',url:'http://127.0.0.1:4173',timeout:30000}});
