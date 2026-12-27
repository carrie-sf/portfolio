// Run once every 6 months:  node spotify/get-token.mjs
// Prints the refresh token that goes into your GitHub repository secrets.
// Nothing is saved to a file, so nothing secret can be committed by accident.
import { createInterface } from "node:readline/promises";
import { randomBytes } from "node:crypto";

const REDIRECT = "http://127.0.0.1:8888/callback";
const rl = createInterface({ input: process.stdin, output: process.stdout });
const id = (await rl.question("Client ID: ")).trim();
const secret = (await rl.question("Client secret: ")).trim();
const state = randomBytes(8).toString("hex");

const url = "https://accounts.spotify.com/authorize?" + new URLSearchParams({
  client_id: id, response_type: "code", redirect_uri: REDIRECT, state,
  scope: "user-read-recently-played user-top-read"
});
console.log("\n1. Open this link and click Agree:\n\n" + url);
console.log("\n2. The next page will NOT load. That is expected.");
const answer = (await rl.question("   Copy its full address from the address bar and paste it here:\n")).trim();
rl.close();

let back;
try { back = new URL(answer); } catch { console.error("That isn't a full web address. Run this again."); process.exit(1); }
if (back.searchParams.get("state") !== state) { console.error("That address is from a different attempt. Run this again."); process.exit(1); }

const res = await fetch("https://accounts.spotify.com/api/token", {
  method: "POST",
  headers: { Authorization: "Basic " + Buffer.from(`${id}:${secret}`).toString("base64") },
  body: new URLSearchParams({ grant_type: "authorization_code", code: back.searchParams.get("code") ?? "", redirect_uri: REDIRECT })
});
const data = await res.json();
if (!res.ok) { console.error("Spotify said no:", data.error_description || data.error); process.exit(1); }
console.log("\nSPOTIFY_REFRESH_TOKEN (keep this private):\n\n" + data.refresh_token + "\n");
