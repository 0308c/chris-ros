// DC Survivors 其他版本存檔轉換面板（開始畫面入口）
// 流程：貼上／上傳其他版本存檔 → 轉換預覽（丟棄清單逐項列明）→ 確認匯入
// 匯入經遊戲 roXfer.apply：自動備份現有存檔去 ro-xfer.backup，失敗自動還原。
import { CAT, mergeSoul } from "./catalog.js";
import { parseForeignSave, convertForeignSave, stateFromKeys, validateState, DC_MONSTER_ZH, DC_STAGE_ZH } from "./converter.js";

const SLOT = {
  "zh-TW": { weapon: "武器", shield: "盾", armor: "鎧甲", garment: "披肩", shoes: "鞋", head_top: "上頭飾", head_mid: "中頭飾", head_low: "下頭飾", acc: "飾品", accessory: "飾品", headgear: "頭飾" },
  en: { weapon: "weapon", shield: "shield", armor: "armor", garment: "garment", shoes: "shoes", head_top: "upper headgear", head_mid: "middle headgear", head_low: "lower headgear", acc: "accessory", accessory: "accessory", headgear: "headgear" },
  es: { weapon: "arma", shield: "escudo", armor: "armadura", garment: "capa", shoes: "zapatos", head_top: "sombrero superior", head_mid: "sombrero medio", head_low: "sombrero inferior", acc: "accesorio", accessory: "accesorio", headgear: "sombrero" },
  "pt-BR": { weapon: "arma", shield: "escudo", armor: "armadura", garment: "capa", shoes: "sapatos", head_top: "chapéu superior", head_mid: "chapéu do meio", head_low: "chapéu inferior", acc: "acessório", accessory: "acessório", headgear: "chapéu" },
  ja: { weapon: "武器", shield: "盾", armor: "鎧", garment: "肩掛け", shoes: "靴", head_top: "頭上段", head_mid: "頭中段", head_low: "頭下段", acc: "アクセサリー", accessory: "アクセサリー", headgear: "頭装備" },
};
const QUALITY = {
  "zh-TW": ["普通", "優良", "稀有", "史詩", "傳說", "聖物"],
  en: ["Common", "Fine", "Rare", "Epic", "Legendary", "Relic"],
  es: ["Común", "Bueno", "Raro", "Épico", "Legendario", "Reliquia"],
  "pt-BR": ["Comum", "Bom", "Raro", "Épico", "Lendário", "Relíquia"],
  ja: ["コモン", "ファイン", "レア", "エピック", "レジェンド", "レリック"],
};
const JEWEL_COLOR = {
  "zh-TW": { g: "綠寶石（主屬性）", r: "紅寶石（技能傷害）", y: "黃寶石（技能效用）", o: "橙寶石（攻擊屬性）", b: "藍寶石（防禦屬性）" },
  en: { g: "green jewel (main stat)", r: "red jewel (skill damage)", y: "yellow jewel (skill utility)", o: "orange jewel (attack stat)", b: "blue jewel (defense stat)" },
  es: { g: "joya verde", r: "joya roja", y: "joya amarilla", o: "joya naranja", b: "joya azul" },
  "pt-BR": { g: "joia verde", r: "joia vermelha", y: "joia amarela", o: "joia laranja", b: "joia azul" },
  ja: { g: "緑の宝石", r: "赤の宝石", y: "黄の宝石", o: "橙の宝石", b: "青の宝石" },
};

function makeNames(lang) {
  const zh = lang === "zh-TW";
  return {
    item: d => (zh ? d.name : d.en || d.name),
    card: c => (zh ? c.name : c.en || c.name),
    pet: p => p.en || p.name,
    monster: m => (zh ? DC_MONSTER_ZH[m] || m : m),
    stage: s => (zh && DC_STAGE_ZH[s] ? DC_STAGE_ZH[s] + "（" + s + "）" : s),
    slot: s => (SLOT[lang] || SLOT.en)[s] || s,
    quality: q => (QUALITY[lang] || QUALITY.en)[q] || String(q),
    jewelColor: c => (JEWEL_COLOR[lang] || JEWEL_COLOR.en)[c] || c,
  };
}

