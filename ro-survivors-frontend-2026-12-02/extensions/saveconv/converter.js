// DC Survivors 其他版本存檔轉換（Phil 版／008版 → DC）
// 邏輯跟存檔修改器已驗證版本相同：只保留 DC 認得嘅 id，唔識嘅丟棄並逐項列明，
// 唔合法數值自動修返合法並記錄。文字經 L.T 模板同 L.names 名稱表輸出（五種語言）。
const _dec = b => new TextDecoder("utf-8", { fatal: true }).decode(b);
function b64d(s) { const b = atob(s), u = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) u[i] = b.charCodeAt(i); return u; }
const DC_AFFIX_SLOTS = [[], [1], [1, 3], [1, 2, 3, 4], [1, 2, 3, 4], [1, 2, 3, 4]];
const DC_PRIMARY = ["str", "agi", "vit", "int", "dex", "luk"];
const DC_TYPE3_BASE = { crit: .01, pierce: .01, cd: .01, area: .01 };
const DC_TYPE4_BASE = { hp: 5, armor: .4, spd: .01, flee: .01, discovery: .03 };
const DC_RANGED_WTYPE = new Set(["활", "권총", "라이플", "샷건", "수리검", "롯드", "악기"]);
function type3Pool(item) { return item && (item.slot === "armor" || (item.slot === "weapon" && DC_RANGED_WTYPE.has(item.wtype || ""))) ? ["crit", "cd", "area", "pierce"] : ["crit", "cd", "area"]; }
function cardSlots(item, quality) { if (!item) return 0; if (item.starter) return item.cardSlots || 0; return (item.slot === "weapon" ? [0, 1, 2, 3, 4, 4] : [0, 0, 1, 1, 2, 2])[quality] ?? 0; }
function refineable(item) { return !!item && !item.starter && item.slot !== "acc" && item.slot !== "head_mid" && item.slot !== "head_low"; }
function sockets(tier, quality) { return (tier ?? 1) < 3 ? 0 : (quality ?? 0) >= 5 ? 2 : 1; }
const DC_JEWEL_SLOTS = { r: ["weapon", "shield"], y: ["acc"], o: ["head_top", "head_mid", "head_low"], b: ["armor", "garment", "shoes"] };
function jewelFits(color, slot) { const t = DC_JEWEL_SLOTS[color]; return !t || t.includes(slot); }
const DC_JEWEL_FW = { g: ["str", "agi", "vit", "int", "dex", "luk"], o: ["crit", "cd", "area", "critDmg"], b: ["hp", "regen", "dr"] };
function jewelParse(key, GR) {
  if (typeof key !== "string" || key.length > 48) return null;
  const e = key.split("."), t = e[0], s = Number(e[e.length - 1]);
  if (!Number.isInteger(s) || s < 0 || s > 5) return null;
  if (t === "g" || t === "o" || t === "b") return e.length !== 3 || !DC_JEWEL_FW[t].includes(e[1]) ? null : { color: t, what: e[1], quality: s };
  const vu = a => { if (a.startsWith("basic-")) { const j = a.slice(6); return GR[j] ? { job: j, skill: "basic" } : null; } for (const j in GR) if (a !== "basic" && GR[j][a]) return { job: j, skill: a }; return null; };
  if (t === "r") { const o = e.length === 3 ? vu(e[1]) : null; return o && GR[o.job][o.skill].dmg ? { color: t, what: e[1], quality: s } : null; }
  if (t === "y") { const o = e.length === 4 ? vu(e[1]) : null, i = e[2], r = o && GR[o.job][o.skill]; return r && (r.utils.includes(i) || (r.legacy || []).includes(i)) ? { color: t, what: e[1], util: i, quality: s } : null; }
  return null;
}
function buildAffixes(item, quality, tier, picks, T) {
  const out = [], used = new Set();
  for (const slot of DC_AFFIX_SLOTS[quality]) {
    if (slot === 1 || slot === 2) {
      const st = picks[slot]; if (!DC_PRIMARY.includes(st)) throw new Error(T.affixPrimary);
      if (used.has(st)) throw new Error(T.affixDup);
      used.add(st); out.push({ stat: st, value: tier });
    } else if (slot === 3) {
      const st = picks[3]; if (!type3Pool(item).includes(st)) throw new Error(T.affixType3);
      out.push({ stat: st, value: Number((DC_TYPE3_BASE[st] * tier).toFixed(3)) });
    } else {
      const st = picks[4]; if (!(st in DC_TYPE4_BASE)) throw new Error(T.affixType4);
      out.push({ stat: st, value: Number((DC_TYPE4_BASE[st] * tier).toFixed(3)) });
    }
  }
  if (quality >= 4) {
    const sk = picks.skill;
    if (sk && sk.basic) out.push({ stat: "basic", value: Number((0.05 * tier).toFixed(3)) });
    else if (sk && sk.skill) { const v = Math.round(Number(sk.value) * 100) / 100; if (!(v >= .1 && v <= .2)) throw new Error(T.affixSkillVal); out.push({ stat: "skill", value: v, skill: sk.skill }); }
    else throw new Error(T.affixSkillPick);
  }
  return out;
}
function affixPicksFrom(affixes) {
  const picks = { skill: null }; let prim = [];
  for (const a of affixes || []) {
    if (DC_PRIMARY.includes(a.stat)) prim.push(a.stat);
    else if (a.stat in DC_TYPE3_BASE) picks[3] = a.stat;
    else if (a.stat in DC_TYPE4_BASE) picks[4] = a.stat;
    else if (a.stat === "skill") picks.skill = { skill: a.skill, value: a.value };
    else if (a.stat === "basic") picks.skill = { basic: true };
  }
  if (prim[0]) picks[1] = prim[0]; if (prim[1]) picks[2] = prim[1];
  return picks;
}
const DC_CARD_SLOT_FITS = { weapon: ["weapon"], armor: ["armor"], shield: ["shield"], garment: ["garment"], shoes: ["shoes"], headgear: ["head_top", "head_mid", "head_low"], accessory: ["acc"] };
function uid() { const c = "abcdefghijklmnopqrstuvwxyz0123456789"; let s = ""; for (let i = 0; i < 16; i++) s += c[Math.floor(Math.random() * c.length)]; return s; }
const DC_STAGE_IDS = ["prontera", "sewer", "sunken", "sunken_story", "byalan", "payon", "payon_cave", "anthell", "xmas", "louyang", "geffen", "goblin_camp", "goblin_throne", "prt_castle", "endless", "mvp_arena"];
const DC_MONSTER_IDS = ["poring", "lunatic", "fabre", "pupa", "drops", "picky", "roda_frog", "peco_egg", "condor", "savage_babe", "creamy", "hornet", "mandragora", "baby_desert_wolf", "rocker", "eclipse", "toad", "dragon_fly", "vocal", "mastering", "thief_bug_egg", "ant_egg", "andre", "piere", "deniro", "vitata", "giearth", "maya_puple", "maya", "xmas_lunatic", "xmas_smokey_gift", "xmas_smokey_sock", "gobline_xmas", "orc_xmas", "jakk_xmas", "xmas_orc_chief", "xmas_jakk_chief", "xm_tree", "antonio_thief", "smokie_gift_thief", "smokie_sock_thief", "antonio", "celine_kimi", "celine_puppet", "familiar", "thief_bug", "tarou", "plankton", "drainliar", "thief_bug_female", "cramp", "tarou_bite", "tarou_plague", "tarou_burrow", "golden_thief_bug", "chonchon", "goblin", "orc_skeleton", "ghostring", "orc_hero", "osiris", "baphomet", "kukre", "marina", "hydra", "whisper", "penomena", "sword_fish", "pirate_skel", "drake", "vadon", "cornutus", "marse", "phen", "obeaune", "marine_sphere", "merman", "kraken_leg", "deviace", "strouf", "king_dramoh", "kraken", "spore", "willow", "poporing", "snake", "worm_tail", "poison_spore", "smokie", "wolf", "elder_willow", "dragon_tail", "bigfoot", "greatest_general", "dokebi", "nine_tail", "angeling", "deviling", "vagabond_wolf", "eddga", "zombie", "skeleton", "skel_archer", "skel_soldier", "munak", "bon_gun", "sohee", "horong", "skeleton_general", "cat_o_nine_tail", "hyegun", "moonlight", "leaf_cat", "the_paper", "kapha", "chung_e", "stone_shooter", "iron_fist", "dancing_dragon", "live_peach_tree", "wanderer", "wooden_golem", "rice_cake_boy", "spring_rabbit", "bacsojin", "ink_snake", "ink_serpent", "dark_snake_lord", "orc_warrior", "orc_lady", "high_orc", "coco", "petite", "flora", "petite_sky", "argos", "kobold", "kobold_2", "kobold_archer", "kobold_3", "argiope", "gef_argiope", "argiope_spawn", "argiope_egg", "gef_dragon_fly", "kobold_axe", "kobold_hammer", "kobold_mace", "kobold_leader", "kobold_banner", "t3_totem", "t3_caster", "kobold_runner", "goblin_1", "goblin_2", "goblin_3", "goblin_archer", "goblin_4", "goblin_5", "goblin_steam", "goblin_steamrider", "goblin_leader", "goblin_king", "goblin_1_t", "goblin_2_t", "goblin_3_t", "goblin_4_t", "goblin_5_t", "goblin_archer_t", "goblin_king_t"];
const DC_TALENT_IDS = ["swordsman.0.sword_mastery", "swordsman.0.tempered", "swordsman.0.bash_dmg", "swordsman.0.deep_cut", "swordsman.0.fatal_blow", "swordsman.0.magnum_dmg", "swordsman.0.two_hand", "swordsman.0.weapon_mastery", "swordsman.0.giant_slayer", "swordsman.0.magnum_cd", "swordsman.0.coup", "swordsman.0.magnum_mark", "swordsman.0.lethal", "swordsman.0.warrior_reach", "swordsman.0.magnum_inferno", "swordsman.0.shout_weaken", "swordsman.0.shout_dread", "swordsman.0.bowling_bash", "swordsman.1.brutality", "swordsman.1.charge", "swordsman.1.double_slash", "swordsman.1.frenzy", "swordsman.1.auto_berserk", "swordsman.1.quicken", "swordsman.1.bloodthirst", "swordsman.1.relentless", "swordsman.1.cleave", "swordsman.1.adrenaline", "swordsman.1.roar", "swordsman.1.steel_fury", "swordsman.1.berserk", "swordsman.1.dance_dmg", "swordsman.1.dance_area", "swordsman.1.dance_cd", "swordsman.1.dance_finale", "swordsman.2.hard_skin", "swordsman.2.stance", "swordsman.2.recovery", "swordsman.2.shield_mastery", "swordsman.2.provoke_area", "swordsman.2.endure_cd", "swordsman.2.moving_recovery", "swordsman.2.guard_up", "swordsman.2.taunt", "swordsman.2.faith", "swordsman.2.endure_heal", "swordsman.2.shield_bash_dmg", "swordsman.2.shield_bash_reach", "swordsman.2.bulldozer", "swordsman.2.parry", "swordsman.2.presence", "swordsman.2.immovable", "swordsman.2.wall", "swordsman.2.last_breath", "mage.0.firebolt_dmg", "mage.0.firewall_dmg", "mage.0.inner_heat", "mage.0.firebolt_bolts", "mage.0.fire_infusion", "mage.0.firebolt_count", "mage.0.firewall_cd", "mage.0.combustion", "mage.0.sight_count", "mage.0.pyro", "mage.0.warmth", "mage.0.eternal_fire", "mage.0.fire_conduit", "mage.0.heat_wave", "mage.0.orbit_flames", "mage.0.pyromaniac", "mage.0.firestorm", "mage.0.meteor", "mage.1.coldbolt_dmg", "mage.1.coldbolt_bolts", "mage.1.frost_dmg", "mage.1.energy_coat", "mage.1.water_infusion", "mage.1.freeze", "mage.1.shatter", "mage.1.glaciation", "mage.1.frost_armor", "mage.1.ice_rain", "mage.1.frost_chain", "mage.1.water_conduit", "mage.1.winter_skin", "mage.1.slow", "mage.1.frost_area", "mage.1.eternal_winter", "mage.2.soul_dmg", "mage.2.lightning_dmg", "mage.2.lightning_bolts", "mage.2.quick_cast", "mage.2.wind_infusion", "mage.2.stone_curse", "mage.2.soul_count", "mage.2.storm_dmg", "mage.2.storm_area", "mage.2.storm_cd", "mage.2.napalm_area", "mage.2.wind_conduit", "mage.2.double_cast", "mage.2.arcane_power", "mage.2.clearcast", "mage.2.soul_split", "mage.2.soul_ward", "mage.2.lord_of_storms", "archer.0.owls_eye", "archer.0.ds_dmg", "archer.0.bow_mastery", "archer.0.kiting", "archer.0.ds_cd", "archer.0.ds_count", "archer.0.piercing", "archer.0.retreat_cd", "archer.0.hunter", "archer.0.covering_fire", "archer.0.serrated", "archer.0.ds_ramp", "archer.0.twin_arrows", "archer.0.vultures_eye", "archer.0.weak_point", "archer.0.strafe_storm", "archer.1.haste", "archer.1.arcane_dmg", "archer.1.pulse_area", "archer.1.live_flame", "archer.1.fire_area", "archer.1.insight", "archer.1.fire_targets", "archer.1.arcane_surge", "archer.1.gravity", "archer.1.elemental_focus", "archer.1.embers", "archer.1.arcane_twin", "archer.1.reach", "archer.1.flow", "archer.1.convergence", "archer.2.field", "archer.2.improve_concentration", "archer.2.siege_stance", "archer.2.camouflage", "archer.2.shower_dmg", "archer.2.shower_volley", "archer.2.mark_prey", "archer.2.rain_dmg", "archer.2.more_arrows", "archer.2.weighted", "archer.2.repel_dmg", "archer.2.repel_cd", "archer.2.repel_wide", "archer.2.arrow_crafting", "archer.2.siege_rain", "acolyte.0.angelus", "acolyte.0.heal_dmg", "acolyte.0.aqua_dmg", "acolyte.0.divine_protection", "acolyte.0.heal_area", "acolyte.0.bless_dur", "acolyte.0.grace_dmg", "acolyte.0.aqua_area", "acolyte.0.meditatio", "acolyte.0.heal_cd", "acolyte.0.aqua_heal", "acolyte.0.bless_haste", "acolyte.0.assumptio", "acolyte.0.aqua_slow", "acolyte.0.basilica", "acolyte.0.mana_recharge", "acolyte.0.fountain", "acolyte.1.demon_bane", "acolyte.1.holy_dmg", "acolyte.1.crucis_dmg", "acolyte.1.holy_cd", "acolyte.1.crucis_area", "acolyte.1.decagi_area", "acolyte.1.lex_divina", "acolyte.1.holy_count", "acolyte.1.sin", "acolyte.1.lex_aeterna", "acolyte.1.condemn", "acolyte.1.judgement", "acolyte.1.faith", "acolyte.1.crucis_dur", "acolyte.1.suffragium", "acolyte.1.purify", "acolyte.1.zeal", "acolyte.1.divine_judgement", "acolyte.2.mace_mastery", "acolyte.2.smite_dmg", "acolyte.2.ruwach_dmg", "acolyte.2.increase_agi", "acolyte.2.fervor", "acolyte.2.ruwach_count", "acolyte.2.iron_hand", "acolyte.2.smite_cd", "acolyte.2.triple_attack", "acolyte.2.ruwach_cd", "acolyte.2.blessed_hand", "acolyte.2.investigate", "acolyte.2.holy_rhythm", "acolyte.2.holy_sweep", "acolyte.2.faith_power", "acolyte.2.bless_proc", "acolyte.2.light_strike", "thief.0.toxicology", "thief.0.edp", "thief.0.venom_mix", "thief.0.poison", "thief.0.envenom_cd", "thief.0.fan", "thief.0.poison_react", "thief.0.venom_splasher", "thief.0.bomb_area", "thief.0.bomb_cd", "thief.0.toxin", "thief.0.bomb_count", "thief.0.envenom_dmg", "thief.0.potent", "thief.0.fumes", "thief.1.double_attack", "thief.1.dagger", "thief.1.quick_hands", "thief.1.fan_dmg", "thief.1.blind", "thief.1.fan_area", "thief.1.stone_dmg", "thief.1.sand_cd", "thief.1.strip", "thief.1.thief_eye", "thief.1.stone_stun", "thief.1.sand_area", "thief.1.raid", "thief.1.stone_count", "thief.1.reflexes", "thief.1.crit_blow", "thief.1.gangster", "thief.1.sonic_blow", "thief.2.improve_dodge", "thief.2.stealth", "thief.2.hiding_cd", "thief.2.breath", "thief.2.hiding_dur", "thief.2.shadow_fan", "thief.2.backslide", "thief.2.reject", "thief.2.step_cd", "thief.2.tough", "thief.2.preserve", "thief.2.opportunist", "thief.2.step_dur", "thief.2.caltrop_count", "thief.2.instinct", "thief.2.caltrop_dur", "thief.2.ambush", "thief.2.dimension_door", "thief.2.cloaking", "merchant.0.overcharge", "merchant.0.haggle", "merchant.0.discount", "merchant.0.zeny_count", "merchant.0.vend_cd", "merchant.0.good_eye", "merchant.0.zeny_slow", "merchant.0.zeny_self", "merchant.0.zeny_mark", "merchant.0.vend_lure", "merchant.0.vend_double", "merchant.0.vend_efficient", "merchant.0.vend_dur", "merchant.0.zeny_cd", "merchant.0.zeny_pierce", "merchant.0.investment", "merchant.0.vending", "merchant.1.pushcart", "merchant.1.cart_dmg", "merchant.1.rush_dmg", "merchant.1.reinforced", "merchant.1.cart_cd", "merchant.1.cart_area", "merchant.1.rush_cd", "merchant.1.brute", "merchant.1.enlarge_cd", "merchant.1.rush_stun", "merchant.1.cart_count", "merchant.1.enlarge_dur", "merchant.1.rush_knock", "merchant.1.axe_mastery", "merchant.1.momentum", "merchant.1.cart_termination", "merchant.2.strength", "merchant.2.mammo_dmg", "merchant.2.weapon_research", "merchant.2.mammo_cd", "merchant.2.uproar_cd", "merchant.2.mammo_area", "merchant.2.uproar_dur", "merchant.2.aim", "merchant.2.hilt", "merchant.2.hammerfall", "merchant.2.armor_break", "merchant.2.crit_hit", "merchant.2.adrenaline", "merchant.2.overthrust", "merchant.2.melt", "merchant.2.maximize", "taekwon.0.mild_wind", "taekwon.0.tornado_dmg", "taekwon.0.wind", "taekwon.0.tornado_cd", "taekwon.0.round_dmg", "taekwon.0.dizzy", "taekwon.0.round_area", "taekwon.0.lightness", "taekwon.0.whirl", "taekwon.0.round_cd", "taekwon.0.storm_eye", "taekwon.0.gale", "taekwon.0.warm", "taekwon.0.cyclone", "taekwon.0.typhoon", "taekwon.1.kihop", "taekwon.1.heel_dmg", "taekwon.1.fist", "taekwon.1.heel_cd", "taekwon.1.counter_dmg", "taekwon.1.precision", "taekwon.1.concussion", "taekwon.1.counter_cd", "taekwon.1.vital", "taekwon.1.counter_area", "taekwon.1.flying", "taekwon.1.heel_area", "taekwon.1.combo", "taekwon.1.feeling", "taekwon.1.devil", "taekwon.1.celestial", "taekwon.2.peaceful_break", "taekwon.2.tempered", "taekwon.2.breathing", "taekwon.2.sprint_cd", "taekwon.2.guard", "taekwon.2.sprint_dur", "taekwon.2.temper", "taekwon.2.dodge", "taekwon.2.meditation", "taekwon.2.mission", "taekwon.2.stride", "taekwon.2.iron_body", "taekwon.2.comfort", "taekwon.2.knowledge", "taekwon.2.soul_link", "ninja.0.dagger_throwing", "ninja.0.shuriken_dmg", "ninja.0.wrist", "ninja.0.shuriken_cd", "ninja.0.huuma_dmg", "ninja.0.shuriken_count", "ninja.0.huuma_cd", "ninja.0.zeny_throw", "ninja.0.pierce", "ninja.0.huuma_pierce", "ninja.0.barrage", "ninja.0.huuma_basic", "ninja.0.kunai_rain", "ninja.0.giant_wheel", "ninja.0.blaze_shuriken", "ninja.1.ninja_soul", "ninja.1.petals_dmg", "ninja.1.strike_dmg", "ninja.1.chakra", "ninja.1.petals_count", "ninja.1.strike_area", "ninja.1.petals_cd", "ninja.1.strike_cd", "ninja.1.expansion", "ninja.1.casting", "ninja.1.ice", "ninja.1.fire_dragon", "ninja.1.exorcism", "ninja.1.izayoi", "ninja.1.elements", "ninja.1.raigeki", "ninja.2.cicada", "ninja.2.kunai_dmg", "ninja.2.wind_feet", "ninja.2.kunai_cd", "ninja.2.vital_point", "ninja.2.kunai_count", "ninja.2.lethal", "ninja.2.illusion", "ninja.2.shadow", "ninja.2.mist", "ninja.2.kunai_poison", "ninja.2.tatami", "ninja.2.issen", "ninja.2.yamikumo", "ninja.2.kunai_storm", "gunslinger.0.chain_action", "gunslinger.0.triple_dmg", "gunslinger.0.rapid_dmg", "gunslinger.0.triple_cd", "gunslinger.0.rapid_count", "gunslinger.0.gun_mastery", "gunslinger.0.triple_count", "gunslinger.0.rapid_cd", "gunslinger.0.fling", "gunslinger.0.basic_count", "gunslinger.0.gatling", "gunslinger.0.adjustment", "gunslinger.0.heat_barrel", "gunslinger.0.fire_dance", "gunslinger.0.full_buster", "gunslinger.1.madness", "gunslinger.1.spread_dmg", "gunslinger.1.desperado_dmg", "gunslinger.1.vest", "gunslinger.1.spread_area", "gunslinger.1.desperado_count", "gunslinger.1.spread_cd", "gunslinger.1.desperado_cd", "gunslinger.1.tough", "gunslinger.1.knockback", "gunslinger.1.dust", "gunslinger.1.slug", "gunslinger.1.p_alter", "gunslinger.1.mass_spiral", "gunslinger.1.banishing", "gunslinger.1.last_stand", "gunslinger.2.single_action", "gunslinger.2.tracking_dmg", "gunslinger.2.snake_eye", "gunslinger.2.tracking_cd", "gunslinger.2.drift_dmg", "gunslinger.2.sight", "gunslinger.2.headshot", "gunslinger.2.drift_area", "gunslinger.2.calm", "gunslinger.2.drift_cd", "gunslinger.2.tracking_count", "gunslinger.2.bullseye", "gunslinger.2.drift_stun", "gunslinger.2.magical_bullet", "gunslinger.2.fallen_angel", "gunslinger.2.hammer_of_god", "knight.0.s1", "knight.0.s2", "knight.0.p0", "knight.0.p1", "knight.0.p2", "knight.0.p3", "knight.0.p4", "knight.0.p5", "knight.0.p6", "knight.0.s1a1", "knight.0.s1a2", "knight.0.s1a3", "knight.0.s1af", "knight.0.s1b1", "knight.0.s1b2", "knight.0.s1b3", "knight.0.s1bf", "knight.0.s2a1", "knight.0.s2a2", "knight.0.s2a3", "knight.0.s2af", "knight.0.s2b1", "knight.0.s2b2", "knight.0.s2b3", "knight.0.s2bf", "knight.1.s1", "knight.1.s2", "knight.1.p0", "knight.1.p1", "knight.1.p2", "knight.1.p3", "knight.1.p4", "knight.1.p5", "knight.1.p6", "knight.1.s1a1", "knight.1.s1a2", "knight.1.s1a3", "knight.1.s1af", "knight.1.s1b1", "knight.1.s1b2", "knight.1.s1b3", "knight.1.s1bf", "knight.1.s2a1", "knight.1.s2a2", "knight.1.s2a3", "knight.1.s2af", "knight.1.s2b1", "knight.1.s2b2", "knight.1.s2b3", "knight.1.s2bf", "knight.2.s1", "knight.2.s2", "knight.2.p0", "knight.2.p1", "knight.2.p2", "knight.2.p3", "knight.2.p4", "knight.2.p5", "knight.2.p6", "knight.2.s1a1", "knight.2.s1a2", "knight.2.s1a3", "knight.2.s1af", "knight.2.s1b1", "knight.2.s1b2", "knight.2.s1b3", "knight.2.s1bf", "knight.2.s2a1", "knight.2.s2a2", "knight.2.s2a3", "knight.2.s2af", "knight.2.s2b1", "knight.2.s2b2", "knight.2.s2b3", "knight.2.s2bf", "crusader.0.s1", "crusader.0.s2", "crusader.0.p0", "crusader.0.p1", "crusader.0.p2", "crusader.0.p3", "crusader.0.p4", "crusader.0.p5", "crusader.0.p6", "crusader.0.s1a1", "crusader.0.s1a2", "crusader.0.s1a3", "crusader.0.s1af", "crusader.0.s1b1", "crusader.0.s1b2", "crusader.0.s1b3", "crusader.0.s1bf", "crusader.0.s2a1", "crusader.0.s2a2", "crusader.0.s2a3", "crusader.0.s2af", "crusader.0.s2b1", "crusader.0.s2b2", "crusader.0.s2b3", "crusader.0.s2bf", "crusader.1.s1", "crusader.1.s2", "crusader.1.p0", "crusader.1.p1", "crusader.1.p2", "crusader.1.p3", "crusader.1.p4", "crusader.1.p5", "crusader.1.p6", "crusader.1.s1a1", "crusader.1.s1a2", "crusader.1.s1a3", "crusader.1.s1af", "crusader.1.s1b1", "crusader.1.s1b2", "crusader.1.s1b3", "crusader.1.s1bf", "crusader.1.s2a1", "crusader.1.s2a2", "crusader.1.s2a3", "crusader.1.s2af", "crusader.1.s2b1", "crusader.1.s2b2", "crusader.1.s2b3", "crusader.1.s2bf", "crusader.2.s1", "crusader.2.s2", "crusader.2.p0", "crusader.2.p1", "crusader.2.p2", "crusader.2.p3", "crusader.2.p4", "crusader.2.p5", "crusader.2.p6", "crusader.2.s1a1", "crusader.2.s1a2", "crusader.2.s1a3", "crusader.2.s1af", "crusader.2.s1b1", "crusader.2.s1b2", "crusader.2.s1b3", "crusader.2.s1bf", "crusader.2.s2a1", "crusader.2.s2a2", "crusader.2.s2a3", "crusader.2.s2af", "crusader.2.s2b1", "crusader.2.s2b2", "crusader.2.s2b3", "crusader.2.s2bf", "wizard.0.s1", "wizard.0.s2", "wizard.0.p0", "wizard.0.p1", "wizard.0.p2", "wizard.0.p3", "wizard.0.p4", "wizard.0.p5", "wizard.0.p6", "wizard.0.s1a1", "wizard.0.s1a2", "wizard.0.s1a3", "wizard.0.s1af", "wizard.0.s1b1", "wizard.0.s1b2", "wizard.0.s1b3", "wizard.0.s1bf", "wizard.0.s2a1", "wizard.0.s2a2", "wizard.0.s2a3", "wizard.0.s2af", "wizard.0.s2b1", "wizard.0.s2b2", "wizard.0.s2b3", "wizard.0.s2bf", "wizard.1.s1", "wizard.1.s2", "wizard.1.p0", "wizard.1.p1", "wizard.1.p2", "wizard.1.p3", "wizard.1.p4", "wizard.1.p5", "wizard.1.p6", "wizard.1.s1a1", "wizard.1.s1a2", "wizard.1.s1a3", "wizard.1.s1af", "wizard.1.s1b1", "wizard.1.s1b2", "wizard.1.s1b3", "wizard.1.s1bf", "wizard.1.s2a1", "wizard.1.s2a2", "wizard.1.s2a3", "wizard.1.s2af", "wizard.1.s2b1", "wizard.1.s2b2", "wizard.1.s2b3", "wizard.1.s2bf", "wizard.2.s1", "wizard.2.s2", "wizard.2.p0", "wizard.2.p1", "wizard.2.p2", "wizard.2.p3", "wizard.2.p4", "wizard.2.p5", "wizard.2.p6", "wizard.2.s1a1", "wizard.2.s1a2", "wizard.2.s1a3", "wizard.2.s1af", "wizard.2.s1b1", "wizard.2.s1b2", "wizard.2.s1b3", "wizard.2.s1bf", "wizard.2.s2a1", "wizard.2.s2a2", "wizard.2.s2a3", "wizard.2.s2af", "wizard.2.s2b1", "wizard.2.s2b2", "wizard.2.s2b3", "wizard.2.s2bf", "sage.0.s1", "sage.0.s2", "sage.0.p0", "sage.0.p1", "sage.0.p2", "sage.0.p3", "sage.0.p4", "sage.0.p5", "sage.0.p6", "sage.0.s1a1", "sage.0.s1a2", "sage.0.s1a3", "sage.0.s1af", "sage.0.s1b1", "sage.0.s1b2", "sage.0.s1b3", "sage.0.s1bf", "sage.0.s2a1", "sage.0.s2a2", "sage.0.s2a3", "sage.0.s2af", "sage.0.s2b1", "sage.0.s2b2", "sage.0.s2b3", "sage.0.s2bf", "sage.1.s1", "sage.1.s2", "sage.1.p0", "sage.1.p1", "sage.1.p2", "sage.1.p3", "sage.1.p4", "sage.1.p5", "sage.1.p6", "sage.1.s1a1", "sage.1.s1a2", "sage.1.s1a3", "sage.1.s1af", "sage.1.s1b1", "sage.1.s1b2", "sage.1.s1b3", "sage.1.s1bf", "sage.1.s2a1", "sage.1.s2a2", "sage.1.s2a3", "sage.1.s2af", "sage.1.s2b1", "sage.1.s2b2", "sage.1.s2b3", "sage.1.s2bf", "sage.2.s1", "sage.2.s2", "sage.2.p0", "sage.2.p1", "sage.2.p2", "sage.2.p3", "sage.2.p4", "sage.2.p5", "sage.2.p6", "sage.2.s1a1", "sage.2.s1a2", "sage.2.s1a3", "sage.2.s1af", "sage.2.s1b1", "sage.2.s1b2", "sage.2.s1b3", "sage.2.s1bf", "sage.2.s2a1", "sage.2.s2a2", "sage.2.s2a3", "sage.2.s2af", "sage.2.s2b1", "sage.2.s2b2", "sage.2.s2b3", "sage.2.s2bf", "hunter.0.blitz", "hunter.0.blitz_cd", "hunter.0.blitz_count", "hunter.0.steel_crow", "hunter.0.auto_blitz", "hunter.0.blitz_dmg", "hunter.0.blitz_area", "hunter.0.dive", "hunter.0.deadly_dive", "hunter.0.hawk_eye", "hunter.0.plumage", "hunter.0.keen_eye", "hunter.0.raptor", "hunter.0.patient", "hunter.0.wind_sign", "hunter.0.wingbeat", "hunter.0.detecting", "hunter.0.detect_count", "hunter.0.detect_mark", "hunter.0.detect_cd", "hunter.0.prey_chain", "hunter.0.hunt_focus", "hunter.0.hunt_crit", "hunter.0.hunt_speed", "hunter.0.kill_order", "hunter.1.claymore", "hunter.1.trap_count", "hunter.1.trap_dur", "hunter.1.trap_cd", "hunter.1.rearm", "hunter.1.trap_research", "hunter.1.trap_area", "hunter.1.fire_trap", "hunter.1.big_charge", "hunter.1.camouflage", "hunter.1.silent_step", "hunter.1.trapper", "hunter.1.ambush", "hunter.1.survival", "hunter.1.ambusher", "hunter.1.steady_hand", "hunter.1.sandman", "hunter.1.sleep_extra", "hunter.1.nightmare", "hunter.1.sand_cd", "hunter.1.sleep_spread", "hunter.1.sand_area", "hunter.1.sand_weaken", "hunter.1.sand_slow", "hunter.1.sand_field", "hunter.2.beast_strafing", "hunter.2.strafe_count", "hunter.2.strafe_cd", "hunter.2.blood_trail", "hunter.2.double_volley", "hunter.2.strafe_dmg", "hunter.2.strafe_pierce", "hunter.2.steel_tip", "hunter.2.heavy_shot", "hunter.2.beast_bane", "hunter.2.bite", "hunter.2.longbow", "hunter.2.tailwind", "hunter.2.tension", "hunter.2.instinct", "hunter.2.beast_hunter", "hunter.2.phantasmic", "hunter.2.phantasm_size", "hunter.2.phantasm_stun", "hunter.2.phantasm_cd", "hunter.2.ghost_trail", "hunter.2.phantasm_dmg", "hunter.2.execute", "hunter.2.mortal_aim", "hunter.2.coup_de_grace", "bard.0.s1", "bard.0.s2", "bard.0.p0", "bard.0.p1", "bard.0.p2", "bard.0.p3", "bard.0.p4", "bard.0.p5", "bard.0.p6", "bard.0.s1a1", "bard.0.s1a2", "bard.0.s1a3", "bard.0.s1af", "bard.0.s1b1", "bard.0.s1b2", "bard.0.s1b3", "bard.0.s1bf", "bard.0.s2a1", "bard.0.s2a2", "bard.0.s2a3", "bard.0.s2af", "bard.0.s2b1", "bard.0.s2b2", "bard.0.s2b3", "bard.0.s2bf", "bard.1.s1", "bard.1.s2", "bard.1.p0", "bard.1.p1", "bard.1.p2", "bard.1.p3", "bard.1.p4", "bard.1.p5", "bard.1.p6", "bard.1.s1a1", "bard.1.s1a2", "bard.1.s1a3", "bard.1.s1af", "bard.1.s1b1", "bard.1.s1b2", "bard.1.s1b3", "bard.1.s1bf", "bard.1.s2a1", "bard.1.s2a2", "bard.1.s2a3", "bard.1.s2af", "bard.1.s2b1", "bard.1.s2b2", "bard.1.s2b3", "bard.1.s2bf", "bard.2.s1", "bard.2.s2", "bard.2.p0", "bard.2.p1", "bard.2.p2", "bard.2.p3", "bard.2.p4", "bard.2.p5", "bard.2.p6", "bard.2.s1a1", "bard.2.s1a2", "bard.2.s1a3", "bard.2.s1af", "bard.2.s1b1", "bard.2.s1b2", "bard.2.s1b3", "bard.2.s1bf", "bard.2.s2a1", "bard.2.s2a2", "bard.2.s2a3", "bard.2.s2af", "bard.2.s2b1", "bard.2.s2b2", "bard.2.s2b3", "bard.2.s2bf", "priest.0.s1", "priest.0.s2", "priest.0.p0", "priest.0.p1", "priest.0.p2", "priest.0.p3", "priest.0.p4", "priest.0.p5", "priest.0.p6", "priest.0.s1a1", "priest.0.s1a2", "priest.0.s1a3", "priest.0.s1af", "priest.0.s1b1", "priest.0.s1b2", "priest.0.s1b3", "priest.0.s1bf", "priest.0.s2a1", "priest.0.s2a2", "priest.0.s2a3", "priest.0.s2af", "priest.0.s2b1", "priest.0.s2b2", "priest.0.s2b3", "priest.0.s2bf", "priest.1.s1", "priest.1.s2", "priest.1.p0", "priest.1.p1", "priest.1.p2", "priest.1.p3", "priest.1.p4", "priest.1.p5", "priest.1.p6", "priest.1.s1a1", "priest.1.s1a2", "priest.1.s1a3", "priest.1.s1af", "priest.1.s1b1", "priest.1.s1b2", "priest.1.s1b3", "priest.1.s1bf", "priest.1.s2a1", "priest.1.s2a2", "priest.1.s2a3", "priest.1.s2af", "priest.1.s2b1", "priest.1.s2b2", "priest.1.s2b3", "priest.1.s2bf", "priest.2.s1", "priest.2.s2", "priest.2.p0", "priest.2.p1", "priest.2.p2", "priest.2.p3", "priest.2.p4", "priest.2.p5", "priest.2.p6", "priest.2.s1a1", "priest.2.s1a2", "priest.2.s1a3", "priest.2.s1af", "priest.2.s1b1", "priest.2.s1b2", "priest.2.s1b3", "priest.2.s1bf", "priest.2.s2a1", "priest.2.s2a2", "priest.2.s2a3", "priest.2.s2af", "priest.2.s2b1", "priest.2.s2b2", "priest.2.s2b3", "priest.2.s2bf", "monk.0.s1", "monk.0.s2", "monk.0.p0", "monk.0.p1", "monk.0.p2", "monk.0.p3", "monk.0.p4", "monk.0.p5", "monk.0.p6", "monk.0.s1a1", "monk.0.s1a2", "monk.0.s1a3", "monk.0.s1af", "monk.0.s1b1", "monk.0.s1b2", "monk.0.s1b3", "monk.0.s1bf", "monk.0.s2a1", "monk.0.s2a2", "monk.0.s2a3", "monk.0.s2af", "monk.0.s2b1", "monk.0.s2b2", "monk.0.s2b3", "monk.0.s2bf", "monk.1.s1", "monk.1.s2", "monk.1.p0", "monk.1.p1", "monk.1.p2", "monk.1.p3", "monk.1.p4", "monk.1.p5", "monk.1.p6", "monk.1.s1a1", "monk.1.s1a2", "monk.1.s1a3", "monk.1.s1af", "monk.1.s1b1", "monk.1.s1b2", "monk.1.s1b3", "monk.1.s1bf", "monk.1.s2a1", "monk.1.s2a2", "monk.1.s2a3", "monk.1.s2af", "monk.1.s2b1", "monk.1.s2b2", "monk.1.s2b3", "monk.1.s2bf", "monk.2.s1", "monk.2.s2", "monk.2.p0", "monk.2.p1", "monk.2.p2", "monk.2.p3", "monk.2.p4", "monk.2.p5", "monk.2.p6", "monk.2.s1a1", "monk.2.s1a2", "monk.2.s1a3", "monk.2.s1af", "monk.2.s1b1", "monk.2.s1b2", "monk.2.s1b3", "monk.2.s1bf", "monk.2.s2a1", "monk.2.s2a2", "monk.2.s2a3", "monk.2.s2af", "monk.2.s2b1", "monk.2.s2b2", "monk.2.s2b3", "monk.2.s2bf", "assassin.0.s1", "assassin.0.s2", "assassin.0.p0", "assassin.0.p1", "assassin.0.p2", "assassin.0.p3", "assassin.0.p4", "assassin.0.p5", "assassin.0.p6", "assassin.0.s1a1", "assassin.0.s1a2", "assassin.0.s1a3", "assassin.0.s1af", "assassin.0.s1b1", "assassin.0.s1b2", "assassin.0.s1b3", "assassin.0.s1bf", "assassin.0.s2a1", "assassin.0.s2a2", "assassin.0.s2a3", "assassin.0.s2af", "assassin.0.s2b1", "assassin.0.s2b2", "assassin.0.s2b3", "assassin.0.s2bf", "assassin.1.s1", "assassin.1.s2", "assassin.1.p0", "assassin.1.p1", "assassin.1.p2", "assassin.1.p3", "assassin.1.p4", "assassin.1.p5", "assassin.1.p6", "assassin.1.s1a1", "assassin.1.s1a2", "assassin.1.s1a3", "assassin.1.s1af", "assassin.1.s1b1", "assassin.1.s1b2", "assassin.1.s1b3", "assassin.1.s1bf", "assassin.1.s2a1", "assassin.1.s2a2", "assassin.1.s2a3", "assassin.1.s2af", "assassin.1.s2b1", "assassin.1.s2b2", "assassin.1.s2b3", "assassin.1.s2bf", "assassin.2.s1", "assassin.2.s2", "assassin.2.p0", "assassin.2.p1", "assassin.2.p2", "assassin.2.p3", "assassin.2.p4", "assassin.2.p5", "assassin.2.p6", "assassin.2.s1a1", "assassin.2.s1a2", "assassin.2.s1a3", "assassin.2.s1af", "assassin.2.s1b1", "assassin.2.s1b2", "assassin.2.s1b3", "assassin.2.s1bf", "assassin.2.s2a1", "assassin.2.s2a2", "assassin.2.s2a3", "assassin.2.s2af", "assassin.2.s2b1", "assassin.2.s2b2", "assassin.2.s2b3", "assassin.2.s2bf", "rogue.0.s1", "rogue.0.s2", "rogue.0.p0", "rogue.0.p1", "rogue.0.p2", "rogue.0.p3", "rogue.0.p4", "rogue.0.p5", "rogue.0.p6", "rogue.0.p7", "rogue.0.s1a1", "rogue.0.s1a2", "rogue.0.s1a3", "rogue.0.s1af", "rogue.0.s1b1", "rogue.0.s1b2", "rogue.0.s1b3", "rogue.0.s1bf", "rogue.0.s2a1", "rogue.0.s2a2", "rogue.0.s2a3", "rogue.0.s2af", "rogue.0.s2b1", "rogue.0.s2b2", "rogue.0.s2b3", "rogue.0.s2bf", "rogue.1.s1", "rogue.1.s2", "rogue.1.p0", "rogue.1.p1", "rogue.1.p2", "rogue.1.p3", "rogue.1.p4", "rogue.1.p5", "rogue.1.p6", "rogue.1.s1a1", "rogue.1.s1a2", "rogue.1.s1a3", "rogue.1.s1af", "rogue.1.s1b1", "rogue.1.s1b2", "rogue.1.s1b3", "rogue.1.s1bf", "rogue.1.s2a1", "rogue.1.s2a2", "rogue.1.s2a3", "rogue.1.s2af", "rogue.1.s2b1", "rogue.1.s2b2", "rogue.1.s2b3", "rogue.1.s2bf", "rogue.2.s1", "rogue.2.s2", "rogue.2.p0", "rogue.2.p1", "rogue.2.p2", "rogue.2.p3", "rogue.2.p4", "rogue.2.p5", "rogue.2.p6", "rogue.2.s1a1", "rogue.2.s1a2", "rogue.2.s1a3", "rogue.2.s1af", "rogue.2.s1b1", "rogue.2.s1b2", "rogue.2.s1b3", "rogue.2.s1bf", "rogue.2.s2a1", "rogue.2.s2a2", "rogue.2.s2a3", "rogue.2.s2af", "rogue.2.s2b1", "rogue.2.s2b2", "rogue.2.s2b3", "rogue.2.s2bf", "blacksmith.0.s1", "blacksmith.0.s2", "blacksmith.0.p0", "blacksmith.0.p1", "blacksmith.0.p2", "blacksmith.0.p3", "blacksmith.0.p4", "blacksmith.0.p5", "blacksmith.0.p6", "blacksmith.0.s1a1", "blacksmith.0.s1a2", "blacksmith.0.s1a3", "blacksmith.0.s1af", "blacksmith.0.s1b1", "blacksmith.0.s1b2", "blacksmith.0.s1b3", "blacksmith.0.s1bf", "blacksmith.0.s2a1", "blacksmith.0.s2a2", "blacksmith.0.s2a3", "blacksmith.0.s2af", "blacksmith.0.s2b1", "blacksmith.0.s2b2", "blacksmith.0.s2b3", "blacksmith.0.s2bf", "blacksmith.1.s1", "blacksmith.1.s2", "blacksmith.1.p0", "blacksmith.1.p1", "blacksmith.1.p2", "blacksmith.1.p3", "blacksmith.1.p4", "blacksmith.1.p5", "blacksmith.1.p6", "blacksmith.1.s1a1", "blacksmith.1.s1a2", "blacksmith.1.s1a3", "blacksmith.1.s1af", "blacksmith.1.s1b1", "blacksmith.1.s1b2", "blacksmith.1.s1b3", "blacksmith.1.s1bf", "blacksmith.1.s2a1", "blacksmith.1.s2a2", "blacksmith.1.s2a3", "blacksmith.1.s2af", "blacksmith.1.s2b1", "blacksmith.1.s2b2", "blacksmith.1.s2b3", "blacksmith.1.s2bf", "blacksmith.2.s1", "blacksmith.2.s2", "blacksmith.2.p0", "blacksmith.2.p1", "blacksmith.2.p2", "blacksmith.2.p3", "blacksmith.2.p4", "blacksmith.2.p5", "blacksmith.2.p6", "blacksmith.2.s1a1", "blacksmith.2.s1a2", "blacksmith.2.s1a3", "blacksmith.2.s1af", "blacksmith.2.s1b1", "blacksmith.2.s1b2", "blacksmith.2.s1b3", "blacksmith.2.s1bf", "blacksmith.2.s2a1", "blacksmith.2.s2a2", "blacksmith.2.s2a3", "blacksmith.2.s2af", "blacksmith.2.s2b1", "blacksmith.2.s2b2", "blacksmith.2.s2b3", "blacksmith.2.s2bf", "alchemist.0.s1", "alchemist.0.s2", "alchemist.0.p0", "alchemist.0.p1", "alchemist.0.p2", "alchemist.0.p3", "alchemist.0.p4", "alchemist.0.p5", "alchemist.0.p6", "alchemist.0.s1a1", "alchemist.0.s1a2", "alchemist.0.s1a3", "alchemist.0.s1af", "alchemist.0.s1b1", "alchemist.0.s1b2", "alchemist.0.s1b3", "alchemist.0.s1bf", "alchemist.0.s2a1", "alchemist.0.s2a2", "alchemist.0.s2a3", "alchemist.0.s2af", "alchemist.0.s2b1", "alchemist.0.s2b2", "alchemist.0.s2b3", "alchemist.0.s2bf", "alchemist.1.s1", "alchemist.1.s2", "alchemist.1.p0", "alchemist.1.p1", "alchemist.1.p2", "alchemist.1.p3", "alchemist.1.p4", "alchemist.1.p5", "alchemist.1.p6", "alchemist.1.s1a1", "alchemist.1.s1a2", "alchemist.1.s1a3", "alchemist.1.s1af", "alchemist.1.s1b1", "alchemist.1.s1b2", "alchemist.1.s1b3", "alchemist.1.s1bf", "alchemist.1.s2a1", "alchemist.1.s2a2", "alchemist.1.s2a3", "alchemist.1.s2af", "alchemist.1.s2b1", "alchemist.1.s2b2", "alchemist.1.s2b3", "alchemist.1.s2bf", "alchemist.2.s1", "alchemist.2.s2", "alchemist.2.p0", "alchemist.2.p1", "alchemist.2.p2", "alchemist.2.p3", "alchemist.2.p4", "alchemist.2.p5", "alchemist.2.p6", "alchemist.2.s1a1", "alchemist.2.s1a2", "alchemist.2.s1a3", "alchemist.2.s1af", "alchemist.2.s1b1", "alchemist.2.s1b2", "alchemist.2.s1b3", "alchemist.2.s1bf", "alchemist.2.s2a1", "alchemist.2.s2a2", "alchemist.2.s2a3", "alchemist.2.s2af", "alchemist.2.s2b1", "alchemist.2.s2b2", "alchemist.2.s2b3", "alchemist.2.s2bf", "star_gladiator.0.s1", "star_gladiator.0.s2", "star_gladiator.0.p0", "star_gladiator.0.p1", "star_gladiator.0.p2", "star_gladiator.0.p3", "star_gladiator.0.p4", "star_gladiator.0.p5", "star_gladiator.0.p6", "star_gladiator.0.s1a1", "star_gladiator.0.s1a2", "star_gladiator.0.s1a3", "star_gladiator.0.s1af", "star_gladiator.0.s1b1", "star_gladiator.0.s1b2", "star_gladiator.0.s1b3", "star_gladiator.0.s1bf", "star_gladiator.0.s2a1", "star_gladiator.0.s2a2", "star_gladiator.0.s2a3", "star_gladiator.0.s2af", "star_gladiator.0.s2b1", "star_gladiator.0.s2b2", "star_gladiator.0.s2b3", "star_gladiator.0.s2bf", "star_gladiator.1.s1", "star_gladiator.1.s2", "star_gladiator.1.p0", "star_gladiator.1.p1", "star_gladiator.1.p2", "star_gladiator.1.p3", "star_gladiator.1.p4", "star_gladiator.1.p5", "star_gladiator.1.p6", "star_gladiator.1.s1a1", "star_gladiator.1.s1a2", "star_gladiator.1.s1a3", "star_gladiator.1.s1af", "star_gladiator.1.s1b1", "star_gladiator.1.s1b2", "star_gladiator.1.s1b3", "star_gladiator.1.s1bf", "star_gladiator.1.s2a1", "star_gladiator.1.s2a2", "star_gladiator.1.s2a3", "star_gladiator.1.s2af", "star_gladiator.1.s2b1", "star_gladiator.1.s2b2", "star_gladiator.1.s2b3", "star_gladiator.1.s2bf", "star_gladiator.2.s1", "star_gladiator.2.s2", "star_gladiator.2.p0", "star_gladiator.2.p1", "star_gladiator.2.p2", "star_gladiator.2.p3", "star_gladiator.2.p4", "star_gladiator.2.p5", "star_gladiator.2.p6", "star_gladiator.2.s1a1", "star_gladiator.2.s1a2", "star_gladiator.2.s1a3", "star_gladiator.2.s1af", "star_gladiator.2.s1b1", "star_gladiator.2.s1b2", "star_gladiator.2.s1b3", "star_gladiator.2.s1bf", "star_gladiator.2.s2a1", "star_gladiator.2.s2a2", "star_gladiator.2.s2a3", "star_gladiator.2.s2af", "star_gladiator.2.s2b1", "star_gladiator.2.s2b2", "star_gladiator.2.s2b3", "star_gladiator.2.s2bf", "soul_linker.0.s1", "soul_linker.0.s2", "soul_linker.0.p0", "soul_linker.0.p1", "soul_linker.0.p2", "soul_linker.0.p3", "soul_linker.0.p4", "soul_linker.0.p5", "soul_linker.0.p6", "soul_linker.0.s1a1", "soul_linker.0.s1a2", "soul_linker.0.s1a3", "soul_linker.0.s1af", "soul_linker.0.s1b1", "soul_linker.0.s1b2", "soul_linker.0.s1b3", "soul_linker.0.s1bf", "soul_linker.0.s2a1", "soul_linker.0.s2a2", "soul_linker.0.s2a3", "soul_linker.0.s2af", "soul_linker.0.s2b1", "soul_linker.0.s2b2", "soul_linker.0.s2b3", "soul_linker.0.s2bf", "soul_linker.1.s1", "soul_linker.1.s2", "soul_linker.1.p0", "soul_linker.1.p1", "soul_linker.1.p2", "soul_linker.1.p3", "soul_linker.1.p4", "soul_linker.1.p5", "soul_linker.1.p6", "soul_linker.1.s1a1", "soul_linker.1.s1a2", "soul_linker.1.s1a3", "soul_linker.1.s1af", "soul_linker.1.s1b1", "soul_linker.1.s1b2", "soul_linker.1.s1b3", "soul_linker.1.s1bf", "soul_linker.1.s2a1", "soul_linker.1.s2a2", "soul_linker.1.s2a3", "soul_linker.1.s2af", "soul_linker.1.s2b1", "soul_linker.1.s2b2", "soul_linker.1.s2b3", "soul_linker.1.s2bf", "soul_linker.2.s1", "soul_linker.2.s2", "soul_linker.2.p0", "soul_linker.2.p1", "soul_linker.2.p2", "soul_linker.2.p3", "soul_linker.2.p4", "soul_linker.2.p5", "soul_linker.2.p6", "soul_linker.2.s1a1", "soul_linker.2.s1a2", "soul_linker.2.s1a3", "soul_linker.2.s1af", "soul_linker.2.s1b1", "soul_linker.2.s1b2", "soul_linker.2.s1b3", "soul_linker.2.s1bf", "soul_linker.2.s2a1", "soul_linker.2.s2a2", "soul_linker.2.s2a3", "soul_linker.2.s2af", "soul_linker.2.s2b1", "soul_linker.2.s2b2", "soul_linker.2.s2b3", "soul_linker.2.s2bf"];
const DC_FOREIGN_CARD_MONSTER = {"4079": "mantis", "4110": "ghoul", "4113": "marionette", "4115": "hunter_fly", "4117": "side_winder", "4122": "deviruchi", "4127": "nightmare", "4129": "baphomet_jr", "4136": "khalitzburg", "4140": "abysmal_knight", "4142": "doppelganger", "4166": "nightmare_lord", "4185": "rideword", "4190": "wraith", "4204": "mighty_deviruchi", "4224": "stem_worm", "4229": "c_tower_manager", "4244": "alarm", "4251": "elder", "4255": "orc_lady", "4256": "orc_archer", "4299": "clock", "4301": "killer_mantis", "4313": "punk", "4322": "high_orc", "4375": "orc_baby", "4625": "timeholder", "4626": "angry_clock"};
const DC_FOREIGN_COS_SLOT = {"5381": "head_top", "5445": "head_low", "5738": "head_top", "5742": "head_top", "18850": "head_top", "19685": "head_top", "19976": "head_top", "20222": "head_top"};
const DC_MONSTER_ZH = { mantis: "螳螂", ghoul: "食屍鬼", marionette: "木偶", hunter_fly: "獵蠅", side_winder: "響尾蛇", deviruchi: "小惡魔", nightmare: "夢魘", baphomet_jr: "巴風特幼子", khalitzburg: "卡利斯伯格", abysmal_knight: "深淵騎士", doppelganger: "邪骸浪人", nightmare_lord: "夢魘之王", rideword: "書本", wraith: "亡魂", mighty_deviruchi: "強力小惡魔", stem_worm: "莖蟲", c_tower_manager: "鐘塔管理人", alarm: "鬧鐘", elder: "長老", orc_lady: "女獸人", orc_archer: "獸人弓箭手", clock: "時鐘", killer_mantis: "殺手螳螂", punk: "龐克", high_orc: "高等獸人", orc_baby: "獸人寶寶", timeholder: "時間守護者", angry_clock: "憤怒時鐘", maya: "蟻后" };
const DC_STAGE_ZH = { pyramid: "金字塔", orc_village: "獸人村落", labyrinth: "迷宮森林", geffen_dungeon: "吉芬地下城", clock_tower: "鐘塔", biolab_b1: "生體試驗研究所 B1", biolab_story: "生體試驗研究所（劇情）", glast_heim: "古城", ant_nest: "蟻巢", lutie: "姜餅城", training: "訓練場", prontera: "普隆德拉", sewer: "下水道", sunken: "沉船", sunken_story: "沉船（劇情）", byalan: "海底洞窟", payon: "斐揚", payon_cave: "斐揚洞窟", anthell: "螞蟻地獄", xmas: "怪盜夜襲薑餅城", louyang: "洛陽", geffen: "吉芬", goblin_camp: "哥布靈營地", goblin_throne: "哥布靈王座", prt_castle: "普隆德拉城堡", endless: "無盡塔", mvp_arena: "MVP 競技場" };

