import { CATEGORIES, DIFFICULTIES, escapeHtml as e, validateRecipe } from "./lib.js";
import { loadLocal, loadPublished, mergeRecipes, saveLocal } from "./store.js";

const $ = (selector) => document.querySelector(selector);
const form = $("#recipe-form");
const rows = $("#ingredient-rows");
const editing = loadLocal().find((recipe) => recipe.id === new URLSearchParams(location.search).get("id"));

for (const value of CATEGORIES) form.category.add(new Option(value, value));
for (const value of DIFFICULTIES) form.difficulty.add(new Option(value, value));

function addRow({ name = "", quantity = "" } = {}) {
  const row = document.createElement("li");
  row.innerHTML = `<input name="ingredient-name" aria-label="材料名" placeholder="玉ねぎ" value="${e(name)}">
    <input name="ingredient-quantity" aria-label="分量" placeholder="1/2個" value="${e(quantity)}">
    <button type="button" class="quiet" aria-label="この材料を削除">削除</button>`;
  row.querySelector("button").addEventListener("click", () => {
    row.remove();
    if (!rows.children.length) addRow();
  });
  rows.append(row);
  return row;
}

if (editing) {
  $("h1").textContent = "レシピを編集";
  document.title = "レシピを編集 | レシピ帖";
  for (const name of ["title", "description", "category", "difficulty", "time", "servings"]) form[name].value = editing[name];
  form.slug.value = editing.id;
  form.slug.readOnly = true;
  form.tags.value = (editing.tags ?? []).join("、");
  form.steps.value = editing.steps.join("\n");
  editing.ingredients.forEach(addRow);
} else {
  for (let i = 0; i < 3; i += 1) addRow();
}
$("#add-row").addEventListener("click", () => addRow().querySelector("input").focus());

function showErrors(errors) {
  const box = $("#errors");
  box.innerHTML = errors.map((message) => `<li>${e(message)}</li>`).join("");
  box.hidden = errors.length === 0;
  if (errors.length) box.focus();
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  const text = (name) => form[name].value.trim();
  const recipe = {
    ...editing,
    id: text("slug") || `recipe-${Date.now().toString(36)}`,
    title: text("title"),
    description: text("description"),
    category: text("category"),
    time: Number(text("time")),
    difficulty: text("difficulty"),
    servings: Number(text("servings")),
    tags: text("tags").split(/[,、,]/).map((tag) => tag.trim()).filter(Boolean),
    ingredients: [...rows.children].map((row) => {
      const [name, quantity] = [...row.querySelectorAll("input")].map((input) => input.value.trim());
      return { name, quantity };
    }).filter((item) => item.name || item.quantity),
    steps: text("steps").split("\n").map((step) => step.trim()).filter(Boolean),
  };
  const errors = validateRecipe(recipe);
  if (!editing) {
    const published = await loadPublished().catch(() => []);
    if ([...published, ...loadLocal()].some((item) => item.id === recipe.id)) errors.push("同じURL用の名前のレシピがあります。別の名前にしてください。");
  }
  if (errors.length) return showErrors(errors);
  try {
    saveLocal(recipe);
  } catch {
    return showErrors(["ブラウザに保存できませんでした。プライベートブラウズや空き容量を確認してください。"]);
  }
  location.href = `recipe.html?id=${encodeURIComponent(recipe.id)}`;
});

$("#export").addEventListener("click", async () => {
  try {
    const all = mergeRecipes(await loadPublished(), loadLocal()).map(({ local, ...recipe }) => recipe);
    const link = document.createElement("a");
    link.href = URL.createObjectURL(new Blob([`${JSON.stringify(all, null, 2)}\n`], { type: "application/json" }));
    link.download = "recipes.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  } catch {
    showErrors(["公開中のレシピを読み込めなかったため、書き出しを中止しました。通信を確認してもう一度お試しください。"]);
  }
});
