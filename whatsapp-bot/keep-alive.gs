// Paste into a new project at script.google.com, set your Render URL,
// then add a time-driven trigger for `ping`: Minutes timer, every 5 minutes.
const URL = "https://YOUR-WHATSAPP-BOT.onrender.com/health";

function ping() {
  UrlFetchApp.fetch(URL, { muteHttpExceptions: true });
}
