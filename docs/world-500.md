# ポケットラリー WORLD 2.3.0　車体と実車資料

2.2.0 では全車両を角張ったミニカー風にしました。以下の資料と寸法はデフォルメ前の基本車体に関するものです。車種の特徴を残しながら、車体を短く、窓とタイヤを大きくしています。バイク5種は図鑑の収録件数に含まず、ガレージと走行時の両方で見た目を変更しました。

2.3.0 では屋根と座席を中心に前後の長さを増やしました。標準乗用車は車体の基準長を26.5％延ばし、バンや競技車、バス、重機などは車体の形に応じて伸び幅を調整しています。窓やドアの位置に合わせて車軸と装着パーツも移動します。タイヤの円形と接地を保つため、車輪は別に描きます。

「ガレージ → 全車図鑑」で、未所有の車も含めて検索できます。「基本車体 500」は各系統の代表車を1台ずつ表示します。「全車種 2,025」に戻すと、同じ車体を使う年式や派生仕様も選べます。リストの番号は車両番号で、車体番号は形状の系統を示します。全件の対応は [車両対応表](world-500.csv) にあります。

「比較する」で1台目を固定し、検索欄やリストで2台目を選んでください。白の共通塗装と6方向の視点を使えます。ドラッグで2台を同時に回転できます。車体を枠に合わせて別々に拡大するため、画面上の大きさは実寸比ではありません。走行画面では道路と車両に共通の縮尺を使います。

| 車体番号 | 系統 | 基本車体 | 収録件数 |
|---|---|---:|---:|
| 1–75 | A　スポーツ、GT、チューニング | 75 | 292 |
| 76–130 | B　スーパーカー、ハイパーカー | 55 | 99 |
| 131–205 | C　セダン、電動、クラシックなど | 75 | 307 |
| 206–270 | D　SUV、ワゴン、バンなど | 65 | 337 |
| 271–350 | E　トラック、バス、特装車 | 80 | 307 |
| 351–440 | F　競技車 | 90 | 413 |
| 441–500 | G　軽、小型、三輪など | 60 | 270 |
| **合計** | | **500** | **2,025** |

代表車についてメーカーや競技団体などの資料を参照しました。以下に参照先82件と造形に使った特徴を記載します。全車両の年式・装備・実寸を個別に照合したものではありません。ボディ断面、キャビン、タイヤ、灯火、空力部品などを組み合わせ、派生仕様にはゲーム独自の差も加えています。モデルはコードから作成し、資料の画像はゲームに同梱していません。

## 検査方法

リポジトリ直下で `node tests/world-500.js` を実行します。車両番号の欠落と重複、3段階の詳細度とカスタム1通りでの形状の重複、座標の異常、左右のタイヤの整合性、車軸間隔、通常詳細表示の最低点と寸法範囲を検査します。形状の判定には色を除外し、各軸の大きさをそろえた頂点列を使います。人がどの角度でも見分けられることを保証する検査ではありません。

- 通常装備の平均三角形数は高詳細847、中詳細643、低詳細370です。主に自車と近くの車に高詳細を使います。車体の形状キャッシュは38件までです。
- Chromiumで全件を図鑑、自車、通行車の条件で描画し、不透明な画素が出ることを確認しました。共通の白で斜め前と斜め後ろを描画し、2方向の画素ハッシュがどちらも同じ車両の組はありませんでした。
- 大型車はゲーム用の短縮を含みます。追従カメラでは大型車に最低距離を設定しています。端末別のフレームレートと長時間の安定性は実機で未検証です。

## A　スポーツ、軽量車、GT、米国車、チューニング

車両番号 1～139、239～343、1978～2025 の292件を75系統に割り当てました。エキシージの市販6仕様とGT-R R34標準車の既存専用造形を維持します。シルエットの主な差はキャビン前後端・屋根断面・肩とノーズの稜線・灯火配列・外装です。ロータス セブン、アトム、モノ等には露出輪・フレーム系統を用意しました。

### 造形の照合に使用した主なメーカー資料

