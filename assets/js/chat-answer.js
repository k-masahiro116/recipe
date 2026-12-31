// チャットの答えを作る。質問は外へ送らず、登録されているレシピだけから答える。
import { CATEGORIES, MAX_SERVINGS, SYNONYMS, matchesIngredient, normalize, scaleQuantity, searchRecipes } from "./lib.js";

export const QUICK = ["卵と玉ねぎで何が作れる？", "15分以内で作れる料理", "今日のおすすめは？", "親子丼を4人分", "豚肉を使わない料理", "レシピを登録するには"];

const KANJI = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
const WITHOUT = /^(?:(?:を|が|は|も)?(?:使わ|つかわ|入れ|入ら|入って(?:い)?)?な(?:い|し|く)|(?:を)?(?:抜き|ぬき|除)|以外|(?:の)?あれるぎー|が?(?:苦手|嫌い|食べられ))/;
const read = (text) => normalize(text).replace(/\s+/g, "");
// 「水(片栗粉用)」は「水」として読む
const baseName = (name) => read(name).replace(/\(.*?\)/g, "");

// 質問の中の具材を、長い名前から順に拾う。「卵なし」「卵を使わない」は除く条件にする
function findIngredients(q, recipes) {
  const known = new Map();
  for (const [canonical, label] of SYNONYMS.map((words) => [words[0], words.at(-1)])) known.set(canonical, label);
  for (const recipe of recipes) for (const { name } of recipe.ingredients) if (baseName(name)) known.set(baseName(name), name.replace(/[(（].*?[)）]/g, ""));
  for (const [canonical, label] of [["玉ネギ", "玉ねぎ"], ["卵", "卵"], ["茄子", "なす"], ["鶏肉", "鶏肉"], ["豚肉", "豚肉"], ["牛肉", "牛肉"], ["挽肉", "ひき肉"], ["醤油", "しょうゆ"], ["馬鈴薯", "じゃがいも"], ["葱", "ねぎ"]]) known.set(canonical, label);
  const found = [];
  let rest = q;
  for (const [term, label] of [...known].sort((a, b) => b[0].length - a[0].length)) {
    const at = rest.indexOf(term);
    if (at < 0) continue;
    found.push({ term, label, at, end: at + term.length });
    rest = rest.replaceAll(term, "　".repeat(term.length));
  }
  // 「鶏むね肉」「豚で」のように、登録のない部位や肉の略し方は、肉の種類で探す
  for (const meat of ["鶏", "豚", "牛"]) {
    const match = rest.match(new RegExp(`${meat}(?:[^、。　をがはで]{0,6}肉)?(?!乳)`));
    if (match) found.push({ term: `${meat}肉`, label: `${meat}肉`, at: match.index, end: match.index + match[0].length });
  }
  found.sort((a, b) => a.at - b.at);
  // 「卵と牛乳を使わない」は、並べた具材をまとめて除く
  for (let i = found.length - 1; i >= 0; i -= 1) {
    const next = found[i + 1];
    const between = next && q.slice(found[i].end, next.at);
    found[i].without = WITHOUT.test(q.slice(found[i].end)) || Boolean(next?.without && /^(?:と|や|も|、|,|・)$/.test(between));
  }
  return found;
}

function findNamed(q, recipes) {
  let rest = q;
  const named = [];
  for (const recipe of [...recipes].sort((a, b) => b.title.length - a.title.length)) {
    const title = read(recipe.title);
    if (!title || !rest.includes(title)) continue;
    named.push(recipe);
    rest = rest.replaceAll(title, "　");
  }
  if (named.length) return { named, rest };
  // 「しょうが焼き」のような略し方。タグと同じ言葉(炒め物など)は条件として扱う
  const tags = new Set(recipes.flatMap((recipe) => (recipe.tags ?? []).map(read)));
  for (const recipe of recipes) {
    const tail = read(recipe.title).split(/[のと]/).at(-1);
    if (tail.length < 3 || tags.has(tail) || !q.includes(tail)) continue;
    named.push(recipe);
    rest = rest.replaceAll(tail, "　");
  }
  return { named, rest };
}

