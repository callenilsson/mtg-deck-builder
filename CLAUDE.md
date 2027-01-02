# MTG Deck Builder — notes for Claude

Commander (EDH) deck builder used by the owner and their partner (and friends) to build decks together.
Plain static site, no build step, no framework. Live at https://callenilsson.github.io/mtg-deck-builder/
(GitHub Pages serves `main` as-is). Only Claude edits this repo. Read this file first in every session.

## How we work
- The owner talks to Claude from a phone (often speech-to-text): read loosely ("ipod slide" = the cover
  flow in the card view, "dick" = deck, "base" = phase…). Decide sensible details yourself; ask only when
  a choice really is theirs.
- Every finished change is published right away (`./deploy.sh "what changed"`), then summarized in plain
  words: what they will see, where, and anything to check on their own device. No jargon, no code talk.
- They often send new requests while you work: finish or park the current step, then handle them all.
- Looks matter a lot: clean, calm, consistent, nothing overlapping or cut off, no sudden jumps, smooth and
  snappy animations, no distracting colors (gold = active/important only).
- Speed matters: the app must show things immediately. Never block drawing on EDHREC or Scryfall:
  draw right away with what's known and show quiet placeholders (blue-grey cards, "…", skeleton tiles),
  then fill in when the data arrives, without jumps. Only wait on EDHREC where its numbers are the
  content itself (e.g. picks in Add cards), and fetch it only when that view actually needs it.
  Reuse caches (EDHREC pages, prices for 3 days, card data) and keep Scryfall under its rate limit.
- Keep things simple. No backups (git is the history). No GitHub Actions. No extra services.
- Tests live in `dev/tests` (never only in a scratch folder: those get wiped); run them all together with `node dev/run-tests.mjs`.

## Screens it must work on (test these after layout changes)
| Device | Size (CSS px) | Notes |
|---|---|---|
| Small phone (iPhone 8 / SE) | 375×667 mobile | iOS Safari + Home Screen app; no Fullscreen API on iPhone |
| Regular phone | 390×844, 412×915 mobile | Android Chrome, installable app (manifest.webmanifest) |
| Pixel 10 Fold folded | ~412×915 mobile | same as regular phone |
| Pixel 10 Fold unfolded | 884×916 mobile | "compact" mode: touch, bar at the bottom, commander panel starts folded |
| Phone sideways | 844×390 mobile | short landscape: slim icon rail on the left; card view puts art left, details right |
| Desktop | 1440×900, 1920×1080 | mouse: hover, drag handles, ctrl+wheel zoom; the same layout as the unfolded Fold |
| Ultrawide | 2560×1440, 3440×1440 | nothing stretched or lost in the middle |

