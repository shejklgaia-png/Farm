# ポケットラリー Android単体版

アプリを開くとポケットラリーが直接起動します。広場と同じゲームを同梱し、初回からオフラインで遊べます。v1.6.0から左右の横向きに固定します。画面方向の設定はAPKに含まれるため、旧版からは同じ署名のAPKを上書きインストールしてください。戻る操作で運転を一時停止し、メニューを開いているときは閉じます。タイトルで戻ると終了します。

## 更新

タイトル左上の「更新」を押すと、新しい版があるか確認します。表示された版を確認して「更新する」を選ぶと、ゲームを保存して再起動します。更新時だけ通信します。確認や検証に失敗した場合は現在の版を使い続けられます。通信先はこのリポジトリの main にある公開ファイル2点です。

- `pocket-rally-android/release.txt` のアプリID、版番号、版名、SHA-256をAPKと同じ署名者の公開鍵で検証します。
- `games/pocket-rally/index.html` を最大4 MiBまで取得し、署名済みのハッシュと一致したものだけ内部ストレージに保存します。次回起動時も検証します。WebViewの外部通信、ファイルアクセス、画面外への遷移は無効です。

Android側の機能変更には新しいAPKを上書きインストールします。単体版の設定・車両・所持金などを引き継ぐには、アプリを削除したりストレージを消去したりしないでください。ファーム広場、Webブラウザ、単体版はそれぞれ別のセーブを持ちます。走行中の位置や進行中のミッションは保存対象外です。

## 配布版を作る

- アプリIDは `jp.farm.pocketrally`。保存元は `https://pocket-rally.invalid/` に固定します。この名前は端末内で保存領域を特定するために使います。
- 最小APIは23、対象APIは35です。新しいJavaScript構文を使うため、端末のAndroid System WebViewを更新してください。
- ビルドにはLinux、JDK 17または21、Android SDK Platform 35、Build Tools 35.0.0、Python 3とcryptographyを使います。`ANDROID_HOME` にSDKを指定します。
- 署名鍵とパスワードはリポジトリ外で別々に保管します。APKの署名とゲーム更新の署名には同じPKCS#12鍵を使います。公開鍵証明書のSHA-256はビルドスクリプトで照合します。

既存版を作り直す場合はリポジトリ直下で実行します。

```sh
python3 pocket-rally-android/build.py \
  --keystore /private/PocketRally_Signing.p12 \
  --password-file /private/PocketRally_KeyPassword.txt
```

新しいゲームを配布するときは次の手順で進めます。

1. `AndroidManifest.xml` の `versionCode` を増やし、`versionName` を更新します。1.5.0は10500です。
2. `node tests/pocket-rally.test.js` と `node tests/pocket-rally-view.test.js` を実行します。
3. 上のコマンドに `--publish-index` を付けます。ビルド時に署名、起動先、同梱ファイル、改変された更新の拒否を検証します。APKは `out/` に出力されます。
4. ゲームHTMLと署名済みの `release.txt`、版番号の変更を同じコミットで公開します。公開直後に配信キャッシュの版が異なる場合は、内容の一致を確認できるまで更新を適用しません。

端末での最終確認では、旧版で車両とカメラ設定を変更し、更新後の保存内容、機内モードでの再起動、画面回転と一時停止からの復帰を確認します。
