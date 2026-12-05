# Echo

Echo is a one-page notebook for **Quellovar Instruments**, a fictional field-instrument company. It was built for the TRIVORA 2026 Project Echo brief: keep meetings, decisions, and project notes in one place, answer from those notes, and surface an older note the question did not name.

Quellovar and every person in the sample notes are fictional. The page does not use an account, and it does not call a server.

## Open the page

No install and no build. The app is `index.html`, `styles.css`, and `app.js`.

From this folder, start a local static server:

```bash
cd /agent/echo
python3 -m http.server 8765
```

Then open [http://127.0.0.1:8765/](http://127.0.0.1:8765/).

You can also open `index.html` directly. Saving notes uses the browser's `localStorage`, which some browsers isolate or block on a `file://` page. The local server above is the reliable way to keep notes between reloads. JavaScript has to be enabled. The script does not load anything else.

## What the retrieval does

Echo does not call a generative model. It uses a retrieve-then-quote pattern so an answer cannot add a fact that is not written in a note.

1. The question, or the note you just saved, is split into words. Stopwords are dropped. Simple endings are folded (`wakes` and `wake` match; `drops` and `dropped` match).
2. Each stored note is scored by how many of those content words appear in its title, project, kind, or body.
3. A note matches when it shares at least two content words. A one-word question matches on that single word.
4. The highest score is the answer. Echo quotes up to two sentences from that note (the sentences with the most overlap) and names the source: title, project, kind, and date. It does not paraphrase.
5. If nothing matches, the page says so and does not guess.
6. **Forgotten knowledge** lists every other match with an earlier date than the closest note. Each card has one sentence built only from the shared words, the two projects, the kind, and whether that note's own text records a fix. The sentence says the older note *may* matter. It does not claim the older fix was applied to the current project.

Shared words are highlighted in the quotes so you can see the score.

This will miss a note that uses different words for the same event. It can also surface a note that shares words but is about something else. The quote is there so a person can check.

## Architecture

The browser loads three static files. There is no framework, no build, no database, and no third-party library.

- `index.html` is the only page: ask, answer, forgotten knowledge, add a note, and the library.
- `styles.css` is the layout. It is aimed at a laptop width and stacks on a narrower window.
- `app.js` holds the sample library, the overlap ranker, and the rendering. All text is written with DOM text nodes, not HTML strings.

On the first visit, `app.js` copies the sample notes into `localStorage` under the key `echo-notes`. Later visits read that key. Notes you add are marked and can be deleted. Sample notes stay until **Reset library**, which puts the sample set back and removes notes you added. If the browser refuses storage, the page says so and keeps the notebook in memory until reload.

Data flow: a question or a new note becomes a word list, every stored note is scored, the closest note is quoted, and older overlaps are listed beside it. Nothing leaves the machine.

## Additional frontend features

- **Light & Dark Field Mode**: Toggle between warm archival paper and dark mode (persisted under `echo-theme`).
- **Live Notebook Overview**: At-a-glance counts for total notes, projects, decisions & fixes, pinned notes, and user-added notes.
- **Ask Enhancements**: Match-strength indicator, matched keyword pills, recent question history (`echo-history`), one-click quote copying, and `/` keyboard shortcut to focus search.
- **Drafting Tools**: Quick note templates (Bug, Decision, Meeting), live character counter, and live overlap preview while typing.
- **Note Reader & Editor Modal**: Click **Read & connections** (or **Open**) on any note to read the full text, pin/unpin it, edit user notes (or copy & edit sample notes), and explore overlapping notes discovered by Echo.
- **Library Filtering, Timeline & Backups**: Filter by search text, project, kind, pinned status, or user-added status; sort by newest, oldest, or title; switch between **Cards** and **Timeline** views; and **Export JSON**, **Export MD**, or **Import JSON**.

## Sample walkthrough

The sample library has two projects that share a wake-up failure. **Silt** (March 2026) recorded a fix. **Gleam** (November 2026) has the same shape of failure and does not record a fix. A Gleam question shares more words with the Gleam bug report, so that report is the answer. The Silt fix is older and is not the closest match, so it shows under Forgotten knowledge even though the question never said "Silt".

1. Open the page. The library lists 10 sample notes, including Silt and Gleam.
2. Ask `Why does the Gleam session drop after the probe wakes?` (or use the first example button).
   - The answer quotes **Gleam session drops when the probe wakes** (Gleam, bug report, 20 November 2026) and names that source. The quote includes the stale session token and the dropped samples.
   - Forgotten knowledge leads with **Silt wake-up fix recorded**. The reason says it shares words with the question, it is an older Silt note, the closest match is Gleam, and a fix recorded there may matter. The quote includes the session-token refresh, the sequence window of three, and the 800 millisecond wait.
3. Ask `What decision was made about lengthening the sleep timer?`
   - The answer quotes **Decision: do not lengthen the Silt sleep timer**, including the battery reason and the token refresh.
   - Forgotten knowledge includes the older **March engineering sync**, where lengthening the timer was only a suggestion.
4. Ask `When is the office picnic?`
   - The answer says: "Nothing in the library shares enough words with that. Echo will not fill in a fact." There is no quote.
5. Add a note:
   - Title: `North lot Gleam failure`
   - Project: `Gleam`
   - Kind: `Bug report`
   - Note: `The probe wakes and the session token is stale. Packets arrive out of order and the survey drops samples.`
   - The note appears in the library with **Added by you** and **Delete**.
   - The answer quotes the existing Gleam bug report as the closest stored note.
   - Forgotten knowledge again includes the older Silt fix, which this new note did not name.
6. Choose **Delete**, then **Confirm delete**. The note you added disappears. Sample notes stay.
7. Add a note again and reload the page. It is still in the library. The key in this browser is `echo-notes`.
8. Choose **Reset library**, then **Confirm reset**. Notes you added are removed and the 10 sample notes are back.
