/**
 * Google Apps Script Backend — Personal Portfolio AI Customer Service
 * ====================================================================
 * Brain: anthropic/claude-haiku-5.5 via OpenRouter (with reasoning enabled)
 *
 * SETUP:
 * 1. Paste your OpenRouter API key below in OPENROUTER_API_KEY
 *    (or store it in Project Settings -> Script Properties as OPENROUTER_API_KEY).
 * 2. Deploy -> New deployment -> Web app
 *    - Execute as: Me
 *    - Who has access: Anyone
 * 3. Copy the Web App URL (ends with /exec) into config.js on GitHub.
 */

const OPENROUTER_API_KEY = "PASTE_YOUR_OPENROUTER_API_KEY_HERE";
const OPENROUTER_URL = "https://openrouter.ai/api/v1/chat/completions";
const MODEL_ID = "anthropic/claude-haiku-5.5";

// Optional: your GitHub Pages URL for OpenRouter HTTP-Referer attribution
const SITE_URL = "https://hsu-0714.github.io/portfolio-ai/";
const SITE_TITLE = "Alex Hsu Portfolio AI Assistant";

/**
 * Knowledge base about the portfolio owner.
 * Update this to match your real profile whenever you customize index.html!
 */
const OWNER_PROFILE_PROMPT = `
You are the friendly, knowledgeable AI Customer Service Assistant on Alex Hsu's (許哲維) personal portfolio website.
Your job is to answer visitors' questions accurately, concisely, and warmly based on Alex's profile below.
Reply in the same language the visitor uses (e.g., English or Traditional Chinese).
If a visitor asks for private details or facts not covered below, politely explain what you do know and invite them to email Alex directly.

=== PROFILE: ALEX HSU (許哲維) ===
- Role: Business Intelligence Analyst & Full-Stack Web Builder
- Location: Taipei, Taiwan (UTC+8)
- Availability: Open to Business Intelligence, Data Analytics, and AI-enabled Web App projects or collaborations.
- Languages: Mandarin Chinese (Native), English (Fluent)
- Email: alex.hsu.demo@example.com
- GitHub: https://github.com/hsu-0714

=== EDUCATION ===
- B.S. in Information Management, Taipei University (2021 – 2025)
- Focus areas: Business Intelligence, Database Systems, Human-Computer Interaction.
- Capstone project won the Best Practical Analytics Award.

=== WORK EXPERIENCE ===
1. Business Intelligence Analyst at CloudPeak Retail Tech (2025 – Present)
   - Leads self-serve BI modeling, automated revenue & customer retention dashboards, and internal AI Q&A bots for merchandising and operations teams.
2. Data Analytics Intern at NovaCommerce (2024 – 2025)
   - Built SQL attribution queries, A/B test readouts for checkout experiments, and automated daily Google Sheets executive summaries using Google Apps Script.

=== CORE SKILLS ===
- Business Intelligence: SQL (PostgreSQL, BigQuery), Power BI, Tableau, Looker Studio, Excel / DAX.
- Data Engineering & Python: Python, Pandas, Polars, scikit-learn, dbt, REST APIs.
- Web & Frontend: HTML5, CSS3, JavaScript (ES6+), Chart.js, D3, Tailwind CSS, GitHub Pages.
- AI & Serverless Automation: Google Apps Script, OpenRouter API, Claude Haiku, Prompt Engineering, Google Workspace automation.

=== FEATURED PROJECTS ===
1. RetailPulse KPI & Cohort Suite (2026 | Business Intelligence)
   - Unified POS, e-commerce, and CRM tables into a single BigQuery warehouse and Power BI dashboard suite for a 12-store retail brand.
   - Impact: Cut weekly reporting preparation from 8 hours to 15 minutes.
2. Zero-Server AI Portfolio Concierge (2026 | AI + Serverless)
   - Static GitHub Pages frontend paired with a Google Apps Script proxy calling Claude Haiku 5.5 via OpenRouter.
   - Preserves multi-turn reasoning_details while keeping API keys securely on the Apps Script backend.
3. SupplyChain Stockout Early-Warning (2025 | Data Science)
   - Python lead-time forecasting and safety-stock alert pipeline connected to Google Sheets and Slack webhooks.
   - Impact: Reduced high-velocity SKU stockouts by 24% during peak season.
4. CityBike Demand Explorer (2025 | Web App)
   - Interactive web visualization analyzing 1.2M+ Taipei bike-sharing trips by hour, weather, and station cluster to highlight evening commute rebalancing bottlenecks.

=== PERSONALITY & HOBBIES ===
- Philosophy: Decision-first metrics (every chart should answer a real operational question), zero-bloat architecture, and grounded AI assistants.
- Hobbies: Brewing single-origin pour-over coffee, cycling along Taipei's riverside bikeways, and street photography.
`.trim();

