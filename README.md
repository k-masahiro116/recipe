# recipe

## レシピサイトの構成案

このリポジトリは、GitHub Pagesで公開する静的なレシピサイトです。フレームワークに依存せず、最初はHTML/CSS/JavaScriptだけで構築します。

```text
recipe/
├── index.html          # トップページ・レシピ一覧
├── recipes/            # レシピ個別ページ
│   └── recipe-name.html
├── assets/
│   ├── css/
│   │   └── style.css
│   ├── js/
│   │   └── main.js
│   └── images/
│       └── recipes/
├── data/
│   └── recipes.json    # レシピ一覧・検索用データ
└── README.md
```

## 機能

- レシピ一覧
- カテゴリ・キーワード検索
- 調理時間・難易度による絞り込み
- レシピ詳細
- 材料と調理手順の表示
- レスポンシブデザイン

## 開発方針

- レシピ情報は `data/recipes.json` で管理し、一覧・検索処理はJavaScriptで実行する
- レシピごとの個別ページは検索エンジンとシェア時のプレビュー向けに静的HTMLで用意する
- 写真は `assets/images/recipes/` に配置し、WebPなどの軽量形式を優先する
- 将来的にビルドやデータ管理が複雑になった場合は、Astroなどの静的サイトジェネレーターへの移行を検討する

## ローカルプレビュー

```bash
python3 -m http.server 8000
```

ブラウザで `http://localhost:8000` を開きます。

## GitHub Pagesでの公開

リポジトリの **Settings > Pages** を開き、**Source** に `Deploy from a branch` を選択します。

- Branch: `main`
- Folder: `/ (root)`

設定後、公開URLは次の形式になります。

```text
https://k-masahiro116.github.io/recipe/
```
