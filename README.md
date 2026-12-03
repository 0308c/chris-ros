# RO Survivors 網頁版

RO Survivors 是一款受《Ragnarok Online》啟發的生存動作遊戲。選擇職業、迎戰一波波怪物，並在升級時挑選技能。這個版本可直接在瀏覽器用訪客模式單機遊玩，免安裝、免註冊。

**[開始遊戲（原專案網頁版）](https://unknown-ai-game.github.io/ro-survivors-github-page/)**

## 遊玩方式

1. 開啟網頁後等素材載入，按「開始遊戲」，選擇職業並建立角色。
2. 進入普隆德拉的噴泉廣場，靠近遠征隊長並與他交談。
3. 選擇第一關「普隆德拉原野」，按「出發」並確認難度。
4. 戰鬥中攻擊和技能會自動施放。移動角色避開怪物，升級時選擇要新增或強化的技能。

電腦可用 `WASD`、方向鍵或點擊地面移動，靠近 NPC 後按空白鍵交談。手機可用觸控搖桿移動。

## 存檔

角色和進度會儲存在瀏覽器的本機儲存空間（Local Storage）。重開機後，用同一個瀏覽器設定檔開啟相同網址即可繼續遊玩。存檔會在清除網站資料時移除，換瀏覽器或裝置時也會使用各自的存檔。

## Fork 後發布自己的網頁版

1. 在 GitHub fork 這個儲存庫，並保持 fork 為公開。
2. 在 fork 的 **Settings → Pages** 把 **Source** 設為 **GitHub Actions**。
3. 開啟 **Actions**。如果 GitHub 提示啟用工作流程，先啟用，再選 **Deploy RO Survivors to GitHub Pages → Run workflow**，使用預設分支執行。
4. 部署成功後，在 **Settings → Pages** 開啟你的網站。

訪客模式會直接在你的 Pages 網址運作。日後把遊戲檔案的更新推到預設分支，GitHub Actions 就會重新部署。