function readConditions(q, recipes) {
  const filters = {};
  const labels = [];
  let rest = q;
  const take = (pattern) => {
    const match = rest.match(pattern);
    if (match) rest = rest.replace(match[0], "　");
    return match;
  };
  const time = take(/(\d+)(分|時間)(半)?(?:以内|以下|くらい|ぐらい|まで|で)?/);
  if (time) filters.time = Number(time[1]) * (time[2] === "時間" ? 60 : 1) + (time[3] ? 30 : 0);
  else if (take(/時短|すぐ(?:に)?(?:作|でき)|早く(?:作|でき)|急いで/)) filters.time = 15;
  if (filters.time) labels.push(`${filters.time}分以内`);

  if (take(/簡単|かんたん|手軽/)) filters.difficulty = "かんたん";
  else if (take(/難しい|むずかしい|本格/)) filters.difficulty = "むずかしい";
  if (filters.difficulty) labels.push(filters.difficulty);

  const tags = [...new Set(recipes.flatMap((recipe) => recipe.tags ?? []))].sort((a, b) => b.length - a.length);
  const ingredientWords = new Set(SYNONYMS.map((words) => words[0]));
  filters.tags = tags.filter((tag) => read(tag) && !ingredientWords.has(read(tag)) && rest.includes(read(tag)) && take(read(tag)));
  labels.push(...filters.tags);

  // 具材名(鶏ガラスープの素など)に含まれる言葉を、カテゴリと取り違えないよう先に具材を見る
  rest = rest.replace(/(?:今日|今晩|今夜|明日|朝|昼|晩|夜|夕)の?ご飯/g, "　");
  const ingredients = findIngredients(rest, recipes);
  for (const item of ingredients) rest = rest.slice(0, item.at) + "　".repeat(item.end - item.at) + rest.slice(item.end);
  const aliases = { 汁物: /すーぷ|汁/, お菓子: /おかし|でざーと|おやつ|すいーつ/, 副菜: /おかず|付け合わせ/, 中華: /中国料理/, 和食: /日本料理/ };
  filters.category = CATEGORIES.find((name) => name !== "その他" && (rest.includes(name) || aliases[name]?.test(rest))) ?? "";
  if (filters.category) labels.push(filters.category);
  for (const item of ingredients) labels.push(item.without ? `${item.label}なし` : `${item.label}を使う`);
  return { filters, ingredients, labels };
}

const recipeLink = (recipe) => ({ label: `${recipe.title}（${recipe.time}分）`, recipe: recipe.id });
const reply = (lines, links = [], focus = null) => ({ lines, links, focus });

function describe(recipe, q, ingredients, people) {
  const servings = people ?? recipe.servings;
  const amount = (item) => `${item.name} ${scaleQuantity(item.quantity, servings / recipe.servings)}`;
  const lines = [];
  const wantsList = /材料|具材|必要|買/.test(q);
  const wantsSteps = /作り方|つくりかた|手順|れしぴ|どうやって/.test(q);
  if (ingredients.length && !wantsList && !wantsSteps) {
    for (const wanted of ingredients) {
      const items = recipe.ingredients.filter((item) => matchesIngredient(read(item.name), wanted.term));
      lines.push(items.length
        ? `${recipe.title}（${servings}人分）は、${items.map(amount).join("、")}です。`
        : `${recipe.title}の材料に、${wanted.label}は入っていません。`);
    }
    return lines;
  }
  if (/何分|時間|どのくらいかか|どれくらいかか/.test(q)) lines.push(`${recipe.title}の調理時間は約${recipe.time}分です。`);
  if (/難易度|難し|むずかし|簡単|かんたん/.test(q)) lines.push(`${recipe.title}の難易度は「${recipe.difficulty}」です。`);
  if (wantsList || people) lines.push(`${recipe.title}の材料（${servings}人分）\n${recipe.ingredients.map((item) => `・${amount(item)}`).join("\n")}`);
  if (wantsSteps) lines.push(`${recipe.title}の作り方\n${recipe.steps.map((step, index) => `${index + 1}. ${step}`).join("\n")}`);
  if (people && people !== recipe.servings) lines.push(`元のレシピは${recipe.servings}人分です。加熱時間と味つけは様子を見て調整してください。`);
  if (!lines.length) lines.push(`${recipe.title}：${recipe.description || recipe.category}`, `調理時間は約${recipe.time}分、難易度は「${recipe.difficulty}」です。材料、作り方、人数分の分量も聞けます。`);
  return lines;
}

/**
 * 質問に答える。focusId は、いま開いている、または直前に話していたレシピ。
 * 戻り値の focus は、この答えが扱ったレシピのID。
 */
