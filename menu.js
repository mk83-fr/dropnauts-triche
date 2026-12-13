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
    ["Ressources", null],
    ["+1 000 supply (vaisseau)", () => { const s = ship(); if (!need(s, "Pas en partie")) return; s.supply = (s.supply || 0) + 1000; say("Supply du vaisseau : " + Math.round(s.supply)); }],
    ["+1 000 supply (base au sol)", () => { const f = G() && G().fob; if (!need(f, "Pas de base au sol")) return; f.supply = (f.supply || 0) + 1000; say("Supply de la base : " + Math.round(f.supply)); }],
    ["+5 000 crédits", () => { const s = ship(); if (!need(s, "Pas en partie")) return; s.credits = (s.credits || 0) + 5000; if ("crOk" in s) s.crOk = s.credits; say("Crédits : " + Math.round(s.credits)); }],
    ["Nourriture au maximum", () => { const s = ship(); if (!need(s, "Pas en partie")) return; s.food = Math.max(s.food || 0, s.foodCap || 0); say("Nourriture : " + Math.round(s.food)); }],
    ["Vaisseau", null],
    ["Réparer le méga-vaisseau et le Kestrel", () => { const s = ship(); if (!need(s, "Pas en partie")) return; s.hull = 100; s.kestrelHp = 100; if (G()) G().kestrelHp = 100; say("Coque et Kestrel à 100 %"); }],
    ["Équipage et colonie", null],
    ["+100 population du méga-vaisseau", () => { const h = hub(); if (!need(h, "Pas en partie")) return; h.pop = (h.pop || 0) + 100; say("Population : " + h.pop); }],
    ["Moral au maximum (équipage)", () => { const h = hub(); if (!need(h, "Pas en partie")) return; h.morale = 100; const m = G().campaign.crewMorale; if (m) { m.unpaid = false; m.unrest = 0; m.loss = 0; } for (const u of G().squad || []) if (typeof u.morale === "number") u.morale = 100; say("Moral à 100"); }],
    ["Recherche", null],
    ["Débloquer toute la recherche", () => { const h = hub(); if (!need(h && h.tech, "Pas en partie")) return; let n = 0; for (const id of TECHS) if (!h.tech.done.includes(id)) { h.tech.done.push(id); n++; } h.tech.current = null; h.tech.queue = []; h.tech.progress = 0; say(n + " technologie(s) débloquée(s)"); }],
    ["Diplomatie", null],
    ["Réputation maximale avec tous", () => { const f = factions(); if (!need(f.length, "Pas en partie")) return; for (const x of f) { x.rep = 100; x.stance = "friendly"; x.war = false; } say("Réputation 100 avec " + f.length + " factions"); }],
    ["Pacte avec tous (fin des guerres)", () => { const f = factions(); if (!need(f.length, "Pas en partie")) return; for (const x of f) { x.war = false; x.pact = true; if (x.stance === "war" || x.stance === "hostile") x.stance = "neutral"; if (x.rep < 0) x.rep = 0; } say("Pactes signés avec " + f.length + " factions"); }],
    ["Base", null],
    ["Construction instantanée", "build"],
    ["Aucune collision (construire partout, même en rouge)", "nocol"],
    ["Terminer les constructions en cours", () => { const n = finishAll(); say(n + " bâtiment(s) terminé(s)"); }],
    ["Réparer tous les bâtiments", () => { const f = G() && G().fob; if (!need(f, "Pas de base au sol")) return; let n = 0; for (const s of f.structures || []) { if (s.built && !s.wrecked && s.hp < s.maxHp) { s.hp = s.maxHp; n++; } } say(n + " bâtiment(s) réparé(s)"); }],
    ["Soldats", null],
    ["Soigner l'escouade (sans réanimer)", () => { const n = healAll(); say(n + " soldat(s) soignés"); }],
    ["Mode dieu (escouade invincible)", "god"],
    ["+1 niveau à toutes les compétences (max 5)", () => { const sq = G() && G().squad; if (!need(sq && sq.length, "Pas d'escouade")) return; let n = 0; for (const u of sq) { if (!u.skills) continue; for (const k of Object.keys(u.skills)) u.skills[k] = Math.min(5, (u.skills[k] || 0) + 1); u.xp = (u.xp || 0) + 100; n++; } say(n + " soldat(s) améliorés"); }],
    ["Soigner les blessures de tous", () => { const sq = G() && G().squad; if (!need(sq && sq.length, "Pas d'escouade")) return; let n = 0; for (const u of sq) { if (u.dead || u._dead) continue; if (Array.isArray(u.wounds) && u.wounds.length) { u.wounds.length = 0; n++; } u.limp = 0; u.legHurt = 0; u.armHurt = 0; } say(n + " soldat(s) soigné(s)"); }],
    ["Ressusciter les soldats tombés (en mission)", () => { let n = 0; for (const u of (G() && G().squad) || []) { if (u.dead || u._dead || u.downed || u._downed) { u.dead = u._dead = u.downed = u._downed = false; if (u.maxHp) u.hp = u.maxHp; n++; } } say(n + " soldat(s) relevé(s)"); }],
    ["Combat", null],
    ["Placer des Dropnauts (clic sur le terrain)", "placeAlly"],
    ["Placer des ennemis (clic sur le terrain)", "placeFoe"],
    ["Tuer tous les ennemis (en mission)", () => { const g = G(); if (!need(g && g.enemies && g.enemies.length, "Aucun ennemi")) return; let n = 0; for (const e of g.enemies.slice()) { if (e.alive === false || e.dead) continue; try { e.damage(1e6, null, g); n++; } catch (err) { try { e.hp = 0; e.alive = false; n++; } catch (_) {} } } say(n + " ennemi(s) éliminé(s)"); }],
    ["Véhicules de combat", null],
    ["", "vehSelect"],
    ["Placer pour moi (clic sur le terrain)", "placeVehA"],
    ["Placer en ennemi (clic sur le terrain)", "placeVehE"],
    ["Remplir les grenades", () => { let n = 0; for (const u of friendly()) { if (typeof u.grenades === "number") { u.grenades = Math.max(u.grenades, 4); n++; } } say(n + " soldat(s) réarmés en grenades"); }],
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
    if (!VEH) { chargerVehicules(); return say("Liste des véhicules en chargement, réessayez"); }
    const kind = state.vehKind, def = VEH.VEHICLES[kind];
    if (!def) return say("Véhicule inconnu");
    if (camp === "friendly" && def.hostileOnly) return say(def.name + " : réservé aux ennemis, placez-le en ennemi");
    const opts = { yaw: Math.random() * Math.PI * 2 };
    if (camp === "hostile") { opts.crewed = true; if (typeof VEH.hostileBrain === "function") opts.brain = VEH.hostileBrain; }
    const v = VEH.spawnVehicle(g, kind, camp, pt.x, pt.z, opts);
    if (!v) return say("Le jeu a refusé ce véhicule ici");
    if (camp === "hostile") { v.calm = false; v.neutral = false; if (v.ai) v.ai.calm = false; }
    say((v.name || def.name) + (camp === "friendly" ? " placé (montez des soldats dedans)" : " ennemi placé"));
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
    if (!g || typeof g.addRecruit !== "function") return say("Impossible de créer un Dropnaut ici");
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
      history: "Renfort appelé par le menu de triche.",
      recruitedVia: "cheat",
    };
    const u = g.addRecruit(profile);
    if (!u) { placed--; return say("Le jeu a refusé la recrue (effectif maximum ou mission non compatible)"); }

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
    say(u.name + " placé · rôle : " + role);
  }
  function placeFoe(pt) {
    const g = G();
    if (typeof g.spawnEnemy !== "function") return say("Impossible ici");
    g.spawnEnemy(pt.x, pt.z, { mode: "assault", fixed: true }, "raider");
    if (g.invalidateTargets) g.invalidateTargets();
    say("Ennemi placé");
  }
  const onWorld = (e) => {
    if (!enPlacement()) return;
    if (!e.target || e.target.id !== "world") return;
    if (e.button === 2) { if (e.type === "pointerdown") { for (const k of PLACEMENTS) state[k] = false; render(); say("Placement arrêté"); } e.stopPropagation(); e.preventDefault(); return; }
    if (e.button !== 0) return;
    e.stopPropagation(); e.preventDefault();
    if (e.type !== "pointerdown") return;
    const g = G();
    if (!g || !g.active || !g.site) return say("Il faut être en mission au sol");
    const pt = groundAt(e);
    if (!pt) return say("Pas de place à cet endroit");
    try { state.placeAlly ? placeAlly(pt) : state.placeFoe ? placeFoe(pt) : placeVehicle(pt, state.placeVehA ? "friendly" : "hostile"); } catch (err) { say("Erreur : " + err.message); }
  };
  for (const ev of ["pointerdown", "mousedown", "pointerup", "mouseup", "click", "contextmenu"]) addEventListener(ev, onWorld, true);
  addEventListener("keydown", (e) => { if (e.key === "Escape" && enPlacement()) { for (const k of PLACEMENTS) state[k] = false; render(); say("Placement arrêté"); } }, true);
  function setCursor() { const w = document.getElementById("world"); if (w) w.style.cursor = enPlacement() ? "crosshair" : ""; }

  function toggle(key) {
    if (PLACEMENTS.includes(key) && !state[key]) for (const k of PLACEMENTS) if (k !== key) state[k] = false;
    state[key] = !state[key];
    if ((key === "placeVehA" || key === "placeVehE") && !VEH) chargerVehicules();
    if (PLACEMENTS.includes(key)) say(state[key] ? "Cliquez sur le terrain · clic droit ou Échap pour arrêter" : "Placement arrêté");
    if (key === "build") {
      clearInterval(buildTimer);
      if (state.build) buildTimer = setInterval(finishAll, 500);
      say("Construction instantanée : " + (state.build ? "activée" : "désactivée"));
    }
    if (key === "nocol") {
      clearInterval(nocolTimer);
      if (state.nocol) { patchNoCollision(); nocolTimer = setInterval(patchNoCollision, 1000); } // la base change à chaque mission
      say("Aucune collision : " + (state.nocol ? "activée — tout emplacement est valide" : "désactivée"));
    }
    if (key === "god") {
      clearInterval(godTimer);
      if (state.god) godTimer = setInterval(healAll, 300);
      say("Mode dieu : " + (state.god ? "activé" : "désactivé"));
    }
    render();
  }

  function build() {
    panel = document.createElement("div");
    panel.id = "triche-menu";
    panel.style.cssText = "position:fixed;top:70px;right:20px;z-index:2147483000;width:290px;max-height:80vh;overflow:auto;" +
      "background:rgba(14,18,22,.96);border:1px solid #c9a24a;border-radius:6px;padding:10px 12px;font:13px/1.35 system-ui,sans-serif;color:#e8e2d0;display:none;box-shadow:0 8px 30px rgba(0,0,0,.6)";
    document.body.appendChild(panel);
    render();
  }
  function render() {
    setCursor();
    if (!panel) return;
    panel.innerHTML = "";
    const h = document.createElement("div");
    h.style.cssText = "display:flex;justify-content:space-between;align-items:center;margin-bottom:6px";
    h.innerHTML = '<b style="color:#c9a24a;letter-spacing:.08em">MENU DE TRICHE</b><span style="opacity:.6">F8</span>';
    panel.appendChild(h);
    for (const [label, act] of actions) {
      if (act === null) {
        const t = document.createElement("div");
        t.textContent = label.toUpperCase();
        t.style.cssText = "margin:8px 0 3px;font-size:11px;opacity:.6;letter-spacing:.1em";
        panel.appendChild(t); continue;
      }
      if (act === "vehSelect") {
        const sel = document.createElement("select");
        sel.style.cssText = "display:block;width:100%;margin:2px 0;padding:4px 6px;border-radius:4px;border:1px solid #3a4048;background:#1d2329;color:inherit;font:inherit";
        const liste = vehiculesCombat();
        if (!liste.length) { const o = document.createElement("option"); o.textContent = "Chargement des véhicules…"; sel.append(o); chargerVehicules(); }
        const groupes = [["Véhicules du jeu", (v) => !v.ennemi && !v.mod], ["Véhicules de mod", (v) => v.mod], ["Ennemis seulement", (v) => v.ennemi]];
        for (const [titre, f] of groupes) {
          const l = liste.filter(f); if (!l.length) continue;
          const og = document.createElement("optgroup"); og.label = titre;
          for (const v of l) { const o = document.createElement("option"); o.value = v.k; o.textContent = v.nom; if (v.k === state.vehKind) o.selected = true; og.append(o); }
          sel.append(og);
        }
        sel.onchange = () => { state.vehKind = sel.value; say("Véhicule choisi : " + sel.options[sel.selectedIndex].textContent); };
        for (const ev of ["keydown", "keyup"]) sel.addEventListener(ev, (e) => e.stopPropagation());
        panel.appendChild(sel); continue;
      }
      const b = document.createElement("button");
      const on = typeof act === "string" && state[act];
      b.textContent = typeof act === "string" ? label + (on ? " : ON" : " : OFF") : label;
      b.style.cssText = "display:block;width:100%;margin:2px 0;padding:5px 8px;text-align:left;cursor:pointer;border-radius:4px;" +
        "border:1px solid " + (on ? "#7fbf6a" : "#3a4048") + ";background:" + (on ? "#24361f" : "#1d2329") + ";color:inherit;font:inherit";
      b.onclick = (e) => { e.stopPropagation(); try { typeof act === "string" ? toggle(act) : act(); } catch (err) { say("Erreur : " + err.message); } };
      panel.appendChild(b);
    }
    msgEl = document.createElement("div");
    msgEl.style.cssText = "margin-top:8px;min-height:18px;color:#c9a24a;font-size:12px";
    msgEl.textContent = lastMsg;
    panel.appendChild(msgEl);
  }
  addEventListener("keydown", (e) => {
    if (e.key !== "F8") return;
    e.preventDefault(); e.stopPropagation();
    if (!panel) build();
    panel.style.display = panel.style.display === "none" ? "block" : "none";
  }, true);
  for (const ev of ["mousedown", "pointerdown", "pointerup", "mouseup", "wheel"]) {
    addEventListener(ev, (e) => { if (panel && panel.contains(e.target)) e.stopPropagation(); }, true);
  }
}
