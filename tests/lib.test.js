import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { scaleQuantity, searchRecipes, validateRecipe } from "../assets/js/lib.js";

const recipes = JSON.parse(await readFile(new URL("./fixtures/recipes.json", import.meta.url), "utf8"));
const ids = (filters) => searchRecipes(recipes, filters).map((recipe) => recipe.id).sort();

test("人数に合わせて分量を計算する", () => {
  const cases = [
    ["200g", 1.5, "300g"], ["大さじ1と1/2", 2, "大さじ3"], ["1/2個", 0.5, "1/4個"], ["3個", 1.5, "4と1/2個"],
    ["大さじ1", 1 / 3, "大さじ1/3"], ["適量", 2, "適量"], ["2〜3個", 2, "4〜6個"], ["1/2個(100g)", 2, "1個(200g)"],
    ["１/２本", 2, "1本"], ["½個", 4, "2個"], ["1個", 0.05, "1/8個"], ["1と1/2カップ", 1, "1と1/2カップ"], ["5g", 0.5, "2.5g"],
  ];
  for (const [input, factor, expected] of cases) assert.equal(scaleQuantity(input, factor), expected, input);
});

test("具材で検索し、表記ゆれも吸収する", () => {
  const onion = ["buta-shogayaki", "hamburg-steak", "nikujaga", "oyakodon"];
  for (const word of ["玉ねぎ", "たまねぎ", "タマネギ", "玉葱"]) {
    assert.deepEqual(ids({ ingredients: [word] }), onion);
    assert.deepEqual(ids({ q: word }), onion);
  }
  assert.deepEqual(ids({ ingredients: ["ねぎ"] }), ["mapo-tofu", "miso-soup-daikon", "tomato-egg"]);
  assert.deepEqual(ids({ ingredients: ["豚肉"] }), ["buta-shogayaki", "mapo-tofu"]);
  assert.deepEqual(ids({ ingredients: ["ひき肉"] }), ["hamburg-steak", "mapo-tofu"]);
  assert.deepEqual(ids({ ingredients: ["卵", "玉ねぎ"] }), ["hamburg-steak", "oyakodon"]);
});

test("キーワードと絞り込みを組み合わせる", () => {
  assert.deepEqual(ids({ q: "パスタ" }), ["carbonara"]);
  assert.deepEqual(ids({ category: "和食", time: "20", difficulty: "かんたん" }), ["buta-shogayaki", "oyakodon"]);
  assert.deepEqual(ids({ q: "存在しない料理" }), []);
});

test("登録済みレシピはすべて正しく、不備は検出する", async () => {
  const published = JSON.parse(await readFile(new URL("../data/recipes.json", import.meta.url), "utf8"));
  for (const recipe of published) assert.deepEqual(validateRecipe(recipe), [], recipe.id);
  assert.ok(validateRecipe({ id: "../x" }).length > 5);
});
