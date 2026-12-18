# ポケットラリー WORLD＋ 2.0.3
単体版 jp.farm.pocketrally.world.live 専用。タイトルの更新で world-update.txt の署名を検証し、新しいゲームのみ保存後に適用。APK自体の更新は別途必要。署名鍵は公開禁止。
配信ファイルの先頭2行を除いた部分が index.html。Android SDK 35 と JDK、Python cryptography が必要。android/signing に既存の world.p12 と pass を復元してから python3 sign-world.py 2.0.3 と bash buildapk.sh index.html World.apk を実行。版を上げる際は HTML、Manifest、MainActivity の内蔵版番号を合わせる。