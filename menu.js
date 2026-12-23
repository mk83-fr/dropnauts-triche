import { $t } from "./langue.js?v=0.7.0";
// Menu de triche pour Dropnauts — F8 pour ouvrir/fermer (en partie).
export default function setup(api) {
  const G = () => window.__game;
  const ship = () => G() && G().campaign && G().campaign.ship;
  let panel = null, msgEl = null;
  const state = { build: false, god: false, placeAlly: false, placeFoe: false, nocol: false, placeVehA: false, placeVehE: false, vehKind: "tank" };
  const PLACEMENTS = ["placeAlly", "placeFoe", "placeVehA", "placeVehE"];
  const enPlacement = () => PLACEMENTS.some((k) => state[k]);
  let placed = 0;
  let buildTimer = null, godTimer = null, nocolTimer = null;

  const hub = () => ship() && ship().hub;
  const factions = () => { const c = G() && G().campaign; if (!c || !c.factions) return []; return Object.keys(c.factions).filter((k) => !k.startsWith("sf:")).map((k) => c.factions[k]); };
  const TECHS = ["fortify","agronomy","extraction","fabrication","colonisation","power","medicine","training","soylentProcessing","logistics","lifesupport","bombardment","refitDrills","apRounds","nightOptics","towerMarksman","energyWeapons","reactorEfficiency","damageControl","cryptanalysis","governorAdmin","animalHusbandry","marketNetworks","occupationAdmin","workshopFabrication","armourPlating","advancedArmour","deepSurvey","sortieTurnaround","precisionCAS","tiltrotorRefit","airframeArmour","torpedoDefence","boardingPods","shieldRecharge"];
  let lastMsg = "";
  // Rend les renforts placés au clic sélectionnables et commandables comme l'escouade.
  if (api && typeof api.registerSystem === "function") {
    try {
      api.registerSystem({
        name: "renforts",
        selectables(g) { return (g && g.units ? g.units : []).filter((u) => u && (u._renfort || (u.side === "friendly" && /^Renfort \d+$/.test(u.name || ""))) && !u.dead && !u.downed && !u.extracted); },
      });
    } catch (e) { console.warn("[triche] renforts", e); }
  }
  const say = (t) => { lastMsg = t; if (msgEl) { msgEl.textContent = t; } };
  const need = (cond, why) => { if (!cond) { say(why); return false; } return true; };

  const actions = [
    [$t("Ressources"), null],
    [$t("+1 000 supply (vaisseau)"), () => { const s = ship(); if (!need(s, $t("Pas en partie"))) return; s.supply = (s.supply || 0) + 1000; say($t("Supply du vaisseau : ") + Math.round(s.supply)); }],
    [$t("+1 000 supply (base au sol)"), () => { const f = G() && G().fob; if (!need(f, $t("Pas de base au sol"))) return; f.supply = (f.supply || 0) + 1000; say($t("Supply de la base : ") + Math.round(f.supply)); }],
    [$t("+5 000 crédits"), () => { const s = ship(); if (!need(s, $t("Pas en partie"))) return; s.credits = (s.credits || 0) + 5000; if ("crOk" in s) s.crOk = s.credits; say($t("Crédits : ") + Math.round(s.credits)); }],
    [$t("Nourriture au maximum"), () => { const s = ship(); if (!need(s, $t("Pas en partie"))) return; s.food = Math.max(s.food || 0, s.foodCap || 0); say($t("Nourriture : ") + Math.round(s.food)); }],
    [$t("Vaisseau"), null],
    [$t("Réparer le méga-vaisseau et le Kestrel"), () => { const s = ship(); if (!need(s, $t("Pas en partie"))) return; s.hull = 100; s.kestrelHp = 100; if (G()) G().kestrelHp = 100; say($t("Coque et Kestrel à 100 %")); }],
    [$t("Équipage et colonie"), null],
    [$t("+100 population du méga-vaisseau"), () => { const h = hub(); if (!need(h, $t("Pas en partie"))) return; h.pop = (h.pop || 0) + 100; say("Population : " + h.pop); }],
    [$t("Moral au maximum (équipage)"), () => { const h = hub(); if (!need(h, $t("Pas en partie"))) return; h.morale = 100; const m = G().campaign.crewMorale; if (m) { m.unpaid = false; m.unrest = 0; m.loss = 0; } for (const u of G().squad || []) if (typeof u.morale === "number") u.morale = 100; say($t("Moral à 100")); }],
    [$t("Recherche"), null],
    [$t("Débloquer toute la recherche"), () => { const h = hub(); if (!need(h && h.tech, $t("Pas en partie"))) return; let n = 0; for (const id of TECHS) if (!h.tech.done.includes(id)) { h.tech.done.push(id); n++; } h.tech.current = null; h.tech.queue = []; h.tech.progress = 0; say(n + $t(" technologie(s) débloquée(s)")); }],
    [$t("Diplomatie"), null],
    [$t("Réputation maximale avec tous"), () => { const f = factions(); if (!need(f.length, $t("Pas en partie"))) return; for (const x of f) { x.rep = 100; x.stance = "friendly"; x.war = false; } say($t("Réputation 100 avec ") + f.length + " factions"); }],
    [$t("Pacte avec tous (fin des guerres)"), () => { const f = factions(); if (!need(f.length, $t("Pas en partie"))) return; for (const x of f) { x.war = false; x.pact = true; if (x.stance === "war" || x.stance === "hostile") x.stance = "neutral"; if (x.rep < 0) x.rep = 0; } say($t("Pactes signés avec ") + f.length + " factions"); }],
    ["Base", null],
    [$t("Construction instantanée"), "build"],
    [$t("Aucune collision (construire partout, même en rouge)"), "nocol"],
    [$t("Terminer les constructions en cours"), () => { const n = finishAll(); say(n + $t(" bâtiment(s) terminé(s)")); }],
    [$t("Réparer tous les bâtiments"), () => { const f = G() && G().fob; if (!need(f, $t("Pas de base au sol"))) return; let n = 0; for (const s of f.structures || []) { if (s.built && !s.wrecked && s.hp < s.maxHp) { s.hp = s.maxHp; n++; } } say(n + $t(" bâtiment(s) réparé(s)")); }],
    [$t("Soldats"), null],
    [$t("Soigner l'escouade (sans réanimer)"), () => { const n = healAll(); say(n + $t(" soldat(s) soignés")); }],
    [$t("Mode dieu (escouade invincible)"), "god"],
    [$t("+1 niveau à toutes les compétences (max 5)"), () => { const sq = G() && G().squad; if (!need(sq && sq.length, $t("Pas d'escouade"))) return; let n = 0; for (const u of sq) { if (!u.skills) continue; for (const k of Object.keys(u.skills)) u.skills[k] = Math.min(5, (u.skills[k] || 0) + 1); u.xp = (u.xp || 0) + 100; n++; } say(n + $t(" soldat(s) améliorés")); }],
    [$t("Soigner les blessures de tous"), () => { const sq = G() && G().squad; if (!need(sq && sq.length, $t("Pas d'escouade"))) return; let n = 0; for (const u of sq) { if (u.dead || u._dead) continue; if (Array.isArray(u.wounds) && u.wounds.length) { u.wounds.length = 0; n++; } u.limp = 0; u.legHurt = 0; u.armHurt = 0; } say(n + $t(" soldat(s) soigné(s)")); }],
    [$t("Ressusciter les soldats tombés (en mission)"), () => { let n = 0; for (const u of (G() && G().squad) || []) { if (u.dead || u._dead || u.downed || u._downed) { u.dead = u._dead = u.downed = u._downed = false; if (u.maxHp) u.hp = u.maxHp; n++; } } say(n + $t(" soldat(s) relevé(s)")); }],
    ["Combat", null],
    [$t("Placer des Dropnauts (clic sur le terrain)"), "placeAlly"],
    [$t("Placer des ennemis (clic sur le terrain)"), "placeFoe"],
    [$t("Tuer tous les ennemis (en mission)"), () => { const g = G(); if (!need(g && g.enemies && g.enemies.length, $t("Aucun ennemi"))) return; let n = 0; for (const e of g.enemies.slice()) { if (e.alive === false || e.dead) continue; try { e.damage(1e6, null, g); n++; } catch (err) { try { e.hp = 0; e.alive = false; n++; } catch (_) {} } } say(n + $t(" ennemi(s) éliminé(s)")); }],
    [$t("Véhicules de combat"), null],
    ["", "vehSelect"],
    [$t("Placer pour moi (clic sur le terrain)"), "placeVehA"],
    [$t("Placer en ennemi (clic sur le terrain)"), "placeVehE"],
    [$t("Remplir les grenades"), () => { let n = 0; for (const u of friendly()) { if (typeof u.grenades === "number") { u.grenades = Math.max(u.grenades, 4); n++; } } say(n + $t(" soldat(s) réarmés en grenades")); }],
  ];

  // ===== VÉHICULES DE COMBAT : fonctions du jeu (spawnVehicle, liste VEHICLES) trouvées dans son module =====
  let VEH = null;
  async function chargerVehicules() {
    if (VEH) return VEH;
    try {
      const url = performance.getEntriesByType("resource").map((e) => e.name).find((n) => /\/assets\/boot-[^/?#]+\.js$/.test(n));
      if (!url) return null;
      const M = await import(url);
      for (const v of Object.values(M)) if (v && typeof v === "object" && typeof v.spawnVehicle === "function" && v.VEHICLES) { VEH = v; break; }
    } catch (e) { console.warn("[triche] véhicules", e); }
    if (VEH) render();
    return VEH;
  }
  const SOUTIEN = new Set(["dozer", "fieldSupply"]);
  function vehiculesCombat() {
    const V = VEH && VEH.VEHICLES; if (!V) return [];
    return Object.entries(V).filter(([k, d]) => d && (d.weapon || d.weapon2) && !SOUTIEN.has(k) && !/^civ/.test(k))
      .map(([k, d]) => ({ k, nom: d.name || k, ennemi: !!d.hostileOnly, mod: k.includes(":") }))
      .sort((a, b) => (a.ennemi - b.ennemi) || (a.mod - b.mod) || a.nom.localeCompare(b.nom, "fr"));
  }
  function placeVehicle(pt, camp) {
    const g = G();
    if (!VEH) { chargerVehicules(); return say($t("Liste des véhicules en chargement, réessayez")); }
    const kind = state.vehKind, def = VEH.VEHICLES[kind];
    if (!def) return say($t("Véhicule inconnu"));
    if (camp === "friendly" && def.hostileOnly) return say(def.name + $t(" : réservé aux ennemis, placez-le en ennemi"));
    const opts = { yaw: Math.random() * Math.PI * 2 };
    if (camp === "hostile") { opts.crewed = true; if (typeof VEH.hostileBrain === "function") opts.brain = VEH.hostileBrain; }
    const v = VEH.spawnVehicle(g, kind, camp, pt.x, pt.z, opts);
    if (!v) return say($t("Le jeu a refusé ce véhicule ici"));
    if (camp === "hostile") { v.calm = false; v.neutral = false; if (v.ai) v.ai.calm = false; }
    say((v.name || def.name) + (camp === "friendly" ? $t(" placé (montez des soldats dedans)") : $t(" ennemi placé")));
  }

  function friendly() {
    const g = G(); if (!g) return [];
    return (g.units || []).filter((u) => u && u.side === "friendly" && !u.dead && !u._dead && !u.civilian);
  }
  function healAll() {
    let n = 0;
    for (const u of friendly()) {
      if (u.downed || u._downed) continue;
      if (typeof u.maxHp === "number") { u.hp = u.maxHp; n++; }
      if ("bleed" in u) u.bleed = 0;
    }
    return n;
  }
  // Aucune collision : la base du jeu juge un emplacement avec blockReason() (rouge = une raison, vert = aucune).
  // On l'enveloppe sur l'objet base : tant que l'option est active, il n'y a jamais de raison de bloquer.
  function patchNoCollision() {
    const f = G() && G().fob;
    if (!f || typeof f.blockReason !== "function" || f.__trichePasDeCollision) return;
    const orig = f.blockReason;
    f.blockReason = function (...args) { return state.nocol ? null : orig.apply(this, args); };
    f.__trichePasDeCollision = true;
  }
  function finishAll() {
    const f = G() && G().fob; if (!f || typeof f.finish !== "function") return 0;
    let n = 0;
    for (const s of f.structures || []) {
      if (s.built || s.wrecked || s.kind === "clearLZ") continue;
      if (!(s.progress > 0) && !s.placed && s.spent === 0) { /* pas encore commencé : on le termine quand même */ }
      try { s.progress = 1; f.finish(s); s.online = true; n++; } catch (e) { /* ignore */ }
    }
    return n;
  }
  function randomRecruitName(squad) {
    const roster = squad || [];
    const used = new Set(roster.map((u) => String(u && u.name || "").toUpperCase()));
    const surnames = new Set();
    for (const u of roster) {
      const match = String(u && u.name || "").toUpperCase().match(/([A-Z][A-Z'-]{2,})$/);
      if (match) surnames.add(match[1]);
    }
    // Dropnauts portent un indicatif au format « B. RAUTIO ». Reprend les
    // noms de famille déjà présents dans le roster, avec une initiale tirée au sort.
    const fallback = ["RAUTIO", "KADE", "STARLING", "FERRANTE", "HALVORSDOTTIR", "WHITCOMBE", "VANTONGEREN", "RAVENSWORTH"];
    const pool = Array.from(surnames);
    if (!pool.length) pool.push(...fallback);
    for (let attempt = 0; attempt < 200; attempt++) {
      const initial = String.fromCharCode(65 + Math.floor(Math.random() * 26));
      const surname = pool[Math.floor(Math.random() * pool.length)];
      const name = initial + ". " + surname;
      if (!used.has(name)) return name;
    }
    // Garde un nom distinct même si un roster inhabituel contient déjà
    // toutes les combinaisons initiale/nom de famille tirées.
    return String.fromCharCode(65 + Math.floor(Math.random() * 26)) + ". DROPNAUT" + Math.floor(Math.random() * 10000);
  }
  function groundAt(ev) {
    const g = G(); if (!g || !g.pr || !g.nav) return null;
    const r = g.pr.canvas.getBoundingClientRect();
    const p = g.pr.screenToGround(ev.clientX - r.left, ev.clientY - r.top);
    if (!p || !isFinite(p.x) || !isFinite(p.z)) return null;
    const c = g.nav.nearestFree(p.x, p.z, 6);
    if (!c) return null;
    return { x: g.nav.minX + c[0] + 0.5, z: g.nav.minZ + c[1] + 0.5 };
  }
  function placeAlly(pt) {
    const g = G();
    if (!g || typeof g.addRecruit !== "function") return say($t("Impossible de créer un Dropnaut ici"));
    placed++;

    // Rôles valides dans le jeu; alterne les renforts pour éviter une série de Riflemen.
    const roles = ["medic", "engineer", "recon", "gunner", "leader", "rifleman"];
    const role = roles[(placed - 1) % roles.length];
    const ranks = { medic: "Pvt.", engineer: "Spc.", recon: "Pvt.", gunner: "Cpl.", leader: "Sgt.", rifleman: "Pvt." };
    const recruitName = randomRecruitName(g.squad);
    const profile = {
      name: recruitName,
      role,
      rank: ranks[role],
      veteran: false,
      deployments: 0,
      kills: 0,
      traits: [],
      history: $t("Renfort appelé par le menu de triche."),
      recruitedVia: "cheat",
    };
    const u = g.addRecruit(profile);
    if (!u) { placed--; return say($t("Le jeu a refusé la recrue (effectif maximum ou mission non compatible)")); }

    // addRecruit peut régénérer le nom pendant la création : applique le nom après coup.
    u.name = recruitName;

    // Il reste dans le roster et dans l'escouade : c'est un vrai Dropnaut recruté.
    u.extracted = false;
    u.dead = u.downed = false;
    u.hp = u.maxHp || 100;
    u.x = pt.x; u.z = pt.z;
    if (u.pos && typeof u.pos.set === "function") u.pos.set(pt.x, 0, pt.z);
    if (u.mesh) { u.mesh.position.set(pt.x, 0, pt.z); u.mesh.rotation.x = 0; g.scene.add(u.mesh); }
    if (u.ring) g.scene.add(u.ring);
    u.deployments = (u.deployments || 0) + 1;
    u._renfort = true;
    g.units.push(u);
    if (typeof g.ui?.refreshRoster === "function") g.ui.refreshRoster();
    if (g.invalidateTargets) g.invalidateTargets();
    say(u.name + $t(" placé · rôle : ") + role);
  }
  function placeFoe(pt) {
    const g = G();
    if (typeof g.spawnEnemy !== "function") return say($t("Impossible ici"));
    g.spawnEnemy(pt.x, pt.z, { mode: "assault", fixed: true }, "raider");
    if (g.invalidateTargets) g.invalidateTargets();
    say($t("Ennemi placé"));
  }
  const onWorld = (e) => {
    if (!enPlacement()) return;
    if (!e.target || e.target.id !== "world") return;
    if (e.button === 2) { if (e.type === "pointerdown") { for (const k of PLACEMENTS) state[k] = false; render(); say($t("Placement arrêté")); } e.stopPropagation(); e.preventDefault(); return; }
    if (e.button !== 0) return;
    e.stopPropagation(); e.preventDefault();
    if (e.type !== "pointerdown") return;
    const g = G();
    if (!g || !g.active || !g.site) return say($t("Il faut être en mission au sol"));
    const pt = groundAt(e);
    if (!pt) return say($t("Pas de place à cet endroit"));
    try { state.placeAlly ? placeAlly(pt) : state.placeFoe ? placeFoe(pt) : placeVehicle(pt, state.placeVehA ? "friendly" : "hostile"); } catch (err) { say($t("Erreur : ") + err.message); }
  };
  for (const ev of ["pointerdown", "mousedown", "pointerup", "mouseup", "click", "contextmenu"]) addEventListener(ev, onWorld, true);
  addEventListener("keydown", (e) => { if (e.key === "Escape" && enPlacement()) { for (const k of PLACEMENTS) state[k] = false; render(); say($t("Placement arrêté")); } }, true);
  function setCursor() { const w = document.getElementById("world"); if (w) w.style.cursor = enPlacement() ? "crosshair" : ""; }

  function toggle(key) {
    if (PLACEMENTS.includes(key) && !state[key]) for (const k of PLACEMENTS) if (k !== key) state[k] = false;
    state[key] = !state[key];
    if ((key === "placeVehA" || key === "placeVehE") && !VEH) chargerVehicules();
    if (PLACEMENTS.includes(key)) say(state[key] ? $t("Cliquez sur le terrain · clic droit ou Échap pour arrêter") : $t("Placement arrêté"));
    if (key === "build") {
      clearInterval(buildTimer);
      if (state.build) buildTimer = setInterval(finishAll, 500);
      say($t("Construction instantanée : ") + (state.build ? $t("activée") : $t("désactivée")));
    }
    if (key === "nocol") {
      clearInterval(nocolTimer);
      if (state.nocol) { patchNoCollision(); nocolTimer = setInterval(patchNoCollision, 1000); } // la base change à chaque mission
      say($t("Aucune collision : ") + (state.nocol ? $t("activée — tout emplacement est valide") : $t("désactivée")));
    }
    if (key === "god") {
      clearInterval(godTimer);
      if (state.god) godTimer = setInterval(healAll, 300);
      say($t("Mode dieu : ") + (state.god ? $t("activé") : $t("désactivé")));
    }
    render();
  }

  // ===== PANNEAU (F8) : composants d'interface du jeu (ui-panel, ui-section, ui-toggle, ui-btn…) =====
  let corps = null;
  function build() {
    panel = document.createElement("section");
    panel.id = "triche-menu";
    panel.className = "ui-panel ui-panel--accent";
    panel.style.cssText = "position:fixed;top:64px;right:14px;z-index:2147483000;width:300px;max-height:calc(100vh - 90px);display:none";
    document.body.appendChild(panel);
    const st = document.createElement("style"); st.id = "triche-style";
    st.textContent = `#triche-menu .ui-toggle{justify-content:space-between;gap:12px}
#triche-menu .ui-toggle>span{order:-1;font:400 13px/1.3 var(--font-body,Barlow,sans-serif);text-transform:none;letter-spacing:0;color:var(--text-2,#c0cad0)}
#triche-menu .ui-toggle.is-on>span{color:var(--text-1,#eef2f3)}
#triche-menu .ui-panel__body > .ui-btn{white-space:normal;height:auto;min-height:26px;line-height:1.2;padding-top:5px;padding-bottom:5px;text-align:left}`;
    document.head.appendChild(st);
    render();
  }
  const bouton = (cls, html, clic, titre) => {
    const b = document.createElement("button"); b.type = "button"; b.className = cls; b.innerHTML = html; if (titre) b.title = titre;
    b.onclick = (e) => { e.stopPropagation(); try { clic(); } catch (err) { say($t("Erreur : ") + err.message); } };
    return b;
  };
  const esc = (t) => String(t).replace(/[&<>]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;" }[c]));
  function render() {
    setCursor();
    if (!panel) return;
    const defil = corps ? corps.scrollTop : 0;
    panel.innerHTML = "";
    const h = document.createElement("header"); h.className = "ui-panel__head";
    h.innerHTML = $t('<h3 class="ui-panel__title">Menu de triche</h3><span class="ui-kbd" style="margin-left:auto">F8</span>');
    h.appendChild(bouton("ui-btn ui-btn--ghost ui-btn--sm ui-btn--icon", "✕", () => { panel.style.display = "none"; }, $t("Fermer (F8)"))).style.marginLeft = "4px";
    panel.appendChild(h);
    corps = document.createElement("div"); corps.className = "ui-panel__body"; panel.appendChild(corps);
    let paire = null;
    for (const [label, act] of actions) {
      if (act === null) {
        const t = document.createElement("div"); t.className = "ui-section"; t.textContent = label;
        corps.appendChild(t); paire = null; continue;
      }
      if (act === "vehSelect") {
        const sel = document.createElement("select");
        sel.className = "ui-select ui-select--sm";
        sel.style.cssText = "display:block;width:100%;margin:3px 0 4px";
        const liste = vehiculesCombat();
        if (!liste.length) { const o = document.createElement("option"); o.textContent = $t("Chargement des véhicules…"); sel.append(o); chargerVehicules(); }
        const groupes = [[$t("Véhicules du jeu"), (v) => !v.ennemi && !v.mod], [$t("Véhicules de mod"), (v) => v.mod], [$t("Ennemis seulement"), (v) => v.ennemi]];
        for (const [titre, f] of groupes) {
          const l = liste.filter(f); if (!l.length) continue;
          const og = document.createElement("optgroup"); og.label = titre;
          for (const v of l) { const o = document.createElement("option"); o.value = v.k; o.textContent = v.nom; if (v.k === state.vehKind) o.selected = true; og.append(o); }
          sel.append(og);
        }
        sel.onchange = () => { state.vehKind = sel.value; say($t("Véhicule choisi : ") + sel.options[sel.selectedIndex].textContent); };
        for (const ev of ["keydown", "keyup"]) sel.addEventListener(ev, (e) => e.stopPropagation());
        corps.appendChild(sel); continue;
      }
      // placer un véhicule : deux boutons côte à côte (pour moi en jaune, en ennemi en rouge)
      if (act === "placeVehA" || act === "placeVehE") {
        if (!paire) { paire = document.createElement("div"); paire.className = "ui-btns"; paire.style.cssText = "display:flex;gap:6px;margin:3px 0"; corps.appendChild(paire); }
        const on = state[act], court = act === "placeVehA" ? $t("Placer pour moi") : $t("Placer en ennemi");
        const b = bouton("ui-btn ui-btn--sm " + (act === "placeVehA" ? "ui-btn--primary" : "ui-btn--danger") + (on ? " is-on" : ""), esc(on ? "✓ " + court : court), () => toggle(act), label + (on ? $t(" (actif : clic sur le terrain, clic droit ou Échap pour arrêter)") : ""));
        b.style.flex = "1"; b.setAttribute("aria-pressed", on);
        paire.appendChild(b); continue;
      }
      paire = null;
      if (typeof act === "string") {
        const on = !!state[act];
        const b = bouton("ui-toggle" + (on ? " is-on" : ""), "<i></i><span>" + esc(label) + "</span>", () => toggle(act));
        b.setAttribute("role", "switch"); b.setAttribute("aria-checked", on);
        b.style.cssText = "display:flex;width:100%;margin:4px 0;text-align:left";
        corps.appendChild(b); continue;
      }
      const b = bouton("ui-btn ui-btn--sm ui-btn--block ui-btn--left", esc(label), act);
      b.style.cssText = "width:100%;justify-content:flex-start;margin:3px 0";
      corps.appendChild(b);
    }
    const pied = document.createElement("footer"); pied.className = "ui-panel__foot"; pied.style.justifyContent = "flex-start";
    msgEl = document.createElement("span"); msgEl.className = "ui-label"; msgEl.style.cssText = "min-height:16px;color:var(--amber-hi, #e4b21e)";
    msgEl.textContent = lastMsg || $t("Prêt");
    pied.appendChild(msgEl); panel.appendChild(pied);
    corps.scrollTop = defil;
  }
  addEventListener("keydown", (e) => {
    if (e.key !== "F8") return;
    e.preventDefault(); e.stopPropagation();
    if (!panel) build();
    if (panel.style.display === "none") { render(); panel.style.display = "flex"; } else panel.style.display = "none";
  }, true);
  for (const ev of ["mousedown", "pointerdown", "pointerup", "mouseup", "wheel"]) {
    addEventListener(ev, (e) => { if (panel && panel.contains(e.target)) e.stopPropagation(); }, true);
  }
}