const STR = {
  "zh-TW": {
    title: "其他版本存檔轉換", entry: "其他版本存檔轉換",
    intro: "把其他版本（Phil 版或 008版）的存檔轉換成本遊戲的存檔。請貼上 Phil 版 ROS1 存檔碼、Phil 版 JSON 匯出內容，或 008版存檔 dump 內容；也可以上傳檔案。轉換只會保留本遊戲認得的內容，不認得的會逐項列明，不會直接覆蓋你的存檔。",
    pastePh: "長按 → 貼上其他版本的存檔碼或內容", convert: "轉換預覽", loadFile: "讀取檔案", close: "關閉", cancel: "取消", importBtn: "確認匯入（取代存檔）",
    converting: "轉換中…", source: "來源", exportedAt: "匯出於", srcPhilRos1: "Phil 版存檔碼（ROS1）", srcPhilJson: "Phil 版 JSON 匯出檔", srcDump: "008版存檔 dump",
    nowSide: "這台裝置目前", convSide: "轉換後的存檔",
    counts: p => `保留：角色 ${p.chars.length} 個 · 裝備 ${p.gear} 件 · 卡片 ${p.cards} 張（${p.cardKinds} 種）· 材料 ${p.materials} 種 · 寵物 ${p.pets} 隻 · 外觀 ${p.cosmetics} 件 · 卡普拉點數 ${p.kafra.toLocaleString()} · 寶石粉 ${p.dust.toLocaleString()}`,
    droppedTitle: n => `不會轉入的內容（共 ${n} 項）`, repairsTitle: n => `自動修正的內容（共 ${n} 項）`, noneDropped: "沒有需要丟棄的內容，全部都可以轉入。",
    warn: "確認匯入會以轉換後的存檔取代這台裝置的全部存檔（包括本機帳號）。匯入前會自動備份目前的存檔，之後可以在「存檔」按「還原上次」復原。",
    invalid: "轉換後的存檔有以下問題，不能匯入：", applied: "已匯入，遊戲重新載入中…", noHook: "轉換器載入失敗，請重新整理頁面再試。",
    cat: { chars: "角色", gear: "裝備", gearCards: "裝備插卡", jewels: "寶石", cards: "卡片", materials: "材料", pets: "寵物", cosmetics: "外觀", stages: "關卡紀錄", talents: "天賦", monsters: "擊殺紀錄", achievements: "成就", runs: "未完成關卡", fields: "其他欄位" },
    T: {
      empty: "請先貼上其他版本的存檔碼或內容，或上傳存檔檔案。", tooLong: "內容太長，無法接受。",
      badRos1: "這段不是完整的 Phil 版存檔碼（ROS1），請重新複製完整內容再試。",
      ros1Mismatch: "存檔碼段數對不上（可能混入了不同存檔的段落），請重新複製。",
      ros1Missing: m => "存檔碼不齊，欠第 " + m + " 段，請貼上完整的碼。",
      ros1Checksum: "存檔碼校驗不正確（可能複製時遺漏了一部分），請重新複製。",
      oldBrowser: "這台裝置的瀏覽器太舊，無法解開 Phil 版存檔碼。請更新 Chrome／Android System WebView。",
      tooBig: "存檔內容太大，無法接受。", unknownFormat: "認不出這個格式：請貼上 Phil 版 ROS1 存檔碼、Phil 版 JSON 匯出檔，或 008版存檔 dump 內容。",
      noChars: "這份存檔沒有角色資料，認不出是哪個版本的存檔。", notPhil: "這段 ROS1 碼解出來不是 Phil 版存檔格式。",
      unsafeField: "存檔內有不安全的欄位，不接受。",
      affixPrimary: "主屬性詞綴選擇錯誤", affixDup: "兩個主屬性詞綴不可以重複", affixType3: "這件裝備不可以有這個詞綴", affixType4: "防禦詞綴選擇錯誤",
      affixSkillVal: "技能詞綴數值要在 10%–20% 之間", affixSkillPick: "傳說／聖物裝備要選擇技能詞綴或普攻詞綴",
      cardUnknown: (id, mon) => "卡片 #" + id + (mon ? "（" + mon + "）" : ""), cosUnknown: (id, slot) => "外觀 #" + id + (slot ? "（" + slot + "）" : ""), maya: "Maya（蟻后）", fallbackName: "轉換角色",
      dropGear: id => "裝備 #" + id + "（本遊戲沒有這件裝備）",
      dropGearCard: (n, c) => "「" + n + "」插的" + c + "本遊戲沒有，已置空",
      dropGearCardExtra: (n, c) => "「" + n + "」卡片孔多於本遊戲規則，" + c + " 已除走",
      dropJewel: (n, j) => "「" + n + "」鑲的寶石 " + j + " 本遊戲沒有，已置空",
      dropJewelExtra: (n, j) => "「" + n + "」寶石孔多於本遊戲規則，寶石 " + j + " 已除走",
      dropJewelBag: j => "寶石袋內的寶石 " + j + " 本遊戲沒有，已丟棄",
      dropCard: (c, n) => c + " ×" + n + "（本遊戲沒有這張卡）",
      dropMaterial: (k, n) => "材料 #" + k + " ×" + n + "（本遊戲沒有這種材料）",
      dropPet: p => "寵物 " + p + "（本遊戲沒有這隻寵物）",
      dropPetCarried: (n, p) => "角色「" + n + "」帶着的寵物 " + p + " 本遊戲沒有，已除下",
      dropCos: c => c + "（本遊戲沒有這件外觀）",
      dropCosWorn: c => "穿戴中的" + c + "（本遊戲沒有這件外觀，已除下）",
      dropChar: (n, j) => "角色「" + n + "」（職業 " + j + " 本遊戲沒有，整個角色不轉）",
      dropPromotion: (n, p) => "角色「" + n + "」的進階職業 " + p + " 本遊戲沒有，已取消進階",
      dropStage: s => "通關紀錄：" + s + "（本遊戲沒有這關）",
      dropStageAch: s => "成就通關紀錄：" + s + "（本遊戲沒有這關）",
      dropTalent: k => "天賦 " + k + "（本遊戲沒有這項天賦）",
      dropMonster: m => "擊殺紀錄：" + m + "（本遊戲沒有這隻怪物）",
      dropAchievement: a => "成就紀錄 " + a + "（本遊戲沒有這個成就）",
      dropRun: s => "未完成關卡進度（" + s + "）不轉：打到一半的狀態跨版本不可靠，進入本遊戲後重新開局",
      dropField: f => "帳號欄位 " + f + "（本遊戲沒有這個系統，不轉）",
      dropFieldKey: k => "存檔欄位 " + k + "（本遊戲不用，不轉）",
      repairUid: n => "「" + n + "」的裝備編號重複，已換新編號",
      repairQuality: (n, q, t) => "「" + n + "」品質／階級超出本遊戲範圍，已校正為 " + q + "、" + t + " 階",
      repairIlvl: (n, v) => "「" + n + "」物品等級已校正為 Lv" + v,
      repairRefine: n => "「" + n + "」這個部位在本遊戲不可以精煉，精煉已歸零",
      repairModSkill: n => "「" + n + "」的武器改造技能不符合本遊戲規則，已移除改造",
      repairAffix: n => "「" + n + "」詞綴不符合本遊戲規則，已用合法詞綴重砌",
      repairIntimacy: (p, v) => "寵物 " + p + " 忠誠度已校正為 " + v,
      repairCharId: n => "角色「" + n + "」編號重複或不合法，已換新編號",
      repairCharName: (o, n) => "角色名「" + o + "」不符合本遊戲規則，已改為「" + n + "」",
      repairCharSlot: (n, s) => "角色「" + n + "」欄位重複，已搬到第 " + s + " 欄",
      repairWornOrphan: "清走了一份沒有對應角色的外觀穿戴紀錄",
      valLevel: n => "角色「" + n + "」等級要在 1–99", valJobLevel: n => "角色「" + n + "」Job 等級要在 1–50", valExp: n => "角色「" + n + "」經驗值不合法",
      valName: n => "角色名「" + n + "」不合法（2–16 字，不可以有符號）", valKafra: "卡普拉點數不合法", valDust: "寶石粉不合法",
      valCookies: "耶誕餅乾要在 0–999999", valJwPl: "傳說保底計數要在 0–9999", valJwPr: "聖物保底計數要在 0–99",
      valJewel: k => "寶石「" + k + "」不是遊戲認得的寶石", valJewelCount: k => "寶石「" + k + "」數量不合法",
      valCard: k => "卡片 " + k + " 不是遊戲認得的卡片", valCardCount: k => "卡片 " + k + " 數量不合法", valMaterial: k => "材料 " + k + " 數量不合法",
      valGearMissing: id => "裝備 id " + id + " 不存在", valUidDup: u => "裝備 uid 重複：" + u, valQuality: n => n + " 品質不合法",
      valTier: n => n + " 階級要在 1–3", valIlvl: n => n + " 物品等級要在 1–99", valRefine: n => n + " 精煉要在 0–10",
      valRefineSlot: n => n + " 這個部位不可以精煉", valCardSlots: (n, e) => n + " 卡片孔數不正確（應為 " + e + "）",
      valGearCard: (n, c) => n + " 插了不認得的卡片 " + c, valCardFit: (c, n, s) => c + " 不可以插在" + n + "（" + s + "）",
      valAffix: (n, m) => n + " 詞綴不合法：" + m, valSockets: (n, e) => n + " 寶石孔數不正確（應為 " + e + "）",
      valGearJewel: (n, j) => n + " 鑲了不認得的寶石 " + j, valJewelFit: (n, c) => n + " 不可以鑲" + c,
      valPet: p => "寵物 " + p + " 不存在", valIntimacy: p => "寵物 " + p + " 忠誠度要在 0–1000",
      valPetCarried: n => "角色「" + n + "」帶着的寵物已經不存在", valEquipped: (n, s) => "角色「" + n + "」裝備中的裝備不見了（" + s + "）",
      valCosmetic: id => "外觀 id " + id + " 不存在", valAchNum: f => "成就數字 " + f + " 不合法", valKills: k => "擊殺數 " + k + " 不合法",
    },
  },
  en: {
    title: "Convert save from another version", entry: "Convert save from another version",
    intro: "Convert a save from another version (Phil version or 008 version) into this game. Paste a Phil ROS1 save code, a Phil JSON export, or an 008 save dump; you can also load a file. Only content this game recognizes is kept; anything else is listed item by item. Your current save is not overwritten until you confirm.",
    pastePh: "Long-press → paste the other version's save code or content", convert: "Convert & preview", loadFile: "Load file", close: "Close", cancel: "Cancel", importBtn: "Import (replace save)",
    converting: "Converting…", source: "Source", exportedAt: "Exported", srcPhilRos1: "Phil save code (ROS1)", srcPhilJson: "Phil JSON export", srcDump: "008 save dump",
    nowSide: "This device now", convSide: "Converted save",
    counts: p => `Kept: ${p.chars.length} characters · ${p.gear} gear · ${p.cards} cards (${p.cardKinds} kinds) · ${p.materials} material kinds · ${p.pets} pets · ${p.cosmetics} cosmetics · Kafra ${p.kafra.toLocaleString()} · Gem dust ${p.dust.toLocaleString()}`,
    droppedTitle: n => `Content that will not be imported (${n} items)`, repairsTitle: n => `Automatically fixed (${n} items)`, noneDropped: "Nothing needs to be dropped; everything can be imported.",
    warn: "Importing replaces ALL saves on this device (including local accounts) with the converted save. Your current save is backed up automatically first; use “Undo last replace” in Saves to go back.",
    invalid: "The converted save has these problems and cannot be imported:", applied: "Imported. Reloading…", noHook: "The converter failed to load. Refresh the page and try again.",
    cat: { chars: "Characters", gear: "Gear", gearCards: "Cards in gear", jewels: "Jewels", cards: "Cards", materials: "Materials", pets: "Pets", cosmetics: "Cosmetics", stages: "Stage records", talents: "Talents", monsters: "Kill records", achievements: "Achievements", runs: "Unfinished runs", fields: "Other fields" },
    T: {
      empty: "Paste the other version's save code or content first, or load a save file.", tooLong: "The content is too long.",
      badRos1: "This is not a complete Phil save code (ROS1). Copy the whole code again.",
      ros1Mismatch: "The code segments do not match (segments from different saves may be mixed). Copy it again.",
      ros1Missing: m => "The code is incomplete: segment " + m + " is missing. Paste the whole code.",
      ros1Checksum: "The code checksum does not match (part of it may be missing). Copy it again.",
      oldBrowser: "This browser is too old to read Phil save codes. Update Chrome / Android System WebView.",
      tooBig: "The save content is too large.", unknownFormat: "Unrecognized format: paste a Phil ROS1 code, a Phil JSON export, or an 008 save dump.",
      noChars: "This save has no character data, so its version cannot be recognized.", notPhil: "This ROS1 code does not decode to a Phil save.",
      unsafeField: "The save contains an unsafe field and was rejected.",
      affixPrimary: "invalid primary affix", affixDup: "duplicate primary affix", affixType3: "affix not allowed on this item", affixType4: "invalid defensive affix",
      affixSkillVal: "skill affix value must be 10%–20%", affixSkillPick: "legendary/relic gear needs a skill or basic affix",
      cardUnknown: (id, mon) => "Card #" + id + (mon ? " (" + mon + ")" : ""), cosUnknown: (id, slot) => "Cosmetic #" + id + (slot ? " (" + slot + ")" : ""), maya: "Maya", fallbackName: "Converted",
      dropGear: id => "Gear #" + id + " (not in this game)",
      dropGearCard: (n, c) => c + " socketed in “" + n + "” is not in this game; slot cleared",
      dropGearCardExtra: (n, c) => "“" + n + "” has more card slots than this game allows; " + c + " removed",
      dropJewel: (n, j) => "Jewel " + j + " in “" + n + "” is not in this game; socket cleared",
      dropJewelExtra: (n, j) => "“" + n + "” has more jewel sockets than this game allows; jewel " + j + " removed",
      dropJewelBag: j => "Jewel " + j + " in the jewel bag is not in this game; dropped",
      dropCard: (c, n) => c + " ×" + n + " (not in this game)",
      dropMaterial: (k, n) => "Material #" + k + " ×" + n + " (not in this game)",
      dropPet: p => "Pet " + p + " (not in this game)",
      dropPetCarried: (n, p) => "Pet " + p + " carried by “" + n + "” is not in this game; removed",
      dropCos: c => c + " (not in this game)",
      dropCosWorn: c => "Worn " + c + " (not in this game; removed)",
      dropChar: (n, j) => "Character “" + n + "” (job " + j + " is not in this game; character skipped)",
      dropPromotion: (n, p) => "“" + n + "”'s advanced job " + p + " is not in this game; promotion removed",
      dropStage: s => "Clear record: " + s + " (stage not in this game)",
      dropStageAch: s => "Achievement clear record: " + s + " (stage not in this game)",
      dropTalent: k => "Talent " + k + " (not in this game)",
      dropMonster: m => "Kill record: " + m + " (monster not in this game)",
      dropAchievement: a => "Achievement record " + a + " (not in this game)",
      dropRun: s => "Unfinished run (" + s + ") not converted: mid-run state is unreliable across versions; start a new run here",
      dropField: f => "Account field " + f + " (no such system here; skipped)",
      dropFieldKey: k => "Save field " + k + " (unused here; skipped)",
      repairUid: n => "Duplicate gear id on “" + n + "”; assigned a new id",
      repairQuality: (n, q, t) => "“" + n + "” quality/tier out of range; set to " + q + ", tier " + t,
      repairIlvl: (n, v) => "“" + n + "” item level set to Lv" + v,
      repairRefine: n => "“" + n + "” cannot be refined in this game; refine reset to 0",
      repairModSkill: n => "“" + n + "” has a weapon-modification skill outside this game’s rules; modification removed",
      repairAffix: n => "“" + n + "” affixes broke this game's rules; rebuilt with legal affixes",
      repairIntimacy: (p, v) => "Pet " + p + " intimacy set to " + v,
      repairCharId: n => "Character “" + n + "” had a duplicate/invalid id; assigned a new id",
      repairCharName: (o, n) => "Name “" + o + "” broke the naming rules; changed to “" + n + "”",
      repairCharSlot: (n, s) => "Character “" + n + "” slot duplicated; moved to slot " + s,
      repairWornOrphan: "Removed a worn-cosmetics record with no matching character",
      valLevel: n => "“" + n + "” level must be 1–99", valJobLevel: n => "“" + n + "” job level must be 1–50", valExp: n => "“" + n + "” EXP is invalid",
      valName: n => "Name “" + n + "” is invalid (2–16 chars, no symbols)", valKafra: "Kafra points invalid", valDust: "Gem dust invalid",
      valCookies: "Christmas cookies must be 0–999999", valJwPl: "Legendary pity must be 0–9999", valJwPr: "Relic pity must be 0–99",
      valJewel: k => "Jewel “" + k + "” is not recognized", valJewelCount: k => "Jewel “" + k + "” count invalid",
      valCard: k => "Card " + k + " is not recognized", valCardCount: k => "Card " + k + " count invalid", valMaterial: k => "Material " + k + " count invalid",
      valGearMissing: id => "Gear id " + id + " does not exist", valUidDup: u => "Duplicate gear uid: " + u, valQuality: n => n + " quality invalid",
      valTier: n => n + " tier must be 1–3", valIlvl: n => n + " item level must be 1–99", valRefine: n => n + " refine must be 0–10",
      valRefineSlot: n => n + " cannot be refined in this slot", valCardSlots: (n, e) => n + " card slots wrong (should be " + e + ")",
      valGearCard: (n, c) => n + " has unrecognized card " + c, valCardFit: (c, n, s) => c + " cannot go in " + n + " (" + s + ")",
      valAffix: (n, m) => n + " affixes invalid: " + m, valSockets: (n, e) => n + " jewel sockets wrong (should be " + e + ")",
      valGearJewel: (n, j) => n + " has unrecognized jewel " + j, valJewelFit: (n, c) => n + " cannot hold a " + c,
      valPet: p => "Pet " + p + " does not exist", valIntimacy: p => "Pet " + p + " intimacy must be 0–1000",
      valPetCarried: n => "“" + n + "”'s carried pet no longer exists", valEquipped: (n, s) => "“" + n + "”'s equipped gear is missing (" + s + ")",
      valCosmetic: id => "Cosmetic id " + id + " does not exist", valAchNum: f => "Achievement number " + f + " invalid", valKills: k => "Kill count " + k + " invalid",
    },
  },
};
// 西班牙語／葡語／日語介面文字（轉換明細行跟英文，名稱用英文）
STR.es = { ...STR.en,
  title: "Convertir partida de otra versión", entry: "Convertir partida de otra versión",
  intro: "Convierte una partida de otra versión (versión Phil o versión 008) a este juego. Pega un código ROS1 de Phil, una exportación JSON de Phil o un volcado de 008; también puedes cargar un archivo. Solo se conserva el contenido que este juego reconoce; el resto se enumera elemento por elemento. Tu partida actual no se sobrescribe hasta que confirmes.",
  pastePh: "Mantén pulsado → pega el código o contenido de la otra versión", convert: "Convertir y previsualizar", loadFile: "Cargar archivo", close: "Cerrar", cancel: "Cancelar", importBtn: "Importar (reemplazar partida)",
  converting: "Convirtiendo…", source: "Origen", exportedAt: "Exportado", srcPhilRos1: "Código Phil (ROS1)", srcPhilJson: "Exportación JSON de Phil", srcDump: "Volcado 008",
  nowSide: "Este dispositivo ahora", convSide: "Partida convertida",
  droppedTitle: n => `Contenido que no se importará (${n} elementos)`, repairsTitle: n => `Corregido automáticamente (${n} elementos)`, noneDropped: "No hay nada que descartar; todo se puede importar.",
  warn: "Importar reemplaza TODAS las partidas de este dispositivo (incluidas las cuentas locales) por la partida convertida. Tu partida actual se respalda automáticamente antes; usa «Deshacer último reemplazo» en Partidas para volver.",
  invalid: "La partida convertida tiene estos problemas y no se puede importar:", applied: "Importado. Recargando…", noHook: "El conversor no cargó. Actualiza la página e inténtalo de nuevo.",
};
STR["pt-BR"] = { ...STR.en,
  title: "Converter save de outra versão", entry: "Converter save de outra versão",
  intro: "Converte um save de outra versão (versão Phil ou versão 008) para este jogo. Cole um código ROS1 do Phil, uma exportação JSON do Phil ou um dump do 008; você também pode carregar um arquivo. Só o conteúdo que este jogo reconhece é mantido; o resto é listado item a item. Seu save atual não é sobrescrito até você confirmar.",
  pastePh: "Pressione e segure → cole o código ou conteúdo da outra versão", convert: "Converter e pré-visualizar", loadFile: "Carregar arquivo", close: "Fechar", cancel: "Cancelar", importBtn: "Importar (substituir save)",
  converting: "Convertendo…", source: "Origem", exportedAt: "Exportado", srcPhilRos1: "Código Phil (ROS1)", srcPhilJson: "Exportação JSON do Phil", srcDump: "Dump 008",
  nowSide: "Este dispositivo agora", convSide: "Save convertido",
  droppedTitle: n => `Conteúdo que não será importado (${n} itens)`, repairsTitle: n => `Corrigido automaticamente (${n} itens)`, noneDropped: "Nada precisa ser descartado; tudo pode ser importado.",
  warn: "Importar substitui TODOS os saves deste dispositivo (incluindo contas locais) pelo save convertido. Seu save atual é salvo em backup automaticamente antes; use “Desfazer última substituição” em Saves para voltar.",
  invalid: "O save convertido tem estes problemas e não pode ser importado:", applied: "Importado. Recarregando…", noHook: "O conversor não carregou. Atualize a página e tente de novo.",
};
STR.ja = { ...STR.en,
  title: "他バージョンのセーブを変換", entry: "他バージョンのセーブを変換",
  intro: "他バージョン（Phil版または008版）のセーブをこのゲーム用に変換します。Phil版ROS1コード、Phil版JSONエクスポート、または008版セーブダンプを貼り付けるか、ファイルを読み込んでください。このゲームが認識する内容だけが保持され、それ以外は1件ずつ表示されます。確認するまで現在のセーブは上書きされません。",
  pastePh: "長押し → 他バージョンのコードまたは内容を貼り付け", convert: "変換してプレビュー", loadFile: "ファイルを読み込む", close: "閉じる", cancel: "キャンセル", importBtn: "インポート（セーブを置換）",
  converting: "変換中…", source: "ソース", exportedAt: "エクスポート", srcPhilRos1: "Phil版コード（ROS1）", srcPhilJson: "Phil版JSONエクスポート", srcDump: "008版セーブダンプ",
  nowSide: "この端末の現在", convSide: "変換後のセーブ",
  droppedTitle: n => `インポートされない内容（${n}件）`, repairsTitle: n => `自動修正された内容（${n}件）`, noneDropped: "破棄する内容はありません。すべてインポートできます。",
  warn: "インポートすると、この端末のすべてのセーブ（ローカルアカウントを含む）が変換後のセーブに置き換わります。現在のセーブは事前に自動バックアップされます。「セーブ」の「前回の置換を元に戻す」で戻せます。",
  invalid: "変換後のセーブに次の問題があるため、インポートできません：", applied: "インポートしました。再読み込み中…", noHook: "変換ツールの読み込みに失敗しました。ページを再読み込みして再度お試しください。",
};

