# Connect the headphones to Spotify

You need Spotify Premium; Spotify requires it for personal apps. Allow about 10 minutes.
Until this is done the site works normally and the headphones say the song is coming soon.

1. Push these files to `main`.
2. Go to https://developer.spotify.com/dashboard and create an app.
   - Redirect URI, exactly: `http://127.0.0.1:8888/callback`
   - API: Web API
3. Open the app's settings and keep the Client ID and Client secret handy.
4. In your Codespace terminal run `node spotify/get-token.mjs` and follow the prompts.
5. On GitHub open the repo's Settings > Secrets and variables > Actions, and add three repository secrets:
   - `SPOTIFY_CLIENT_ID`
   - `SPOTIFY_CLIENT_SECRET`
   - `SPOTIFY_REFRESH_TOKEN`
6. Open the Actions tab > Song of the week > Run workflow.
7. Reload your site and put on the headphones. It can take about 5 minutes to appear.

Never paste the secret or token into a file or a chat.

## Good to know

- The first days show your top song from about the last 4 weeks, until there are enough plays to count a week.
- Only the winning song is public. Your play history is encrypted.
- The Spotify login lasts 6 months. When it runs out, GitHub shows a failed run: repeat steps 4 and 5 for the refresh token. After 10 days without an update the site hides the song.
- If GitHub pauses the workflow because the repo has been quiet, turn it back on in the Actions tab.
