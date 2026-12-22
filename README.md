# Escape — Game Review & Puzzles

## Overview

Escape is a browser-based review and practice app for the 9×9 board game Quoridor (also known as Wallz). You can replay a game move by move, compare what you played with other legal moves, and test a different continuation without changing the original game.

Escape is an independent project, not an official Wallz or Barricade client. Game review and puzzles do not require an account.

## Problem Statement

After a game, the final position alone doesn't explain where a pawn race turned, whether a wall could have stopped an immediate win, or which legal moves were worth considering. Escape puts the board, move list, evaluation chart, and coach together so players can revisit those decisions and try alternatives.

### Key Features

- **Game review:** Open the sample game or import your own. Use the move list, replay controls, or arrow keys to step through the game. Flip the board or show shortest paths. On phones, use the move ribbon, Play/Pause, and playback speed controls; **Summary** opens the coach and accuracy details.
- **Analysis:** Compare up to three candidate lines of up to four plies each. Explore and keep variations for the current analysis session. Stepping backward preserves a continuation; playing a different move from that position replaces its remaining moves. Export saves the main game, not the kept lines.
- **Practice:** Play pass-and-play or against the computer. During play, select your pawn and tap a highlighted destination, or select **Horizontal** or **Vertical** and tap a board gap. Games save locally in the browser when storage is available.
- **Puzzles:** Solve six tactical positions with **Hint**, **Show solution**, and **Retry**. Puzzles with equivalent solutions accept more than one move. Solved progress stays in this browser; if storage is unavailable, it lasts for the current session.

### Import and Export

Choose **Import game** to upload a `.json` or `.txt` file or paste notation, then select **Import and review**. Escape accepts its own exports and older version-1 Wallz JSON exports. For example, paste `1. e2 e8 2. e3 e7 3. d7H f7` or import:

```json
{"version":1,"name":"My game","moves":["e2","e8","d4H"]}
```

Pawns use `a1`–`i9`; walls use anchors `a2`–`h9` with an `H` or `V` suffix. An H wall blocks the lower edges of the anchor square and its right neighbor. A V wall blocks the right edges of the anchor square and the square below it. Escape validates every imported move from the standard starting position. It doesn't infer clocks or player ratings from notation.

### Replay Sharing

Choose **Share** next to the game title to copy a replay link, copy a result/replay message, or open the device's share sheet when available. The link contains a snapshot of the game or current variation (title, moves, and selected position), not account details. It opens at the selected move without relying on the sender's storage or Google account. Recipients still need access to the app host. Paste an Escape link or its complete share message into **Import game** to save a local copy.

### Google-Linked Reviews

When configured, **Google-linked reviews** lets you sign in and select **Save current review** to keep a private copy on the server. Opening a saved review creates an independent local copy so an older snapshot doesn't overwrite newer progress. Google is used only to verify identity; Escape requests no Gmail or Drive permissions.

## Tech Stack

- **Frontend:** React 19, Vite, CSS, Devin DS controls, and Lucide icons
- **Backend:** Node.js 24 with a built-in HTTP server and SQLite (`node:sqlite`)
- **Optional sign-in:** Google Identity Services in the browser and `google-auth-library` for server-side ID token verification
- **Testing and CI:** Node's built-in test runner and GitHub Actions

## Deployment

### Run Locally

Install Node.js 24, then run from the repository root:

```sh
npm ci
npm run build
npm start
```

Open [http://localhost:4173](http://localhost:4173). For frontend development, leave the Node server running on port 4173 and run `npm run dev` in a second terminal. Vite serves the frontend at [http://localhost:5173](http://localhost:5173) by default and proxies `/api` to the Node server.

Run `npm test` to check the rules engine, puzzle progress, replay sharing, local storage, and API behavior. The GitHub Actions workflow runs the install, test, and build commands on Node.js 24.

### Host the App

`npm start` serves both the built frontend from `dist/` and the API. Host it where a Node process can run and SQLite files can live on persistent storage.

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4173` | HTTP server port |
| `DATA_DIR` | `./data` | Directory containing `wallz.sqlite`, outside the build output |
| `GOOGLE_CLIENT_ID` | Unset | Public Google web client ID; optional for linked reviews |

Keep `DATA_DIR` on a persistent disk and back it up. In production, serve over HTTPS and have the trusted reverse proxy set `X-Forwarded-Proto: https` so the Node server sets secure cookies.

### Enable Google Sign-In (Optional)

1. In [Google Cloud Console](https://console.cloud.google.com/auth/clients), configure the consent screen and create an OAuth client of type **Web application**.
2. Add the exact app origin, including scheme and port where applicable, to **Authorized JavaScript origins**. For local use, add `http://localhost:4173` and, if using Vite, `http://localhost:5173`. A hosted preview also needs an origin Google accepts.
3. Set `GOOGLE_CLIENT_ID` to the public client ID and restart the Node server. A client secret is not required.

Without a client ID, local play, review, and import/export still work. Testing actual Google sign-in requires a configured client and an authorized origin.

## Architecture & Design Decisions

- **Shared rules:** `src/engine.js` handles pawn steps, straight jumps, blocked-jump diagonals, wall inventory and placement, route preservation, and wins. The browser uses it to replay games; the API uses it to validate saved moves.
- **Interpretable evaluation:** The score compares shortest route lengths, wall stock, and tempo. Positive values favor Sage and negative values favor Terracotta, with terminal wins at ±20. Route lengths ignore pawn occupancy; legal move generation handles jumps separately. Candidate ranking checks for immediate wins and immediate winning replies, then compares the heuristic. The chart scores the current position, and candidate scores also reflect those tactical checks. Accuracy measures agreement with this policy, not skill or win probability. This is not a deep-search engine.
- **Local-first storage:** The review interface keeps local games and puzzle progress in browser storage. Replay links are self-contained snapshots; later edits do not change links that were already shared.
- **Account isolation:** The optional review API validates Google ID tokens, uses HTTP-only session cookies and CSRF checks, and scopes SQLite reviews to the verified Google account. Sessions expire after 30 days and the CSRF cookie after one day.

## Current Status

The playable workspace includes game review, analysis variations, local practice, puzzles, replay sharing, and optional Google-linked storage.

**Known limits**

- Direct replay-link imports and account sync from Wallz or Barricade are not supported. Use a game export or paste notation instead.
- Kept analysis lines are session-only; share a replay of a variation if you want someone else to open it.
- The coach and candidate lines are heuristic suggestions, not proofs of optimal play.

## Future Improvements

- Support imports from other game providers where a documented API or supported export is available.
- Make kept analysis variations reusable across review sessions.

## Why This Project Exists

Escape gives Quoridor players a way to review a game, see how a move changes both routes, and try a different line or practice the same tactic in a puzzle.

## Author

Project repository: [Hash-Noone/wallz-analysis](https://github.com/Hash-Noone/wallz-analysis).
