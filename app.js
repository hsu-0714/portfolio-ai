/**
 * Portfolio & AI Customer Service Frontend Logic
 * ----------------------------------------------
 * Communicates with Google Apps Script (GAS) Web App via text/plain POST
 * so browsers do not send an unsupported CORS OPTIONS preflight to GAS.
 * Preserves OpenRouter `reasoning_details` across multi-turn conversations.
 */

(() => {
  const cfg = window.PORTFOLIO_CONFIG || {};
  const STORAGE_KEYS = {
    THEME: "portfolio_theme",
    GAS_URL: "portfolio_gas_url_override"
  };

  // DOM References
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

  // Conversation state (mirrors OpenRouter multi-turn format with reasoning_details)
  let conversationHistory = [];
  let isSending = false;

  // -------------------------------------------------------
  // Theme Handling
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
  // Mobile Navigation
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
  // GAS Endpoint Resolution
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
      gasStatusText.textContent = "Using custom Apps Script URL saved in this browser.";
    } else if (configured) {
      gasStatusText.textContent = "Using Apps Script URL from config.js.";
    } else {
      gasStatusText.textContent = "No Apps Script URL configured yet.";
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
      gasStatusText.textContent = "Please enter a valid https://script.google.com/... URL.";
      return;
    }
    localStorage.setItem(STORAGE_KEYS.GAS_URL, val);
    refreshGasPanelState();
    gasSettingsPanel.setAttribute("hidden", "");
    appendMessage(
      "assistant",
      "Apps Script URL saved! You can now ask me anything about Alex."
    );
  });

  // -------------------------------------------------------
  // Chat Drawer Open / Close / Reset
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

  // Pre-filled prompt triggers (Hero & Project cards)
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
        "Hi! Ask me anything about Alex's experience, projects, or skills."
    );
    renderQuickQuestions();
  }

  chatClearBtn?.addEventListener("click", resetChat);

  // -------------------------------------------------------
  // Message Rendering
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
    bubble.innerHTML = `<div class="typing-dots" aria-label="Thinking"><span></span><span></span><span></span></div>`;
    chatMessagesEl.appendChild(bubble);
    chatMessagesEl.scrollTop = chatMessagesEl.scrollHeight;
    return bubble;
  }

  // -------------------------------------------------------
  // Send Message to Google Apps Script -> OpenRouter (Haiku)
  // -------------------------------------------------------
  async function sendUserMessage(rawText) {
    const text = (rawText || "").trim();
    if (!text || isSending) return;

    const gasUrl = getGasEndpoint();
    if (!gasUrl) {
      appendMessage("user", text);
      appendMessage(
        "error",
        "Backend not connected yet: please deploy gas-backend/Code.gs as a Google Apps Script Web App and paste its /exec URL in config.js (or click the gear icon above)."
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
      // IMPORTANT: Use text/plain to avoid CORS OPTIONS preflight against Google Apps Script.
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
        throw new Error(`Apps Script returned HTTP ${response.status}`);
      }

      const data = await response.json();
      typingBubble.remove();

      if (!data.ok) {
        throw new Error(data.error || "Unknown error from Apps Script backend.");
      }

      const assistantReply = (data.reply || "").trim() || "(Empty response)";
      appendMessage("assistant", assistantReply);

      // Preserve reasoning_details unmodified for multi-turn OpenRouter reasoning continuity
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
      // Roll back the failed user turn so retry stays clean
      conversationHistory.pop();
      appendMessage(
        "error",
        `Could not reach AI assistant: ${err.message}. Verify your Apps Script Web App is deployed with access set to "Anyone".`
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

  // Initialize chat view
  resetChat();
})();