- [Toyota 2000GT](https://www.toyota.co.uk/discover-toyota/stories-news-events/history-of-toyota-sports-cars/2000gt)　長いボンネット、低い屋根、ポップアップ灯と補助灯。ライトは開いた状態に固定。
- [Toyota Supra 史](https://mag.toyota.co.uk/history-of-the-toyota-supra/) と [GR Supra プレス資料](https://media.toyota.co.uk/wp-content/uploads/sites/5/pdf/220607M-GR-Supra-Press-Kit.pdf)　旧世代の格納灯とウェッジ形状、A90のダブルバブルルーフ。A80は円形灯列と大型翼。
- [Toyota 86 史](https://mag.toyota.co.uk/history-of-toyota-86/)　AE86はリフトバックを採用し、トレノとレビンの前照灯を区別。
- [マツダ ロードスター 1998](https://newsroom.mazda.com/ja/publicity/release/1998/9801/980108.html)　オープン2シーターの短いキャビン。初代と2代目のライト形状に差。
- [Lotus Exige](https://www.lotuscars.com/en-NO/lotus-story/road-cars/exige)　低いクーペの専用形状・翼を維持し、エリーゼと別系統に設定。
- [Ariel Atom](https://www.arielmotor.co.uk/ariel-vehicles/ariel-atom/) と [Nomad](https://www.arielmotor.co.uk/ariel-vehicles/nomad/)　露出した鋼管フレーム、独立輪、ノマドの上部ケージと大きなタイヤ。
- [Ferrari GTC4Lusso](https://www.ferrari.com/en-EN/auto/gtc4lusso)　キャビンが後端付近まで続くシューティングブレーク。FFと同じ基本骨格。
- [Ford Mustang](https://www.fromtheroad.ford.com/ca/en/articles/2022/2024-ford-mustang-reveal)　三列の縦型テール灯と後輪フェンダー。角形の旧世代と傾斜した新世代を分離。
- [Chevrolet 1963 Corvette Split-Window](https://www.chevrolet.com/the-block/articles/2023/february/the-chevy-top-10-at-barrett-jackson-scottsdale-2023)　C2には代表例の分割リアウインドウを採用。
- [Porsche 911](https://newsroom.porsche.com/en/products/porsche-911-new-eigth-generation-992-timeless-machine-design-icon-world-premiere-los-angeles-2018-16522.html)　後端へ傾斜する屋根と横一文字の灯火。

全292件のメーカー図面を実測したものではありません。全長・全幅・車高・軸距はゲームの近似値。年式・架装が曖昧な車種は代表仕様とし、一部はブランドをまたいで近い形の車と車体部品を共用します。チューニング車のエアロ、灯火、ホイール等はゲーム用の解釈です。低詳細度では丸灯を簡略表示します。

## B　スーパーカーとハイパーカーの造形資料

対象は車両番号140〜238の99台で、基本車体は55種類です。資料から読み取った特徴を優先し、輪郭や奥行き、灯火の太さは低解像度での判別を考慮して調整しました。数値はゲーム用の近似値です。下記は代表車の参照先です。99台全車の個別年式やオプションまでは照合していません。

| 車種 | 造形への反映と出典 |
|---|---|
| F40 | [FerrariによるSC40との比較](https://www.ferrari.com/content/dam/ferrari-fcom/news/corporate/2025/10/pdf/CS_Ferrari_SC40_ita.pdf)・[Ultimate Supercar誌](https://porschecarshistory.com/wp-content/old/lib/magazines/other/Ultimate%20Supercar-Vol.%201_Winter%202018.pdf#page=81)を参考に、角の立った車体、門型の後翼、後方ルーバーを組み合わせました。 |
| F8 | [Ferrari F8 Tributo発表資料](https://www.ferrari.com/content/dam/ferrari-fcom/old/pdf/cs_reveal_ferrari_f8_tributo_gbr.pdf)にあるF40を意識したリアカバーと丸形の灯火を採用しました。 |
| カウンタック | [Lamborghiniの50周年記事](https://www.lamborghini.com/cn-en/%E6%96%B0%E9%97%BB/50-years-ago-the-first-countach-in-santagata-bolognese)で世代ごとの外観を確認し、ゲーム内は低く直線的なシルエットと箱形の吸気口を強調しました。 |
| レヴエルト | [Lamborghini](https://www.lamborghini.com/en-en/models/revuelto)の後部を参考に、排気口を中央高位置に集めました。 |
| 911 GT3 RS | [Porsche Newsroom](https://newsroom.porsche.com/en/2022/products/porsche-911-gt3-rs-world-premiere-29177.html)の後翼、前フェンダーの開口を参照。GT2 RSと共通の丸い屋根に、高い二枚翼と幅広のリアライトを加えました。 |
| GT 2017 | [Fordの技術解説](https://media.ford.com/content/dam/fordmedia/North%20America/US/2017/05/12/how-ford-created-gt-supercar-to-test-technologies.pdf)を参考に、細いキャビンと後部フェンダーを斜めの支柱で結びました。 |
| シロン | [Bugattiの発表資料](https://newsroom.bugatti.com/en/press-releases/geneva-international-motor-show-2016)から馬蹄形グリル、側面のC字ライン、後部横一文字のライトを反映しました。 |
| スピードテール | [McLaren](https://cars.mclaren.com/jp_ja/ultimate-series/mclaren-speedtail)を参考に後端を絞り、前輪に円盤状のカバーを付けました。 |
| ヴァルキリー | [Aston Martinのデザイン解説](https://media.astonmartin.com/aston-martin-valkyrie-secrets-of-exterior-and-interior-design-revealed/?lang=eng)を参考に中央ポッド型のキャビンと、トンネルを思わせる深い側面の陰影を付けました。 |
| AMG ONE | [Mercedes-AMG](https://www.mercedes-amg.com/en/amg-one)を参考にルーフの取り入れ口と縦のフィンを組み合わせました。 |
| T.50 | [Gordon Murray Automotive](https://www.gordonmurrayautomotive.com/automotive/t50)にある後部ファンを、中央の円形ダクトと放射状の羽根で表現しました。 |
| エヴァイヤ | [Lotus](https://www.lotuscars.com/en-GB/evija)の左右のベンチュリートンネルを、奥行きを暗色で表した開口と赤い縁に簡略化しました。 |

## C　セダン系・電動車・ハイヤー・クラシック

307件を75種に分類。各基本車体に、車体断面、前後窓の根元と屋根の前後端の4位置、グリル、前照灯、尾灯、外装の組合せを設定しました。世代不明の車名や架装車は代表的な外観を選んでいます。数値はゲーム用の近似で、公式寸法の再録ではありません。調査は以下の代表車を中心に行い、同系の車両には共通の造形を応用しています。

| 一次資料 | 反映した特徴 |
|---|---|
| [トヨタ JPN TAXI](https://global.toyota/en/jpntaxi/) | 低床の高い客室、大窓、後席の引戸レール |
| [トヨタ センチュリー](https://global.toyota/en/detail/18986220) | 起こしたCピラーと後席寄りの屋根、黒い枠の後灯 |
| [BMW M デザイン](https://www.bmw-m.com/en/topics/magazine-article-pool/bmw-m-design-dna-marcus-syring.html.html) | E30のリアスポイラーと張り出し、G80の縦長の左右グリル |
| [ヒョンデ IONIQ 5](https://www.hyundai.com/content/dam/hyundai/mynaghi/en/data/marketing/brochure/product/hyundai-ioniq5/IONIQ_5_Brochure_EN.pdf#page=6) | 方形に区切ったライト、ドアを横切る斜めの面 |
| [フォルクスワーゲン ID. BUZZ コンセプト](https://www.volkswagen-newsroom.com/en/id-buzz-world-premiere-2669/download#page=12) | V形のフロントと短い前後端。量産仕様の細部は省略 |
| [ロールス・ロイス ファントム](https://newsroom.rolls-roycemotorcars.com/rolls-royce-phantom-100-years-of-perfection) | 長い前部と前寄りの車軸、大型の縦型グリル |
| [DS Automobiles デザイン解説](https://www.media.stellantis.com/uk-en/ds/press/ds-e-tense-a-unique-electrifying-high-performance-vehicle-for-the-future) | 1955年のDSに由来する屋根後端の方向指示器 |
| [Porsche Design](https://newsroom.porsche.com/en/company/porsche-design-style-interior-exterior-sports-car-michael-mauer-matthias-kulla-peter-varga-ivo-van-hulten-15164.html) | 356と初代911の共通した輪郭、丸い前照灯 |
| [Bugatti Type 35](https://newsroom.bugatti.com/api/en/press-releases/pdf/bugatti-type-35-the-making-of-a-champion-1#page=1) | 細い開放式コックピット、露出したタイヤ、側面の予備輪 |

## D　SUV・クロカン・ピックアップ、ワゴン・バン・キャンパー

337件を車室、荷台、屋根、開口部、前後ランプ、足回りの構造から65系統に分類しました。寸法はメートル単位のゲーム用近似値です。下記の資料は代表車の特徴に関するものです。世代不明の車、架装違い、警察・軍用名義などを含む全車の設計図に照合したものではありません。同系統の一部は窓の分割、ライト、グリルなどのゲーム用差分を採用しています。

|確認資料|形状への反映|
|---|---|
|[トヨタ・ランドクルーザー250](https://global.toyota/en/newsroom/toyota/39526684.html)|250系はベルトラインと窓下端を低く設定。大型グリルの300系と区別。|
|[スズキ・ジムニー](https://www.globalsuzuki.com/automobile/lineup/jimny/)|短いキャビンと角張った輪郭、JB64系の丸目、縦スロットと背面タイヤ。JA11は既存の専用モデルを維持。|
|[Jeep Wrangler](https://www.media.stellantis.com/em-en/jeep/press/all-new-jeep-wrangler)|七本スロット、外に張り出すフェンダーと別色ハードトップ。角目のYJと丸目系を区別。|
|[Land Rover Defender](https://www.landrover.com/defender-world/heritage/the-defender-story.html)|上端の横長アルパイン窓、背面タイヤ、90・110・130の車体長。|
|[Volvo Estate](https://www.volvocars.com/at/media/press-releases/0D779E3B58562A62/)|角形の長い荷室と立ったテールゲートを持つ旧型ワゴン。|
|[スバル・レヴォーグ](https://www.subaru.co.jp/news/archives/14_04_06/14_04_15_98451.html)|後方へ低くなるルーフと六角グリル、ボンネット上の吸気口。|
|[トヨタ・アルファード／ヴェルファイア](https://global.toyota/en/newsroom/toyota/39375331.html)|背の高い三列車室、大面積のグリルと縦横の加飾差。|
|[Hyundai STARIA Electric](https://www.hyundai.com/eu/en/models/staria-electric/exterior.html)|同系車の低い窓下端、ワイドな窓、横長灯具をスターリアの造形に応用。|
|[Volkswagen・T1の意匠解説](https://www.volkswagen-newsroom.com/en/the-new-id-buzz-and-id-buzz-cargo-international-media-drive-15144/exterior-t1-bulli-dna-reinterpreted-for-the-future-15150)|T1に上下塗り分け、前面のV字、左右分割式の前窓を設定。|
|[Citroën・Type Hの意匠解説](https://www.media.stellantis.com/em-en/citroen/press/citroen-jumpy-type-h-pack-style-and-equipment-for-greater-peace-of-mind-for-craftsmen)|箱形の高い荷室、短い独立ノーズ、側面のリブを追加。|
|[Ford F-150 Raptor](https://www.ford.com/trucks/f150/2026/models/raptor/)|大型タイヤと拡幅したフェンダー、ステップ、独立した荷台形状を採用。|

## E　商用車・バス・特装車

名簿の1014〜1214番と1818〜1923番が対象です。307件をトラック35、バス25、特装・重機20の基本車体群に割り振りました。以下は造形の指針にした代表資料です。全車種の寸法や事業者ごとの架装を実測したものではありません。架装が指定されていない車種の荷台、塗り分け、表示器、灯具はゲーム用の設定です。長尺車と重機は走行画面で道路に収まるように短縮・縮小し、連節部や作業装置は静的な形状にしています。

### トラック

- [Volvo Trucks VNL Exterior](https://www.volvotrucks.us/trucks/all-new-vnl/exterior) の絞り込んだフードとくさび状のキャビンを北米ウェッジスリーパーに反映。長い水平ボンネット、縁付き角形グリルの旧世代車と区別しました。
- [Scania Sシリーズ](https://www.scania.com/group/en/home/products-and-services/trucks/s-series/dynamic-s-series.html) の広い居住空間と高いキャブを、背の高いフロントと屋根の造形に反映しました。
- [Tesla Semi](https://www.tesla.com/semi) の大きく傾斜したガラス、グリル開口を抑えたフロントと滑らかな上面をモチーフにしました。

### バス

- [いすゞ エルガデュオ主要諸元](https://www.isuzu.co.jp/product/bus/ergaduo/common/pdf/ERGADUO_equipment.pdf) を参考に、長い車体を前後に分割して蛇腹と中間軸を配置しました。実車全長17.99mに対してゲームの基本車体は14.5mです。
- [日野 ポンチョ](https://www.hino.co.jp/corp/news/2024/20241210-003796.html) の短い前後オーバーハングと小型低床を、車軸と乗降扉の位置に反映しました。
- [トヨタ SORA コンセプト](https://global.toyota/jp/detail/19063055) の立体的な車体を意識し、張り出した窓、黒いルーフ、側面に回り込む差し色を使いました。
- [Alexander Dennis Enviro500](https://www.alexander-dennis.com/buses/enviro500-north-america/) では二層の客室と三軸構成を表現。Enviro400には二軸を割り当てました。
- [Blue Bird Vision](https://www.blue-bird.com/vision-gas/) を参考にスクールバスには長いフロント、上部の警告ランプと側面帯を配置しました。

### 業務用装備

- [モリタ はしご車の構造](https://www.morita119.jp/faq/) から、収納時のトラスはしごを支える左右のレール・斜材・横桟を造形しました。
- [Rosenbauer PANTHER 8×8](https://www.rosenbauer.com/en/news/news-hub/specialist-press/2024/07/rosenbauer-erhaelt-panther-grossauftrag-der-deutschen-bundeswehr) を参考に、空港消防車には四軸シャシーと上部の放水アームを採用しました。
- [Komatsu PC200i](https://www.komatsu.jp/ja/newsroom/2017/20170831_2) の作業装置を参考に履帯の上に旋回体・運転台・ブーム・アーム・バケットを配置しました。
- [Caterpillar 797F](https://www.cat.com/en_US/products/new/equipment/off-highway-trucks/mining-trucks/18093014.html) は高い荷台、運転台上部の庇と大径タイヤを表現しました。
- [John Deere 9RX 830](https://www.deere.com/en-us/products-and-solutions/tractors/row-crop-4wd-tractors/9rx-830-tractor-otkymfjx) の四履帯を、前後の独立した三角形の駆動部で再現しました。

## F　競技系 90 車体、登録番号 1215–1627

ラリー17、耐久・試作19、GT17、ツーリング6、フォーミュラ16、その他15。正面を +Z として、鼻・ベルトライン・タイヤ中心・キャビンの前後端や尾部を配置。以下は基準にした代表例で、年式を含めた413台個別の採寸ではありません。寸法は低解像度での見分けやすさに合わせた概算を含みます。灯火、通風口、翼端、ホイールなどの細部は同系内の識別用にアレンジしました。

- [ランチアの造形解説](https://www.media.stellantis.com/em-en/lancia/press/the-journey-towards-the-lancia-design-day-the-brutal-design-of-stratos-rally-037-and-delta)　ストラトスの短い楔形とデルタの立ったハッチを別断面にしました。
- [GR YARIS Rally1](https://toyotagazooracing.com/jp/eventexhibition/tokyoautosalon2022/lineup/car003/)　全長4.225 m、全幅1.875 m、軸距2.63 mを基準に、フェンダーとルーフ後端のウイングを強調しました。
- [Porsche 917](https://www.porsche.com/stories/innovation/why-the-porsche-917-is-a-gamechanger/)　Kの跳ね上げ短尾、LHの後輪より長く絞る尾部を別車体にしました。
- [Mazda 787B](https://www.mazda.com/en/experience/mspr/motorsports/lemans/mazda787b/)　マツダ・ロータリーC系の中で787Bは既存の専用形状を保持します。
- [Peugeot 9X8 発表時](https://peugeot-sport.com/2021/07/06/nouvelle-peugeot-9x8-hypercar-designed-to-race/)　初期無翼仕様の三爪状の灯火にしました。この資料にあるChaparral 2Fは高位置のウイング付きです。
- [911 GT3 R](https://newsroom.porsche.com/en_US/2022/motorsport/porsche-911-gt3-r-generation-992-customer-racing-car-premiere-29222.html)　丸いヘッドランプと上から支えるスワンネック型ウイングを反映しました。
- [Volvo 850 Estate](https://www.volvocars.com/us/media/press-releases/26EB1011DF9F3268/)　BTCC車は長い屋根とほぼ垂直のテールゲートを持つワゴン仕様です。
- [Formula 1 技術史](https://www.formula1.com/en/latest/article/from-a-six-wheeled-car-to-the-flip-flop-wing-8-of-the-wildest-tech.1GRhOeOV4saRcrbvxWYMtG.1GRhOeOV4saRcrbvxWYMtG)　ティレルP34は小径前輪が左右2本ずつ、後輪2本の計6輪です。
- [Honda RA272](https://global.honda/en/F1/machine/1965_HondaRA272/)　集合管がボディの両側を通る特徴を簡略化しています。
- [NHRA 車種区分](https://www.nhra.com/news/2018/introduction-nhra-s-pro-classes)　トップフューエルは実車のホイールベース範囲を参考に7.45 mとし、エンジンより前に運転席を配置しました。
- [Monster Jam 車両解説](https://www.monsterjam.com/en-gb/monster-jam-101/)　巨大タイヤと露出シャシーを表現し、ゲームの道路に合わせて横幅は抑えています。
- [F1-75 サイドポッド](https://www.formula1.com/nl-NL/latest/article/analysis-ferrari-sidepods-hint-at-unique-direction-for-f1-75.7CoDEDU1HKSZHZmv6Ri3eM)　外縁の立ち上がりとスリットを誇張し、同系のマシンと区別しました。

## G　軽・小型・超小型車

270件を軽・小型商用系30種、コンパクト・地域車・三輪車系30種に分類しました。分類はゲーム内の造形用です。法規上の車両区分や正確な採寸とは異なります。

- [Honda S660](https://global.honda/en/newsroom/news/2015/4150330eng-s660.html)　ミッドシップのオープン2座を、座席後ろの左右の支柱と短い鼻先で表現しました。
- [スズキ カプチーノ](https://www.suzuki.co.jp/suzuki_digital_library/1_auto/cappuccino.html)　後寄りに着座する2座のフルオープン状態を選びました。
- [マツダ AZ-1](https://www2.mazda.com/ja/100th/cars/detail_030_az1.html)　低いボディとガルウイングの分割線を屋根に入れました。扉は固定です。
- [ダイハツ コペン](https://www.daihatsu.com/news/2015/20150618-2.html)　丸い初代と、LA400K系で角を持たせた前照灯の仕様を描き分けました。
- [ホンダ N-VAN](https://www.honda.co.jp/factbook/auto/N-VAN/201807/P10.pdf)　短いエンジンルーム、高い屋根と広い後端を軽バンに反映しました。
- [スバル360](https://www.subaru.co.jp/press/news/2016_08_08_2748/)　全長3m未満の小さな車体と丸い輪郭を重視しました。
- [ホンダ フィット](https://global.honda/jp/news/2007/4071018-fit.html)　2代目の前方へ伸ばしたピラーと屋根の一体感を採用しました。
- [VW ゴルフGTI](https://www.volkswagen-newsroom.com/en/the-new-golf-gti-6025/golf-gti-history-6034)　初期の傾斜したリアガラス、フェンダーの黒い縁と赤いグリルラインを実装しました。
- [プジョー308 GTi](https://www.media.stellantis.com/em-en/peugeot/press/308-gti-by-peugeot-sport-the-ultimate-hot-hatch)　黒いディフューザーに左右2本の大径排気口を配置しました。
- [マツダの三輪車](https://www.mazda.com/ja/about/history/1920-1979/)　K360は前輪1輪で荷台のある三輪車としました。
- [BMW 600とイセッタ](https://www.bmwgroup-classic.com/en/models/bmw-classics/product-description-page.ad-2774-1.bmw-600.html)　小径ホイールと前面ドアをコンパクトなキャビンにまとめました。
- [トヨタ iQ](https://global.toyota/en/detail/1521222)　短い前後端を持つ小型乗用車の形状にしました。
