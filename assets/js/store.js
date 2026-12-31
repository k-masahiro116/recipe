// 公開レシピ(data/recipes.json)と、このブラウザに登録したレシピの読み書き。
const KEY = "recipe-site:recipes";

export function loadLocal() {
  try {
    const list = JSON.parse(localStorage.getItem(KEY));
    return Array.isArray(list) ? list : [];
  } catch {
    return [];
  }
}

const write = (list) => localStorage.setItem(KEY, JSON.stringify(list));

export function saveLocal(recipe) {
  const list = loadLocal();
  const index = list.findIndex((item) => item.id === recipe.id);
  if (index < 0) list.unshift(recipe);
  else list[index] = recipe;
  write(list);
}

export const removeLocal = (id) => write(loadLocal().filter((item) => item.id !== id));

export async function loadPublished() {
  const response = await fetch(new URL("../../data/recipes.json", import.meta.url), { cache: "no-cache" });
  if (!response.ok) throw new Error(`recipes.json: ${response.status}`);
  return response.json();
}

/** 同じIDが公開済みなら公開版を優先する。 */
export function mergeRecipes(published, local) {
  const ids = new Set(published.map((recipe) => recipe.id));
  return [
    ...local.filter((recipe) => !ids.has(recipe.id)).map((recipe) => ({ ...recipe, local: true })),
    ...published,
  ];
}
