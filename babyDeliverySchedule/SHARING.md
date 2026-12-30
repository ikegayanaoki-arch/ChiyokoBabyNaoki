# To-Do・自由メモの夫婦共有

Baby nameと同じ `../babyName/sharing-config.js` の接続設定を使用します。
Googleスプレッドシートも同じファイルで、使用するタブだけが `Todo` です。
`nameList` や `AddedCharacters` には書き込みません。

## 初回の準備

同じ共有スプレッドシートに **Todo** タブを作り、A1へ次の1行を貼り付けます。
タブ区切りでA〜G列に入ります。空のタブの場合は初回接続時に自動設定します。

```text
operationId	entity	id	field	value	updatedAt	version
```

サイトを公開後、共通ヘッダーの「Googleに接続」を押します。
以前の項目は手動で移行済みのTodoタブから取得します。
HTML内の初期項目を共有シートへ自動で追加することはありません。

夫婦それぞれが、Baby nameと同じ編集権限のあるGoogleアカウントで接続します。
同じドメインで公開する場合、Baby nameで設定済みのGoogleクライアントを使えます。
HTMLファイルを直接開くのではなく、公開サイトまたは許可済みのlocalhostで利用してください。

### ローカルで開く

このフォルダで `python3 dev.py` を実行し、
`http://localhost:8000/babyDeliverySchedule/` をブラウザで開きます。
Baby nameの設定ファイルや共有ヘッダーも同じサーバーで読み込めます。
Google側に登録するJavaScript生成元は `http://localhost` と `http://localhost:8000` です。
`file:///…/index.html` はlocalhostの登録とは別のため、Googleに接続できません。

## 普段の使い方

- 項目・状況・各項目のメモ・自由メモの変更は、自動で共有シートに保存します。
- 相手の変更は30秒ごと、およびページへ戻ったときに取得します。
  To-Do・自由メモを入力している間は更新を待ち、入力内容を置き換えません。
- 一度共有に接続した端末は、次回も前回取得した共有内容を表示します。
- 認証期限切れや通信失敗時は未送信の変更を端末に保存します。
  接続中は次の自動更新時に再送します。認証期限切れの場合は「Googleに接続」で再接続します。
- Googleの認証トークンはメモリと同じタブのsessionStorageに、有効期限付きで保持します。localStorageには保存しません。
- 共有の対象はTo-Doと自由メモです。予定日、荷物チェック、バースプランは従来の保存方法です。

## データ形式

各行は、項目の1つのフィールドへの変更です。同じ項目でも `title`、`status`、`note`、
`deleted` を別々に追記するため、夫婦が別の項目や別のフィールドを変更しても一括上書きしません。
自由メモは `entity=memo`、`id=freeMemo`、`field=text` で保存します。
同じフィールドを同時編集した場合は、シート上で後の変更を採用します。
通信結果が不明な場合の再送は、`operationId` で重複を除外します。

**履歴の行の並べ替え・直接編集・見出しの変更は避け、サイトから変更してください。**
削除は削除記録の追記で、以前の内容はシートの履歴として残ります。

## 動作確認

```sh
node --test tests/*.test.cjs
```

Googleへの実接続は、公開後に夫婦それぞれのログインで確認してください。
自動テストは実際の共有スプレッドシートを書き換えません。

APIの仕様：[Googleログイン](https://developers.google.com/identity/oauth2/web/reference/js-reference)、
[変更履歴の追記](https://developers.google.com/workspace/sheets/api/reference/rest/v4/spreadsheets.values/append)。

## 追加者のN・C表示

ユーザー選択とGoogle接続はBaby nameと共通のヘッダーにまとめています。
Papa=N（薄青）、Mama=C（薄ピンク）で、同じブラウザのBaby nameの選択と連動します。
これはGoogleのメールアドレスによる自動判定ではなく、Baby nameと同じユーザー選択です。
新規項目の追加時に `entity=todo`、`field=createdBy`、`value=N/C` を記録します。
既存のA〜G列の見出しは変更不要です。相手が編集しても元の追加者は変わりません。
以前の項目には追加者の記録がないため、推測で割り当てず「—」を表示します。
HTML内の初期To-Do・自由メモは削除済みです。共有データはTodoタブから取得します。

## ページ間のGoogle接続

同じ公開サイト・同じタブ内では、Baby nameと出産準備でGoogleの接続状態を共用します。
一度接続すると、移動先も有効なセッションを使って自動取得します。
認証情報はタブ内のsessionStorageに有効期限付きで保存し、永続的なlocalStorageには保存しません。
タブを閉じた場合やトークンの期限切れ・失効時は再接続が必要です。
「Googleに再接続」を押すと、アカウントを選び直せます。
sessionStorageが利用できないブラウザ設定では、従来どおり各ページで接続します。

## ヘッダーの接続表示

未接続時はヘッダーでPapa/Mamaを選び「Googleに接続」を押します。
接続中は右上に選択中のPapa/Mamaを表示し、名前を押すと切替欄を開けます。
ページ本文の選択・接続ボタンは表示せず、未接続時だけ「Googleアカウントに接続してください」と案内します。
Papa/Mamaは名づけと共通のユーザー選択で、Googleプロフィール名の取得は行いません。

## 全ページ共通のヘッダー

メニュー・記録・名づけ・出産準備・給与・カレンダーの6ページで、名づけと同じタイトル表示を使います。
どのページにもGoogle接続欄があり、名づけ・出産準備以外では `assets/family-auth.js` が共通設定を読み込みます。
接続のみを行い、他ページから名前候補やTo-Doの内容を書き換えることはありません。
新しい `assets/family-auth.js` も公開ファイルに含めてください。
