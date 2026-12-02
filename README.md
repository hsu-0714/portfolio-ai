# Personal Portfolio + AI Customer Service (GitHub Pages + Google Apps Script)

A static personal portfolio website hosted on **GitHub Pages**, featuring a **Claude Haiku 5.5** AI Customer Service assistant powered through **OpenRouter** and **Google Apps Script**.

## Project Structure

- `index.html` — Responsive personal portfolio page (simulated profile for **Alex Hsu**)
- `styles.css` — Light/dark theme, responsive grid layout, and chat drawer UI
- `config.js` — Frontend configuration (`GAS_WEB_APP_URL` and starter prompts)
- `app.js` — UI interactions + multi-turn OpenRouter `reasoning_details`-preserving chat client
- `gas-backend/Code.gs` — Google Apps Script backend code (copy-paste into `script.google.com`)

---

## Step 1: Set Up the Google Apps Script Backend

1. Open [Google Apps Script](https://script.google.com/) and click **New project**.
2. Replace the default `Code.gs` content with the code from `gas-backend/Code.gs`.
3. Paste your OpenRouter API key into `OPENROUTER_API_KEY` at the top of `Code.gs`  
   *(recommended alternative: go to **Project Settings → Script Properties**, add property `OPENROUTER_API_KEY` with your key)*.
4. Click **Deploy → New deployment**.
5. Select type **Web app**:
   - **Execute as**: `Me`
   - **Who has access**: `Anyone`
6. Click **Deploy**, authorize permissions if prompted, and copy the **Web app URL** (ends with `/exec`).

---

## Step 2: Connect Frontend to Apps Script

1. Open `config.js`.
2. Paste your Web App URL into `GAS_WEB_APP_URL`:
   ```js
   GAS_WEB_APP_URL: "https://script.google.com/macros/s/YOUR_DEPLOYMENT_ID/exec",
   ```
3. Commit and push your changes to GitHub. GitHub Pages will automatically serve the updated frontend.

*(Tip: You can also test your Apps Script URL immediately in the live website by clicking the gear icon inside the AI chat drawer without editing `config.js` first.)*

---

## Step 3: Customize Your Own Profile

- Edit your bio, skills, projects, and experience in `index.html`.
- Update `OWNER_PROFILE_PROMPT` inside `gas-backend/Code.gs` (and redeploy a new version in Apps Script) so the AI assistant knows your real background.
