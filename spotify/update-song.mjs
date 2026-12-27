// Run by GitHub Actions every 2 hours. Counts the last 7 days of plays and
// writes out/song.json with only the winning song. The play history itself is
// encrypted before it is stored, so your listening log is never public.
import { createCipheriv, createDecipheriv, createHash, randomBytes, scryptSync } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";

const { SPOTIFY_CLIENT_ID: id, SPOTIFY_CLIENT_SECRET: secret, SPOTIFY_REFRESH_TOKEN: token } = process.env;
if (!id || !secret || !token) {
  console.log("Spotify secrets are not set yet, so there is nothing to do. See SPOTIFY-SETUP.md.");
  process.exit(0);
}
const DAY = 86400000;
const STATE = "state/state.enc";
const key = scryptSync(secret, "portfolio-song", 32);
const tokenId = createHash("sha256").update(token).digest("hex");

function load() {
  try {
    const raw = readFileSync(STATE);
    const d = createDecipheriv("aes-256-gcm", key, raw.subarray(0, 12));
    d.setAuthTag(raw.subarray(12, 28));
    return JSON.parse(Buffer.concat([d.update(raw.subarray(28)), d.final()]));
  } catch { return {}; }
}
function save(state) {
  mkdirSync("state", { recursive: true });
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([c.update(JSON.stringify(state)), c.final()]);
  writeFileSync(STATE, Buffer.concat([iv, c.getAuthTag(), body]));
}

const state = existsSync(STATE) ? load() : {};
state.plays ??= {};
// A new secret means you logged in again, so forget the old token
if (state.tokenId !== tokenId) { state.tokenId = tokenId; state.refresh = token; }

const auth = await fetch("https://accounts.spotify.com/api/token", {
  method: "POST",
  headers: { Authorization: "Basic " + Buffer.from(`${id}:${secret}`).toString("base64") },
  body: new URLSearchParams({ grant_type: "refresh_token", refresh_token: state.refresh })
});
const login = await auth.json();
if (!auth.ok) {
  console.error(`Spotify login failed (${login.error}). The login lasts 6 months: run spotify/get-token.mjs again and update SPOTIFY_REFRESH_TOKEN.`);
  process.exit(1);
}
// Spotify sometimes swaps the token; the old one then stops working, so save at once
if (login.refresh_token) state.refresh = login.refresh_token;
save(state);

async function api(path) {
  const res = await fetch("https://api.spotify.com/v1/" + path, { headers: { Authorization: "Bearer " + login.access_token } });
  if (!res.ok) throw new Error(`Spotify ${path.split("?")[0]}: ${res.status} ${await res.text()}`);
  return res.json();
}
const pick = (t) => ({ title: t.name, artist: t.artists.map((a) => a.name).join(", "), url: t.external_urls.spotify });

for (const { track, played_at } of (await api("me/player/recently-played?limit=50")).items) state.plays[played_at] = pick(track);
for (const when of Object.keys(state.plays)) if (Date.now() - new Date(when) > 7 * DAY) delete state.plays[when];

const counts = new Map();
for (const when of Object.keys(state.plays).sort().reverse()) {   // newest first, so ties go to the latest song
  const song = state.plays[when];
  counts.set(song.url, { song, n: (counts.get(song.url)?.n ?? 0) + 1 });
}
const top = [...counts.values()].sort((a, b) => b.n - a.n)[0];

let song = null;
if (top && top.n >= 2) song = { ...top.song, basis: "week" };
else {   // quiet week or first run: use Spotify's own list for about the last 4 weeks
  const track = (await api("me/top/tracks?time_range=short_term&limit=1")).items[0];
  if (track) song = { ...pick(track), basis: "month" };
}
const stamp = JSON.stringify(song);
if (song && (state.published !== stamp || Date.now() - (state.publishedAt ?? 0) > DAY)) {
  mkdirSync("out", { recursive: true });
  writeFileSync("out/song.json", JSON.stringify({ ...song, updated: new Date().toISOString() }, null, 2));
  state.published = stamp;
  state.publishedAt = Date.now();
  console.log("Song updated.");
} else console.log("No change.");
save(state);
