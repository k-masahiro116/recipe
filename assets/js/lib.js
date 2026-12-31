// ブラウザとビルドスクリプト(Node)の両方で使う共通処理。

export const CATEGORIES = ["和食", "洋食", "中華", "汁物", "副菜", "お菓子", "その他"];
export const DIFFICULTIES = ["かんたん", "ふつう", "むずかしい"];
export const MAX_SERVINGS = 20;

export const escapeHtml = (value) =>
  String(value ?? "").replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/* ---------- 分量の計算 ---------- */

const NUMBER = /(\d+)と(\d+)\/(\d+)|(\d+)\/(\d+)|(\d+(?:\.\d+)?)/g;
const METRIC = /^\s*(kg|g|mg|ml|l|cc|cm|mm|グラム|リットル)/i;

function formatFraction(value) {
  if (value >= 10) return String(Math.round(value));
  const whole = Math.floor(value + 1e-9);
  const rest = value - whole;
  const options = [[0, 1], [1, 4], [1, 3], [1, 2], [2, 3], [3, 4], [1, 1]];
  if (whole === 0) options.splice(0, 1, [1, 8], [1, 6]);
  const [n, d] = options.reduce((best, option) =>
    Math.abs(option[0] / option[1] - rest) < Math.abs(best[0] / best[1] - rest) ? option : best);
  if (n === 0) return String(whole);
  if (n === d) return String(whole + 1);
  return whole ? `${whole}と${n}/${d}` : `${n}/${d}`;
}

function formatMetric(value) {
  return String(value >= 10 ? Math.round(value) : Math.max(0.1, Math.round(value * 10) / 10));
}

/** 「大さじ1と1/2」「200g」「2〜3個」などの数字を factor 倍する。「適量」などはそのまま。 */
export function scaleQuantity(quantity, factor) {
  if (factor === 1) return quantity;
  const text = quantity.normalize("NFKC").replaceAll("⁄", "/").replaceAll("~", "〜");
  return text.replace(NUMBER, (match, w, wn, wd, n, d, plain, offset) => {
    let value = Number(plain);
    if (w) value = Number(w) + Number(wn) / Number(wd);
    else if (n) value = Number(n) / Number(d);
    if (!Number.isFinite(value) || value === 0) return match;
    const metric = METRIC.test(text.slice(offset + match.length));
    return metric ? formatMetric(value * factor) : formatFraction(value * factor);
  });
}

/* ---------- 検索 ---------- */

// 表記ゆれ。左の表記にそろえてから比べる(「ねぎ」で玉ねぎが当たるのも防ぐ)。
export const SYNONYMS = [
  ["玉ネギ", "玉葱", "玉ねぎ", "たまねぎ"], ["卵", "たまご", "玉子"], ["人参", "にんじん"],
  ["馬鈴薯", "じゃがいも", "じゃが芋"], ["醤油", "しょうゆ", "しょう油"], ["生姜", "しょうが"],
  ["大蒜", "にんにく"], ["大根", "だいこん"], ["茄子", "なすび", "なす"], ["胡瓜", "きゅうり"],
  ["豆腐", "とうふ"], ["椎茸", "しいたけ"], ["鮭", "しゃけ"], ["南瓜", "かぼちゃ"],
  ["ほうれん草", "ほうれんそう"], ["ご飯", "ごはん"], ["味噌", "みそ"], ["葱", "ねぎ"],
  ["豚肉", "ぶたにく"], ["鶏肉", "とりにく", "とり肉"], ["牛肉", "ぎゅうにく"],
  ["挽肉", "挽き肉", "ひき肉", "びき肉", "ひきにく"],
];

export function normalize(text) {
  let result = String(text ?? "").normalize("NFKC").toLowerCase()
    .replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));
  for (const [canonical, ...variants] of SYNONYMS) {
    for (const variant of variants) result = result.replaceAll(variant, canonical);
  }
  return result;
}

export const splitTerms = (text) => String(text ?? "").split(/[\s,、,]+/).filter(Boolean);

export function matchesIngredient(name, term) {
  if (name.includes(term)) return true;
  // 「豚肉」で「豚ロース薄切り肉」「豚ひき肉」も見つける
  const meat = term.match(/^([豚鶏牛])肉$/);
  return Boolean(meat && name.includes(meat[1]) && name.includes("肉"));
}

