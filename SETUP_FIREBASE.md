# Firebase 3 分鐘快速設定指南（Google 登入 + Cloud Firestore）

本專案已內建「無痛降級機制」：即使尚未填入 Firebase 金鑰，系統也會自動切換為 **本機體驗模式（localStorage）**，不會報錯當機。  
若要啟用 **Google 帳號登入與跨裝置雲端同步**，請依以下步驟完成設定：

> 💡 **提示**：您的專案 `.env` 已預先填入 `english-word-2e1d4` 的設定值，因此只需完成「步驟二」與「步驟三」（開啟 Google 登入、建立 Firestore 與設定安全規則），本機即可立刻使用雲端同步！

---

## 步驟一：建立 Firebase 專案並取得 Web 金鑰（若尚未建立）
1. 前往 [Firebase Console](https://console.firebase.google.com/) 並點擊 **新增專案**（或開啟既有專案 `english-word-2e1d4`）。
2. 在專案首頁點擊 **Web (`</>`)** 圖示註冊網頁應用程式。
3. 複製 `firebaseConfig` 中的 6 組設定值，填入本機專案根目錄的 `.env`（可參考 `.env.example`）：

```env
VITE_FIREBASE_API_KEY=你的_apiKey
VITE_FIREBASE_AUTH_DOMAIN=你的_authDomain
VITE_FIREBASE_PROJECT_ID=你的_projectId
VITE_FIREBASE_STORAGE_BUCKET=你的_storageBucket
VITE_FIREBASE_MESSAGING_SENDER_ID=你的_messagingSenderId
VITE_FIREBASE_APP_ID=你的_appId
VITE_FIREBASE_MEASUREMENT_ID=你的_measurementId
```

---

## 步驟二：開啟 Google 帳號登入
1. 在左側選單點擊 **建構 → Authentication**，點 **開始使用**。
2. 切換到 **Sign-in method（登入方式）** 分頁，點選 **Google** → 開啟「啟用」開關 → 選擇專案支援電子郵件 → 點擊 **儲存**。
3. **部署至 Cloudflare 必做**：
   - 切換到 **Settings（設定）→ Authorized domains（已授權的網域）**。
   - 點擊 **新增網域**，加入你的 Cloudflare 網站網域（例如 `worker.你的帳號.workers.dev`、`your-app.pages.dev` 或自訂網域）；`localhost` 預設已在清單中。

---

## 步驟三：建立 Cloud Firestore 資料庫與安全規則
1. 在左側選單點擊 **建構 → Firestore Database**，點 **建立資料庫**。
2. 位置可選鄰近台灣的 `asia-east1 (Taiwan)`，模式選擇「以正式版模式啟動」即可。
3. 建立完成後，切換到 **規則（Rules）** 分頁，貼上以下安全規則並點擊 **發佈**（保護個人資料僅限本人讀寫，同時開放全站排位排行榜與好友多人連線對戰房間）：

```javascript
rules_version = '2';
service cloud.firestore {
  match /databases/{database}/documents {
    match /users/{userId}/{document=**} {
      allow read, write: if request.auth != null && request.auth.uid == userId;
    }
    match /leaderboard/{userId} {
      allow read: if true;
      allow write: if request.auth != null && request.auth.uid == userId;
    }
    match /battleRooms/{roomId} {
      allow read, write: if request.auth != null;
    }
  }
}
```

---

## 步驟四：部署至 Cloudflare（Workers Static Assets 或 Pages）
1. 將專案推送至 GitHub（注意：`.env` 已在 `.gitignore` 內，不會被上傳）。
2. 登入 [Cloudflare Dashboard](https://dash.cloudflare.com/) → **Workers & Pages → 建立 → 連接到 Git**。
3. 建置與部署設定：
   - **若部署為 Cloudflare Workers（預設）**：
     - 建置命令：`npm run build`
     - 部署命令：`npx wrangler deploy`
     - 專案根目錄已內建 `wrangler.jsonc`（含 `assets.not_found_handling = "single-page-application"`），**不需**也不應使用 `/* /index.html 200` 的 `_redirects` 檔（會觸發錯誤代碼 100324 無限迴圈）。
   - **若部署為 Cloudflare Pages（靜態站）**：
     - 建置命令：`npm run build`
     - 建置輸出目錄：`dist`
     - 無 `404.html` 時，Cloudflare Pages 會自動啟用 SPA 路由導回 `index.html`。
4. 在 **建置變數與機密（Variables and Secrets / Environment variables）** 中新增以下 7 組變數（**建置時**需能讀取）：
   - `VITE_FIREBASE_API_KEY`
   - `VITE_FIREBASE_AUTH_DOMAIN`
   - `VITE_FIREBASE_PROJECT_ID`
   - `VITE_FIREBASE_STORAGE_BUCKET`
   - `VITE_FIREBASE_MESSAGING_SENDER_ID`
   - `VITE_FIREBASE_APP_ID`
   - `VITE_FIREBASE_MEASUREMENT_ID`
5. 點擊 **儲存並部署**，完成後記得將產生的 `*.workers.dev` 或 `*.pages.dev` 網域加入 Firebase **Authentication → Settings → Authorized domains**！
