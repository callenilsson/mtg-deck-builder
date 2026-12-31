"use strict";
/* Welcome and sign-in screens shown when there is no deck yet. */
function renderGate(){
  const signed = !!DS.token;
  let body;
  const back = DS.hint, game = plGameKept();
  if (!signed && DS.resuming) body = `<h1>${game && game.open ? "Getting your game back…" : "Loading your decks…"}</h1><div class="gate-spin"></div>`;
  else if (!signed) body = `<h1>${back ? "Welcome back" : "Sign in to see your decks"}</h1>
      <p class="gate-note">${back ? "Google asks for this again after an hour." : "Decks are kept in your group’s Google Drive file and only load after you sign in."}${game && game.open ? " Your game on the table is kept and goes on right after." : ""}</p>
      <button class="btn primary gate-btn" id="gateSignIn">${back && back.displayName ? `Continue as ${esc(back.displayName.split(" ")[0])}` : "Sign in with Google"}</button>`;
  else if (DS.deny === "view") body = `<h1>Almost in</h1>
      <p class="gate-note">The deck library is shared with ${esc((DS.user || {}).emailAddress || "you")} to look at only. Ask its owner to make you <b>Editor</b>. This page then opens by itself.</p><button class="btn gate-btn" id="gateOut">Use another account</button>`;
  else if (!DS.file || DS.deny) body = `<h1>For friends only</h1>
      <p class="gate-note">You get in when the owner has shared the deck library with ${esc((DS.user || {}).emailAddress || "you")} as Editor. Shared already? Tap below, then “MTG Deck Builder” in Google’s window. You only do this once.</p>
      <div class="gate-row"><button class="btn primary gate-btn" id="gateOpen">Open the decks</button><button class="btn gate-btn" id="gateOut">Use another account</button></div>`;
  else if (DS.status === "error") body = `<h1>Couldn’t load your decks</h1><p class="gate-note">${esc(DS.msg)}</p><button class="btn primary gate-btn" id="gateRetry">Try again</button>`;
  else body = `<h1>Loading your decks…</h1><p class="gate-note">From ${esc(DS.file.name)}</p><div class="gate-spin"></div>`;
  $("#welcome").innerHTML = `<div class="welcome-card gate"><span class="gate-logo"><i class="ms ms-commander"></i></span>${body}</div>`;
}
function renderWelcome(){
  if (gated()){ renderGate(); return; }
  const d = cur();
  $("#welcome").innerHTML = `<div class="welcome-card">
    <button class="big-slot" id="welcomeSlot"><span class="card-plus-ico">+</span>${d ? "Choose commander" : "New deck"}</button>
    <h1>${d ? "Who leads this deck?" : "Build your next Commander deck"}</h1>
    <ol class="steps">
      <li>Pick a commander, and a partner if it has one. EDHREC’s data for them powers every recommendation.</li>
      <li>Tap a card-with-plus tile in any type box to see EDHREC’s top picks for that type, or search any card.</li>
      <li>Double-click a card, drag it, or press its arrow to move it between your card pool and your deck.</li>
      <li>Click a card to read it, swipe through every artwork, rename it or give it your own art.</li>
      <li>Lock final picks and preview a print-ready PDF of proxies when you reach 100.</li>
    </ol></div>`;
}
/* Without the commander panel (signed out, no decks yet, or no commander on a phone): the Decks button and the cloud at the top. */
function renderWelcomeBar(ready){
  const bar = $("#welcomeBar"), show = !ready && $("#top").hidden && (!gated() || driveUsable());
  bar.hidden = !show; $("#welcome").classList.toggle("has-bar", show);
  if (show) bar.innerHTML = `${gated() ? "" : `<button class="btn decks-btn" data-decks aria-haspopup="dialog">${I.decks}<span>Decks</span></button>`}<button class="rail-sync" data-syncpop hidden></button>`;
}
$("#welcome").addEventListener("click", e => {
  if (e.target.closest("#gateSignIn")){ driveConnect(); return; }
  if (e.target.closest("#gateOpen")){ driveOpen(); return; }
  if (e.target.closest("#gateOut")){ driveSignOut(); return; }
  if (e.target.closest("#gateRetry")){ DS.rev = null; driveSync(false); return; }
  if (e.target.closest("#welcomeSlot")) cur() ? openCommanderPicker(true) : newDeck();
});
