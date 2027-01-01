"use strict";
/* Small DOM and text helpers: $, esc, uid, slugify, toast. */
const $ = (s, r=document) => r.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const sleep = ms => new Promise(r => setTimeout(r, ms));
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
const slugify = name => String(name).split(" // ")[0].toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g,"")
  .replace(/[^a-z0-9\s-]/g,"").trim().replace(/[\s-]+/g,"-");
/* Writes HTML only when it says something else than last time: what didn't change isn't built and laid out again. true = written. (Only for elements that nothing else fills.) */
function setHTML(el, html){ if (el._html === html) return false; el._html = html; el.innerHTML = html; return true; }
/* The same for a list of parts, each one element ("" = not there): only the parts that changed are made again. */
function setParts(el, parts){
  parts = parts.filter(Boolean); const was = el._parts || [], kids = [...el.children], ok = was.length === kids.length; el._parts = parts; if (!ok) el.innerHTML = "";
  parts.forEach((h, i) => {
    if (ok && was[i] === h){ kids[i].querySelectorAll("input").forEach(x => { if (x.value !== x.defaultValue) x.value = x.defaultValue; }); return; }
    const t = document.createElement("template"); t.innerHTML = h; if (ok && kids[i]) kids[i].replaceWith(t.content); else el.append(t.content);
  });
  if (ok) kids.slice(parts.length).forEach(k => k.remove());
}
let toastT;
function toast(msg){ const t = $("#toast"); t.textContent = msg; t.classList.add("show"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("show"), 2800); }
