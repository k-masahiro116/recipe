// 右下のチャット。答えは chat-answer.js が作る。履歴はこのタブの中(sessionStorage)にだけ残す。
import { QUICK, answer } from "./chat-answer.js";
import { loadLocal, loadPublished, mergeRecipes } from "./store.js";

const LOG_KEY = "recipe-site:chat";
const ROOT = new URL("../../", import.meta.url);
const phone = matchMedia("(max-width: 720px)");

function loadState() {
  try {
    const state = JSON.parse(sessionStorage.getItem(LOG_KEY));
    if (Array.isArray(state?.log) && state.log.every((m) => typeof m.text === "string" || Array.isArray(m.lines))) return state;
  } catch { /* 読めなければ最初から */ }
  return { log: [], open: false, focus: null };
}
const state = loadState();
function save() {
  state.log = state.log.slice(-60);
  try { sessionStorage.setItem(LOG_KEY, JSON.stringify(state)); } catch { /* 残せなくても使える */ }
}

const root = document.createElement("div");
root.className = "chat";
root.innerHTML = `<section class="chat-panel" id="chat-panel" role="dialog" aria-labelledby="chat-title" hidden>
  <header class="chat-head"><h2 id="chat-title">レシピを聞く</h2><button type="button" class="chat-reset">最初から</button><button type="button" class="chat-close" aria-label="閉じる">×</button></header>
  <div class="chat-log" role="log" aria-live="polite" tabindex="-1"></div>
  <form class="chat-form"><input aria-label="質問" autocomplete="off" enterkeyhint="send" maxlength="200" placeholder="例：トマトを使う料理"><button type="submit">送る</button></form>
</section>
<button type="button" class="chat-launcher" aria-controls="chat-panel" aria-expanded="false"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5h16v10H9.5L5 19.5v-4H4Z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/></svg>レシピを聞く</button>`;
document.body.append(root);
const $ = (selector) => root.querySelector(selector);
const [panel, logBox, form, launcher] = [".chat-panel", ".chat-log", ".chat-form", ".chat-launcher"].map($);
const input = $("input");

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function bubble(message) {
  if (message.text !== undefined) return element("p", "chat-msg is-user", message.text);
  const box = element("div", "chat-msg is-bot");
  for (const line of message.lines) box.append(element("p", "", line));
  if (message.links?.length) {
    const links = element("div", "chat-links");
    for (const { label, path } of message.links) {
      const link = element("a", "", label);
      link.href = new URL(path, ROOT);
      links.append(link);
    }
    box.append(links);
  }
  return box;
}

function guide() {
  const box = element("div", "chat-msg is-bot");
  box.append(element("p", "", "具材や時間から料理を探せます。材料、作り方、人数分の分量も聞いてください。"));
  const quick = element("div", "chat-quick");
  for (const text of QUICK) {
    const button = element("button", "", text);
    button.type = "button";
    button.addEventListener("click", () => ask(text));
    quick.append(button);
  }
  box.append(quick);
  return box;
}

function draw() {
  logBox.replaceChildren(guide(), ...state.log.map(bubble));
  logBox.scrollTop = state.log.length ? logBox.scrollHeight : 0;
}
function add(message) {
  state.log.push(message);
  save();
  const node = bubble(message);
  logBox.append(node);
  // 長い答え(作り方など)は、答えの頭から読めるようにする
  if (node.offsetHeight > logBox.clientHeight) logBox.scrollTop += node.getBoundingClientRect().top - logBox.getBoundingClientRect().top - 8;
  else logBox.scrollTop = logBox.scrollHeight;
}

let published;
async function allRecipes() {
  published ??= loadPublished();
  try {
    return mergeRecipes(await published, loadLocal());
  } catch (error) {
    published = undefined;
    throw error;
  }
}

function currentRecipe() {
  const file = location.pathname.match(/\/recipes\/([a-z0-9-]+)\.html$/);
  return file ? file[1] : location.pathname.endsWith("/recipe.html") ? new URLSearchParams(location.search).get("id") : null;
}

let busy = false;
async function ask(raw) {
  const text = raw.trim();
  if (!text || busy) return;
  busy = true;
  add({ text });
  const page = location.pathname + location.search;
  try {
    const recipes = await allRecipes();
    // 同じページで続けて聞いているときは、直前に話したレシピを優先する
    const focusId = state.focus?.page === page ? state.focus.id : currentRecipe() ?? state.focus?.id;
    const result = answer(text, recipes, { focusId });
    if (result.focus) state.focus = { id: result.focus, page };
    const links = result.links.map(({ label, page: path, recipe: id }) => ({
      label,
      path: path ?? (recipes.find((recipe) => recipe.id === id).local ? `recipe.html?id=${encodeURIComponent(id)}` : `recipes/${id}.html`),
    }));
    add({ lines: result.lines, links });
  } catch (error) {
    console.error(error);
    add({ lines: ["レシピを読み込めませんでした。通信を確認して、もう一度聞いてください。"] });
  }
  busy = false;
}

function setOpen(open) {
  state.open = open;
  save();
  root.classList.toggle("is-open", open);
  panel.hidden = !open;
  launcher.setAttribute("aria-expanded", String(open));
  if (open) draw();
}
function close() {
  setOpen(false);
  launcher.focus();
}
launcher.addEventListener("click", () => {
  if (state.open) return close();
  setOpen(true);
  // スマホで開いた直後にキーボードが質問例を隠さないよう、入力欄は選ばない
  (phone.matches ? logBox : input).focus();
});
$(".chat-close").addEventListener("click", close);
$(".chat-reset").addEventListener("click", () => { state.log = []; state.focus = null; save(); draw(); });
form.addEventListener("submit", (event) => {
  event.preventDefault();
  if (busy) return;
  const text = input.value;
  input.value = "";
  ask(text);
});
logBox.addEventListener("click", (event) => { if (event.target.closest("a") && phone.matches) setOpen(false); });
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !event.isComposing && state.open && (root.contains(document.activeElement) || document.activeElement === document.body)) close();
});
// 外を押したら閉じる。文字を選びながら外で離したときは閉じない
document.addEventListener("pointerdown", (event) => { if (state.open && !event.composedPath().includes(root)) setOpen(false); });

// スマホのキーボードが出ている間も、見えている範囲にチャットを収める
const viewport = window.visualViewport;
function fit() {
  root.style.setProperty("--chat-top", `${viewport.offsetTop}px`);
  root.style.setProperty("--chat-height", `${viewport.height}px`);
}
if (viewport) {
  viewport.addEventListener("resize", fit);
  viewport.addEventListener("scroll", fit);
  fit();
}
setOpen(state.open);