const esc = s => String(s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
let catReady = null;
async function getCat() {
  if (catReady) return catReady;
  catReady = (async () => {
    try {
      const soul = await import("../../build/soul_linker-JI7_ZzFw.js");
      mergeSoul(CAT, soul);
    } catch (e) { /* soul 載入失敗就用烘焙目錄 */ }
    return CAT;
  })();
  return catReady;
}

export function openSaveConv() {
  const hook = globalThis.__dcSaveConv;
  const lang = (hook && typeof hook.lang === "function" && hook.lang()) || "zh-TW";
  const S = STR[lang] || STR.en;
  const L = { T: S.T, names: makeNames(lang) };
  const prev = document.getElementById("dc-saveconv");
  if (prev) prev.remove();
  const el = document.createElement("div");
  el.id = "dc-saveconv"; el.className = "overlay"; el.style.zIndex = "10060";
  el.innerHTML = `<div class="ro-window sc-window"><div class="ro-title">${esc(S.title)}</div>
    <div class="ro-body sc-body">
      <p class="sc-intro">${esc(S.intro)}</p>
      <textarea id="sc-in" class="sc-text" rows="5" placeholder="${esc(S.pastePh)}"></textarea>
      <div class="btn-row"><button class="ro-btn primary sc-big" id="sc-convert">${esc(S.convert)}</button><button class="ro-btn sc-big" id="sc-load">${esc(S.loadFile)}</button><input type="file" id="sc-fin" accept=".txt,.json,text/plain,application/json" hidden></div>
      <div id="sc-msg" class="sc-msg" aria-live="polite"></div>
      <div id="sc-preview"></div>
    </div>
    <div class="btn-row pad"><span class="spacer"></span><button class="ro-btn primary sc-big" id="sc-close">${esc(S.close)}</button></div></div>`;
  document.body.appendChild(el);
  ["keydown", "keyup", "keypress"].forEach(t => el.addEventListener(t, e => e.stopPropagation()));
  const $ = i => el.querySelector("#" + i);
  const msg = $("sc-msg"), preview = $("sc-preview");
  const say = (h, isErr) => { msg.innerHTML = isErr ? `<span class="sc-err">${h}</span>` : h; };
  $("sc-close").onclick = () => el.remove();
  $("sc-load").onclick = () => $("sc-fin").click();
  $("sc-fin").onchange = async () => {
    const f = $("sc-fin").files && $("sc-fin").files[0];
    if (!f) return;
    try { $("sc-in").value = await f.text(); convert(); }
    catch (e) { say(esc(e && e.message || e), true); }
  };
  $("sc-convert").onclick = () => convert();

  async function convert() {
    preview.innerHTML = "";
    if (!hook || !hook.xfer) { say(esc(S.noHook), true); return; }
    say(esc(S.converting), false);
    let parsed, result, decoded;
    try {
      const cat = await getCat();
      parsed = await parseForeignSave($("sc-in").value, S.T);
      result = convertForeignSave(parsed.data, cat, L);
      const errs = validateState(stateFromKeys(result.keys), cat, L);
      const code = await hook.xfer.encode(result.keys);
      decoded = await hook.xfer.decode(code);
      render(parsed, result, errs, decoded);
    } catch (e) {
      say(esc(e && e.message || e), true);
    }
  }

  function render(parsed, result, errs, decoded) {
    const srcLabel = parsed.source === "phil-ros1" ? S.srcPhilRos1 : parsed.source === "phil-json" ? S.srcPhilJson : S.srcDump;
    const when = parsed.exportedAt ? new Date(parsed.exportedAt).toLocaleString() : "";
    const droppedGroups = Object.entries(result.dropped).filter(([, a]) => a.length);
    const droppedHtml = result.preview.droppedTotal
      ? `<details class="sc-details" open><summary>${esc(S.droppedTitle(result.preview.droppedTotal))}</summary>` +
        droppedGroups.map(([cat, lines]) => `<div class="sc-group"><b>${esc(S.cat[cat] || cat)}</b><ul>${lines.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>`).join("") + `</details>`
      : `<p>${esc(S.noneDropped)}</p>`;
    const repairsHtml = result.repairs.length
      ? `<details class="sc-details"><summary>${esc(S.repairsTitle(result.repairs.length))}</summary><ul>${result.repairs.map(x => `<li>${esc(x)}</li>`).join("")}</ul></details>` : "";
    const errsHtml = errs.length
      ? `<div class="sc-errbox"><b>${esc(S.invalid)}</b><ul>${errs.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>` : "";
    say(`<div>${esc(S.source)}：<b>${esc(srcLabel)}</b>${when ? " · " + esc(S.exportedAt) + " " + esc(when) : ""}</div><div>${esc(S.counts(result.preview))}</div>`, false);
    preview.innerHTML =
      `<div class="sc-sides">${hook.xfer.sideHtml(S.nowSide, hook.xfer.keysNow(), "")}${hook.xfer.sideHtml(S.convSide, decoded.keys, "")}</div>` +
      droppedHtml + repairsHtml + errsHtml +
      `<p class="sc-warn"><b>${esc(S.warn)}</b></p>` +
      `<div class="btn-row"><button class="ro-btn primary sc-big" id="sc-yes" ${errs.length ? "disabled" : ""}>${esc(S.importBtn)}</button><button class="ro-btn sc-big" id="sc-no">${esc(S.cancel)}</button></div>`;
    $("sc-no").onclick = () => { preview.innerHTML = ""; say("", false); };
    const yes = $("sc-yes");
    if (yes) yes.onclick = async () => {
      yes.disabled = true;
      try {
        await hook.xfer.apply(decoded.keys);
        say(esc(S.applied), false);
        setTimeout(() => location.reload(), 400);
      } catch (e) {
        yes.disabled = false;
        say(esc(e && e.message || e), true);
      }
    };
  }
}
export { STR };
