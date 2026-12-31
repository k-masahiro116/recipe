// data/recipes.json から recipes/*.html を生成する。
import { readdir, readFile, rm, writeFile } from "node:fs/promises";
import { escapeHtml as e, recipeHtml, validateRecipe } from "../assets/js/lib.js";

const SITE = "https://k-masahiro116.github.io/recipe/";
const MARK = "<!-- scripts/build.js で生成。直接編集しないでください -->";
const root = new URL("../", import.meta.url);
const recipes = JSON.parse(await readFile(new URL("data/recipes.json", root), "utf8"));

const seen = new Set();
const errors = recipes.flatMap((recipe) => {
  const found = validateRecipe(recipe);
  if (seen.has(recipe.id)) found.push("idが重複しています。");
  seen.add(recipe.id);
  return found.map((message) => `${recipe.id ?? recipe.title}: ${message}`);
});
if (errors.length) {
  console.error(errors.join("\n"));
  process.exit(1);
}

function page(recipe) {
  const url = `${SITE}recipes/${recipe.id}.html`;
  const image = recipe.image && SITE + recipe.image;
  const jsonLd = JSON.stringify({
    "@context": "https://schema.org", "@type": "Recipe",
    name: recipe.title, description: recipe.description, image,
    recipeCategory: recipe.category, keywords: (recipe.tags ?? []).join(","),
    totalTime: `PT${recipe.time}M`, recipeYield: `${recipe.servings}人分`,
    recipeIngredient: recipe.ingredients.map((item) => `${item.name} ${item.quantity}`),
    recipeInstructions: recipe.steps.map((text) => ({ "@type": "HowToStep", text })),
  }).replaceAll("<", "\\u003c");
  return `<!DOCTYPE html>
${MARK}
<html lang="ja">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>${e(recipe.title)} | レシピ帖</title>
<meta name="description" content="${e(recipe.description)}">
<link rel="canonical" href="${e(url)}">
<meta property="og:type" content="article">
<meta property="og:site_name" content="レシピ帖">
<meta property="og:title" content="${e(recipe.title)}">
<meta property="og:description" content="${e(recipe.description)}">
<meta property="og:url" content="${e(url)}">
${image ? `<meta property="og:image" content="${e(image)}">\n` : ""}<link rel="icon" href="../assets/images/icon.svg">
<link rel="stylesheet" href="../assets/css/style.css">
<script type="application/ld+json">${jsonLd}</script>
<script type="module" src="../assets/js/servings.js"></script>
<script type="module" src="../assets/js/chat.js"></script>
</head>
<body>
<header class="site-header"><a class="brand" href="../index.html">レシピ帖</a><nav><a href="../index.html">一覧</a><a href="../add.html">登録</a></nav></header>
<main>
${recipeHtml(recipe, "../")}
</main>
</body>
</html>
`;
}

const dir = new URL("recipes/", root);
for (const file of await readdir(dir)) {
  if (!file.endsWith(".html") || seen.has(file.slice(0, -5))) continue;
  const target = new URL(file, dir);
  if ((await readFile(target, "utf8")).includes(MARK)) await rm(target);
}
await Promise.all(recipes.map((recipe) => writeFile(new URL(`${recipe.id}.html`, dir), page(recipe))));
console.log(`${recipes.length}件のレシピページを生成しました。`);
