export interface ChangelogEntry {
  version: string;
  date: string;
  title: string;
  summary: string;
  features: string[];
  improvements: string[];
  fixes: string[];
}

export const CHANGELOG_ENTRIES: ChangelogEntry[] = [
  {
    version: 'v2.0.0',
    date: '2026-12-26',
    title: '全面架構升級：4 分頁聚焦、三段式 SRS、聽力連播與 HP 單字戰爭',
    summary:
      '重構整體導覽與測驗流程，加入三段式間隔重複（SRS）、克漏字／搭配詞實戰模式、通勤連播、每日打卡熱圖、AI 一鍵建卡與生命值上限 HP 制對戰！',
    features: [
      '導覽列精簡為 4 大核心分頁（總覽、筆記庫、錯題本、對戰大廳），「7000單（Level 1–6）」併入筆記庫分段切換。',
      '翻卡升級三段式間隔重複（SRS）：忘記 / 模糊 / 秒答，自動計算下次複習時間並在總覽顯示「今日待複習數」。',
      '新增「例句克漏字模式」（優先從考點筆記擷取易混淆字當干擾選項）與「搭配詞填空模式」（支援 4 選 1 / 打字快刷）。',
      '新增「通勤／閉眼聽力連播模式」：英文單字 → 可調停頓 → 中文釋義 → 英文例句自動循環朗讀。',
      '新增「設定」中的「翻卡左右滑動手勢開關」與「撤銷上一步 (Undo)」防手滑保護。',
      '筆記庫新增「AI 一鍵建卡」與預覽編輯功能（支援本機設定 Gemini API Key，無金鑰亦可批次貼上匯入）。',
      '總覽頁升級：新增 GitHub 風格「每日學習打卡熱圖」、7000單 Level 1–6 掌握度進度條與快速測驗啟動台。',
      '對戰大廳全面改版為預設「生命值上限（100 HP 制）單字戰爭」，新增單人 AI／魔王戰、好友房號與分享連結即時 HP 同步 PK。',
      '新增更新日誌系統，發布新版本時自動彈出展示更新亮點，隨時可於頂部欄與設定重開。',
    ],
    improvements: [
      '例句自動高亮目標單字（含詞形變化），例句中文翻譯預設隱藏並支援點擊展開。',
      '全站加入「順序 / 隨機洗牌」切換開關並自動記憶偏好設定。',
      '本輪測驗／翻卡結算強化「立即重刷本輪錯題（N 題）」即時回馬槍流程，直到全數過關。',
      '所有學習、測驗、聽力連播與對戰模式統一採用全螢幕沉浸式專注介面（100dvh + safe-area），退出後自動恢復導覽列。',
    ],
    fixes: [
      '完整相容舊版 localStorage 與 Cloud Firestore 學習資料，自動補齊 SRS 與新設定預設值，絕不清空既有筆記與錯題。',
      '優化 iOS / Android 手機版 3D 翻卡內部捲動與安全區域留白，杜絕破版與按鈕重疊。',
    ],
  },
  {
    version: 'v1.5.0',
    date: '2026-12-25',
    title: '翻卡全螢幕沉浸式改版',
    summary: '重構手機版翻卡體驗，解決螢幕空間不足與長筆記破版問題。',
    features: [
      '翻卡進入全螢幕三段式彈性佈局（100dvh），自動隱藏全域頂部與底部導覽列。',
      '卡片內容過長時支援內部順暢捲動，不覆蓋底部拇指操作鈕。',
    ],
    improvements: [
      '手機版自動隱藏鍵盤快捷鍵提示文字，桌面版完整保留快捷鍵。',
    ],
    fixes: [
      '修復手機瀏覽器網址列伸縮導致的版面跳動問題。',
    ],
  },
  {
    version: 'v1.4.0',
    date: '2026-12-24',
    title: '大考中心 111 詞彙表與多人連線競技場',
    summary: '匯入官方高中英文參考詞彙表，並推出 2.5D 角色模型與排位賽系統。',
    features: [
      '匯入大考中心高中參考詞彙表 Level 4、Level 5、Level 6 共 3,006 字。',
      '新增 1v1 連線對戰、2–8 人無限大亂鬥與 7 段位全站排行榜。',
    ],
    improvements: [
      '全站升級為 Nordic Ocean Frost 冷色調主題，支援深淺色模式切換。',
    ],
    fixes: [
      '優化 Google 登入彈窗於 LINE / IG 內建瀏覽器的提示與跳轉備援流程。',
    ],
  },
];

export const LATEST_APP_VERSION = CHANGELOG_ENTRIES[0].version;
export const CHANGELOG_STORAGE_KEY = 'tw_hs_vocab_changelog_dismissed_version';