const DC_PROGRESS_KEYS = ["ro-survivors.characters.v1", "ro-survivors.account.v1", "ro-survivors.pets.v1", "ro-survivors.achievements.v1", "ro-survivors.cosmetics.v1"];
const DC_FOREIGN_MAX = 4000000;

// Phil ROS1／ROS1Z 存檔碼解碼（跟 Phil save-code.js：base64url 或 CJK dense 打包，gzip 壓縮，可分段）
export async function ros1Decode(input, T) {
  const bad = msg => new Error(msg || T.badRos1);
  const text = String(input || "");
  if (text.length > DC_FOREIGN_MAX) throw bad(T.tooLong);
  const parts = new Map(); let dense, total, group, length = 0;
  for (const token of text.split(/\s+/u).filter(Boolean)) {
    const m = /^ROS1(Z?)(?:~([1-9]\d{0,4})\/([1-9]\d{0,4})(?:@([a-f0-9]{8}))?)?-(.+)$/u.exec(token);
    if (!m) throw bad();
    const index = Number(m[2] ?? 1), n = Number(m[3] ?? 1);
    length += m[5].length;
    if (n > 12000 || index > n || parts.has(index) || length > 23000000) throw bad();
    if (parts.size && (dense !== !!m[1] || total !== n || group !== m[4])) throw bad(T.ros1Mismatch);
    dense = !!m[1]; total = n; group = m[4];
    parts.set(index, m[5]);
  }
  if (!parts.size) throw bad();
  if (parts.size !== total) {
    const miss = []; for (let i = 1; i <= total && miss.length < 10; i++) if (!parts.has(i)) miss.push(i);
    throw bad(T.ros1Missing(miss.join(", ")));
  }
  const body = Array.from({ length: total }, (_, i) => parts.get(i + 1)).join("");
  let bytes;
  if (dense) {
    const firstChar = 0x4e00;
    if (body.length < 3 || /[^\u4e00-\u8dff]/u.test(body)) throw bad();
    const size = (body.charCodeAt(0) - firstChar) * 16384 + body.charCodeAt(1) - firstChar;
    if (size > 17000000 || body.length !== 2 + Math.ceil(size * 8 / 14)) throw bad();
    bytes = new Uint8Array(size);
    let acc = 0, bits = 0, index = 0;
    for (let i = 2; i < body.length; i++) {
      acc = (acc << 14) | (body.charCodeAt(i) - firstChar); bits += 14;
      while (bits >= 8 && index < size) { bits -= 8; bytes[index++] = acc >>> bits; }
    }
    if (acc & ((1 << bits) - 1)) throw bad();
  } else {
    if (!/^[A-Za-z0-9_-]+$/.test(body)) throw bad();
    try { bytes = b64d(body.replace(/-/g, "+").replace(/_/g, "/") + "===".slice((body.length + 3) % 4)); } catch (e) { throw bad(); }
  }
  if (group) {
    if (bytes.length < 18) throw bad();
    const sum = new DataView(bytes.buffer, bytes.byteOffset).getUint32(bytes.length - 8, true).toString(16).padStart(8, "0");
    if (sum !== group) throw bad(T.ros1Checksum);
  }
  if (typeof DecompressionStream !== "function") throw new Error(T.oldBrowser);
  let raw;
  try {
    const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
    raw = new Uint8Array(await new Response(stream).arrayBuffer());
  } catch (e) { throw bad(); }
  if (raw.length > 16777216) throw bad(T.tooBig);
  try { return _dec(raw); } catch (e) { throw bad(); }
}
function foreignJsonParse(text, T) {
  return JSON.parse(String(text).replace(/^\uFEFF/, ""), (k, v) => {
    if (k === "__proto__" || k === "constructor" || k === "prototype") throw new Error(T.unsafeField);
    return v;
  });
}
// 認格式：Phil ROS1 碼／Phil JSON 匯出檔／008 localStorage dump。回傳 {data, source, exportedAt}
export async function parseForeignSave(text, T) {
  const t = String(text || "").trim();
  if (!t) throw new Error(T.empty);
  if (t.length > DC_FOREIGN_MAX) throw new Error(T.tooLong);
  const norm = data => {
    const out = {};
    for (const [k, v] of Object.entries(data || {})) {
      if (DC_PROGRESS_KEYS.includes(k) || k.startsWith("ro-survivors.run.v1.") || k.startsWith("ro-survivors.stages-seen.v1.")) {
        if (typeof v === "string") { try { out[k] = foreignJsonParse(v, T); } catch (e) { /* 壞咗嘅 key 跳過 */ } }
        else if (v && typeof v === "object") out[k] = v;
      }
    }
    if (!Array.isArray(out["ro-survivors.characters.v1"])) throw new Error(T.noChars);
    return out;
  };
  if (/ROS1(Z?)(~|\-)/.test(t.slice(0, 200))) {
    const save = foreignJsonParse(await ros1Decode(t, T), T);
    if (!save || save.format !== "ro-survivors-save" || !save.data) throw new Error(T.notPhil);
    return { data: norm(save.data), source: "phil-ros1", exportedAt: save.exportedAt || "" };
  }
  let obj;
  try { obj = foreignJsonParse(t, T); } catch (e) { throw new Error(T.unknownFormat); }
  if (obj && obj.format === "ro-survivors-save" && obj.data) return { data: norm(obj.data), source: "phil-json", exportedAt: obj.exportedAt || "" };
  if (obj && obj.keys && typeof obj.keys === "object") return { data: norm(obj.keys), source: "dump", exportedAt: "" };
  if (obj && Object.keys(obj).some(k => k.startsWith("ro-survivors."))) return { data: norm(obj), source: "dump", exportedAt: "" };
  throw new Error(T.unknownFormat);
}
// 轉換：只保留 DC 認得嘅 id；唔識嘅丟棄並列明；唔合法數值修返合法並記錄。回傳 {keys, kept, dropped, repairs, preview}
export function convertForeignSave(data, CAT, L) {
  const T = L.T, N = L.names;
  const itemById = {}; for (const i of CAT.items) itemById[i.id] = i;
  const cardById = {}; for (const c of CAT.cards) cardById[c.id] = c;
  const petById = {}; for (const p of CAT.pets) petById[p.id] = p;
  const cosById = {}; for (const c of CAT.cosmetics) cosById[c.id] = c;
  const ITEMS = new Set(CAT.items.map(i => i.id)), CARDS = new Set(CAT.cards.map(c => c.id));
  const PETS = new Set(CAT.pets.map(p => p.id)), COSMETICS = new Set([...CAT.cosmetics.map(c => c.id), ...ITEMS]);
  const MATERIALS = new Set(CAT.materials.map(m => m.id)), ACH = new Set(CAT.achievements.map(a => a.id));
  const STAGES = new Set([...DC_STAGE_IDS, ...(CAT.stageIds || [])]), MONSTERS = new Set([...DC_MONSTER_IDS, ...(CAT.monsterIds || [])]), TALENTS = new Set(DC_TALENT_IDS), JOBS = new Set(Object.keys(CAT.gr));
  const dropped = { chars: [], gear: [], gearCards: [], jewels: [], cards: [], materials: [], pets: [], cosmetics: [], stages: [], talents: [], monsters: [], achievements: [], runs: [], fields: [] };
  const repairs = [];
  const kept = { chars: 0, gear: 0, cards: 0, cardKinds: 0, materials: 0, pets: 0, cosmetics: 0, kafra: 0, dust: 0 };
  const seenDrop = new Set();
  const dropOnce = (cat, line) => { const k = cat + "|" + line; if (!seenDrop.has(k)) { seenDrop.add(k); dropped[cat].push(line); } };
  const cardLabel = id => {
    const c = cardById[id]; if (c) return N.card(c);
    const mon = DC_FOREIGN_CARD_MONSTER[id];
    return T.cardUnknown(id, mon ? N.monster(mon) : "");
  };
  const stageLabel = s => N.stage(s);
  const cosLabel = id => { const c = cosById[id] || itemById[id]; if (c) return N.item(c); const slot = DC_FOREIGN_COS_SLOT[id]; return T.cosUnknown(id, slot ? N.slot(slot) : ""); };
  const petLabel = id => (petById[id] && N.pet(petById[id])) || (id === "maya" ? T.maya : id);
  const clampInt = (v, lo, hi, dflt) => { const n = Math.floor(Number(v)); return Number.isFinite(n) ? Math.max(lo, Math.min(hi, n)) : dflt; };

  // ---- 帳號：裝備 ----
  const accIn = data["ro-survivors.account.v1"] || {};
  const inventory = [], uidRemap = {}, usedUids = new Set();
  for (const g of accIn.inventory || []) {
    if (!g || !ITEMS.has(Number(g.itemId))) { dropOnce("gear", T.dropGear(g && g.itemId)); continue; }
    const def = itemById[Number(g.itemId)], out = { ...g };
    let gu = typeof g.uid === "string" && g.uid ? g.uid.slice(0, 96) : "";
    if (!gu || usedUids.has(gu)) { const nu = uid(); if (gu) { uidRemap[gu] = nu; repairs.push(T.repairUid(N.item(def))); } gu = nu; }
    usedUids.add(gu); out.uid = gu;
    const q0 = g.quality ?? 0, t0 = g.tier ?? 1;
    out.quality = clampInt(q0, 0, 5, 0); out.tier = clampInt(t0, 1, 3, 1);
    if (out.quality !== q0 || out.tier !== t0) repairs.push(T.repairQuality(N.item(def), N.quality(out.quality), out.tier));
    const ilvl = clampInt(g.ilvl ?? 10, 1, 99, 10);
    if (ilvl !== (g.ilvl ?? 10)) repairs.push(T.repairIlvl(N.item(def), ilvl));
    out.ilvl = ilvl;
    let refine = clampInt(g.refine ?? 0, 0, 10, 0);
    if (refine > 0 && !refineable(def)) { repairs.push(T.repairRefine(N.item(def))); refine = 0; }
    if (refine > 0) out.refine = refine; else delete out.refine;
    try { out.affixes = buildAffixes(def, out.quality, out.tier, affixPicksFrom(g.affixes), T); }
    catch (e) {
      out.affixes = buildAffixes(def, out.quality, out.tier, { 1: "str", 2: "dex", 3: type3Pool(def)[0], 4: "hp", skill: { basic: true } }, T);
      repairs.push(T.repairAffix(N.item(def)));
    }
    const nCards = cardSlots(def, out.quality);
    const cardsIn = (g.cards || []).map(c => {
      if (c === null || c === undefined) return null;
      if (!CARDS.has(Number(c))) { dropOnce("gearCards", T.dropGearCard(N.item(def), cardLabel(Number(c)))); return null; }
      return Number(c);
    });
    cardsIn.slice(nCards).forEach(c => { if (c !== null) dropOnce("gearCards", T.dropGearCardExtra(N.item(def), cardLabel(c))); });
    out.cards = Array.from({ length: nCards }, (_, i) => cardsIn[i] ?? null);
    const nSock = sockets(out.tier, out.quality);
    const jewelsIn = (g.jewels || []).map(j => {
      if (j === null || j === undefined) return null;
      if (!jewelParse(j, CAT.gr)) { dropOnce("jewels", T.dropJewel(N.item(def), j)); return null; }
      return j;
    });
    jewelsIn.slice(nSock).forEach(j => { if (j) dropOnce("jewels", T.dropJewelExtra(N.item(def), j)); });
    if (nSock) { out.jewels = Array.from({ length: nSock }, (_, i) => jewelsIn[i] ?? null); if (out.jewels.some(Boolean)) out.jwBound = 1; else delete out.jwBound; }
    else { delete out.jewels; delete out.jwBound; }
    if (out.modSkill !== undefined) { const okMod = def.slot === "weapon" && out.quality === 5 && ["auto_counter","grand_cross","meteor_storm","deluge","blitz_beat","dissonance","magnus_exorcismus","asura_strike","cloaking","back_stab","greed","potion_pitcher","falling_star","estin"].includes(out.modSkill); if (!okMod) { delete out.modSkill; repairs.push(T.repairModSkill(N.item(def))); } }
    inventory.push(out); kept.gear++;
  }
  const invUids = new Set(inventory.map(g => g.uid));
  // ---- 帳號：卡冊／材料／寶石袋／貨幣 ----
  const cardsMap = {};
  for (const [k, n] of Object.entries(accIn.cards || {})) {
    if (!CARDS.has(Number(k))) { dropOnce("cards", T.dropCard(cardLabel(Number(k)), n)); continue; }
    const v = clampInt(n, 0, 9999, 0); if (v <= 0) continue;
    cardsMap[k] = v; kept.cards += v; kept.cardKinds++;
  }
  const materials = {};
  for (const [k, n] of Object.entries(accIn.materials || {})) {
    if (!MATERIALS.has(Number(k))) { dropOnce("materials", T.dropMaterial(k, n)); continue; }
    const v = clampInt(n, 0, 99999, 0); if (v <= 0) continue;
    materials[k] = v; kept.materials++;
  }
  const jewelsBag = {};
  for (const [k, n] of Object.entries(accIn.jewels || {})) {
    if (!jewelParse(k, CAT.gr)) { dropOnce("jewels", T.dropJewelBag(k)); continue; }
    const v = clampInt(n, 0, 9999, 0); if (v <= 0) continue;
    jewelsBag[k] = v;
  }
  const account = {
    inventory, cards: cardsMap, materials, jewels: jewelsBag,
    kafra: clampInt(accIn.kafra ?? 0, 0, 999999999, 0), dust: clampInt(accIn.dust ?? 0, 0, 999999999, 0),
    unlocks: Array.isArray(accIn.unlocks) ? accIn.unlocks : [],
  };
  kept.kafra = account.kafra; kept.dust = account.dust;
  if (accIn.balls !== undefined) account.balls = accIn.balls;
  if (accIn.incense !== undefined) account.incense = accIn.incense;
  if (accIn.xmCookies !== undefined) account.xmCookies = clampInt(accIn.xmCookies, 0, 999999, 0);
  if (Array.isArray(accIn.xmBought)) account.xmBought = accIn.xmBought;
  if (accIn.jwPl !== undefined) account.jwPl = clampInt(accIn.jwPl, 0, 9999, 0);
  if (accIn.jwPr !== undefined) account.jwPr = clampInt(accIn.jwPr, 0, 99, 0);
  for (const f of Object.keys(accIn)) if (!(f in account)) dropOnce("fields", T.dropField(f));

  // ---- 寵物 ----
  const pets = {};
  for (const [id, p] of Object.entries((data["ro-survivors.pets.v1"] || {}).pets || {})) {
    if (!PETS.has(id)) { dropOnce("pets", T.dropPet(petLabel(id))); continue; }
    const rec = { ...(p || {}) };
    const intim = clampInt(rec.intimacy ?? 250, 0, 1000, 250);
    if (intim !== rec.intimacy) repairs.push(T.repairIntimacy(petLabel(id), intim));
    rec.intimacy = intim;
    if (!Number.isFinite(rec.at)) rec.at = Date.now();
    pets[id] = rec; kept.pets++;
  }

  // ---- 外觀 ----
  const cosIn = data["ro-survivors.cosmetics.v1"] || { owned: [], worn: {} };
  const owned = [];
  for (const id of cosIn.owned || []) {
    if (!COSMETICS.has(Number(id))) { dropOnce("cosmetics", T.dropCos(cosLabel(Number(id)))); continue; }
    owned.push(Number(id)); kept.cosmetics++;
  }
  const worn = {};
  for (const [charId, slots] of Object.entries(cosIn.worn || {})) {
    if (!slots || typeof slots !== "object") continue;
    const keptSlots = {};
    for (const [slot, id] of Object.entries(slots)) {
      if (!id) { keptSlots[slot] = 0; continue; }
      if (COSMETICS.has(Number(id))) keptSlots[slot] = Number(id);
      else dropOnce("cosmetics", T.dropCosWorn(cosLabel(Number(id))));
    }
    worn[charId] = keptSlots;
  }

  // ---- 角色 ----
  const chars = [], usedSlots = new Set(), charIds = new Set();
  for (const ch of data["ro-survivors.characters.v1"] || []) {
    if (!ch || !JOBS.has(ch.job)) { dropOnce("chars", T.dropChar(ch && ch.name, ch && ch.job)); continue; }
    const out = { ...ch };
    if (typeof out.id !== "string" || !out.id || charIds.has(out.id)) { const nid = uid(); repairs.push(T.repairCharId(ch.name)); out.id = nid; }
    charIds.add(out.id);
    if (!/^[\p{L}\p{N} _-]{2,16}$/u.test(out.name || "")) {
      const clean = String(out.name || "").replace(/[^\p{L}\p{N} _-]/gu, "").slice(0, 16);
      out.name = clean.length >= 2 ? clean : T.fallbackName;
      repairs.push(T.repairCharName(ch.name, out.name));
    }
    out.level = clampInt(ch.level ?? 1, 1, 99, 1);
    out.jobLevel = clampInt(ch.jobLevel ?? 1, 1, 50, 1);
    out.exp = clampInt(ch.exp ?? 0, 0, 999999999, 0);
    if (out.promotion && !JOBS.has(out.promotion)) { dropOnce("chars", T.dropPromotion(out.name, out.promotion)); delete out.promotion; }
    let slot = clampInt(ch.slot ?? chars.length, 0, 99, chars.length);
    if (usedSlots.has(slot)) { slot = 0; while (usedSlots.has(slot)) slot++; repairs.push(T.repairCharSlot(out.name, slot + 1)); }
    usedSlots.add(slot); out.slot = slot;
    out.stagesCleared = (ch.stagesCleared || []).filter(s => { if (!STAGES.has(s)) { dropOnce("stages", T.dropStage(stageLabel(s))); return false; } return true; });
    if (out.talents && typeof out.talents === "object") {
      const t = {};
      for (const [k, v] of Object.entries(out.talents)) { if (!TALENTS.has(k)) { dropOnce("talents", T.dropTalent(k)); continue; } t[k] = v; }
      out.talents = t;
    }
    if (out.pet && !pets[out.pet]) { dropOnce("pets", T.dropPetCarried(out.name, petLabel(out.pet))); delete out.pet; }
    if (out.equipped && typeof out.equipped === "object") {
      const eq = {};
      for (const [s, u0] of Object.entries(out.equipped)) { const u = uidRemap[u0] || u0; eq[s] = u && invUids.has(u) ? u : null; }
      out.equipped = eq;
    }
    chars.push(out); kept.chars++;
  }
  for (const charId of Object.keys(worn)) if (!charIds.has(charId)) { delete worn[charId]; repairs.push(T.repairWornOrphan); }

  // ---- 成就 ----
  const achIn = data["ro-survivors.achievements.v1"] || {};
  const ach = { ...achIn };
  for (const f of ["totalKills", "runs", "wins", "maxLevel", "maxJobLevel"]) ach[f] = clampInt(achIn[f] ?? 0, 0, 999999999, 0);
  if (ach.kills && typeof ach.kills === "object") {
    const k = {};
    for (const [m, n] of Object.entries(ach.kills)) { if (!MONSTERS.has(m)) { dropOnce("monsters", T.dropMonster(N.monster(m))); continue; } k[m] = clampInt(n, 0, 999999999, 0); }
    ach.kills = k;
  }
  if (Array.isArray(ach.stages)) ach.stages = ach.stages.filter(s => { if (!STAGES.has(s)) { dropOnce("stages", T.dropStageAch(stageLabel(s))); return false; } return true; });
  if (Array.isArray(ach.jobs)) ach.jobs = ach.jobs.filter(j => JOBS.has(j));
  if (Array.isArray(ach.promotions)) ach.promotions = ach.promotions.filter(j => JOBS.has(j));
  if (Array.isArray(ach.seen)) ach.seen = ach.seen.filter(a => { if (!ACH.has(a)) { dropOnce("achievements", T.dropAchievement(a)); return false; } return true; });

  // ---- 未完成關卡唔轉；已睇關卡紀錄過濾 ----
  for (const k of Object.keys(data)) {
    if (k.startsWith("ro-survivors.run.v1.")) {
      const run = data[k] || {};
      dropOnce("runs", T.dropRun(stageLabel(run.stage || "?")));
    }
  }
  const seenKeys = {};
  for (const [k, v] of Object.entries(data)) {
    if (k.startsWith("ro-survivors.stages-seen.v1.") && Array.isArray(v)) {
      const cid = k.slice("ro-survivors.stages-seen.v1.".length);
      if (!charIds.has(cid)) continue;
      seenKeys[k] = v.filter(s => STAGES.has(s));
    }
  }
  for (const k of Object.keys(data)) {
    if (!DC_PROGRESS_KEYS.includes(k) && !k.startsWith("ro-survivors.run.v1.") && !k.startsWith("ro-survivors.stages-seen.v1.")) dropOnce("fields", T.dropFieldKey(k));
  }

  const keys = {
    "ro-survivors.characters.v1": JSON.stringify(chars),
    "ro-survivors.account.v1": JSON.stringify(account),
    "ro-survivors.pets.v1": JSON.stringify({ pets }),
    "ro-survivors.cosmetics.v1": JSON.stringify({ owned, worn }),
    "ro-survivors.achievements.v1": JSON.stringify(ach),
    "ro-survivors-local.active": "@guest",
    "ro-survivors-local.accounts": "{}",
  };
  for (const [k, v] of Object.entries(seenKeys)) keys[k] = JSON.stringify(v);
  const preview = {
    chars: chars.map(c => ({ name: c.name, job: c.job, promotion: c.promotion || "", level: c.level, jobLevel: c.jobLevel })),
    gear: kept.gear, cards: kept.cards, cardKinds: kept.cardKinds, materials: kept.materials,
    pets: kept.pets, cosmetics: kept.cosmetics, kafra: kept.kafra, dust: kept.dust,
    droppedTotal: Object.values(dropped).reduce((s, a) => s + a.length, 0),
  };
  return { keys, kept, dropped, repairs, preview };
}
// 由轉換後 keys 砌驗證用狀態
export function stateFromKeys(keys) {
  const pj = (v, d) => { try { const x = JSON.parse(v); return x == null ? d : x; } catch (e) { return d; } };
  return {
    chars: pj(keys["ro-survivors.characters.v1"] || "[]", []),
    account: pj(keys["ro-survivors.account.v1"] || "{}", {}),
    pets: pj(keys["ro-survivors.pets.v1"] || "{}", {}),
    cosmetics: pj(keys["ro-survivors.cosmetics.v1"] || "{}", {}),
    achievements: pj(keys["ro-survivors.achievements.v1"] || "{}", {}),
  };
}
// 驗證轉換後狀態；回傳錯誤清單（空 = 合法）
export function validateState(state, CAT, L) {
  const T = L.T, N = L.names;
  const errs = [];
  const itemById = {}; for (const i of CAT.items) itemById[i.id] = i;
  const cardById = {}; for (const c of CAT.cards) cardById[c.id] = c;
  const petIds = new Set(CAT.pets.map(p => p.id));
  const intIn = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi;
  for (const ch of state.chars) {
    if (!intIn(ch.level, 1, 99)) errs.push(T.valLevel(ch.name));
    if (!intIn(ch.jobLevel, 1, 50)) errs.push(T.valJobLevel(ch.name));
    if (!(Number.isInteger(ch.exp) && ch.exp >= 0)) errs.push(T.valExp(ch.name));
    if (!/^[\p{L}\p{N} _-]{2,16}$/u.test(ch.name || "")) errs.push(T.valName(ch.name));
  }
  const a = state.account;
  if (!(Number.isInteger(a.kafra) && a.kafra >= 0)) errs.push(T.valKafra);
  if (!(Number.isInteger(a.dust ?? 0) && (a.dust ?? 0) >= 0)) errs.push(T.valDust);
  if (!intIn(a.xmCookies ?? 0, 0, 999999)) errs.push(T.valCookies);
  if (!intIn(a.jwPl ?? 0, 0, 9999)) errs.push(T.valJwPl);
  if (!intIn(a.jwPr ?? 0, 0, 99)) errs.push(T.valJwPr);
  for (const [k, n] of Object.entries(a.jewels || {})) {
    if (!jewelParse(k, CAT.gr)) errs.push(T.valJewel(k));
    if (!intIn(n, 1, 9999)) errs.push(T.valJewelCount(k));
  }
  for (const [k, n] of Object.entries(a.cards || {})) {
    if (!cardById[k]) errs.push(T.valCard(k));
    if (!intIn(n, 1, 9999)) errs.push(T.valCardCount(k));
  }
  for (const [k, n] of Object.entries(a.materials || {})) if (!intIn(n, 1, 99999)) errs.push(T.valMaterial(k));
  const uids = new Set();
  for (const it of a.inventory || []) {
    const def = itemById[it.itemId];
    if (!def) { errs.push(T.valGearMissing(it.itemId)); continue; }
    if (uids.has(it.uid)) errs.push(T.valUidDup(it.uid)); uids.add(it.uid);
    if (!intIn(it.quality ?? 0, 0, 5)) errs.push(T.valQuality(N.item(def)));
    if (!intIn(it.tier ?? 1, 1, 3)) errs.push(T.valTier(N.item(def)));
    if (!intIn(it.ilvl ?? 10, 1, 99)) errs.push(T.valIlvl(N.item(def)));
    const ref = it.refine ?? 0;
    if (!intIn(ref, 0, 10)) errs.push(T.valRefine(N.item(def)));
    if (ref > 0 && !refineable(def)) errs.push(T.valRefineSlot(N.item(def)));
    const expCards = cardSlots(def, it.quality ?? 0);
    if ((it.cards || []).length !== expCards) errs.push(T.valCardSlots(N.item(def), expCards));
    for (const cid of it.cards || []) {
      if (cid == null) continue;
      const card = cardById[cid];
      if (!card) { errs.push(T.valGearCard(N.item(def), cid)); continue; }
      if (!(DC_CARD_SLOT_FITS[card.slot] || []).includes(def.slot)) errs.push(T.valCardFit(N.card(card), N.item(def), N.slot(def.slot)));
    }
    try { buildAffixes(def, it.quality ?? 0, it.tier ?? 1, affixPicksFrom(it.affixes), T); }
    catch (e) { errs.push(T.valAffix(N.item(def), e.message)); }
    const expSock = sockets(it.tier ?? 1, it.quality ?? 0);
    const socks = it.jewels || [];
    if (socks.length && socks.length !== expSock) errs.push(T.valSockets(N.item(def), expSock));
    for (const jk of socks) {
      if (!jk) continue;
      const j = jewelParse(jk, CAT.gr);
      if (!j) errs.push(T.valGearJewel(N.item(def), jk));
      else if (!jewelFits(j.color, def.slot)) errs.push(T.valJewelFit(N.item(def), N.jewelColor(j.color)));
    }
  }
  for (const [pid, p] of Object.entries(state.pets.pets || {})) {
    if (!petIds.has(pid)) errs.push(T.valPet(pid));
    if (!intIn(p.intimacy, 0, 1000)) errs.push(T.valIntimacy(pid));
  }
  for (const ch of state.chars) if (ch.pet && !(state.pets.pets || {})[ch.pet]) errs.push(T.valPetCarried(ch.name));
  for (const ch of state.chars) for (const [slot, u0] of Object.entries(ch.equipped || {})) if (u0 && !uids.has(u0)) errs.push(T.valEquipped(ch.name, slot));
  const cosIds = new Set(CAT.cosmetics.map(c => c.id));
  for (const id of state.cosmetics.owned || []) if (!cosIds.has(id) && !itemById[id]) errs.push(T.valCosmetic(id));
  const ach = state.achievements;
  for (const f of ["totalKills", "runs", "wins", "maxLevel", "maxJobLevel"]) if (!(Number.isInteger(ach[f]) && ach[f] >= 0)) errs.push(T.valAchNum(f));
  for (const [k, n] of Object.entries(ach.kills || {})) if (!(Number.isInteger(n) && n >= 0)) errs.push(T.valKills(k));
  return errs;
}
export { DC_MONSTER_ZH, DC_STAGE_ZH };
