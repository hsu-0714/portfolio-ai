/**
 * GitHub Pages 前端設定檔
 * ------------------------
 * 1. 先將 gas-backend/Code.gs 部署為 Google Apps Script 網頁應用程式（Web App）。
 * 2. 將部署後產生的網址（結尾為 /exec）貼到下方的 GAS_WEB_APP_URL。
 * 3. 推送更新到 GitHub，GitHub Pages 就會自動套用。
 *
 * 注意：請勿將 OPENROUTER_API_KEY 寫在這個檔案中！
 * API Key 請務必只放在 Google Apps Script 後端（Code.gs）裡。
 */

window.PORTFOLIO_CONFIG = {
  // 請替換為您部署的 Google Apps Script 網頁應用程式網址，例如：
  // "https://script.google.com/macros/s/AKfycbxxxxxxxxxxxxxxxxxxxx/exec"
  GAS_WEB_APP_URL: "",

  // AI 客服顯示設定
  ASSISTANT_NAME: "Alex 的 AI 客服",
  ASSISTANT_SUBTITLE: "由 Claude Haiku 5.5 驅動",
  WELCOME_MESSAGE:
    "您好！我是 Alex Hsu 的專屬 AI 客服助手。歡迎詢問任何關於 Alex 的背景經歷、商業智慧（BI）與網頁作品、技術能力或聯絡方式！",

  // 對話視窗中的快速提問按鈕
  QUICK_QUESTIONS: [
    "Alex 是誰？主要做什麼工作？",
    "請介紹 Alex 的精選專案作品",
    "Alex 擅長哪些技術與 BI 工具？",
    "如何聯絡或與 Alex 合作？"
  ]
};
