import { CATEGORIES, DIFFICULTIES, escapeHtml as e, normalize, searchRecipes, splitTerms } from "./lib.js";
import { loadLocal, loadPublished, mergeRecipes } from "./store.js";

const $ = (selector) => document.querySelector(selector);
const form = $("#search");
const params = new URLSearchParams(location.search);
let recipes = [];
let picked = splitTerms(params.get("ingredients"));

const addOptions = (select, values) => values.forEach((value) => select.add(new Option(value, value)));
addOptions(form.category, CATEGORIES);
addOptions(form.difficulty, DIFFICULTIES);
for (const name of ["q", "category", "time", "difficulty"]) form[name].value = params.get(name) ?? "";

function card(recipe) {
  const href = recipe.local ? `recipe.html?id=${encodeURIComponent(recipe.id)}` : `recipes/${recipe.id}.html`;
  return `<li><a class="card" href="${e(href)}">
    ${recipe.image ? `<img src="${e(recipe.image)}" alt="" loading="lazy">` : ""}
    <p class="category" data-category="${e(recipe.category)}">${e(recipe.category)}</p>
    <h2>${e(recipe.title)}</h2>
    <p class="card-ingredients">${recipe.ingredients.slice(0, 5).map((item) => e(item.name)).join("、")}</p>
    <p class="meta"><span>${e(recipe.time)}分</span><span>${e(recipe.difficulty)}</span>${recipe.local ? "<span>この端末のみ</span>" : ""}</p>
  </a></li>`;
}

function render() {
  const filters = Object.fromEntries(["q", "category", "time", "difficulty"].map((name) => [name, form[name].value.trim()]));
  const found = searchRecipes(recipes, { ...filters, ingredients: picked });
  $("#results").innerHTML = found.map(card).join("");
  $("#count").textContent = `${found.length}件のレシピ`;
  $("#empty").hidden = found.length > 0;
  $("#picked").innerHTML = picked.map((name, index) =>
    `<li><button type="button" data-remove="${index}" aria-label="${e(name)}を条件から外す">${e(name)} ×</button></li>`).join("");

  const active = Object.entries({ ...filters, ingredients: picked.join(",") }).filter(([, value]) => value);
  $("#clear").hidden = active.length === 0;
  const query = new URLSearchParams(active).toString();
  history.replaceState(null, "", query ? `?${query}` : location.pathname);
}

function pickIngredients() {
  for (const term of splitTerms(form.ingredient.value)) {
    if (!picked.some((name) => normalize(name) === normalize(term))) picked.push(term);
  }
  form.ingredient.value = "";
  render();
}

form.addEventListener("submit", (event) => { event.preventDefault(); pickIngredients(); });
form.addEventListener("input", (event) => { if (event.target !== form.ingredient) render(); });
$("#picked").addEventListener("click", (event) => {
  const button = event.target.closest("[data-remove]");
  if (!button) return;
  picked.splice(Number(button.dataset.remove), 1);
  render();
  form.ingredient.focus();
});
function clear() {
  for (const name of ["q", "category", "time", "difficulty", "ingredient"]) form[name].value = "";
  picked = [];
  render();
  form.q.focus();
}
$("#clear").addEventListener("click", clear);

const local = loadLocal();
try {
  recipes = mergeRecipes(await loadPublished(), local);
} catch (error) {
  console.error(error);
  recipes = mergeRecipes([], local);
  $("#load-error").hidden = false;
}
const names = [...new Set(recipes.flatMap((recipe) => recipe.ingredients.map((item) => item.name)))];
$("#ingredient-names").innerHTML = names.map((name) => `<option value="${e(name)}"></option>`).join("");
render();
