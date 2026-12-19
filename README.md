# Escape — game review & puzzles

A responsive Quoridor / Wallz review workspace called **Escape**, with a real 9×9 rules engine, move-by-move replay, a path-based evaluation graph, coaching, three candidate continuations, independent analysis variations, and six curated tactical puzzles.

## Using Escape

- **Game review:** use Start review / Next move, the replay arrows, or the move list. The coach, evaluation chart, and accuracy summary sit beside the board; Analysis opens candidate continuations.
- **Phone review:** a scrollable move ribbon sits above the player cards and board, with the evaluation bar down the side. The evaluation chart and large replay controls sit below; Play/Pause and the speed button replay the game, while Summary opens the coach/accuracy details and the branch button opens Analysis. No clocks or ratings are invented for imported notation without timing/player metadata.
- **Import game:** use the labeled button at the top of Game review or in the main navigation. Choose a `.json` / `.txt` file or paste notation, then select Import and review. Escape exports and older version-1 Wallz JSON exports are compatible.
- **Movement:** tap your round pawn to select it, then tap an outlined legal destination. For walls, choose Horizontal or Vertical and tap a board gap. Illegal moves, overlaps, and path-blocking walls remain prohibited.
- **Puzzles:** choose a challenge, play its tactic, and use Hint, Show solution, or Retry. Both equivalent defensive walls and diagonal-jump solutions are accepted. Solved progress stays on this device; unavailable storage falls back to session progress.

## Run

### Share a replay

Choose **Share** next to the game title to copy a link, copy a result/replay message, or use the device share sheet when available. The link contains a complete snapshot of the current game or variation and opens at the selected move. It does not depend on the sender’s browser storage or Google account. Paste an Escape link or its complete share message into **Import game** to save a local copy.

Later edits do not alter an already-shared snapshot. Links include only the game title and moves, never account details. Recipients still need access to the app host (Devin sign-in for this preview). Direct Barricade/Wallz replay-link imports are not supported yet; use a game export or pasted notation instead.

Requires Node.js 24 (uses built-in SQLite).

```sh
npm ci
npm run build
npm start
```

Open http://localhost:4173. For frontend development, keep the API server running and use `npm run dev` (Vite proxies `/api` to port 4173). Run `npm test` for rules and API isolation tests. No pre-commit hooks are configured.

## Features

- Legal pawn steps, straight jumps, blocked-jump diagonals, walls, path preservation, inventory, and win detection.
- Pass-and-play or computer practice with automatic local saving.
- Replay every ply, flip the board, show shortest paths, and export/import games.
- Compare three candidate lines, each up to four plies, and branch without changing the original game. Replay variations with the buttons or arrow keys without deleting moves; playing from an earlier position replaces its continuation. Kept variations can be removed and last for the current analysis session; export covers the main game.
- Google-linked cloud review shelf with verified ID tokens, HTTP-only sessions, CSRF validation, and per-account SQLite ownership.

## Honest analysis

This is a **shortest-path heuristic**, not a solved or deep-search Quoridor engine. A score compares route lengths, wall stock (0.18 points per wall), and tempo (0.25). All displayed scores use Sage's perspective: positive favors Sage, negative favors Terracotta. Terminal wins score ±20. Routes ignore pawn occupancy; legal move generation handles jumps separately. Candidate ranking checks for immediate wins and immediate winning replies before comparing the local heuristic. Candidate scores include those reply checks while the board bar describes the current position. Displayed continuations repeatedly pick the same policy. Accuracy measures agreement with it, not a calibrated skill rating or win probability.

## Google-linked reviews

No Gmail inbox permissions are requested. The app uses Google only to identify a user by the verified `sub` claim; reviews are stored privately by that identity on this server, not in Gmail or Google Drive.

1. In [Google Cloud Console](https://console.cloud.google.com/auth/clients), configure the Google Auth Platform consent screen and create an **OAuth client → Web application**.
2. Add the exact app origin (scheme + hostname + port where applicable) to **Authorized JavaScript origins**. For local development add `http://localhost:4173` and `http://localhost:5173`. Preview domains may need a custom authorized domain or Google-approved hostname; do not assume an embedded preview is an approved OAuth origin.
3. Set `GOOGLE_CLIENT_ID` to the public web client ID, then restart the Node server. No client secret is needed for Google Identity Services ID-token sign-in.
4. Open **Google-linked reviews**, sign in, and choose **Save current review**. Other browsers signed into the same Google account can open that saved review. Opening saves an independent local copy so older cloud snapshots cannot replace newer local progress.

Without a client ID, the UI clearly shows setup is required; local games and import/export still work. The real Google consent/sign-in flow needs configured credentials and an authorized origin to verify end to end.

Environment:

| Variable | Default | Purpose |
| --- | --- | --- |
| `PORT` | `4173` | HTTP server port |
| `GOOGLE_CLIENT_ID` | unset | Enable Google sign-in |
| `DATA_DIR` | `./data` | Persistent SQLite directory, outside build output |

Keep `DATA_DIR` on a persistent disk and back it up. The preview VM is not a managed production database. Google login sessions expire after 30 days; CSRF challenges expire after a day. Serve behind HTTPS in production. The server sets secure cookies when the trusted reverse proxy supplies `X-Forwarded-Proto: https`.

## Import format

Paste `1. e2 e8 2. e3 e7 3. d7H f7` or upload:

```json
{"version":1,"name":"My game","moves":["e2","e8","d4H"]}
```

Pawns use `a1`–`i9`; wall anchors use columns a–h and ranks 2–9. An H wall spans the anchor square and its right neighbor and blocks their lower edges; a V wall spans the anchor square and the square below it and blocks their right edges. The UI board, engine, and export share this convention. Every imported move is validated from the standard starting position.

**Account import from Wallz/Barricade is not connected.** It needs the exact service URLs and a supported game export or documented API; the app does not scrape accounts, collect game-service passwords, or pretend file import is account sync.

## Layout

Chess.com-inspired game-review workspace using Devin DS controls, a warm board, sage/terracotta pawns, a move coach, and mobile-friendly board controls. It is not an official Wallz client.
