import {defineConfig} from '@playwright/test'
export default defineConfig({
  testMatch:'booking.spec.ts',
  use:{baseURL:'http://127.0.0.1:3000',launchOptions:{executablePath:process.env.CHROMIUM}},
  webServer:{command:'node server.ts',env:{DB_PATH:':memory:'},url:'http://127.0.0.1:3000'}
})