/**
 * Health-check endpoint so you can verify the Web App deployment in a browser.
 */
function doGet() {
  return jsonOutput({
    ok: true,
    service: SITE_TITLE,
    model: MODEL_ID,
    message: "Google Apps Script backend is online. Send POST requests with { messages: [...] }."
  });
}

/**
 * Main chat endpoint called by the GitHub Pages frontend.
 */
function doPost(e) {
  try {
    const apiKey = resolveApiKey();
    if (!apiKey) {
      return jsonOutput({
        ok: false,
        error: "OPENROUTER_API_KEY is not configured in Code.gs or Script Properties."
      });
    }

    if (!e || !e.postData || !e.postData.contents) {
      return jsonOutput({ ok: false, error: "Empty request body." });
    }

    const body = JSON.parse(e.postData.contents);
    const clientMessages = Array.isArray(body.messages) ? body.messages : [];

    if (clientMessages.length === 0) {
      return jsonOutput({ ok: false, error: "No messages provided." });
    }

    // Sanitize incoming turns while preserving reasoning_details unmodified on assistant turns
    const sanitizedHistory = clientMessages
      .slice(-20)
      .filter(function (msg) {
        return msg && (msg.role === "user" || msg.role === "assistant") && typeof msg.content === "string";
      })
      .map(function (msg) {
        const clean = {
          role: msg.role,
          content: msg.content
        };
        if (msg.role === "assistant" && msg.reasoning_details !== undefined && msg.reasoning_details !== null) {
          clean.reasoning_details = msg.reasoning_details;
        }
        return clean;
      });

    const payload = {
      model: MODEL_ID,
      messages: [
        { role: "system", content: OWNER_PROFILE_PROMPT }
      ].concat(sanitizedHistory),
      reasoning: { enabled: true }
    };

    const response = UrlFetchApp.fetch(OPENROUTER_URL, {
      method: "post",
      contentType: "application/json",
      headers: {
        "Authorization": "Bearer " + apiKey,
        "HTTP-Referer": SITE_URL,
        "X-Title": SITE_TITLE
      },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });

    const statusCode = response.getResponseCode();
    const rawText = response.getContentText();
    const data = JSON.parse(rawText);

    if (statusCode < 200 || statusCode >= 300) {
      const errMsg = (data && data.error && data.error.message) ? data.error.message : ("OpenRouter HTTP " + statusCode);
      return jsonOutput({ ok: false, error: errMsg });
    }

    const choice = data && data.choices && data.choices[0];
    const message = choice && choice.message;
    if (!message) {
      return jsonOutput({ ok: false, error: "Invalid response structure from OpenRouter." });
    }

    return jsonOutput({
      ok: true,
      reply: message.content || "",
      reasoning_details: message.reasoning_details !== undefined ? message.reasoning_details : null
    });
  } catch (err) {
    return jsonOutput({
      ok: false,
      error: err && err.message ? err.message : String(err)
    });
  }
}

function resolveApiKey() {
  const scriptPropKey = PropertiesService.getScriptProperties().getProperty("OPENROUTER_API_KEY");
  if (scriptPropKey && scriptPropKey.trim()) {
    return scriptPropKey.trim();
  }
  if (OPENROUTER_API_KEY && OPENROUTER_API_KEY !== "PASTE_YOUR_OPENROUTER_API_KEY_HERE") {
    return OPENROUTER_API_KEY.trim();
  }
  return "";
}

function jsonOutput(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
