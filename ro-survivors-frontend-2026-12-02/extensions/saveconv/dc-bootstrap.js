// DC bootstrap for the cross-version save converter.
// Adds the title-screen entry button next to the P2P button (or after Play).
const query = new URLSearchParams(globalThis.location?.search);

if (!query.has("nosaveconv")) {
  const LABELS = {
    "zh-TW": "其他版本存檔轉換",
    en: "Convert save from another version",
    es: "Convertir partida de otra versión",
    "pt-BR": "Converter save de outra versão",
    ja: "他バージョンのセーブを変換",
  };
  const entry = document.createElement("button");
  entry.type = "button";
  entry.id = "sp-saveconv";
  entry.className = "ro-btn sp-submit";
  const anchor = document.getElementById("sp-p2p") || document.getElementById("sp-play");
  anchor?.after(entry);

  const label = () => {
    const hook = globalThis.__dcSaveConv;
    const lang = (hook && typeof hook.lang === "function" && hook.lang()) || "zh-TW";
    entry.textContent = LABELS[lang] || LABELS.en;
    entry.lang = lang === "zh-TW" ? "zh-Hant" : lang;
  };
  label();
  setInterval(label, 1000);

  entry.onclick = async () => {
    entry.disabled = true;
    try {
      if (!document.querySelector('link[data-saveconv-css]')) {
        const link = document.createElement("link");
        link.rel = "stylesheet"; link.href = new URL("./panel.css", import.meta.url).href; link.dataset.saveconvCss = "1";
        document.head.appendChild(link);
      }
      const { openSaveConv } = await import("./panel.js");
      if (!entry.isConnected) return;
      openSaveConv();
    } catch (error) {
      console.warn("[saveconv]", error && error.name);
      entry.textContent = "轉換器載入失敗，點此重試";
    } finally {
      entry.disabled = false;
    }
  };
}
