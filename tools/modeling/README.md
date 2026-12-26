# ストラダーリオ 車両モデリングツール

ゲームHTMLのモデル生成コードを直接読み、車体の確認・検査・比較をする。HTMLを書き換えるのは `bake-refined.js` だけ。

```sh
cd tools/modeling
node studio.js                  # 命令一覧
node studio.js list --refined   # 改修済み車体の一覧
node studio.js sheet 787B       # 6方向の確認画像
node studio.js view 787B        # スマホで回せる単体HTML
node studio.js diff 787B        # 編集前(git HEAD)との比較
node studio.js verify           # 全車の回帰テスト
node bake-refined.js            # 改修済み車体を軽いデータに変換してWORLDに書き込む
```

作業の流れ: 編集 → `check` → `sheet` → `diff`（対象外の車が変わっていないか） → `verify`

- 既定の対象は通常版 `games/pocket-rally-world`。広場版は `--src plaza`。
- Node.jsが必要。`sheet` と `diff` の画像出力にはsharpも使う。出力先は `out/`（Git管理外）。
- 「改修済み」は、距離による簡略化を行わず常に同じ形を使う車を機械的に抽出したもの。
- GLBは書き出し専用。ゲームは左手系なので、GLBではxを反転して鏡写しを防いでいる。
- 図形の検査と画像の作成だけを行う。実車との類似や見た目の合否は、別途目視で審査する。

## 改修済み車体の軽量データ（WORLD 2.13.55〜）
WORLDの改修済み303台は、形を作るコードではなく、`prBakedData` の短い文字列としてゲームに入っている。`bake-refined.js` が元のコードから作る。

- **元の形**：車ごとのコードは、コミット `0d88fd6`（WORLD 2.13.54）の `games/pocket-rally-world/index.html` にある。`bake-refined.js` は既定でこれを読む。gitの履歴が必要。
- **変換の内容**：部品・塗装・ブレーキ・灯火の全状態を調べて1つの表にまとめ、どこからも見えない面を外し、見た目がほぼ変わらない範囲で面を減らす。許す誤差は1.5〜30mmで、元の絵と比べて車ごとに自動で決める。車輪は車軸の値だけを持ち、ゲームの `prWheelSet` が形を作る。
- **確認**：変換のたびに、面の数、誤差、色が変わった画素の割合を表示する。`--dry` を付けると書き込まない。書き込み後は `node tests/stradario-baked-cars.test.js` と `node studio.js verify`、`node studio.js diff <車> --ref 0d88fd6` で確かめる。
- **車を新しく改修する時**：`0d88fd6` のHTMLを別名で取り出し、`build()` に `x?.id===番号&&!footprintOnly` で分けたコードを書く。WORLDの `prRefinedIds` に番号を足し、`node bake-refined.js 番号 --from <取り出したHTML>` でその車だけを変換する。書いたコードも残しておく（`prBakedData` から元のコードには戻せない）。
