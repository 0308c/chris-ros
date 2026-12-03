# RO Survivors 本機單機版

## 網頁版

開啟 [RO Survivors 網頁版](https://unknown-ai-game.github.io/ro-survivors-github-page/)，使用訪客模式開始遊戲。進度儲存在目前這個網址的瀏覽器資料中。

## 啟動

準備 Python 3。在 macOS 雙擊 `start-local.command`，啟動器會開啟瀏覽器。也可以在專案目錄執行下列指令。

```sh
python3 serve_local.py
```

進入[本機遊戲](http://127.0.0.1:8765/)後，使用「訪客」建立角色，找普隆德拉廣場的遠征隊長，即可進入第一關「普隆德拉原野」。遊戲素材隨 Git checkout 提供，角色進度儲存在瀏覽器。

固定使用同一個本機網址即可沿用該網址的存檔。如果預設的 8765 連接埠已被占用，可用 `python3 serve_local.py --port 8766` 換一個連接埠。不同連接埠各有自己的存檔。
