// DC bootstrap for the P2P private plaza (Phil extensions/p2p, ported as-is).
// Adds the title-screen entry button and registers the town hook that the
// DC plaza calls when a town is ready (see __dcP2pTown in main).
const query = new URLSearchParams(globalThis.location?.search);

if (!query.has("nop2p")) {
  let panel;
  const entry = document.createElement("button");
  entry.type = "button";
  entry.id = "sp-p2p";
  entry.lang = "zh-Hant";
  entry.className = "ro-btn sp-submit";
  entry.textContent = "P2P 私人廣場";
  document.getElementById("sp-play")?.after(entry);

  entry.onclick = async () => {
    entry.disabled = true;
    try {
      const { createPanel } = await import("./panel.js");
      if (!entry.isConnected) return;
      panel ??= createPanel(entry);
      panel.open();
    } catch (error) {
      console.warn("[p2p]", error.name);
      entry.textContent = "私人廣場載入失敗，點此重試";
    } finally {
      entry.disabled = false;
    }
  };

  globalThis.__dcP2pTown = (plaza, charId) => {
    if (!panel) return;
    const make = globalThis.__dcP2pMakeUsePlaza;
    if (typeof make !== "function") return;
    plaza.__dcP2pCleanup = panel.attach(make(plaza, charId));
  };
}