/** すべての条件を満たすレシピだけを返す。語が複数あるときはAND検索。 */
export function searchRecipes(recipes, filters = {}) {
  const words = splitTerms(filters.q).map(normalize);
  const wanted = (filters.ingredients ?? []).map(normalize);
  return recipes.filter((recipe) => {
    if (filters.category && recipe.category !== filters.category) return false;
    if (filters.difficulty && recipe.difficulty !== filters.difficulty) return false;
    if (filters.time && recipe.time > Number(filters.time)) return false;
    const names = recipe.ingredients.map((item) => normalize(item.name));
    const text = normalize([recipe.title, recipe.description, recipe.category, ...(recipe.tags ?? [])].join("\n"));
    const has = (term) => names.some((name) => matchesIngredient(name, term));
    return wanted.every(has) && words.every((word) => text.includes(word) || has(word));
  });
}

/* ---------- レシピの検証と表示 ---------- */

/** 問題点の一覧を返す。空なら正しいレシピ。 */
export function validateRecipe(recipe) {
  const errors = [];
  const filled = (value) => typeof value === "string" && value.trim() !== "";
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(recipe.id ?? "")) errors.push("URL用の名前は半角の小文字・数字・ハイフンで入力してください。");
  if (!filled(recipe.title)) errors.push("料理名を入力してください。");
  if (!CATEGORIES.includes(recipe.category)) errors.push("カテゴリを選んでください。");
  if (!DIFFICULTIES.includes(recipe.difficulty)) errors.push("難易度を選んでください。");
  if (!Number.isInteger(recipe.time) || recipe.time < 1) errors.push("調理時間は1分以上の整数で入力してください。");
  if (!Number.isInteger(recipe.servings) || recipe.servings < 1 || recipe.servings > MAX_SERVINGS) errors.push(`人数は1〜${MAX_SERVINGS}の整数で入力してください。`);
  if (!Array.isArray(recipe.ingredients) || !recipe.ingredients.length) errors.push("材料を1つ以上入力してください。");
  else if (!recipe.ingredients.every((item) => filled(item.name) && filled(item.quantity))) errors.push("材料は名前と分量の両方を入力してください。");
  if (!Array.isArray(recipe.steps) || !recipe.steps.length || !recipe.steps.every(filled)) errors.push("作り方を1つ以上入力してください。");
  return errors;
}

/** レシピ本文のHTML。base はサイトのルートへの相対パス。 */
export function recipeHtml(recipe, base = "") {
  const e = escapeHtml;
  return `<article class="recipe" data-servings="${e(recipe.servings)}">
  <header class="recipe-head">
    <p class="category" data-category="${e(recipe.category)}">${e(recipe.category)}</p>
    <h1>${e(recipe.title)}</h1>
    <p class="lead">${e(recipe.description)}</p>
    <p class="meta"><span>${e(recipe.time)}分</span><span>${e(recipe.difficulty)}</span></p>
  </header>
  ${recipe.image ? `<img class="recipe-photo" src="${e(base + recipe.image)}" alt="${e(recipe.title)}">` : ""}
  <div class="recipe-body">
    <section class="ingredients" aria-labelledby="ingredients-title">
      <div class="ingredients-head">
        <h2 id="ingredients-title">材料</h2>
        <div class="stepper" role="group" aria-label="人数">
          <button type="button" data-step="-1" aria-label="1人減らす">−</button>
          <output aria-live="polite"><span data-count>${e(recipe.servings)}</span>人分</output>
          <button type="button" data-step="1" aria-label="1人増やす">+</button>
        </div>
      </div>
      <ul>
${recipe.ingredients.map((item) => `        <li><span>${e(item.name)}</span><span data-quantity="${e(item.quantity)}">${e(item.quantity)}</span></li>`).join("\n")}
      </ul>
      <p class="hint" data-scale-note hidden>元のレシピは${e(recipe.servings)}人分です。加熱時間と味つけは様子を見て調整してください。</p>
    </section>
    <section class="steps" aria-labelledby="steps-title">
      <h2 id="steps-title">作り方</h2>
      <ol>
${recipe.steps.map((step) => `        <li>${e(step)}</li>`).join("\n")}
      </ol>
    </section>
  </div>
</article>`;
}
