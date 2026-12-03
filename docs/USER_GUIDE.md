# Life inbox — User Guide

> **Web App:** https://lifeinbox.gdev.id.vn  
> **Download:** [PDF](./Life-inbox-Huong-dan-su-dung.pdf) · [Word (.docx)](./Life-inbox-Huong-dan-su-dung.docx)

---

## Getting Started

### 1. Sign Up & Sign In (`/register`, `/login`)
- Open **https://lifeinbox.gdev.id.vn** in your browser.
- **New user:** click **Create Account**, enter your Name, Email, and Password (≥ 8 characters).
- **Existing user:** enter your credentials → click **Sign In →** *(stays active for 7 days)*.
- **Test Account (Pre-connected with Gmail, Slack & Jira):** Email `demo.video@lifeinbox.vn` · Password `LifeInbox2026!`

### 2. Connect Work Channels — Read-Only OAuth 2.0 (`/connect`)
Click each work app you want to connect, sign in, and grant read-only access:

| App | Authorization Steps |
|---|---|
| **Gmail** | Choose your Google account *(if an unverified warning appears: Advanced → Go to gdev.id.vn)* → tick consent → click **Continue**. |
| **Outlook / Teams** | Sign in with Microsoft → click **Accept** *(Teams requires a work or school account)*. |
| **Slack** | Enter your Workspace URL (e.g., `team.slack.com`) → sign in to Slack → click **Allow**. |
| **Jira & Confluence** | Click **Continue to Atlassian** → sign in → pick your `*.atlassian.net` site under *Use app on* → click **Accept** *(links both)*. |

- **Result:** Once channels show **✓ Connected**, click **Go to Inbox →** to start syncing automatically.

### 3. Open Inbox & Enable AI Permissions (`Inbox`)
- Check **Today's Summary** for urgent highlights, or click **Refresh** to pull the latest messages from all connected channels.
- **Important:** Click **AI Permissions** on the toolbar → **toggle ON** each channel you allow Life AI to read *(AI access is OFF by default for privacy — enable desired channels before chatting with Life AI or extracting tasks)*.

### 4. Filter, Read HTML Emails & AI Drafts (`Inbox`)
- Filter by *All / Unread / Read*, filter by app, or press **`Ctrl + K`** (`Cmd + K`) to search all messages and tasks instantly.
- Click any item to view its native layout: **Gmail-grade HTML email**, chat thread, or Jira work-item.
- In Gmail/Outlook emails, click **Draft with AI** → add key notes (optional) → edit and copy *(never auto-sends)*.

### 5. Chat with Life AI & Search Confluence (`Right Panel`)
- Type any question in **Life AI** → press **`Enter`** to send (`Shift + Enter` for a new line); open **History** for up to 30 saved chats.
- Click a **Related Message** card to jump & highlight the source message; click a **Confluence Doc** card to open the live page.
- **Try asking:**
  - *“Summarize urgent unread messages today.”*
  - *“List upcoming Jira issues by due date.”*
  - *“Find the handover SOP on Confluence.”*

### 6. Extract AI Tasks, Jira Hints & Conflicts (`Tasks`)
- Open **Tasks** → click **Extract from Inbox** so AI detects tasks & meetings *(or click **+ Add Task** manually)*.
- When a **Jira Suggestions** banner appears, click **Confirm Deadline** for 1-way sync *(never writes back to Jira)*.
- Items flagged **Conflict** (< 30m) or **Overdue / ≤ 24h** pin to the top; click to inspect source context and approve drafts.

### 7. Generate Your 14-Day AI Schedule (`Schedule`)
- Inside **Tasks**, click **Plan Schedule** to launch the smart AI planner.
- Select your daily working hours (default **`08:00 – 18:00`**, Vietnam Time UTC+7).
- Preview AI-prioritized focus blocks fitted around fixed meetings → click **✓ Apply Schedule** to save.

### 8. Track Analytics & Manage Channels (`Analytics · Channels`)
- Open **Analytics** to monitor total messages, unread count, and distribution across connected apps.
- Open **Channels** anytime to link additional work apps.
- If **⚠ Reconnect** appears: click to renew your token *(no duplicates)*; click **Disconnect** to erase channel data.

---

## Interface Overview

![Unified Inbox, AI Permissions, and Life AI](./images/guide/step-04-inbox-ai.png)

![Tasks, Jira Suggestions, Conflicts, and AI Scheduler](./images/guide/step-06-tasks.png)

---

## Shortcuts & Security

- **`Ctrl + K` / `Cmd + K`:** Global search · **`Enter` / `Shift + Enter`:** Send prompt / new line in Life AI.
- **Security:** Official OAuth 2.0 APIs, Read-Only scopes, AES-256-GCM encrypted tokens, never auto-sends messages or modifies source apps. Privacy: https://lifeinbox.gdev.id.vn/privacy.
- *Self-hosting setup:* [SETUP_GUIDELINE.md](./SETUP_GUIDELINE.md) · [ENV_SETUP.md](./ENV_SETUP.md).
