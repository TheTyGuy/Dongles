# Dongles

**Shake. Swipe. Score!**

Dongles is a multiplayer word-dice game for phones. Everyone gets the same board of rolled letter dice and races the clock to swipe out words. Longer words score more, and the most points after the last round wins. It's built the same way as [kaBINGO!](https://github.com/TheTyGuy/bingoV2): same tech, same look, same deploy setup.

## How a game works

1. **Start a game.** You get a 4-letter code and a QR code to share. Everyone joins on their own phone and **picks a color**. If two players pick the same color, each gets a different shade of it, by join order.
2. **The host picks the match settings:**
   - **Board:** 4×4 (16 dice, the default), 5×5 or 6×6.
   - **Round timer:** 60 seconds (default), 90 seconds or 3 minutes.
   - **Rounds:** 1–10 (default 3), or **∞** to keep going until the host ends the match.
   - **Game mode:**
     - **Every word counts:** score every word you find.
     - **Cancel out:** classic rules. A word found by more than one player scores nothing for anyone.
     - **First come, first served:** once someone finds a word it's theirs, and nobody else can score it. Everyone sees every claimed word live, in its finder's color.
3. **Roll the dice.** After a 3-second shake, the board appears on every phone at once.
4. **Swipe words** across touching dice, including diagonals. Each die can be used once per word. Slide back over the last letter to undo it. While your finger is down, the line shows what the word would do:
   - **green:** a new real word
   - **red:** not a word (or under 3 letters)
   - **grey:** a word you already found
   - **black:** first-come mode only; someone else already claimed it

   Let go on green to score it.
5. **Scoreboard between rounds.** It lists every player in place order, with their round score and total. The round recap shows the board and everyone's words, and you can tap a word to trace it on the board. **Show all words** lists every word that was on the board, the total possible points, and how close you came to a perfect score.

**Scoring** (classic): 3–4 letters = 1 point, 5 = 2, 6 = 3, 7 = 5, 8+ = 11. "Qu" is one die and counts as two letters. Words must be at least 3 letters long.

**Word list:** [ENABLE](https://github.com/dolph/dictionary), a public-domain Scrabble-style list of about 172k words, in `public/words.txt`. Every phone checks words against it as you swipe. The phone that closes each round also re-checks every word against the board before scoring it.

## Running it

```bash
npm install
npm run dev        # http://localhost:3000
npm test           # game-logic unit tests
npm run build      # static site in out/
```

### Demo mode (no Firebase needed)

With no Firebase settings, the app runs in **demo mode**: games are stored in the browser, and each tab is a separate player. Open a few tabs to play against yourself.

### Going live with Firebase

1. Create a Firebase project (this one is `dongles`). Turn on **Authentication → Anonymous** and **Firestore Database** (production mode).
2. Register a **Web app** in the project, then copy `.env.example` to `.env` and fill in its config values. They aren't secrets, since every visitor's browser receives them. Commit `.env` so the deploy build gets them.
3. Put the project id in `.firebaserc` (replace `SET-ME-firebase-project-id`).
4. Publish `firestore.rules`: paste them into Firebase console → Firestore Database → Rules and click **Publish**, or run `npx firebase-tools deploy --only firestore:rules`.
5. Add the repository secret `FIREBASE_SERVICE_ACCOUNT`: the JSON from Firebase → Project settings → Service accounts → Generate new private key.

After that, `.github/workflows/deploy.yml` tests and builds on every push and pull request:
- Merges to `main` go live at `https://<project-id>.web.app`.
- Each pull request gets its own preview link, valid for 14 days.
- Without the secret, the tests still run and the deploy step is skipped.

## Skins

The seasonal look system is the same as kaBINGO!'s. The live skin is one line in `skin.config.ts` (`'winter'`, `'fall'` or `'classic'`). To preview one without switching, add `?skin=<id>` to any page address; `?skin=default` turns the preview off.

## Code map

| Path | What's there |
| --- | --- |
| `lib/boggle.ts` | Pure game rules: dice sets, rolling, adjacency, solver, scoring, modes, ranking (tested in `lib/boggle.test.ts`) |
| `lib/colors.ts` | Player color list and the same-color shade splitting |
| `lib/actions.ts` | Everything a player can do: create/join, settings, start a round, submit words, close and score rounds |
| `lib/backend/` | Storage behind one interface: `firebase.ts` (Firestore + anonymous auth) and `local.ts` (demo mode) |
| `components/Board.tsx` | The swipe board: hit-testing, the colored line, the dice-shake countdown, and the recap board |
| `components/phases/` | The screens: lobby, playing, scores/final |
| `firestore.rules` | Database security rules (word claims can be created once, never overwritten) |

## How multiplayer works

- **The game document** holds the phase, the settings, the rolled board, the round's start and end times, and the score history.
- **Each player's document** holds their name, their color and the words they found each round.
- **First-come mode** adds one claim document per word per round. A transaction plus a security rule that forbids overwriting a claim means only the first finder gets it.
- **The host's phone closes each round** 1.5 seconds after the buzzer, which leaves time for last-second words to land. If the host's phone is asleep, any other phone steps in a few seconds later.
