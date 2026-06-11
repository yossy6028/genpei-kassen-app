# ⚔️ 源平合戦 3Dヒストリーマップ

小中学生向けの歴史学習Webアプリ。源平合戦（1180〜1185年）の始まりから終わりまでを、
3D日本地図の上で戦乱の展開・軍勢の移動・中心人物がわかるアニメーションで学べます。

## 起動方法

```bash
cd genpei-kassen-app
python3 -m http.server 8642
# ブラウザで http://localhost:8642 を開く
```

ビルド不要・依存インストール不要（Three.js は CDN の importmap で読み込み）。

## 機能

- **3D日本地図**: 47都道府県を押し出し形状で立体表示（GeoJSONから生成）
- **合戦タイムライン**: 以仁王の挙兵（1180）→ 壇ノ浦の戦い（1185）→ 鎌倉幕府成立まで全11イベント
- **3Dアニメーション**:
  - 合戦地点へのカメラフライト
  - 軍勢の移動を示すアーチ状の矢印（源氏=白 / 平氏=赤）と進軍する光点
  - はためく源氏の白旗・平氏の赤旗（敗者の旗は倒れる）
  - パルスする戦闘マーカー
- **ものがたりモード**: ▶ボタンで全イベントを自動再生
- **人物図鑑**: 源頼朝・義経・平清盛など12人をやさしい説明で紹介
- **クイズ**: 年号・人物の3択/4択クイズ全12問（選択肢シャッフル、解説つき、スコア表示）
- ふりがな（ruby）対応、スマホレイアウト対応、←→キーでイベント送り

## ファイル構成

```
index.html          エントリーポイント（importmap で Three.js を読み込み）
css/style.css       スタイル
js/main.js          UI制御（タイムライン、モーダル、自動再生）
js/map3d.js         Three.js 3D地図エンジン（GenpeiMap クラス）
js/events.js        合戦イベントデータ（座標・解説・軍勢移動）
js/quiz.js          クイズデータとシャッフルロジック
js/characters.js    人物データ
js/japan-data.js    簡略化済み日本地図データ（自動生成・編集しない）
data/japan.geojson  元データ（dataofjapan/land）
scripts/build-japan-data.py  japan-data.js の再生成スクリプト
```

## 地図データの再生成

```bash
python3 scripts/build-japan-data.py
```

`data/japan.geojson`（出典: https://github.com/dataofjapan/land）を
Douglas-Peucker 簡略化 + 小島除去して `js/japan-data.js` を生成します。
