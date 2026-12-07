# バスの誘導 v2.0 参考資料
2026-12-07 調査。ゲーム中には外部写真を転載せず、写真の色・形・設備の特徴を参考にオリジナルCanvas描画とする。実在の営業所の完全な再現ではない。

## 車体
- [バス写真アーカイブ：いすゞエルガ LV290系](https://busphotoarchive.sumomo.ne.jp/bus_type/isuzu/isuzu_elga-LV290-2-2TG.htm) — 右側面、窓、青帯、車輪、屋根上機器、前面。
- [横浜市交通局車両一覧・写真](https://busphotoarchive.sumomo.ne.jp/bus_user/32_kanagawa/yokohamashi/_yokohamashi_2.htm) — 車種と軸距の参考。
- [いすゞ諸元資料](https://www.isuzu.co.jp/support/data/) — 寸法参照。
- [側面写真（7-1857）](https://busphotoarchive.sumomo.ne.jp/2019/20190210/20190210-1224_027.JPG)、[前面写真（7-1847）](https://busphotoarchive.sumomo.ne.jp/2019/20190929/20190929-1609_380.jpg) — 参照のみ。

## 背景
- [港北営業所の取材](https://junior.minicity-plus.jp/2023/08/6957/) — 整備車庫、作業設備、大型洗車施設。
- [若葉台営業所の外観写真](https://www.ekiten.jp/shop_5924949/) — コンクリート外壁、窓、室外機、フェンス、電柱、植栽。
- [車庫の写真](https://f.hatena.ne.jp/reirei/20070516151034) — 舗装・白線・車両列。
- [横浜市 営業所一覧](https://www.city.yokohama.lg.jp/kotsu/bus/norikata/otoiawasesaki-bus.html) — 実在施設の参照。

## 誘導動作・装備
- [シンテイ警備：基本姿勢・停止・進行・徐行の合図](https://shintei.co.jp/column/work-as-an-associate-employee-of-traffic-guidance-traffic-guidance-part-time-job/) — 頭部による左右確認、右手で招き左腕で方向を示す。
- [警備のMT：誘導棒の基本動作](https://keibinomt.jp/%E8%AA%98%E5%B0%8E%E6%A3%92%E3%81%AE%E5%9F%BA%E6%9C%AC%E5%8B%95%E4%BD%9C/) — 誘導棒の寸法・合図。
- [北海道開発局：交通誘導の講習資料（PDF）](https://www.hkd.mlit.go.jp/ky/jg/gijyutu/dcmh0u0000001izo-att/dcmh0u0000001j98.pdf) — 写真・実演、明確な手信号と視認確認。
- 方向別のポーズはゲーム視点向けの簡略化であり、実際の現場の合図を保証しない。

## v3.0 追加調査（2026-12-07）
- [横浜市営バス保土ケ谷営業所](https://commons.wikimedia.org/wiki/File:Yokohama_Municipal_Bus_Hodogaya_Depot.jpg) — 与謝野鋼管、2024-12-28、CC0 1.0。実際の営業所、舗装、周辺住宅、車両留置、構内設備を参照。画像データ取得失敗のため同梱せず。
- [Poly Haven Asphalt 02](https://polyhaven.com/a/asphalt_02) — Rob Tuytel、CC0、3m幅の舗装テクスチャ。色・摩耗・粒状感の参照。画像データ取得失敗のため同梱せず。
- いずれも外部URLからの実行時読み込みは行わない。写真素材の利用が許可されていても、実データを取得・確認できない場合は素材の採用を完了扱いにしない。

## v3.1 実画像素材の採用（2026-12-07）
全てCC0 1.0。取得画像の表示を確認済み。元配布元への直接接続が失敗したため、公開リポジトリに保存された再配布データを使用。HTMLへdata URIで内蔵し、実行時通信なし。下記のblob SHAを取得時に照合。
- Asphalt 02 — Rob Tuytel / Poly Haven https://polyhaven.com/a/asphalt_02 。[取得元とライセンス](https://github.com/adithya-s-k/RCForge/blob/main/public/scenery/README.md) 、public/scenery/lite/asphalt-color.jpg、fdcbe5873ef975d66b996cbff50df7ba12567610、512px JPEG。
- Grass 004 — ambientCG / Lennart Demes https://ambientcg.com/view?id=Grass004 。同RCForge、public/scenery/lite/turf-color.jpg、f1d7dec92990b5f42c0db07b3a6342ce6553e15f、512px JPEG。
- Concrete034 — ambientCG https://ambientcg.com/view?id=Concrete034 。[取得元・出典](https://github.com/cktang88/3d-fps) 、public/assets/textures/Concrete034/Color.webp、579bb6a57b970109954161317ec97ea6090bbdd1、1024×512 WebP。
- Corrugated Iron — Dimitrios Savva（撮影）、Jenelle van Heerden（加工） / Poly Haven https://polyhaven.com/a/corrugated_iron 。同3d-fps、public/assets/textures/corrugated_iron/Color.webp、c11f10cc59b2a29bed7678a74d923fe8ec349548、1024px WebP。
- 保土ケ谷営業所の写真自体はWikimediaの原本・サムネイルとも取得できず、参照のみ。素材の合成は架空の営業所を表現するもの。
