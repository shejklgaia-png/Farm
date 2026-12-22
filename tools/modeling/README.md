# ストラダーリオ 車両モデリングツール

ゲームHTMLのモデル生成コードを直接読み、車体の確認・検査・比較をする。HTMLは書き換えない。

```sh
cd tools/modeling
node studio.js                  # 命令一覧
node studio.js list --refined   # 改修済み車体の一覧
node studio.js sheet 787B       # 6方向の確認画像
node studio.js view 787B        # スマホで回せる単体HTML
node studio.js diff 787B        # 編集前(git HEAD)との比較
node studio.js verify           # 全車の回帰テスト
```

作業の流れ: 編集 → `check` → `sheet` → `diff`（対象外の車が変わっていないか） → `verify`

- 既定の対象は通常版 `games/pocket-rally-world`。広場版は `--src plaza`。
- Node.jsが必要。`sheet` と `diff` の画像出力にはsharpも使う。出力先は `out/`（Git管理外）。
- 「改修済み」は、距離による簡略化を行わず常に同じ形を使う車を機械的に抽出したもの。
- GLBは書き出し専用。ゲームは左手系なので、GLBではxを反転して鏡写しを防いでいる。
- 図形の検査と画像の作成だけを行う。実車との類似や見た目の合否は、別途目視で審査する。
