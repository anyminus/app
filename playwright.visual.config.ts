import {defineConfig} from '@playwright/test';
export default defineConfig({
 testDir:'tests/visual',outputDir:'test-results/visual',snapshotPathTemplate:'{testDir}/../../visual-baselines/{testFilePath}/{arg}{ext}',
 fullyParallel:true,workers:process.env.CI?2:2,timeout:90000,retries:0,updateSnapshots:'none',
 use:{browserName:'chromium',baseURL:'http://127.0.0.1:4173',viewport:{width:700,height:1000},deviceScaleFactor:1,locale:'ru-RU',reducedMotion:'reduce',timezoneId:'UTC'},
 expect:{timeout:10000,toHaveScreenshot:{animations:'disabled',caret:'hide',scale:'css',maxDiffPixelRatio:.001}},
 webServer:{command:'npm run preview -- --host 127.0.0.1',url:'http://127.0.0.1:4173',reuseExistingServer:!process.env.CI},
 reporter:[['list'],['html',{outputFolder:'playwright-report/visual',open:'never'}]]
});
