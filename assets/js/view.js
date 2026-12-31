// このブラウザに登録したレシピの表示ページ。
import { recipeHtml } from "./lib.js";
import { loadLocal, removeLocal } from "./store.js";
import { setupServings } from "./servings.js";

const id = new URLSearchParams(location.search).get("id");
const recipe = loadLocal().find((item) => item.id === id);
if (recipe) {
  document.title = `${recipe.title} | レシピ帖`;
  document.querySelector("#recipe").innerHTML = recipeHtml(recipe);
  setupServings(document.querySelector(".recipe"));
  document.querySelector("#edit").href = `add.html?id=${encodeURIComponent(id)}`;
  document.querySelector("#actions").hidden = false;
  document.querySelector("#delete").addEventListener("click", () => {
    if (!confirm(`「${recipe.title}」を削除しますか？`)) return;
    removeLocal(id);
    location.href = "index.html";
  });
}
