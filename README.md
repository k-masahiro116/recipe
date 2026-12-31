# recipe

## レシピサイトの構成案

このリポジトリは、GitHub Pagesで公開する静的なレシピサイトです。フレームワークに依存せず、最初はHTML/CSS/JavaScriptだけで構築します。

```text
recipe/
├── index.html          # トップページ・レシピ一覧・検索
├── add.html            # レシピの登録・編集
├── recipe.html         # ブラウザに登録したレシピの表示
├── recipes/            # レシピ個別ページ(自動生成)
│   └── recipe-name.html
├── assets/
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   ├── main.js     # 一覧・検索
│   │   ├── add.js      # 登録フォーム
│   │   ├── view.js     # 登録したレシピの表示
│   │   ├── servings.js # 人数の変更
│   │   ├── chat.js     # チャットの画面
│   │   ├── chat-answer.js # チャットの答え
│   │   ├── store.js    # データの読み書き
│   │   └── lib.js      # 分量計算・検索などの共通処理
│   └── images/
│       └── recipes/
├── data/
│   └── recipes.json    # レシピ一覧・検索用データ
├── scripts/build.js    # 個別ページの生成
├── tests/              # テスト
└── README.md
```

## 機能

- レシピ一覧
- カテゴリ・キーワード検索
- 具材での検索(複数指定、表記ゆれに対応)
- 調理時間・難易度による絞り込み
- レシピ詳細
- 材料と調理手順の表示
- 人数に合わせた分量の自動計算
- ブラウザからのレシピ登録・編集・削除
- チャット(具材や時間から探す、材料・作り方・人数分の分量を聞く)
- スマホ中心のレスポンシブデザイン

## 開発方針

- レシピ情報は `data/recipes.json` で管理し、一覧・検索処理はJavaScriptで実行する
- レシピごとの個別ページは検索エンジンとシェア時のプレビュー向けに静的HTMLで用意する
- 写真は `assets/images/recipes/` に配置し、WebPなどの軽量形式を優先する
- 将来的にビルドやデータ管理が複雑になった場合は、Astroなどの静的サイトジェネレーターへの移行を検討する

## レシピの追加と公開

`add.html` で登録したレシピは、そのブラウザ(localStorage)にだけ保存されます。全員に公開する手順は次のとおりです。

1. `add.html` の「recipes.jsonを書き出す」でファイルをダウンロードし、`data/recipes.json` と置き換える(直接編集してもよい)
2. `npm run build` で `recipes/*.html` を生成する(依存パッケージのインストールは不要)
3. `npm test` で確認し、コミットしてプッシュする

公開済みのレシピは `data/recipes.json` を編集して更新します。写真を使う場合は、レシピに `"image": "assets/images/recipes/ファイル名.webp"` を追加します。

分量 `quantity` は `200g`、`大さじ1と1/2`、`適量` のような文字列で書きます。含まれる数字はすべて人数に合わせて計算されます。

## チャット

右下の「レシピを聞く」から使います。答えは `assets/js/chat-answer.js` が、登録されているレシピから決まった規則で作ります。生成AIや外部のAPIは使わず、質問も外へ送りません。履歴はブラウザのタブを閉じるまで残ります。

## ローカルプレビュー

```bash
python3 -m http.server 8000
```

ブラウザで `http://localhost:8000` を開きます。同じWi-Fiにつないだスマホからは `http://パソコンのIPアドレス:8000` で開けます(macOSのIPアドレスは `ipconfig getifaddr en0` で確認)。

## GitHub Pagesでの公開

リポジトリの **Settings > Pages** を開き、**Source** に `Deploy from a branch` を選択します。

- Branch: `main`
- Folder: `/ (root)`

設定後、公開URLは次の形式になります。

```text
https://k-masahiro116.github.io/recipe/
```