Plus every **Interface size 40–200%** (both sizes are set at the foot of the open commander panel, `#sizes`, always in sight there: the owner wants no Size button or window). Rules that keep this working:
- The unfolded Fold is the example for every screen (the owner's wish: the same layout everywhere). The bar at the bottom (the dock, `body.dock`) is on all of them; only phones held sideways and windows just as low (`LAND_Q`) have a slim rail instead.
  There is one side panel: the commander panel (left, vertical), opened and closed by the dock's commander button, so it has no Decks, cloud or fold button of its own. Folded it takes no width. Touch screens start with it folded, computers remember it (`panelOpen()`).
  It looks the same on every screen, decided only by its own width, never by the device (the owner's wish): the commander card is at most 284 px (at every interface size, pictures never follow it), and from 556 px (`PANE.wide`, `#top.wide`) the card types stand beside it. It can be dragged up to 65% of the screen (`paneCap`). On phones (`body.drawer`) the open panel slides in over the cards; its edge can be dragged there too (`UI.drawW`), up to a strip of the cards.
  Both edges you can drag (the panel's, and the one between pool and deck) are one piece of code and one look on every screen (the owner's wish): `dragEdge` in layout/panels.js, `.edge` in css/header.css, the panel's width = `--pane`. Never give one of them, or one device, colors or behavior of its own.
- Every button is always in the bar, on every phone and at every interface size (the owner's wish: nothing may disappear when the interface gets bigger). `fitDock` packs it by the width of the screen only (`DOCK_TIGHT`), then lets it follow the interface size as far as there is room; far beyond that the tools get a second row (`.two`). The tools are never in the commander panel too, except on phones held sideways. Test: dev/tests/views.json.
- Scroll bars look the same everywhere: thin and gold (css/base.css for a mouse, board/scroll-bars.js for touch).
- The card view: everywhere but on phones held upright the card stands large on the left and stays there, everything else scrolls on the right (`SIDE_Q`, `flowSize` measures the room). On upright phones a smaller card follows along at the top of the settings (`#edMini`).
  Wide screens show the neighboring artworks whole (`flowSize`: the card at most 42% of the room; `placeCards`: roomy). Beside the card stands only what the card doesn't say itself: no type, rules text, cost (the owner's wish).
  The owner's rule: whatever you change, you see the card at the same time, and the button to use it is always in sight. Test: dev/tests/look.json, on all screens.
- One slider, one piece of code (the owner's wish): the card view's row and the one in Choose examples are both described by a small object (`CARD_ROW`, `EX_ROW`); `syncRow`, `placeRow`, `rowAt` (coverflow.js) and `swipeRow` (swipe.js) do the work for both. Never give one of them behavior of its own. Test: dev/tests/ex-slide.json (real touches).
- A card's place on the board is empty while its card view is open (`emptySpot`); whatever happens it comes back: `closeDetail` waits at most a moment for saving, `spotsCheck` looks once more afterwards, a tap on an empty place brings the card back (`spotsBack`). Test: dev/tests/spots.json.
- One view for a card's artwork (the owner's wish: intuitive, nothing twice; there is no AI window any more). The row (cover flow, with its reflections: the owner loves it) holds every printing, yours, the ones from other decks, and one card for each artwork you made (however many pictures were drawn for it).
  **Make new artwork** (`#artNew`, `makeHTML`, `makeNew`: a new card pops up in the row, starting as the one in the middle, which never changes; it glides in as in one swipe, `partFrom`, calm on purpose: the owner found a card turning over too much, and only then a phone scrolls on to the settings) stands at the top beside the card, right under the name and Find art: one ordinary button (no info box: the owner didn't like it), the same words and place on every card of the row (the owner's wish: nobody should overlook it, nothing jumps when you swipe). The bar at the bottom (`#dvBar`, `barHTML`) has only **Use this artwork**.
  From the top: the name, the facts (EDHREC, on time, price, links: `#dvInfo`, on every card of the row, also with your own artwork: the owner's wish), Find art, Make new artwork, the settings.
  A printing has no settings; only one of yours (`mineNow`) does, whose place is under the button. Under a printing the same stands there grey (`drawOff`, `#dvOff`: only a picture of it, a tap points to Make new artwork; the owner's wish: you see what you can do, and what comes first).
  Download and throw away stand under the artwork, right of the bar you slide with (`toolsHTML`, `#flowTools`; their place stays free under a printing). Your own cards have a fine gold frame in the row, brighter on the one that is on the card (`.used`), a pale one from another deck (`.lent`).
  Changing it never moves the picture on the card (`placeFor`; it only grows where a part would stay empty, and going back gives exactly what was there). What the picture covers (`V.mode`, `.ed-kinds`) comes first and is always there, also under Text (the owner's wish: one never depends on the other). The other settings are in two parts (`V.tab`, `editHTML` in card-view/panel.js): Picture (what it covers = `V.mode`, `setMode`; Full art works at once with the card's own art; Change original (with the original card's picture beside it) = `pickOpen`, `V.pick`: the row itself becomes the place to choose (the owner's wish: a list of small pictures would be far too long with 400 artworks), only printings, each with your picture already in it (`pickFaces`), with Find art; Use this original / Cancel; then your artwork stands right beside that printing; Upload, My pictures; the AI under it) and Text (name, stats, and for full art the boxes and the rules text).
  A finger (mouse, wheel, pinch) moves the picture only on the picture itself (`#artHit`, `onArt`): in the art window the rest of the card slides the row, a picture that covers the card takes all of it (the owner's wish). Test: dev/tests/art-slide.json (real touches).
  Yours stand right after the printing they came from, the newest first (`entries`, `newCustFrom`). A new one nothing was done with (`isBlank`) is never saved and asks nothing. Test: dev/tests/ai-buttons.json presses every button like a finger would; add new buttons there.
- Card pool and deck each fold away completely (`UI.view` "both" | "pool" | "deck", layout/view.js) with the Pool / Both / Deck switch, at the bottom left on every screen (the owner's wish):
  in the dock, else at the foot of the rail (`#viewSeg`; a phone sideways has room for one button that goes on to the next); or drag the divider to an edge. One side alone and both sides each
  remember their own card size. Code that measures or animates tiles must cope with a hidden side (no size): use `zoneHidden`.
- All decks of all people are in the Decks window (Decks button in the panel, rail and dock), never in a side list. The names at its top (`#deckWho`, `DK_WHO`) show one person's decks with one tap; the banner on a friend's deck opens it on that friend.
- Never a sideways page scroll. Controls that don't fit step aside by measuring (see
  board/panel-tools.js `fitPanelTools`), not by fixed breakpoints: the interface size changes everything.
- Under each side's heading the card types stand by name (board/jump.js; no icons, the owner found they say nothing); a tap goes exactly there. Heading height = `--ph-row` + `--ph-tools` + `--ph-jump`. Test: dev/tests/jump.json (also the card types table; tokens have their own line there, never in the totals).
- Add cards stands at the top of each side (`.ph-add`), so newcomers see it and know where the card goes; nowhere else (besides the dashed tile at the end of each type). In its search a card whose name fits is never hidden silently: outside the deck's colors or the chosen type it comes in its own part with the reason (`leftOut`), and misspelled names are guessed (`nearNames`). Test: dev/tests/search.json.
- Stats is one window for the old Stats and Simulate (the owner's wish: clean, pedagogical, not too much, or nobody uses it). The commander panel keeps only the card, count and value, build around, card types, colors and the two sizes; nothing else goes back there.
  It is made of questions in plain words (`ST_Q` in sim/pages.js), each with a tile (number, short words, tiny picture, ✓ or !) and a page: one sentence, one picture, what helps (no Next button: the owner found it unnecessary). On wide windows tiles and page stand side by side (`stFit`), on phones one after the other. Each card (the hardest to play on its turn first, the same odds as "on time" in the card view) is the only list; cards stand nowhere else twice. New numbers become a question, never an extra block on a page that has enough.
  Always "72 of 100 games", never percent; a hundred games = a hundred dots. Colors: green good, amber missing, grey-blue the rest, gold only what you chose. Only what the simple games can really tell (lands, colors, ramp, when cards come): no damage or winning numbers, and the page Watch a game says so.
  Enough mana = 4 or more on turn 4 with all ramp counted (the owner: it is about mana, not lands) and fewer than 7 lands drawn by turn 5; best number of lands with ~10 ramp is then about 36, without ramp 40+. Mana that grows (`f.more`) is only mentioned.
  Two groups, always told apart (the owner's wish): **Stats** = counted from the cards or exact odds, always the same; **Simulations** = from the played games (`sim: true`). Every page says above its question which it is, and at its foot what it leaves out (`not`, `stRule`: "Only a rule of thumb"): combos and the like may solve what the simple games can't see.
  Above the simulations: how many games (a field you type in, 1 to `ST_MAX`) and **Simulate** (the owner's wish: you see what happens and why); it also plays by itself when you open Stats.
  It opens at once, the numbers settle while the app plays (`stMorph` changes only what differs). A card opens above it, and a changed deck is played again (`stFresh`). Test: dev/tests/sim.json.
- Print (modals/pdf.js): choices first (paper A4 / A3; card backs: none, Two-sided, Fold over), then how to print it (100%, 300 DPI, which edge: changes with the choices), the sheets beside or below. Gold there only for what is chosen, never for a row of the how-to (the owner wondered). One plan in millimeters (`printPlan`) makes the preview and the PDF; never place anything in only one of them.
  Two-sided is always made for "flip on long edge": on lying paper (A3) the backs are mirrored top to bottom and stand on their head. Fold over = front and back beside each other, cut as one piece, folded and glued (for printers that can't print both sides). A double-faced card is printed as two cards, each with the normal back, to put in one sleeve (the owner's idea); the same card on both sides (reversible printings, e.g. Secret Lair's Sol Ring) counts as one card: always ask `otherSide(c)` (core/cards.js), never `c.back`. "How to print it" is always open and short (the owner's wish: compact, nothing to fold, no print shop advice, no "test first": only one line for each setting; the bar on the sheets says itself that it must be 5 cm); the number of sheets stands under the title, always in sight (`printSumHTML`); the button for your own back is always there, large. Printing on a phone: a PDF made here opens as an empty page in Android Chrome (never open one in a tab), so Android prints the sheets themselves (`sheetsHTML`, `#prSheets`, `window.print()`), in real millimeters from the same plan; iPhones get the PDF in their share window; computers print the PDF. To see what comes out: the step `{"pdf": name, "paper": [210, 297]}` of dev/cdp.mjs, then measure it. Magic's back is loaded from Scryfall when needed (`magicBack`, else `ownBack`), never in the repo or Drive. Test: dev/tests/print.json.
  Your own back (the owner's wish; Magic's is the default): `d.cardBack` (data/card-back.js, `backOf`, `ownsBack`), a card of its own in the deck, so the card view (`kind: "back"`, always `mode: "whole"`), the AI, My pictures, other decks' art and saving work with it like with any card. Opened from Print and from the commander's card view (one button each, the same view: the owner left the place to us); shown on the Play table too (`plBacks`). Whoever lists a deck's cards with pictures must list it too. Test: dev/tests/back.json.
- A number of cards in the deck always counts the commander (`inDeckCount`), in the deck's heading too (the owner saw 99 and 100 side by side).
- What goes where: the bar at the bottom = the whole deck and what you see; a side's heading = only that side's own search, order and filter. Both headings are always equally tall.
- The Pool / Both / Deck switch and Mine / Both / Theirs in Play have the same pictures (`VIEW_ICO`, layout/view.js; the owner's wish); in the dock they stand above the words, like every button there.
- Play (`.r-act.gold`, the only one among the tools) and + Add (`.ph-add`) are solid gold (the owner's wish: they should stick out).
- The dock from the left: which deck (Decks), this deck (commander), what you see (Pool / Both / Deck); tools on the right (the owner's order).
- Elements zoomed by `--uiz` (interface-size.css) inside unzoomed containers: margins that must match
  unzoomed padding are divided by `var(--uiz)`.
- Pinch and ctrl + wheel resize cards the same way on the board and in Add cards (`pinchCards`, layout/toolbar.js); Add cards follows the board's size until you pinch there (`UI.addZoom`). Test: dev/tests/tokens.json.
- "Find all" at the tokens (`addAllTokens`, board/tokens.js) adds every token the cards of that side make, one of each, and says which cards it found none for.
- Card size slider: 100% on phones = ~70% of a column; max = the widest column (`updateZoomMax`).

## How the code is put together
- `index.html`: page markup + the ordered list of `<link>`/`<script>` tags. **Load order matters.**
- `css/*.css`: one cascade split into files, in the order listed in index.html.
- `js/**.js`: classic scripts (not modules). They share one global scope, so any top-level
  function/const in one file is visible to the others. Each starts with `"use strict"`.
- Rule: code that *runs while a file loads* (top-level calls, IIFEs, `setTimeout(fn)`) may only use names
  from that file or earlier ones. Startup calls belong in `js/app/main.js` (loaded last).
  `node dev/check.mjs .` verifies this (deploy runs it).
- Each feature file holds its own state, drawing and event wiring; `app/main.js` only starts the app.
  Every file starts with a one-line comment saying what it is.
- `node dev/inventory.mjs .` lists every top-level function/const/statement per file (find where a name lives).
- Listeners on the same element+event run in registration (= load) order: card-view/swipe.js must stay
  before card-view/art-gestures.js and card-view/events.js.

## Where things are (js/, in load order)
| Folder | Files |
|---|---|
| core/ (no app state) | constants, icons (`I`), dom (`$`, esc, toast), cards (mana, qty helpers), prefs (`UI`), keep (`aiKeep`: encrypted store on the device), identity (who/owner, `guard`), screen (`isPhone`, compact), images (IndexedDB art, image loading) |
| data/ | scryfall (`sf`, rate limit), prices, edhrec, game-changers, decks (`S`, merge, load/save, `cur`), deck-actions (lock, move, qty, remove), card-back (the back of the cards), files (JSON backup/import) |
| app/ | render (`render()`), deck-list (the Decks window: everyone's decks), header (commander panel + its rail), welcome (no deck / sign-in), install (Home Screen), update (new version check), main (startup) |
| stats/ | info-bubbles (`?`), roles, math (hypergeometric), colors (mana sources, castability), panel (the commander panel’s card types table, colors, Game Changers, foldable sections) |
| board/ | flip, scroll-bars, suggestions, sorting (per-side sort `UI.sorts`, filters `F`; locked cards always first, drag stays inside its group), panel-tools (each side's Search / Order / Filter; Move all at the end of the Filter menu), tiles, tokens, board (`renderBoard`), jump, hover, drag, clicks |
| layout/ | panels (divider, commander panel width), view (which sides show, the dock), toolbar.js (card and interface size, pinch), scrims |
| modals/ | add-cards (open/render), add-cards-search (load/events/commander), confirm, pdf (preview, Download PDF, Print) |
| card-view/ | state (`V`), flights (open/close animation, empty board spot while open), panel (window + details), coverflow (3D cards, dealing), prints (artworks), versions (customizations), swipe, canvas (drawing), full-art (the app writes the text over a picture that fills the card), art-gestures, events (buttons/keys), save |
| drive/ | auth (token, renewal, Picker, `dfetch`), sync (pull/push/poll, safety copy, activity log), card-pics (the pictures on cards, outside the deck file), panel (the one Google Drive window: clouds in the panel, rail and dock + status under your name in the Decks window, warning bar) |
| sim/ | Stats, the window with everything about how the deck is built and plays: engine (`simGame`, one game by simple rules with colors, ramp, land search and card draw; `simRun`, many in small bites), pages (`ST_Q`: every question with its tile and its page; `stFacts` = what is simply counted), window (`SM`, `openStats(question)`, number of games `UI.simN`, `stLands` = other numbers of lands) |
| play/ | the Play table: state (`PL`: zones, undo, every action), table (places `PG`, camera `PCAM`, card elements, bar, turn/life/dice row), drag (tap, double tap, hold, drag, pinch, pan), dice-3d (the die's shapes and drawing), dice (dice on the table), links (cards attached to cards), tokens (the tokens spread out like a hand; finding any other token), pick (several cards at once), versus (against another deck), panels (card buttons, library, lists, tokens), anim (gather, shuffle, deal, fly back), keep (the game survives a restart), open (open/close, buttons `PLA`, keys) |
| ai/ | deck-text (the deck as text; the copied review prompt), shared (what both windows have in common), openrouter (login, what's left, pictures, words), pictures (each card's art `ART`, the drawing line `AIQ`, the button on the deck, the Pictures page: from the pill, the studio and the cloud window), drive-pics (the pictures' folder in Drive, size of the deck file, making room, the credit button), studio (the AI in the card view: drafts in the row, the box you write in, `AS`), examples (choosing examples for it: any Magic card, your art, `EX`), reuse (custom art in every deck), changes (what the chat may call; checking, doing and undoing a list), chat (Ask AI, `CH`) |

AI (OpenRouter, straight from the browser with the user's own account; there is no server; the owner chose one service only, so no Gemini keys any more: Google's AIs are reached through OpenRouter too):
- The key is handed over by OpenRouter's login every time and lives only in `AI.key` (memory). Never store it, log it, put it in an address, Drive, the repo or a test; sent only to OpenRouter, in a header.
- OpenRouter (openrouter.js): "Connect with OpenRouter" opens its login in a small window of its own, like Google's (the owner's wish: the app stays just as it was; `orWindow`, PKCE). `login.html` is where OpenRouter sends that window back to: it hands the code to the app (BroadcastChannel and opener) and closes; the riddle's answer stays in the app.
  Where no window can open, or with "Log in on this page instead", this page itself goes there and comes back (`orLogin`, `orReturn` first thing in main.js, `orComeBack` opens the same window again; only the riddle's answer waits in sessionStorage, for this tab).
  You choose who paints in the studio (`OR_PICS` first, the rest from its list; `UI.aiPic`); a setting a model doesn't take is left out (`orCan`), costs are exact (`usage.cost`, last ones in `UI.aiCosts`).
  Nothing has to be saved before logging in (the owner's wish): the open card with all you changed is set aside, encrypted, and is there again afterwards (`viewKeep`, `viewBack`, card-view/save.js).
  One press goes there, also in the card view (the owner's wish: never two connect buttons). Pasting a key is only offered after a login that failed (`orFailed`). What's left comes from OpenRouter itself (`orLeft` → `AI.left`; its docs disagree on whether a login's key may read it: if not, the window shows what was used).
  Conversations are kept as {role, parts} (`contents`): `orMessages` and `aiWords` translate. Test: dev/tests/openrouter.json (fake-openrouter.js stands in for it). The real one can't be reached from the sandbox.
  Everyone pays for their own use, so nothing that costs money may run without a press on a button (send, Draw this, a list's Yes).
- One AI, two places, chosen with the owner: the card view (one card's pictures and the talk about them) and the deck chat (the whole deck). Same key, same cost counter.
- The chat's model: `OR_CHAT`, best first, always a Gemini (the owner's wish); the next one is used when one is gone, at last the newest on OpenRouter's list (`orNewest`): nobody should have to update the app because models change. No prices typed in anywhere (the owner's wish): `aiPrice` knows only what the last real picture cost (`orLearn`), 0 = show nothing.
- Pictures are drawn in the background (`artDraw` → `AIQ`): any number, up to 20 at once, fewer when Google says slow down (429); the windows never block. A version is only a request until `state: "ok"`;
  `from` = what it started from, `artBase` finds the nearest ready one. Every request is built fresh (`artParts`): start picture, photos, the talk so far, the wish.
- Three kinds, named by what the new art covers (chosen with the owner): "frame" = Art window (the real frame and text stay), "full" = Full art (covers the card; the app writes the real text: full-art.js), "whole" = Whole card (frame and text are in the picture; the AI can misspell, a typed name / power-toughness is written over: `V.baked` = what the AI already wrote into it). The same choice (`V.mode`) says how the picture lies on the card and what the AI makes next.
  From a picture that already is a whole card (or a borderless print, `artIsWhole`) the AI leaves frame and text out when it makes the others.
- The AI box (`#dvAI`, studio.js) stands under Picture. It starts from the card in the middle (`asFrom`; × on "This card" = from scratch). One artwork = one card in the row = one conversation (the owner's wish: Draw never adds cards to the row): what it draws lands on the card you are working on as soon as the first is ready (`slot.wait`, `draftPut`, `draftsSync`), all pictures drawn for it stand in the chat and a tap puts one on the card (`draftShow`; from the second on each says "Version 2 · Continue from this", the chosen one in gold "✓ Continuing from this", the same number stands above the text field: `asNums`, `.as-go`; the owner's wish: impossible to miss; `v.chat` says which belong together, `s.shown` which one is on it). Only Make new artwork makes another card.
  Such cards (`slot.draft` = the picture's id) belong to the card's art (ART) and are stored with the deck only once used or changed (`buildViewCard`, `draftSaved`). Throwing the card away takes all its pictures.
  Examples for the AI: Artworks (`picsFor.add`, examples.js: real cards always whole, as people know them, never only the art (the owner's wish); a tap opens all artworks of a card in the same slider as the card view; your own art in its own part, drawn by AI and uploaded apart; what you chose at the bottom, numbered; printings are kept as "p:" + id in `s.pr`), Upload, Link (`asLinkAdd`: read like an upload when that site allows it, else the link itself goes to the AI, "u:" + address). They are numbered under the text, and the prompt says which is which (START PICTURE, PICTURE 1…). The whole chat goes along (`artTalk`, only cut above `TALK_MAX`, and then it says so); at most `AS_PHOTOS`. Examples stay on the device (the owner's choice) for two months; what is made or uploaded for a card goes to Drive. No suggestion buttons (removed by the owner). 
  At the end of the chat a swipe goes on with the card view (never `overscroll-behavior:contain` there; test: dev/tests/chat-scroll.json). It looks like any AI chat, in the order of Copilot in VS Code (the owner's wish; no Talk button): it says hello before you write; one field (`.as-comp`) with the pictures the AI gets and + on top, your words, then Draw / Chat (`asMode`), which AI (one tap opens the list, one chooses; always one picture at a time: the owner found "pictures at once" too much), and the round send button; Enter sends on computers.
  One conversation per artwork (the owner's wish): Make new artwork starts a new one with nothing from before; going back to a picture the AI drew brings back the one it came from (`v.chat`, `s.chats`, `asChat`).
  Right under send: what it costs and what is left of your credit (gold when it doesn't cover the next press). Under the AI's latest answer: Draw this. Only one small menu is open at a time (`asMenu`, `AS_POPS`).
- My pictures (`openPics({s})` on the card, `openPics({s, add: []})` = examples for the AI; `picTake`): every picture can be used on every card; one from another card joins as a copy (`v.copy`). Taking one also saves (the owner's wish: fewer steps). The page with all pictures has the storage at the bottom.
- Custom art belongs to the card, for everybody and in every deck (reuse.js; the owner's rule: no pop-up, it just shows): a card you add gets the art somebody already made for it (`withOurArt`; your own decks first, the newest; not on cards you play many of),
  and the card view shows everybody's versions beside the printings (`lentSlots`: `slot.lent` until chosen or changed, then this card gets its own copy with `of` = where from and `by` = whose, so it is never stored twice). The other deck never changes. A gold "Your art" button under the flow leads there.
  The pictures window starts with everything of this card, whoever made it, then this deck, then the rest; it can be searched. Small wide pictures of a commander go through `artPic`. Test: dev/tests/reuse.json.
- The pool is called "Pool", not "Card pool" (the owner's wish; only the AIs are still told "card pool", so they understand it).
- No edit button under the cards (a tap on the card does the same) and no Paste button (Ctrl + V works): the owner's wish.
- The deck chat never touches a deck. It calls `suggest_changes` / `draw_art`; the app checks every line (`changeSteps`), shows it, and does it only on Yes, with Undo (`runSteps`). Locked cards never move. In someone else's deck those tools aren't offered.
  `contents` must go back exactly as it came (`orWhy` = what the model thought), roles alternating, every functionCall answered: a failed question is taken back whole.
- Text from the AI is escaped before it's shown (`aiMD`); `[[Card]]` becomes a button (`aiPeek`).
- Where pictures live (drive-pics.js): `MTG Deck Builder / Pictures / <card> / Version 3 - Calle - Squirrels.jpg` in the library owner's Drive (one folder per card, the owner's wish: easy to use again; `cardDir`, marked `dir: "card"`, all found with one request). `cardsHome` moves pictures from the older person/deck folders once (`by: "card"` on the Pictures folder) and gathers the empty ones in "Old folders"; it never trashes a folder, since the app can't see what else is in it. The owner's own (AI-made and uploaded, `v.mine` = uploaded, added when its card is saved: `ownPics`) go there at once.
  Friends must have nothing to do (the owner's rule: plug and play): they never pick a folder and nothing is put in their Drive. Custom art stays forever, everybody's, on a card or not, until somebody throws it away (the owner's rule):
  friends' pictures travel with the deck file (`libUpload`; the file lists them in `DS.art`, thrown away ones stay listed as `x`; `v.gid` = "lib:" + key means Drive surely has it), and the owner's app also copies them into the folder
  (`friendPics`, files marked `mtg: "card"`, each once, at most 40 at a time). Signing out first saves what is only on the device (`artUnsaved`). The only thing Google can't do without: everybody confirms the deck file once in Google's window,
  which opens by itself at the first sign-in (`driveConnect`; checked December 2026: with drive.file only the person can give an app a file). Signing out doesn't take the permission back at Google, or they'd have to pick again. Files know what they are by `appProperties.mtg`, so they may be renamed and moved.
  How the pictures on cards reach everybody: see Pictures below.
  On the device (`aiKeep`, encrypted, IndexedDB "mtg-ai"): pictures that aren't in Drive yet for as long as it takes, conversations two months, the others a week; never the key; gone at sign-out (`aiForget`).
- A Claude subscription can't be used inside this app (Anthropic's terms: other apps need an API key).
- Full art's text is automatic until you change it (`V.look`, saved with the version as `look`: a = how solid the boxes are, s = size, c = color, t = own rules text; `lookSet`, `lookHTML` in card-view/panel.js; `UI.fullA` = the see-through new ones start with). Test: dev/tests/look.json.
- Uploading, pasting, renaming and power/toughness work without any AI. Without a login both windows offer a text to copy into another AI app.
- Test: `dev/tests/ai.json`, `dev/tests/ai-drive.json` (a pretend Drive), both only "ok:" lines (fake-openrouter.js stands in for the AI).

Play (`openPlay()`, the Play button): a full-screen table for practising with the deck. No rules, nothing is ever refused.
- Its game (`PL`) lives in memory only and holds references to the deck's cards: never call `touch`/`save` from js/play. Only
  preferences are kept: `UI.playDice` (the hint about dice was shown), `UI.playDieDrag` (dragged a die once), `UI.playDieC` (one color for all new dice; unset = mixed; `DIE_COLORS`: only ever add at the end, `DIE_SHOW` is the order shown).
- Change the game only through `plAct(() => …)`: it takes the undo picture, then `plDraw()` lets every card glide to its place.
  One element per visible card for all zones; positions on the battlefield are 0–1 so they survive turning the phone.
- Mulligan and Restart (`plStaged`) change the game at once and only then show the animation, so undo is one step.
- Flights (`plGather`, `plReturnFlight`): one WAAPI animation per card, transform only, capped by `plCap()`; a tap skips (`PLFX`).
  Never animate opacity on a `.pf` itself (it flattens the 3D and the backs disappear): fade its faces.
- Purpose: trying out a deck before printing it, not a full online Magic. Add a feature only if it can't already be done well by hand (the owner's rule).
- Few options on purpose: no counters, only dice (`PL.dice`). A die's shape follows its number (`dieFor`: d6, d8, d10, d12, d20) until you choose a kind or roll it (`d.s`);
  Roll always rolls the die you see. The player decides what a die means. Above 20 the d20 shows the number itself.
- The table is endless: `PCAM` {z,u,v} is the camera, `PG.bf` the window on screen, `PG.vf` the start area as the camera shows it (positions 0–1 are
  in it and may go outside). Hand and piles never zoom. New cards that land out of view bring the camera (`plShowCard`).
- Layout: top bar = leave, undo + redo, untap all, restart (asks first; also offers the last game) on the left; Mine / Both / Theirs (an empty place when alone), versus, "?" (how it works) on the right: nothing in it moves between the modes (the owner's wish). No "…" menu (the owner found it confusing): everything lies where it belongs.
  The dots on the hand (`plHandTools`): sort, discard all, shuffle in (Mulligan is only offered with the opening hand). No zoom buttons and no card size: pinch, wheel, double tap the empty table; a small button (`#plFitBtn`) shows only while cards are out of view. Life, dice and Next turn sit by the piles (`#plGame`, `plFitGame`, `plLives`; one life box alone, two in the same place against another deck; a grid that always fills the whole row), at the bottom right on every wide screen, also a phone held sideways.
  Piles (`PL_PILES`): exile, graveyard, tokens, command, library, most used furthest right. No land pile (the owner removed it): lands lie on the table like any card.
- Attached cards (links.js): `k.on` = the card it hangs on, always the front card (no chains). Use `plXY(k)` / `plBfPos(k)` for a card's place, never `k.x` alone.
- Hand: each card lies over the next one, so the printed cost in the corner stays visible (no extra cost icons: the owner removed them). 
- Reading a card is the same everywhere: a tap picks it and it grows at its place to `PG.up` (`plGrown`, `plGrownAt`: table, hand, tokens, commander), fast (the owner's wish: no waiting), with its buttons beside it; holding a finger on it does just the same, and so does the mouse on it (`plHover`; the owner's wish: no difference between hovering and a click, a click only makes it stay). In the hand the place in the row counts, so the mouse goes along it from card to card.
  Only piles and lists, where a click does something else, show the card beside them (`plPeekOn`, `plBeside`). There is no second, bigger zoom (the owner removed it). On the table a double tap must never show the zoom: there growing starts `PL_TWICE` after the FIRST press, and the second press stops it (`plDown`, `PD.twice`: recognized by place and time). In the hand, the spread out piles and the command zone it grows at once (the owner's wish: no waiting); a second tap plays it from there.
- A finger that slides along a row (hand, tokens, graveyard, exile) leafs through it: each card grows as the finger passes (`plBrowse`, `PD.browse`; the owner's wish: cards in the hand were hard to see); up and away takes that card along, letting go leaves it big. So sideways never moves a hand card on touch: up and back down puts it elsewhere. A row longer than the screen turns instead, like the slider in the card view and with its code (`PL_ROW`, `plTurnPlace` in tokens.js; `setPos`, `glideTo`, `throwRow` in card-view/swipe.js; the owner's idea): the card you are at is always the big one, it glides on when you let go and settles on a whole card. The mouse needs no click for that (the owner's wish): the row goes along with it, first card at the left end, last at the right (`plSkim`), the wheel goes on by one; press and drag always takes the card. A tap beside a big card only makes it small, the next one puts the spread out pile away (`PZ.had`).
- Few buttons by a card, only for what dragging can't do: table = Tap, Die, Face down / Transform, Copy; command zone = its extra cost; graveyard and exile = Hand, Exile / Graveyard; hand and tokens = none (a card with two sides: Transform). No Play button anywhere (the owner's wish: double tap or drag), no More window.
- Graveyard and exile open like the hand, not in a window (`plPileOpen`, `PLT.z`, zone "fan"); they stay open however many cards you drag out; while dragging, their bar (× = only puts the row away, All to hand, Shuffle all in, Exile all: a button with a word always moves the cards; "Back to hand" for closing misled the owner) becomes a "To your hand" place, and a card dropped among them joins that pile (`plPileOut`). Hand, tokens, graveyard and exile always lie on the same arc, on every screen, and move closer together just like the hand does, the more there are (`plTokPos`; the owner's wish: one logic); only when a fingertip of each wouldn't show any more does the row slide, along the same arc (`plArcAt`). 
  A row that slides opens up around its big card (`plFanAt`, `plLens`; the owner found 80 cards too tight to browse): the nearest rise out of it, larger and further apart, the nearer the further on top (`PLT.fi`; that order stays when the big one closes). A finger moves one card on per `plLensGap(1)`, a throw goes up to 24 cards, a tap on a neighbor glides there; the big card stays in the middle (`plRowX`), with the mouse under the mouse.
  Only the place, lean and size of the cards in sight change, once per frame, each its own layer and one change per card (`el._ir`, `el._is`): measure with the `cpu` / `work` steps of dev/cdp.mjs.
- Undo and redo: `plAct` and born tokens clear `PL.redo`; `plStepTo` moves between the two.
- Tokens: `plSameTok` = same token and same artwork (each artwork is its own); `sameToken` ignores the artwork.
- Several at once (pick.js, `PLS`): hold the empty table, then draw a box (`plBoxHold`; computers also Shift + drag / click); only Tap and Done, everything else by dragging one of them (the owner found a Select button with many options too much).
- Tokens and copies that leave the table are gone. `k.cast` = how often the commander left the command zone (its extra cost is shown, and corrected with − + by the picked commander: `plTaxSet`).
- Tapped cards are drawn at `PL_TAP` (78%) and dimmed so they cover no neighbor: use `plTapS(k)` wherever a card's size on the table matters.
- "How it works" (?) explains the gestures: update `PLP.help` when a gesture changes.
- Animations: a dragged card keeps one size (`plDragScale`); close things with `plHide` / open with `plShow` (never a bare `hidden = true` for something visible);
  several cards that turn or move at once follow each other (`late` in `plLayout`); tokens fly from and to their own pile; every button gives a little when pressed.
- Lists: a finger pulls a card out at once across the way the list slides (`plGrab.way`); along it, hold first. Real touches: test with `touchdragjs`.
- The card back is Scryfall's picture, loaded when the app runs (`--card-back`). Never put a copy of official art in the repo.
- One tap = one card (the owner's rule): a tap on the library draws, again for the next. The dots on it (or holding it) open `plLibTools`: Scry, Mill, Exile, Search,
  Shuffle; Mill and Exile take one card with every press. Scry starts with the top card already picked. No "how many" dialogs.
- Tokens (tokens.js): a tap on the pile spreads them out where the hand is, with the hand's own code: stand-ins with ids below zero (`PLT`, `plC` knows them), zone "fan".
- Dice: the heap in the tray shows the dice you get next; made to be dragged (`nudge` until you did once), a tap also adds one, and so does Die on a picked card. A double tap on a die = one up (`plDieUp1`), Roll is a button.
- Against another deck (versus.js; the crossed swords, "Versus"): both decks on ONE battlefield (`PL.z.bf`), the line between them is y = 0, yours below, theirs above and mirrored.
  Whose side a card is on = where it lies (`plHalf`); `k.p` = its owner, and `plMoveTo` always puts it in its owner's piles. Hand, piles, life, tokens are per player: `PL` holds those of
  the one shown at the bottom (`PL.p`), `PL.o` the other's (null = no opponent, then everything is as without it); `plSwap` trades them, `plSide(p)` finds them. `PL.who` = whose turn (gold edge on that life box, a gold tag on the line,
  the other side a little shaded; no colored backgrounds: the owner found them distracting), Next turn hands over (`plPassTurn`). View Mine / Both / Theirs = `PL.view` + `plVsCam`. Same device, you play both sides: hands are not hidden from each other. Test: dev/tests/versus.json.
- Opening and leaving (`plOpenFlight`, `plReturnFlight`, `plShell`, `plClearSpots` in anim.js; the owner's wish: seamless, nothing clipped, popping up or vanishing): every card of the deck flies (the owner's wish), at most `plCap`; what is partly under a heading comes out from under it (`plClip`, on the face only), what isn't in view comes in from beyond the edge (`plBoardTiles`: `clip`, `out`), and only the places of flying cards on the board are empty; everything else on the board stays and fades with it.
  The ground fades first, the bar, life and piles come after it (and leave before it). Cards start where they really are at that moment (`plSeen`), in the order they lie on each other; `plArc` picks a bow that stays inside the screen. After any change: film it (below) on all sizes, also scrolled, zoomed in and with one side hidden.
- Shadows: every card has its own flat shape under it (`el._sh`, `plShade`), outside the turning part, so it always falls the same way as under the dice. Only moved, turned and faded, never a box-shadow that changes; `t.up` = how far off the table (dragged 1, picked .55); `.low` = right under another card: none, or a pile would get a black edge.
- Pile opening like a hand: `plFanLayers` settles what lies over what before the first card moves (`.fan-on`, `.fan-fly`) and it stays so to the end; cards further along the row than you can see don't fly (`plFanSeen`). A row (hand, fan) keeps its order from the first moment: never lift one card of it over the others for a while.
- Any token (tokens.js, `plTokFind`: "Any token" under the spread out tokens): the pile's own, the often used ones (`PL_COMMON`, usable by name at once, pictures with one request), all of Magic while you type. A tap puts it on the table and it stays in the pile (`PL.xt`) for this game, never in the deck. `plTokList` keeps the elements that are there already, so nothing blinks.
- Zoom: `PL_ZMIN` .15 to `PL_ZMAX` 6. Up close cards on the table get the large picture (`plSharpView`); far out the nearest card counts as touched (`plPick`).
- Board places are never touched while playing. Buttons for actions use `data-pa="name:arg"`.

Styles: css/ files named by area (board.css, card-view.css, commander-panel.css, display.css, …).

## Setup (any machine: Termux, a computer, or a Claude cloud session)
```bash
cd dev && npm install && cd ..        # acorn for the load-order check (needed by deploy.sh)
# Chrome for headless tests: uses chromium / google-chrome if present, else
npx playwright install chromium       # (or set CHROME=/path/to/chrome)
```

## Testing
- **`node dev/run-tests.mjs`** before every publish: runs only the tests that belong to the files you changed (the table `T` at its top says which), five at once, and says only what failed. Usually about a minute.
  Time runs two to three times faster in the pages (`SPEED` in dev/cdp.mjs, `PACE` in run-tests.mjs: real touches and how things move stay at 1); what fails is tried again alone, then at the real speed. More at once doesn't help: the processors are busy then.
  `node dev/run-tests.mjs play views` runs just those. What fails is tried once more alone. Never run the tests one by one; one round at the end is enough, not after every little change (the owner found publishing too slow).
  `all` only after big changes (core/, loading, a new way of storing). A change that is only a word, a color or a size: look at one screenshot, the general sweep is enough (`node dev/run-tests.mjs sweep`).
- A new test: a file in dev/tests + its line in `T`. It must print lines "ok: …" / "FAIL: …"; wait for a state (`until`), not for a fixed time. A new button of an AI window goes into ai-buttons.
- What they cover: `redraw` the board draws only what changed, and rightly · `sweep` every window fits, and headings, rails and dock at every interface size · `views` hiding a side, dock, rail, Decks window · `jump` the card types row and table · `no-scroll` moving cards never scrolls · `duplicates`, `search`, `keyboard` Add cards · `print` paper, backs, real size · `back` your own card back ·
  `anim`, `look`, `pictures`, `card-pics` card view and pictures · `reuse` custom art in every deck · `ai`, `ai-buttons`, `openrouter`, `ai-drive` the AI windows and Drive folders · `sim` · `play`, `versus`, `keep` the Play table · `sync`, `entry`, `sign`, `races` saving and sign-in.
- Saving, merging or sign-in changed: also `PORT=9711 dev/races.sh /tmp/r 6` by itself, twice.
- The decks in every test are made by dev/test-decks.py: drawn pictures (no internet in the sandbox), invented people. `fake-scryfall.js` and `fake-openrouter.js` stand in for the real ones: load them first.
- Looking at things: write `/tmp/t/steps.json` (steps: js, jsfile, wait, shot, clickjs, dragjs, swipejs, pinchjs; see dev/cdp.mjs), run `dev/test.sh /tmp/t W H [mobile]`; `shot` saves PNGs. Several at once: own `PORT=` and folder each.
- Animations in slow motion, picture by picture: a step `{"film": "open", "film_js": "openPlay()", "ms": 1300, "every": 50}` saves `open-0000.png`, … (the number = ms). Look at every one.
- Quick on an older Intel MacBook too (the owner's wish). What costs most, measured: building again what didn't change, measuring right after a change, and painting. So:
  the board keeps the element of every tile whose text stayed the same (`drawBoxes`, board.js: the same card must always give the same HTML), other parts go through `setHTML` / `setParts` (core/dom.js); first measure all, then change all (`glideTile`, `stopGlides`);
  sizes that change while you drag are not inherited (`@property … inherits:false`, css/header.css); endless animations only move, turn or fade something with a layer of its own (never a background, never beside a dashed `outline`: everything around it was painted again 60 times a second);
  no `preserve-3d` and no blur in the cover flow; reflections are only the strip you see. Test: dev/tests/redraw.json (after many random actions the board must look exactly as if drawn from scratch).
- Does something lag? Steps `{"cpu": 6}` (a processor six times slower) and `{"work": "name", "work_js": "…"}` (how much drawing work it took): compare before and after.

## Pictures
- Pictures on cards (drive/card-pics.js). Never store what the internet has: a customized card is drawn again on every device (`drawCust`) from the official card, the user's own picture and the settings;
  such a version has `re: 1`. `storedKeys(d)` = what really has to be stored. The user's pictures travel inside a *pinned* version of the deck file (`keepRevisionForever`); afterwards the file only says
  where each one is (`DS.pics`: picture → version, `DS.pins`: versions the app pinned). A picture leaves the file only after `isPinned` said yes; if pinning fails it just stays in the file.
  Google's rules this rests on: only Editors can read old versions, only pinned ones can be downloaded (`revGet` pins first when needed), at most 200 pinned, unpinning = deleting (`packPins`: spread over more than 110 versions, the smallest are packed together; unneeded ones are only deleted above 150).
  Why so: with the scope drive.file friends' apps can't open other files in the shared folder, but everybody who may open the deck file may read its versions.
- Another save can land between asking for the file's version and downloading it: only when the version is still the same afterwards are its pictures noted as being in it (`drivePull`). A wrong place is found out when the picture isn't there (`PBAD`), looked up (`findPics`) and put right with the next save (`PFIX`); `packPins` never deletes the last version a needed picture is in.
- Show a card's own picture only through `imgOf` / `largeOf` / `custPic`: until it's there they give a quiet empty card (`picBlank`) that is swapped wherever it is shown. Before using pictures in bulk (print, backup): `custsReady`, `needPics`.
- Tests: dev/tests/card-pics.json, and dev/races.sh (its pretend Drive is as strict as Google's).
- Scryfall changed its picture addresses on 1 January 2027 (big ones and artworks are WebP, `normal` JPEG stays). Saved decks can hold old ones:
  show `.large` / `.art` only through `sfPic` (or `largeOf`), load data with `picFetch` / `picJpeg` (core/images.js). Test: dev/tests/pictures.js.

## Publishing
- `./deploy.sh "message"`: runs the load-order check, stamps the build number (+ `?v=` on every css/js so
  browsers fetch new files), commits and pushes the current branch. On `main` that publishes (Pages
  updates in ~1 min). On another branch (cloud sessions often work on one), merge it into `main` to publish.
- Commit identity: 16915094+callenilsson@users.noreply.github.com (set in this repo's git config; in a new
  environment set it with `git config user.email` / `user.name "Calle Nilsson"`). Never a work email.
- The app checks the live build number on start and every 10 min, so installed Home Screen apps update too.

## Standing rules from the owner
- Website deck data lives only in the shared Google Drive JSON; the browser keeps only UI preferences, plus a safety copy
  of changes Drive doesn't have yet (IndexedDB "mtg-outbox", drive/sync.js), deleted as soon as Drive has them, the Google sign-in for at
  most its one hour (encrypted, `keptSign` in drive/auth.js), the game on the Play table (`mtg-play-game`, play/keep.js, one day) and AI pictures and
  conversations (encrypted, `aiKeep`; conversations two months, pictures until Drive has them), so the
  phone may close the app at any time. All of it goes at sign-out. Never store decks or the sign-in readable.
- Data must never be lost or overwritten by an older copy: decks merge by version history (data/decks.js mergeDecks);
  the same deck changed on two devices is combined card by card (merge3). Tests: dev/tests/merge.js, dev/tests/outbox.js.
- Saving rules (drive/sync.js): only what was in the upload counts as saved; every save names the version it is `basedOn`, and whoever opens a version
  checks for saves that slipped in between (`healSlipped`); two versions are combined from the latest one both come from (`findBase`, `fetchBases`).
  After ANY change to saving, merging or sign-in run `PORT=9711 dev/races.sh /tmp/r 6` (three devices, apps killed at random): all lines "ok:".
- Nothing stops you from having a card twice: basics (`canMulti`) count up per artwork, any other artwork or card gets its own tile.
  Cards you have stay visible in Add cards, darkened with a check, and + Deck / + Pool become ✓ Deck (× 2) where you have it (`addWord`; still a button: it adds another) ("Hide cards I have" leaves them out).
- Staying signed in by itself (the owner's wish; drive/auth.js): Google gives an app without a server one hour at a time. `silentSign` asks for the next one in a hidden frame 12 minutes before, on coming back and at the start (`google.html` is where Google answers; that address must be an "Authorized redirect URI" of the client in Google Cloud, which only the owner can add);
  `signTrip` = the whole page goes there and back, at the start, where frames aren't allowed (Safari); else the next tap anywhere (`renewSoon`). Never after signing out yourself, never for another account (`signOn`).
  Only when none of that works: a small note at the cloud (`syncNote`, `placeNote` in drive/panel.js; the owner's wish: no popup in the way, in the corner, at the icon it is about) with one button; under every window and the Play table, × puts it away. Test: dev/tests/sign.json.
- Access is managed only through Drive sharing, and the app is only for the owner's friends: it works with the owner's one library (`LIBRARY.id`, drive/auth.js: the file's id in Drive, the same after renaming, moving and saving; only a new file needs a new id here), nobody can make
  or use a library of their own, and only people who are Editor get in (`noEntry`, `DS.deny`: view-only and not shared stay at the door). Test: dev/tests/entry.json.
- No backups; git is the history. Never commit real decks of other people or any secrets.
- Must work on every screen above, at Interface 40–200%.
