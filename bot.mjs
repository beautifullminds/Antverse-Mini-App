import { setTimeout as delay } from "node:timers/promises";

const token = process.env.TELEGRAM_BOT_TOKEN;
const appUrl = new URL(process.env.MINI_APP_URL ?? "http://localhost");

if (!token || appUrl.protocol !== "https:") {
  throw new Error("Set TELEGRAM_BOT_TOKEN and a public HTTPS MINI_APP_URL.");
}

async function telegram(method, body) {
  let response;
  try {
    response = await fetch("https://api.telegram.org/bot" + token + "/" + method, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: AbortSignal.timeout(40000)
    });
  } catch {
    throw new Error("Telegram network request failed.");
  }

  const data = await response.json();
  if (!data.ok) throw new Error(method + " returned Telegram error " + data.error_code);
  return data.result;
}

const launch = { text: "Play ANTVERSE", web_app: { url: appUrl.href } };
await telegram("setMyCommands", { commands: [{ command: "start", description: "Play ANTVERSE Nesting" }] });
await telegram("setChatMenuButton", { menu_button: { type: "web_app", ...launch } });

let offset = 0;
while (true) {
  try {
    const updates = await telegram("getUpdates", { offset, timeout: 25, allowed_updates: ["message"] });
    for (const update of updates) {
      const message = update.message;
      if (message?.chat.type === "private" && /^\/start(?:\s|$)/.test(message.text ?? "")) {
        await telegram("sendMessage", {
          chat_id: message.chat.id,
          text: "Welcome to ANTVERSE Nesting. Harvest stardust, upgrade Queen Berenice’s colony, and complete daily expeditions.",
          reply_markup: { inline_keyboard: [[launch]] }
        });
      }
      offset = update.update_id + 1;
    }
  } catch (error) {
    console.error(error.message);
    await delay(5000);
  }
}