export function answer(question, recipes, { focusId = null, random = Math.random } = {}) {
  const q = read(question).replace(/([一二三四五六七八九十])(?=人)/g, (c) => KANJI[c]);
  const help = () => reply(["具材、調理時間、カテゴリからレシピを探せます。料理名といっしょに聞くと、材料、作り方、人数分の分量を答えます。", "例：「卵と玉ねぎで何が作れる？」「肉じゃがを6人分」「親子丼の作り方」"]);
  if (!q || /何ができ|なにができ|使い方|へるぷ/.test(q)) return help();

  const { named, rest } = findNamed(q, recipes);
  if (!named.length) {
    if (/登録|書き出|公開|編集|削除/.test(q)) return reply(["登録画面で料理名、材料、作り方を入力して保存します。保存したレシピは、そのブラウザの一覧と検索に出ます。編集と削除は、登録したレシピのページの下からできます。"], [{ label: "レシピを登録する", page: "add.html" }]);
    if (/(?:人数|分量).*(?:変え|変更|調整)/.test(q)) return reply(["レシピのページで、材料の右上にある「−」「+」を押すと、分量が人数に合わせて変わります。「肉じゃがを6人分」のように、ここで聞くこともできます。"]);
  }
  if (/代わり|代用|かわりに/.test(q)) return reply(["材料の代用は、登録されているレシピの情報だけでは答えられません。"]);

  const peopleMatch = rest.match(/(\d+)人/);
  const people = peopleMatch ? Number(peopleMatch[1]) : null;
  if (people !== null && (people < 1 || people > MAX_SERVINGS)) return reply([`分量を計算できるのは、1〜${MAX_SERVINGS}人分です。`]);
  const conditionText = rest.replace(/\d+人(?:分|前)?/g, "　");

  const { filters, ingredients, labels } = readConditions(conditionText, recipes);
  const details = (list) => reply(list.flatMap((recipe) => describe(recipe, conditionText, ingredients, people)), list.map(recipeLink), list[0].id);
  if (named.length) return details(named.slice(0, 3));

  const focus = recipes.find((recipe) => recipe.id === focusId);
  const asksDetail = people !== null || /材料|作り方|つくりかた|手順|何分|難易度|どうやって|かかる/.test(conditionText);
  const asksAmount = /どれ|どの(?:くらい|ぐらい)|いくつ|何(?:個|g|ぐらむ|本|枚|杯|ml|cc)|量/.test(conditionText);
  if (focus && ((/この|これ/.test(q) && !/この(?:中|さいと)/.test(q)) || (asksDetail && !labels.length)
    || (ingredients.length && asksAmount && ingredients.length === labels.length))) return details([focus]);

  const allergy = /あれるぎー/.test(q) ? ["アレルギーがある場合は、必ずレシピの材料と食品の表示を確認してください。ここでは材料名だけを見ているため、調味料や加工品に含まれるものは判別できません。"] : [];
  const without = ingredients.filter((item) => item.without);
  const wanted = ingredients.filter((item) => !item.without);
  const allowed = searchRecipes(recipes, filters).filter((recipe) =>
    filters.tags.every((tag) => (recipe.tags ?? []).includes(tag))
    && !recipe.ingredients.some((item) => without.some(({ term }) => matchesIngredient(read(item.name), term))));
  const hits = (recipe) => wanted.filter(({ term }) => recipe.ingredients.some((item) => matchesIngredient(read(item.name), term))).length;
  const found = allowed.filter((recipe) => hits(recipe) === wanted.length);

  if (/おすすめ|お勧め|お薦め|何(?:を)?(?:作ろ|作れば|食べ|にしよ)|何がいい|献立|迷/.test(q) && found.length) {
    const picked = found[Math.floor(random() * found.length)];
    return reply([`${labels.length ? `「${labels.join("・")}」のレシピから` : "登録されているレシピから"}1つ選びました。${picked.title}はいかがですか？`, picked.description, ...allergy].filter(Boolean), [recipeLink(picked)], picked.id);
  }
  if (labels.length) {
    const condition = `「${labels.join("・")}」`;
    if (found.length === 1 && asksDetail) { const result = details(found); result.lines.push(...allergy); return result; }
    if (found.length) {
      const more = found.length > 6 ? ["6件まで表示しています。条件を足すと絞り込めます。"] : [];
      return reply([`${condition}のレシピは${found.length}件です。`, ...more, ...allergy], found.slice(0, 6).map(recipeLink), found.length === 1 ? found[0].id : null);
    }
    const partial = wanted.length > 1 ? allowed.filter(hits).sort((a, b) => hits(b) - hits(a)).slice(0, 4) : [];
    if (partial.length) return reply([`${condition}をすべて満たすレシピはありません。具材の一部を使うレシピはこちらです。`, ...allergy], partial.map(recipeLink));
    return reply([`${condition}のレシピは見つかりませんでした。条件を減らして聞いてみてください。`, ...allergy]);
  }
  if (/一覧|全部|すべて|何件|どんな(?:料理|れしぴ)/.test(q)) return reply([`登録されているレシピは${recipes.length}件です。`], [{ label: "一覧を見る", page: "index.html" }, ...recipes.slice(0, 5).map(recipeLink)]);

  // 知らない言葉でも「ツナを使う料理」の形なら、その言葉で探す
  const word = String(question).normalize("NFKC").trim().replace(/(?:を使|を消費|のレシピ|の料理|で作|で何|がある|が余|って|は?[?？。]).*$/, "");
  const loose = word ? searchRecipes(recipes, { q: word }) : [];
  if (loose.length) return reply([`「${word}」に当てはまるレシピは${loose.length}件です。`], loose.slice(0, 6).map(recipeLink), loose.length === 1 ? loose[0].id : null);
  if (asksDetail) return reply(["どの料理のことか、料理名といっしょに聞いてください。例：「肉じゃがの材料」"]);
  return reply(["登録されているレシピからは答えを見つけられませんでした。具材や料理名で聞いてみてください。", "例：「トマトを使う料理」「ハンバーグの材料」"]);
}
