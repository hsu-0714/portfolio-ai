/**
 * 個人介紹網站與 AI 客服前端邏輯
 * --------------------------------
 * 使用 text/plain 發送 POST 請求至 Google Apps Script (GAS)，
 * 以避免瀏覽器觸發 GAS 不支援的 CORS OPTIONS 預檢請求。
 * 多輪對話中會完整保留 OpenRouter 回傳的 `reasoning_details`。
 */

(() => {
  const cfg = window.PORTFOLIO_CONFIG || {};
  const STORAGE_KEYS = {
    THEME: "portfolio_theme",
    GAS_URL: "portfolio_gas_url_override"
  };

  // DOM 參照
  const htmlEl = document.documentElement;
  const themeToggleBtn = document.getElementById("theme-toggle");
  const mobileMenuBtn = document.getElementById("mobile-menu-btn");
  const mobileNav = document.getElementById("mobile-nav");

  const chatLauncher = document.getElementById("chat-launcher");
  const chatDrawer = document.getElementById("chat-drawer");
  const chatCloseBtn = document.getElementById("chat-close-btn");
  const chatClearBtn = document.getElementById("chat-clear-btn");
  const chatSettingsBtn = document.getElementById("chat-settings-btn");
  const gasSettingsPanel = document.getElementById("gas-settings-panel");
  const gasUrlInput = document.getElementById("gas-url-input");
  const gasSaveBtn = document.getElementById("gas-save-btn");
  const gasStatusText = document.getElementById("gas-status-text");

  const chatMessagesEl = document.getElementById("chat-messages");
  const quickQuestionsEl = document.getElementById("quick-questions");
  const chatForm = document.getElementById("chat-form");
  const chatInput = document.getElementById("chat-input");
  const chatSendBtn = document.getElementById("chat-send-btn");

  const assistantNameEl = document.getElementById("assistant-name");
  const assistantSubtitleEl = document.getElementById("assistant-subtitle");

  if (cfg.ASSISTANT_NAME && assistantNameEl) {
    assistantNameEl.textContent = cfg.ASSISTANT_NAME;
  }
  if (cfg.ASSISTANT_SUBTITLE && assistantSubtitleEl) {
    assistantSubtitleEl.textContent = cfg.ASSISTANT_SUBTITLE;
  }

  // 對話紀錄狀態（完整保留 OpenRouter 多輪格式與 reasoning_details）
  let conversationHistory = [];
  let isSending = false;

  // -------------------------------------------------------
  // 深淺色主題切換
  // -------------------------------------------------------
  const savedTheme = localStorage.getItem(STORAGE_KEYS.THEME);
  if (savedTheme === "dark" || savedTheme === "light") {
    htmlEl.setAttribute("data-theme", savedTheme);
  } else if (window.matchMedia && window.matchMedia("(prefers-color-scheme: dark)").matches) {
    htmlEl.setAttribute("data-theme", "dark");
  }

  themeToggleBtn?.addEventListener("click", () => {
    const nextTheme = htmlEl.getAttribute("data-theme") === "dark" ? "light" : "dark";
    htmlEl.setAttribute("data-theme", nextTheme);
    localStorage.setItem(STORAGE_KEYS.THEME, nextTheme);
  });

  // -------------------------------------------------------
  // 手機版選單
  // -------------------------------------------------------
  mobileMenuBtn?.addEventListener("click", () => {
    const isHidden = mobileNav.hasAttribute("hidden");
    if (isHidden) {
      mobileNav.removeAttribute("hidden");
      mobileMenuBtn.setAttribute("aria-expanded", "true");
    } else {
      mobileNav.setAttribute("hidden", "");
      mobileMenuBtn.setAttribute("aria-expanded", "false");
    }
  });

  mobileNav?.querySelectorAll("a").forEach((link) => {
    link.addEventListener("click", () => {
      mobileNav.setAttribute("hidden", "");
      mobileMenuBtn?.setAttribute("aria-expanded", "false");
    });
  });

  // -------------------------------------------------------
  // GAS 後端網址讀取與設定
  // -------------------------------------------------------
  function getGasEndpoint() {
    const override = (localStorage.getItem(STORAGE_KEYS.GAS_URL) || "").trim();
    if (override) return override;
    return (cfg.GAS_WEB_APP_URL || "").trim();
  }

  function refreshGasPanelState() {
    const override = (localStorage.getItem(STORAGE_KEYS.GAS_URL) || "").trim();
    const configured = (cfg.GAS_WEB_APP_URL || "").trim();
    gasUrlInput.value = override || configured;

    if (override) {
      gasStatusText.textContent = "目前使用瀏覽器暫存的自訂 Apps Script 網址。";
    } else if (configured) {
      gasStatusText.textContent = "目前使用 config.js 中設定的 Apps Script 網址。";
    } else {
      gasStatusText.textContent = "尚未設定 Apps Script 網址。";
    }
  }

  chatSettingsBtn?.addEventListener("click", () => {
    const isHidden = gasSettingsPanel.hasAttribute("hidden");
    if (isHidden) {
      refreshGasPanelState();
      gasSettingsPanel.removeAttribute("hidden");
    } else {
      gasSettingsPanel.setAttribute("hidden", "");
    }
  });

  gasSaveBtn?.addEventListener("click", () => {
    const val = gasUrlInput.value.trim();
    if (!val) {
      localStorage.removeItem(STORAGE_KEYS.GAS_URL);
      refreshGasPanelState();
      return;
    }
    if (!/^https:\/\/script\.google\.com\//i.test(val)) {
      gasStatusText.textContent = "請輸入正確的 https://script.google.com/... 網址。";
      return;
    }
    localStorage.setItem(STORAGE_KEYS.GAS_URL, val);
    refreshGasPanelState();
    gasSettingsPanel.setAttribute("hidden", "");
    appendMessage(
      "assistant",
      "已儲存 Apps Script 網址！現在您可以開始詢問任何關於 Alex 的問題。"
    );
  });

  // -------------------------------------------------------
  // 對話抽屜開關與重設
  // -------------------------------------------------------
  function openChat() {
    chatDrawer.removeAttribute("hidden");
    chatLauncher.setAttribute("aria-expanded", "true");
    chatInput.focus();
  }

  function closeChat() {
    chatDrawer.setAttribute("hidden", "");
    chatLauncher.setAttribute("aria-expanded", "false");
  }

  chatLauncher?.addEventListener("click", () => {
    if (chatDrawer.hasAttribute("hidden")) {
      openChat();
    } else {
      closeChat();
    }
  });

  chatCloseBtn?.addEventListener("click", closeChat);

  document.querySelectorAll(".open-chat-trigger").forEach((btn) => {
    btn.addEventListener("click", openChat);
  });

  // 預設問題觸發（Hero 與專案卡片）
  document.querySelectorAll("[data-prompt]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const promptText = btn.getAttribute("data-prompt");
      if (!promptText) return;
      openChat();
      sendUserMessage(promptText);
    });
  });

  function renderQuickQuestions() {
    quickQuestionsEl.innerHTML = "";
    const questions = cfg.QUICK_QUESTIONS || [];
    if (conversationHistory.length > 0 || questions.length === 0) return;

    questions.forEach((q) => {
      const chip = document.createElement("button");
      chip.type = "button";
      chip.className = "quick-chip";
      chip.textContent = q;
      chip.addEventListener("click", () => sendUserMessage(q));
      quickQuestionsEl.appendChild(chip);
    });
  }

  function resetChat() {
    conversationHistory = [];
    chatMessagesEl.innerHTML = "";
    appendMessage(
      "assistant",
      cfg.WELCOME_MESSAGE ||
        "您好！歡迎詢問任何關於 Alex 的經歷、專案作品或專業技能的問題。"
    );
    renderQuickQuestions();
  }

  chatClearBtn?.addEventListener("click", resetChat);

  // -------------------------------------------------------
  // 訊息氣泡渲染
  // -------------------------------------------------------
  function appendMessage(role, text) {
    const bubble = document.createElement("div");
    bubble.className = `msg msg-${role}`;
    bubble.textContent = text;
    chatMessagesEl.appendChild(bubble);
    chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
    return bubble;
  }

  function appendTypingIndicator() {
    const bubble = document.createElement("div");
    bubble.className = "msg msg-assistant";
    bubble.innerHTML = `<div class="typing-dots" aria-label="思考中"><span></span><span></span><span></span></div>`;
    chatMessagesEl.appendChild(bubble);
    chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
    return bubble;
  }

  // -------------------------------------------------------
  // 傳送訊息至 Google Apps Script -> OpenRouter (Claude Haiku 5.5)
  // -------------------------------------------------------
  async function sendUserMessage(rawText) {
    const text = (rawText || "").trim();
    if (!text || isSending) return;

    const gasUrl = getGasEndpoint();
    if (!gasUrl) {
      appendMessage("user", text);
      appendMessage(
        "error",
        "尚未連接後端：請先將 gas-backend/Code.gs 部署為 Google Apps Script 網頁應用程式，並把 /exec 網址貼到 config.js（或點擊上方齒輪圖示測試）。"
      );
      gasSettingsPanel.removeAttribute("hidden");
      refreshGasPanelState();
      return;
    }

    isSending = true;
    chatSendBtn.disabled = true;
    chatInput.value = "";
    autoResizeTextarea();

    appendMessage("user", text);
    conversationHistory.push({ role: "user", content: text });
    renderQuickQuestions();

    const typingBubble = appendTypingIndicator();

    try {
      // 注意：必須使用 text/plain，避免瀏覽器對 Google Apps Script 發送不支援的 CORS OPTIONS 預檢
      const response = await fetch(gasUrl, {
        method: "POST",
        headers: {
          "Content-Type": "text/plain;charset=utf-8"
        },
        body: JSON.stringify({
          messages: conversationHistory
        })
      });

      if (!response.ok) {
        throw new Error(`Apps Script 回傳 HTTP ${response.status}`);
      }

      const data = await response.json();
      typingBubble.remove();

      if (!data.ok) {
        throw new Error(data.error || "Apps Script 後端發生未知錯誤。");
      }

      const assistantReply = (data.reply || "").trim() || "（空白回覆）";
      appendMessage("assistant", assistantReply);

      // 原封不動保留 reasoning_details 以延續 OpenRouter 多輪推理上下文
      const assistantMessage = {
        role: "assistant",
        content: assistantReply
      };
      if (data.reasoning_details !== undefined && data.reasoning_details !== null) {
        assistantMessage.reasoning_details = data.reasoning_details;
      }
      conversationHistory.push(assistantMessage);
    } catch (err) {
      typingBubble.remove();
      // 若失敗則退回剛才的使用者訊息，方便重試
      conversationHistory.pop();
      appendMessage(
        "error",
        `無法連線至 AI 客服：${err.message}。請確認 Apps Script 網頁應用程式已部署且存取權限設為「所有人（Anyone）」。`
      );
    } finally {
      isSending = false;
      chatSendBtn.disabled = false;
      chatInput.focus();
    }
  }

  function autoResizeTextarea() {
    chatInput.style.height = "auto";
    chatInput.style.height = `${Math.min(chatInput.scrollHeight, 110)}px`;
  }

  chatInput?.addEventListener("input", autoResizeTextarea);

  chatInput?.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      sendUserMessage(chatInput.value);
    }
  });

  chatForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    sendUserMessage(chatInput.value);
  });

  // 初始化對話視窗
  resetChat();
})();
