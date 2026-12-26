# ストラダーリオ Android版（旧ポケットラリー WORLD＋ 2.10.8）
単体版 jp.farm.pocketrally.world.live 専用。タイトルの更新で world-update.txt の署名を検証し、新しいゲームのみ保存後に適用。APK自体の更新は別途必要。署名鍵は公開禁止。
配信ファイルの先頭2行を除いた部分が index.html。Android SDK 35 と JDK、Python cryptography が必要。android/signing に既存の world.p12 と pass を復元してから python3 sign-world.py 2.10.8 と bash buildapk.sh index.html World.apk を実行。版を上げる際は HTML、Manifest、MainActivity の内蔵版番号を合わせる。

ゲーム本体は `games/pocket-rally-world/index.html` と同一です。WORLD＋ 2.0.3 以降のタイトル画面の「更新」から、同じ鍵で署名されたゲーム本体を取得できます。端末内の保存領域はそのままです。車両と検査は [造形資料](../docs/world-500.md) に記載しています。

2.10.8：GPU直接描画とCPU描画の自動測定・手動切替を追加。2.10.7の地形修正を統合。今後の正式リリースでは署名付きゲーム内更新の配信と検証を必須とする（AGENTS.md参照）。
