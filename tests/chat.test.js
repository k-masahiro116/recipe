import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { QUICK, answer } from "../assets/js/chat-answer.js";

const recipes = JSON.parse(await readFile(new URL("./fixtures/recipes.json", import.meta.url), "utf8"));
const ask = (q, options) => answer(q, recipes, options);
const ids = (q, options) => ask(q, options).links.map((link) => link.recipe).filter(Boolean).sort();
const text = (q, options) => ask(q, options).lines.join("\n");

test("具材や条件からレシピを探す", () => {
  const cases = {
    "卵と玉ねぎで何が作れる？": ["hamburg-steak", "oyakodon"],
    "タマゴとタマネギがある": ["hamburg-steak", "oyakodon"],
    "15分以内で作れる料理": ["buta-shogayaki", "miso-soup-daikon", "tomato-egg"],
    "簡単な和食": ["buta-shogayaki", "oyakodon"],
    "鶏むね肉で作れるもの": ["oyakodon"],
    "豚肉を使わない中華": ["tomato-egg"],
    "卵なしの洋食": [],
    "パスタが食べたい": ["carbonara"],
    "スープが飲みたい": ["miso-soup-daikon"],
    "卵と牛乳を使わない料理": ["buta-shogayaki", "mapo-tofu", "miso-soup-daikon", "nikujaga"],
    "ツナを使う料理": [],
  };
  for (const [q, expected] of Object.entries(cases)) assert.deepEqual(ids(q), expected, q);
  assert.match(text("トマトとじゃがいもの料理"), /一部を使う/);
  assert.match(text("卵アレルギーでも食べられる料理"), /食品の表示/);
  assert.ok(!ids("卵アレルギーでも食べられる料理").some((id) => ["carbonara", "oyakodon", "tomato-egg", "hamburg-steak"].includes(id)));
});

test("料理名から材料・分量・作り方を答える", () => {
  assert.match(text("親子丼を4人分"), /材料（4人分）[^]*鶏もも肉 400g[^]*卵 8個/);
  assert.match(text("親子丼を四人前"), /卵 8個/);
  assert.match(text("肉じゃがのしょうゆの量は？"), /しょうゆ 大さじ3/);
  assert.match(text("しょうが焼きの作り方"), /1\. 玉ねぎは薄切り/);
  assert.match(text("みそ汁の作り方"), /1\. 大根は細切り/);
  assert.match(text("ハンバーグは何分かかる？"), /約45分/);
  assert.match(text("カルボナーラに玉ねぎは入る？"), /入っていません/);
  assert.match(text("肉じゃがを100人分"), /1〜20人分/);
});

test("開いているレシピについて続けて聞ける", () => {
  const options = { focusId: "nikujaga" };
  assert.match(text("8人分だと？", options), /肉じゃがの材料（8人分）[^]*400g/);
  assert.match(text("材料は？", options), /肉じゃがの材料/);
  assert.match(text("にんじんは何本？", options), /にんじん 1本/);
  assert.match(text("この料理の作り方", options), /肉じゃがの作り方/);
  assert.deepEqual(ids("トマトを使う料理", options), ["tomato-egg"]);
  assert.match(text("材料は？"), /料理名といっしょに/);
});

test("おすすめ・使い方・わからない質問", () => {
  assert.deepEqual(ids("今日のごはんは何がいい？", { random: () => 0 }), ["nikujaga"]);
  assert.deepEqual(ids("中華のおすすめ", { random: () => 0.99 }), ["tomato-egg"]);
  assert.equal(ask("レシピを登録するには").links[0].page, "add.html");
  assert.match(text("明日の天気は？"), /見つけられません/);
  assert.doesNotThrow(() => answer("おすすめは？", []));
  for (const q of QUICK) assert.ok(ask(q).links.length, q);
});
