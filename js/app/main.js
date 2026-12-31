"use strict";
/* Startup. Loaded last: every other file is ready. */
orReturn();              // back from logging in at OpenRouter: its code leaves the address first
applyZoom();
 applySplit();
 applyUiZoom();
initScrollBars();
foldableSections($("#top"));   // the commander panel's own sections (the stats sections fold the same way)
installNudge();
load();
render();
applyZoom();             // again now that the menus and board have their real sizes
renderDrive();
DS.resuming = keptSign.likely(); if (DS.resuming) renderDrive();
 initGoogle();
resumeSignIn();
if (!gated()){ plComeBack(); addComeBack(); orComeBack(); }
setTimeout(artLoad, 3000);
idb.loadAll().then(() => { if (IMG.size) render(); });
