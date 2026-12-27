# pushせずに動作確認する

ターミナルで次を実行します。追加インストールは不要です。

```sh
cd /Users/ikegaya/Desktop/ikeBaby/babyName
python3 dev.py
```

ブラウザで http://localhost:8000/babyName/ を開きます。

- ファイルを保存したらブラウザを再読み込みします。サーバー再起動やpushは不要です。
- JavaScript・CSSを含め、キャッシュを使わず最新のファイルを取得します。
- 共通ヘッダーとテーマも読み込めます。
- ブラウザの開発者ツール（MacのChromeではOption+Command+I）のConsoleでエラー、Networkで通信を確認できます。
- サーバーはこのMacからのみアクセスできます。終了するときはターミナルでCtrl+Cを押します。

## Google連携の初回設定

Google Cloud → Google Auth Platform → クライアント → 使用中のウェブクライアントを開き、「承認済みのJavaScript生成元」に以下を追加して保存してください。GitHub Pagesの生成元は残します。

```text
http://localhost
http://localhost:8000
```

設定の反映後、ローカルサイトで「Googleに接続」を押します。共通設定済みなのでクライアントIDとシートURLの再入力は不要です。

**Google接続後の追加・編集・削除は、本番と同じ共有シートに反映されます。** テスト用シートを分ける場合はローカルサイトのブラウザConsoleで次を実行すると、そのページを開いている間だけ接続先を変更できます（ファイルや公開設定は変更しません）。

```js
sharingConfig = {...sharingConfig, spreadsheetId: 'テスト用シートのID'};
sharedSheet = null;
bookmarks = [];
renderBookmarks();
sharingUI('テスト用シートに変更しました。Googleに接続してください。');
```

テスト用シートにも `nameList` タブとA〜H列の見出しを作成してください。ページを再読み込みすると共通設定に戻ります。

端末内の候補とGoogle接続状態はGitHub Pagesとlocalhostで別管理です。すでに共有シートに保存した候補は、ローカルでも接続後に読み込めます。

## ポートが使用中の場合

```sh
python3 dev.py --port 8001
```

この場合は http://localhost:8001/babyName/ を開き、Google側にも `http://localhost:8001` を追加してください。
