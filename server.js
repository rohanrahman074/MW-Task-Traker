const express = require("express");
const cors = require("cors");
const app = express();
app.use(express.json());
app.use(cors());

// ========== CONFIG ==========
const TELEGRAM_BOT_TOKEN = "8564717506:AAFjR5Jh79SdFpRnm5JsYhr_SBi61itn5FE";
const TELEGRAM_CHAT_ID = "-1003737886902";
const TASK_VALUE = 0.027;
// ======================================================

// In-memory store: per user daily tracking
// Structure: { [userName]: { totalTasks, totalEarn, lastUpdateDate } }
const userStats = {};

function getTodayDate() {
  return new Date().toLocaleDateString("en-US");
}

function getOrInitUser(name) {
  const today = getTodayDate();
  if (!userStats[name] || userStats[name].lastUpdateDate !== today) {
    userStats[name] = {
      totalTasks: 0,
      totalEarn: 0,
      lastUpdateDate: today,
    };
    console.log(`[RESET] Daily reset for user: ${name}`);
  }
  return userStats[name];
}

async function sendTelegramMessage(text) {
  const url = `https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      chat_id: TELEGRAM_CHAT_ID,
      text: text,
      disable_web_page_preview: true,
    }),
  });
  const result = await res.json();
  if (!result.ok) {
    console.error("Telegram error:", result);
    throw new Error("Telegram API error: " + JSON.stringify(result));
  }
  return result;
}

// ─── ROUTE: Task accepted ───
// Extension calls this when a new task is accepted
app.post("/task-accepted", async (req, res) => {
  try {
    const { name, jobDetailText, extractedPart, allocationTime, jobDoneInfo } = req.body;

    if (!name || !extractedPart) {
      return res.status(400).json({ error: "Missing required fields" });
    }

    // Daily reset + count
    const stats = getOrInitUser(name);
    stats.totalTasks++;
    stats.totalEarn = stats.totalTasks * TASK_VALUE;

    console.log(`[TASK] ${name} | Task #${stats.totalTasks} | Earn: $${stats.totalEarn.toFixed(2)}`);

    // Build Telegram message
    const taskLink = `https://ttv.microworkers.com/dotask/info/${extractedPart}_HG`;
    let message =
      `🌟🌟Task Traker🌟🌟\n\n` +
	  `🔔 ${name}\n` +
      ` 📰 ${jobDetailText || "N/A"}\n` +
      `👉 Link: ${taskLink}\n\n` +
      `⏰ Accept Time: ${allocationTime || "N/A"}`;

    if (jobDoneInfo) {
      message += `\n📋 Positions: ${jobDoneInfo}` +
				 `\n━━━━━━━━━━━━━━━━━━`;
    }

    message +=
      `\n📈 Total Task: ${stats.totalTasks}` +
      `\n💰Total Earn: $${stats.totalEarn.toFixed(2)}`;

    await sendTelegramMessage(message);

    return res.json({
      success: true,
      totalTasks: stats.totalTasks,
      totalEarn: stats.totalEarn.toFixed(2),
    });
  } catch (err) {
    console.error("Error in /task-accepted:", err);
    return res.status(500).json({ error: err.message });
  }
});

// ─── ROUTE: Get current stats for a user ───
app.get("/stats/:name", (req, res) => {
  const { name } = req.params;
  const stats = getOrInitUser(name);
  return res.json({
    name,
    totalTasks: stats.totalTasks,
    totalEarn: stats.totalEarn.toFixed(2),
    date: stats.lastUpdateDate,
  });
});

// ─── ROUTE: Health check ───
app.get("/", (req, res) => res.send("✅ Microworkers Tracker Server is running!"));

const PORT = process.env.PORT || 3000;
app.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});
