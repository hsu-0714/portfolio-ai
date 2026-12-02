/**
 * Frontend Configuration for GitHub Pages
 * ---------------------------------------
 * 1. Deploy gas-backend/Code.gs as a Google Apps Script Web App.
 * 2. Paste the deployed Web App URL (ending in /exec) into GAS_WEB_APP_URL below.
 * 3. Commit and push to your GitHub repository and enable GitHub Pages.
 *
 * NOTE: Never put your OPENROUTER_API_KEY in this file!
 * The API key belongs strictly inside Google Apps Script (Code.gs).
 */

window.PORTFOLIO_CONFIG = {
  // Replace with your deployed Google Apps Script Web App URL, e.g.:
  // "https://script.google.com/macros/s/AKfycbxxxxxxxxxxxxxxxxxxxx/exec"
  GAS_WEB_APP_URL: "",

  // AI Customer Service display settings
  ASSISTANT_NAME: "Alex's AI Assistant",
  ASSISTANT_SUBTITLE: "Powered by Claude Haiku 5.5",
  WELCOME_MESSAGE:
    "Hi! I'm Alex's AI assistant. Ask me anything about Alex's background, Business Intelligence & web projects, technical skills, experience, or how to get in touch!",

  // Quick starter questions shown in the chat drawer
  QUICK_QUESTIONS: [
    "Who is Alex and what does he do?",
    "Tell me about Alex's featured projects",
    "What is Alex's tech stack & BI experience?",
    "How can I contact or collaborate with Alex?"
  ]
};
