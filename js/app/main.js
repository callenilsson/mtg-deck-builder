"use strict";
/* Startup. Loaded last: every other file is ready. */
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
 initGoogle();
idb.loadAll().then(() => { if (IMG.size) render(); });
