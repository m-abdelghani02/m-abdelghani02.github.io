/* Luna Ignis · tableau de bord formateur (concept).
   Every name and number below is fictional sample data generated in the page.
   The "analyse IA" text is pre-written from templates: no model, no network call. */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var $ = function (s, el) { return (el || document).querySelector(s); };
  var $$ = function (s, el) { return Array.prototype.slice.call((el || document).querySelectorAll(s)); };
  var esc = function (s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); };
  var fmt1 = function (v) { return v.toFixed(1).replace(".", ","); };
  var avg = function (a) { return a.length ? a.reduce(function (s, x) { return s + x; }, 0) / a.length : 0; };
  var clamp = function (v, a, b) { return Math.max(a, Math.min(b, v)); };

  /* ------------------------------------------------------------ reference data */
  var REF = new Date(2026, 10, 28); // fixed "today" so the sample data never drifts
  var DAY = 86400000;
  var dateFmt = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" });
  var dateLong = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long", year: "numeric" });
  var dayStr = function (daysAgo) { return dateFmt.format(new Date(REF.getTime() - daysAgo * DAY)); };

  var EXT = { eau: "Eau pulvérisée", mousse: "Mousse", poudre: "Poudre ABC", co2: "CO2" };
  var SCN = [
    { id: "a", name: "Entrepôt logistique · Incendie & fumées", cls: "Classe A · Propagation", desc: "Départ de feu sur zone de stockage palettes avec montée de fumée épaisse et risque de propagation vers les racks voisins.", ok: ["eau", "mousse", "poudre"], agents: "Eau pulvérisée, mousse, poudre ABC", threats: ["Propagation rapide aux racks", "Fumée dense & visibilité réduite", "Reprise sous palettes"] },
    { id: "b", name: "Atelier hydrocarbures · Fuite & nappe", cls: "Classe B · Fuite active", desc: "Rupture de fût de solvant enflammé alimenté par une fuite active, avec vapeurs inflammables et risque d'éclatement thermique.", ok: ["mousse", "poudre", "co2"], agents: "Mousse, poudre ABC, CO2", threats: ["Vanne de fuite à isoler", "Nappe mobile au sol", "Échauffement fût voisin"] },
    { id: "e", name: "Local TGBT · Arc électrique", cls: "Électrique · Sous tension", desc: "Court-circuit dans une armoire haute tension avec arcs électriques intermittents, fumées corrosives et arrêt d'urgence à déclencher.", ok: ["co2", "poudre"], agents: "CO2, poudre ABC", threats: ["Arc électrique actif", "Coupure d'urgence requise", "Conductivité fatale à l'eau"] },
    { id: "f", name: "Cuisine industrielle · Huile & hotte", cls: "Classe F · Embrasement", desc: "Surchauffe de friteuse professionnelle menaçant d'embraser la hotte d'extraction si l'alimentation n'est pas coupée rapidement.", ok: ["mousse", "poudre", "co2"], agents: "Mousse, poudre ABC, CO2", threats: ["Projection violente (boil-over)", "Embrasement de la hotte", "Énergie cuisson active"] },
    { id: "t", name: "Site industriel · Crise multi-risques", cls: "Multi-risques · Chrono", desc: "Scénario évolutif combinant foyer électrique, fuite inflammable, perte d'éclairage et alarme évacuation sous pression temporelle.", ok: ["eau", "mousse", "poudre", "co2"], agents: "Choix dynamique selon menace", threats: ["Double foyer évolutif", "Coupure éclairage & fumée", "Arbitrage extinction / évacuation"] }
  ];
  var scnById = {}; SCN.forEach(function (s, i) { s.no = i + 1; scnById[s.id] = s; });

  var STORY = {
    a: { place: "Entrepôt logistique, allée C (hauteur 8 m)", start: "Un départ de feu sur palettes de carton dégage une fumée dense qui descend rapidement vers la zone de circulation et menace le rack de stockage adjacent.", steps: ["Déclencher l'alarme et vérifier l'issue de secours dans le dos", "Choisir eau pulvérisée, mousse ou poudre ABC", "Attaquer la base des flammes en restant sous la couche de fumée", "Balayer et refroidir les braises pour empêcher toute reprise thermique"], trap: "Rester debout dans la fumée ou viser le haut des flammes laisse le feu atteindre le rack voisin.", time: "4 min" },
    b: { place: "Zone rétention & atelier de maintenance", start: "Un fût de solvant percé alimente une nappe enflammée qui progresse vers un second fût sous pression thermique.", steps: ["Fermer la vanne d'alimentation / isoler la source si accessible", "Sélectionner mousse (prioritaire), poudre ABC ou CO2", "Rester en amont des vapeurs sans jamais marcher dans la nappe", "Former un tapis de mousse continu de l'avant vers l'arrière"], trap: "Utiliser l'eau projette le solvant enflammé et accélère l'échauffement du fût voisin.", time: "5 min" },
    e: { place: "Local technique TGBT · Armoire 400 V", start: "Une armoire électrique en surcharge produit des arcs électriques, une fumée âcre et un début de feu dans le chemin de câbles.", steps: ["Actionner le bouton d'arrêt d'urgence électrique à l'entrée du local", "Sélectionner un extincteur CO2 (ou poudre ABC)", "Respecter la distance de sécurité (> 1 m) sans contact métallique", "Surveiller la baisse de température et ventiler sans réarmer"], trap: "Projeter de l'eau ou s'approcher avant coupure expose directement à l'électrisation.", time: "4 min" },
    f: { place: "Cuisine centrale · Ligne de friture", start: "Une friteuse industrielle surchauffée s'embrase brusquement ; la chaleur monte vers les filtres gras de la hotte d'extraction.", steps: ["Couper immédiatement l'alimentation gaz/électrique et l'extraction", "Ne jamais tenter de déplacer la cuve d'huile en feu", "Étouffer avec couvercle / couverture anti-feu ou agent adapté à distance", "Vérifier l'absence de reprise dans le conduit de hotte"], trap: "Verser de l'eau provoque une vaporisation explosive (boil-over) projetant l'huile enflammée.", time: "3 min 30" },
    t: { place: "Hall industriel complet · Scénario dynamique", start: "Un court-circuit déclenche un feu près d'un bidon de solvant ; l'éclairage principal tombe sur secours, l'alarme sonne et la fumée s'épaissit.", steps: ["Évaluer les menaces actives et sécuriser la coupure d'urgence", "Prioriser l'agent compatible multi-risques (CO2 / poudre ABC)", "Traiter le foyer principal tout en surveillant l'évolution de la fumée", "Déclencher l'évacuation immédiate si le seuil critique est dépassé"], trap: "Sous stress, saisir le premier extincteur venu sans analyser la double menace aggrave la crise.", time: "5 min max" }
  };

  var GESTURES = [
    { k: "alerte", n: "Alerte & mise en sécurité", err: "Alarme ou coupure oubliée" },
    { k: "agent", n: "Choix de l'agent", err: "Mauvais agent choisi" },
    { k: "extinction", n: "Maîtrise du foyer", err: "Extinction incomplète" },
    { k: "securisation", n: "Sécurisation & évacuation", err: "Zone non sécurisée après action" }
  ];
  var ERR_AGENT = "Mauvais agent choisi";
  // typical mistake of each scenario, so the error lists differ from one scenario to another
  var SIGNATURE = {
    a: "Visée trop haute",
    b: "Nappe mal couverte",
    e: "Trop près de l'équipement",
    f: "Jet trop violent sur l'huile",
    t: "Hésitation sur l'agent"
  };
  var ERR_FAR = "Trop loin du feu";

  // fictional people; the first five match the dashboard shown in the showcase video
  var GROUPS = [
    { id: "atelier-b", name: "Atelier sécurité B", bias: null, people: [
      { n: "Amina B.", skill: .92, last: { s: "f", score: 96, ago: 0 }, g: [100, 96, 94, 92] },
      { n: "Yacine K.", skill: .6, last: { s: "e", score: 76, ago: 0 }, g: [100, 82, 90, 58] },
      { n: "Sofia R.", skill: .82, last: { s: "b", score: 88, ago: 1 }, g: [100, 88, 86, 84] },
      { n: "Karim D.", skill: .88, last: { s: "t", score: 92, ago: 1 }, g: [100, 92, 90, 88] },
      { n: "Lina M.", skill: .45, last: { s: "a", score: 64, ago: 2 }, g: [96, 62, 84, 55] },
      { n: "Nassim T.", skill: .7 }, { n: "Meriem A.", skill: .78 }, { n: "Hugo L.", skill: .52 },
      { n: "Rania S.", skill: .85 }, { n: "Walid F.", skill: .4, few: true }, { n: "Inès C.", skill: .74 }, { n: "Samir H.", skill: .63 }
    ] },
    { id: "cuisine", name: "Équipe cuisine centrale", bias: "f", people: [
      { n: "Leïla O.", skill: .8 }, { n: "Mehdi Z.", skill: .55 }, { n: "Chloé P.", skill: .9 }, { n: "Farid N.", skill: .48 },
      { n: "Sarah G.", skill: .72 }, { n: "Anis B.", skill: .66, few: true }, { n: "Yasmine D.", skill: .84 }, { n: "Omar R.", skill: .58 }
    ] },
    { id: "maintenance", name: "Maintenance électrique", bias: "e", people: [
      { n: "Djamel S.", skill: .76 }, { n: "Nora K.", skill: .88 }, { n: "Bilal M.", skill: .5 },
      { n: "Julie T.", skill: .69 }, { n: "Rayan A.", skill: .81, few: true }, { n: "Kenza L.", skill: .6 }
    ] }
  ];

  /* ------------------------------------------------------------ sample generator (seeded) */
  function rng(seed) {
    return function () {
      seed |= 0; seed = seed + 0x6D2B79F5 | 0;
      var t = Math.imul(seed ^ seed >>> 15, 1 | seed);
      t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
      return ((t ^ t >>> 14) >>> 0) / 4294967296;
    };
  }
  var slug = function (s) { return s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().replace(/[^a-z]+/g, "-").replace(/-$/, ""); };

  function build(group, gi) {
    var R = rng(1307 + gi * 7919);
    return group.people.map(function (p, pi) {
      var g = p.g || [
        clamp(Math.round(78 + p.skill * 24 + R() * 6), 60, 100),
        clamp(Math.round(48 + p.skill * 46 + (R() - .5) * 18), 40, 100),
        clamp(Math.round(52 + p.skill * 44 + (R() - .5) * 14), 40, 100),
        clamp(Math.round(42 + p.skill * 50 + (R() - .5) * 20), 35, 100)
      ];
      var gest = {}; GESTURES.forEach(function (x, i) { gest[x.k] = g[i]; });
      var n = p.few ? 1 + Math.floor(R() * 2) : 4 + Math.floor(R() * 5);
      var days = [];
      for (var i = 0; i < n; i++) days.push(2 + Math.floor(R() * 54));
      days.sort(function (a, b) { return b - a; });
      if (p.last) days[days.length - 1] = p.last.ago;
      if (p.few) days = days.map(function (d) { return Math.min(d, 12); });
      var gAvg = avg(g);
      var sessions = days.map(function (ago, i) {
        var isLast = i === days.length - 1;
        var s;
        if (isLast && p.last) s = scnById[p.last.s];
        else if (group.bias && R() < .45) s = scnById[group.bias];
        else s = SCN[Math.floor(R() * SCN.length)];
        var good = s.id === "t" || R() < .55 + p.skill * .42;
        if (isLast && p.last) good = p.last.score >= 70 || s.id === "t";
        var wrong = Object.keys(EXT).filter(function (k) { return s.ok.indexOf(k) < 0; });
        var ext = good ? s.ok[Math.floor(R() * s.ok.length)] : wrong[Math.floor(R() * wrong.length)];
        var week = 7 - Math.min(7, Math.floor(ago / 7));
        var score = clamp(Math.round(gAvg - 17 + week * 3.2 + R() * 8 - (good ? 0 : 16)), 31, 100);
        if (isLast && p.last) score = p.last.score;
        var errors = [];
        if (!good) errors.push(ERR_AGENT);
        GESTURES.forEach(function (x) { if (gest[x.k] < 80 && R() < (1 - gest[x.k] / 100) * .7) errors.push(x.err); });
        if (SIGNATURE[s.id] && R() < .55 - p.skill * .25) errors.push(SIGNATURE[s.id]);
        if (R() < .1 + (1 - p.skill) * .15) errors.push(ERR_FAR);
        if (score >= 95) errors = [];
        return { ago: ago, week: week, scn: s.id, ext: ext, good: good, score: score, errors: errors, react: 3.6 + (1 - p.skill) * 5 + R() * 1.6 };
      });
      var last = sessions[sessions.length - 1];
      var minG = Math.min.apply(null, g);
      var status = sessions.length < 3 ? "cours" : (last.score >= 80 && minG >= 70 ? "valide" : "revoir");
      return { id: slug(p.n) + "-" + pi, name: p.n, group: group, gest: gest, sessions: sessions, last: last, score: last.score, status: status, assigned: null };
    });
  }
  var DATA = {};
  GROUPS.forEach(function (g, i) { DATA[g.id] = build(g, i); });

  var STATUS = { valide: "Validé", revoir: "À revoir", cours: "En cours" };
  var initials = function (n) { return n.replace(/\./g, "").split(" ").map(function (x) { return x[0]; }).join(""); };

  /* ------------------------------------------------------------ simulated analysis (pre-written templates) */
  var GEST_TIPS = {
    alerte: "Oublie parfois de déclencher l'alarme ou la coupure d'urgence avant d'intervenir.",
    agent: "Hésite encore sur le choix de l'agent adapté face aux menaces multiples.",
    extinction: "La maîtrise du foyer reste incomplète : la reprise thermique survient trop vite.",
    securisation: "Doit encore améliorer le contrôle post-extinction et la sécurisation de la zone."
  };
  function analysis(t) {
    var byScn = {};
    t.sessions.forEach(function (s) { (byScn[s.scn] = byScn[s.scn] || []).push(s); });
    var weakScn = null, weakAvg = 101;
    Object.keys(byScn).forEach(function (k) { var a = avg(byScn[k].map(function (s) { return s.score; })); if (a < weakAvg) { weakAvg = a; weakScn = k; } });
    var wrongs = t.sessions.filter(function (s) { return !s.good; });
    var weakG = GESTURES.slice().sort(function (a, b) { return t.gest[a.k] - t.gest[b.k]; })[0];
    var parts = [], rec;
    if (t.status === "cours") {
      parts.push("Seulement " + t.sessions.length + " session" + (t.sessions.length > 1 ? "s" : "") + " pour l'instant : pas assez de données pour un bilan fiable.");
      rec = t.last.scn === "a" ? "b" : "a";
      parts.push("Recommandation : continuer avec le scénario « " + scnById[rec].name + " ».");
      return { text: parts.join(" "), rec: rec };
    }
    if (wrongs.length) {
      var w = wrongs[wrongs.length - 1];
      parts.push("A choisi un agent inadapté (" + EXT[w.ext].replace(/^(Eau|Mousse)/, function (m) { return m.toLowerCase(); }) + ") sur « " + scnById[w.scn].name + " »" + (wrongs.length > 1 ? ", " + wrongs.length + " fois sur " + t.sessions.length + " sessions." : "."));
    }
    if (t.gest[weakG.k] < 75) parts.push(GEST_TIPS[weakG.k]);
    if (t.status === "valide" && !parts.length) {
      parts.push("Objectifs validés et bon agent choisi à chaque session récente.");
      rec = "t";
      parts.push("Recommandation : passer le scénario multi-risques pour confirmer le niveau.");
    } else {
      rec = wrongs.length ? wrongs[wrongs.length - 1].scn : weakScn;
      if (rec === "t") rec = weakScn === "t" ? "a" : weakScn;
      parts.push("Recommandation : refaire le scénario « " + scnById[rec].name + " » avant la prochaine session.");
    }
    return { text: parts.join(" "), rec: rec };
  }

  /* ------------------------------------------------------------ state */
  var state = {
    group: GROUPS[0].id,
    view: "vue",
    q: "", status: "tous", sort: "score-desc",
    scnFilter: "tous", res: "toutes", limit: 20
  };
  var people = function () { return DATA[state.group]; };
  var allSessions = function () {
    var out = [];
    people().forEach(function (t) { t.sessions.forEach(function (s) { out.push({ s: s, t: t }); }); });
    return out.sort(function (a, b) { return a.s.ago - b.s.ago || b.s.score - a.s.score; });
  };

  /* ------------------------------------------------------------ small renderers */
  var avatar = function (t, hot) { return '<span class="avatar' + (hot ? " hot" : "") + '" aria-hidden="true">' + esc(initials(t.name)) + "</span>"; };
  var bar = function (v, cls) { return '<span class="track" aria-hidden="true"><i class="' + (cls || "") + '" style="width:' + v + '%"></i></span>'; };
  var scoreCell = function (v) { return '<div class="score">' + bar(v, v < 80 ? "hot" : "ok") + "<b>" + v + "</b></div>"; };
  var gestCell = function (t) {
    return '<span class="gest" role="img" aria-label="Objectifs : ' + GESTURES.map(function (g) { return g.n + (t.gest[g.k] >= 70 ? " validé" : " à travailler"); }).join(", ") + '">' +
      GESTURES.map(function (g) { return '<i class="' + (t.gest[g.k] >= 70 ? "" : "ko") + '" title="' + g.n + " " + t.gest[g.k] + '"></i>'; }).join("") + "</span>";
  };
  var statusCell = function (t) {
    return '<span class="status status--' + t.status + '">' + STATUS[t.status] + "</span>" +
      (t.assigned ? '<span class="assigned mono">Assigné : ' + esc(scnById[t.assigned].name) + "</span>" : "");
  };
  var whoCell = function (t) { return '<div class="who">' + avatar(t) + '<button type="button" class="who__btn" data-open="' + t.id + '">' + esc(t.name) + "</button></div>"; };

  /* ------------------------------------------------------------ views */
  var VIEWS = {};

  VIEWS.vue = { title: "Vue d'ensemble", render: function () {
    var ppl = people();
    var recent = allSessions().filter(function (x) { return x.s.ago < 30; });
    var active = {}; recent.forEach(function (x) { active[x.t.id] = 1; });
    var weeks = [];
    for (var w = 0; w < 8; w++) {
      var ws = allSessions().filter(function (x) { return x.s.week === w; }).map(function (x) { return x.s.score; });
      weeks.push(ws.length ? Math.round(avg(ws)) : (weeks[w - 1] || 60));
    }
    var mean = Math.round(avg(recent.map(function (x) { return x.s.score; })));
    var goodPct = Math.round(100 * recent.filter(function (x) { return x.s.good; }).length / Math.max(1, recent.length));
    var react = avg(recent.map(function (x) { return x.s.react; }));
    var delta = weeks[7] - weeks[0];

    var errCount = {};
    recent.forEach(function (x) { x.s.errors.forEach(function (e) { errCount[e] = (errCount[e] || 0) + 1; }); });
    var errs = Object.keys(errCount).map(function (k) { return { k: k, v: Math.round(100 * errCount[k] / recent.length) }; })
      .sort(function (a, b) { return b.v - a.v; }).slice(0, 4);
    var errMax = errs.length ? errs[0].v : 1;

    var latest = ppl.slice().sort(function (a, b) { return a.last.ago - b.last.ago || b.score - a.score; }).slice(0, 5);

    return '' +
      '<section class="kpis" aria-label="Indicateurs sur 30 jours">' +
        kpi("Sessions · 30 jours", recent.length, "", Object.keys(active).length + " stagiaires actifs sur " + ppl.length) +
        kpi("Score moyen", mean, "/100", (delta >= 0 ? "+" : "") + delta + " pts en 8 semaines", true) +
        kpi("Bon agent du premier coup", goodPct, "%", "sur les 5 scénarios") +
        kpi("Temps de réaction moyen", fmt1(react), " s", "du départ de feu au premier jet") +
      "</section>" +
      '<div class="duo">' +
        '<section class="card chart" aria-labelledby="ch-t"><div class="card__head"><h2 class="card__title" id="ch-t">Progression du groupe</h2><p class="card__sub mono">Score moyen par semaine · 8 semaines</p></div>' +
          chart(weeks) +
          '<p class="visually-hidden">Score moyen par semaine, de S1 à S8 : ' + weeks.join(", ") + ".</p></section>" +
        '<section class="card" aria-labelledby="er-t"><div class="card__head"><h2 class="card__title" id="er-t">Erreurs les plus fréquentes</h2><p class="card__sub mono">Part des sessions · 30 jours</p></div>' +
          (errs.length ? '<ul class="bars">' + errs.map(function (e, i) {
            return '<li><div class="bar__row"><span>' + esc(e.k) + '</span><b class="' + (i ? "" : "hot") + '">' + e.v + " %</b></div>" + bar(Math.round(100 * e.v / errMax), i ? "" : "hot") + "</li>";
          }).join("") + "</ul>" : '<p class="empty">Aucune erreur relevée.</p>') +
        "</section>" +
      "</div>" +
      '<section class="card" aria-labelledby="rc-t"><div class="card__head"><h2 class="card__title" id="rc-t">Derniers stagiaires en session</h2><a class="btn" href="#stagiaires">Tous les stagiaires</a></div>' +
        '<div class="table-wrap"><table class="tbl"><thead><tr><th scope="col">Stagiaire</th><th scope="col" class="col-opt">Scénario</th><th scope="col">Score</th><th scope="col" class="col-opt">Objectifs</th><th scope="col">Statut</th></tr></thead><tbody>' +
        latest.map(function (t) {
          return '<tr class="is-click" data-row="' + t.id + '"><td>' + whoCell(t) + '</td><td class="muted col-opt">' + esc(scnById[t.last.scn].name) + "</td><td>" + scoreCell(t.score) + '</td><td class="col-opt">' + gestCell(t) + "</td><td>" + statusCell(t) + "</td></tr>";
        }).join("") + "</tbody></table></div></section>";
  } };

  function kpi(label, v, unit, note, hot) {
    return '<div class="card kpi' + (hot ? " kpi--hot" : "") + '"><p class="mono">' + label + '</p><p class="kpi__v">' + v + '<span class="kpi__u">' + unit + '</span></p><p class="kpi__n">' + note + "</p></div>";
  }

  function chart(vals) {
    var W = 720, H = 190, L = 34, T = 14, lo = 40, hi = 100;
    var x = function (i) { return L + i * (W - L - 16) / (vals.length - 1); };
    var y = function (v) { return T + (hi - v) / (hi - lo) * (H - T); };
    var pts = vals.map(function (v, i) { return [x(i), y(v)]; });
    var d = pts.map(function (p, i) { return (i ? "L" : "M") + p[0].toFixed(1) + "," + p[1].toFixed(1); }).join(" ");
    var grid = [40, 60, 80, 100].map(function (v) { return '<line class="chart__grid" x1="' + L + '" x2="' + W + '" y1="' + y(v) + '" y2="' + y(v) + '"/><text class="chart__lab" x="0" y="' + (y(v) + 4) + '">' + v + "</text>"; }).join("");
    var lastP = pts[pts.length - 1];
    return '<svg viewBox="0 0 ' + W + " " + (H + 34) + '" role="img" aria-label="Courbe du score moyen du groupe sur 8 semaines, de ' + vals[0] + " à " + vals[7] + ' sur 100">' + grid +
      '<path class="chart__area" d="' + d + " L" + lastP[0] + "," + H + " L" + pts[0][0] + "," + H + ' Z"/>' +
      '<path class="chart__line" pathLength="1" style="stroke-dasharray:1;--len:1" d="' + d + '"/>' +
      pts.map(function (p, i) { return '<circle class="chart__dot" cx="' + p[0] + '" cy="' + p[1] + '" r="5"><title>S' + (i + 1) + " : " + vals[i] + '</title></circle><text class="chart__lab" text-anchor="middle" x="' + p[0] + '" y="' + (H + 26) + '">S' + (i + 1) + "</text>" + (i < 7 ? '<text class="chart__val" text-anchor="middle" x="' + p[0] + '" y="' + (p[1] - 12) + '">' + vals[i] + "</text>" : ""); }).join("") +
      '<g class="chart__tag" transform="translate(' + (lastP[0] - 92) + "," + (lastP[1] + 14) + ')"><rect width="84" height="28" rx="7"/><text x="42" y="19" text-anchor="middle">' + vals[7] + " / 100</text></g></svg>";
  }

  VIEWS.stagiaires = { title: "Stagiaires", render: function () {
    var ppl = people();
    var counts = { tous: ppl.length, valide: 0, revoir: 0, cours: 0 };
    ppl.forEach(function (t) { counts[t.status]++; });
    var q = state.q.trim().toLowerCase();
    var list = ppl.filter(function (t) { return (state.status === "tous" || t.status === state.status) && (!q || t.name.toLowerCase().indexOf(q) >= 0); });
    var sorters = {
      "score-desc": function (a, b) { return b.score - a.score; },
      "score-asc": function (a, b) { return a.score - b.score; },
      "nom": function (a, b) { return a.name.localeCompare(b.name, "fr"); },
      "recent": function (a, b) { return a.last.ago - b.last.ago; }
    };
    list.sort(sorters[state.sort]);
    var arrow = state.sort === "score-desc" ? "↓" : state.sort === "score-asc" ? "↑" : "";
    var segs = [["tous", "Tous"], ["valide", "Validé"], ["revoir", "À revoir"], ["cours", "En cours"]];
    return '<section class="card" aria-labelledby="st-t"><h2 class="visually-hidden" id="st-t">Liste des stagiaires</h2>' +
      '<div class="toolbar">' +
        '<label class="field"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><circle cx="7" cy="7" r="5"/><path d="M11 11l3.5 3.5"/></svg><span class="visually-hidden">Rechercher un stagiaire</span><input type="search" id="q" placeholder="Rechercher un nom" value="' + esc(state.q) + '" autocomplete="off"></label>' +
        '<div class="seg" role="group" aria-label="Filtrer par statut">' + segs.map(function (s) { return '<button type="button" data-status="' + s[0] + '" aria-pressed="' + (state.status === s[0]) + '">' + s[1] + " (" + counts[s[0]] + ")</button>"; }).join("") + "</div>" +
        '<label class="field"><span class="mono">Trier</span><select id="sort">' +
          [["score-desc", "Score décroissant"], ["score-asc", "Score croissant"], ["nom", "Nom (A à Z)"], ["recent", "Dernière session"]].map(function (o) { return '<option value="' + o[0] + '"' + (state.sort === o[0] ? " selected" : "") + ">" + o[1] + "</option>"; }).join("") +
        "</select></label>" +
        '<p class="count mono" aria-live="polite">' + list.length + " stagiaire" + (list.length > 1 ? "s" : "") + " affiché" + (list.length > 1 ? "s" : "") + "</p>" +
      "</div>" +
      (list.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th scope="col">Stagiaire</th><th scope="col" class="col-opt">Sessions</th><th scope="col" class="col-opt">Dernier scénario</th>' +
        '<th scope="col" aria-sort="' + (arrow ? (arrow === "↓" ? "descending" : "ascending") : "none") + '"><button type="button" class="th-btn" id="sort-score">Score <span aria-hidden="true">' + arrow + '</span><span class="visually-hidden">, changer l\'ordre</span></button></th>' +
        '<th scope="col" class="col-opt">Objectifs</th><th scope="col">Statut</th><th scope="col" class="col-opt">Dernière session</th></tr></thead><tbody>' +
        list.map(function (t) {
          return '<tr class="is-click" data-row="' + t.id + '"><td>' + whoCell(t) + '</td><td class="num col-opt">' + t.sessions.length + '</td><td class="muted col-opt">' + esc(scnById[t.last.scn].name) + "</td><td>" + scoreCell(t.score) + '</td><td class="col-opt">' + gestCell(t) + "</td><td>" + statusCell(t) + '</td><td class="num muted col-opt">' + dayStr(t.last.ago) + "</td></tr>";
        }).join("") + "</tbody></table></div>" : '<p class="empty">Aucun stagiaire ne correspond à cette recherche.</p>') +
      "</section>";
  } };

  VIEWS.sessions = { title: "Sessions", render: function () {
    var all = allSessions().filter(function (x) {
      return (state.scnFilter === "tous" || x.s.scn === state.scnFilter) &&
        (state.res === "toutes" || (state.res === "ok" ? x.s.score >= 80 : x.s.score < 80));
    });
    var shown = all.slice(0, state.limit);
    return '<p class="intro">Chaque ligne correspond à une session passée dans le casque. Le score et les erreurs viennent du bilan de fin de scénario.</p>' +
      '<section class="card" aria-labelledby="se-t"><h2 class="visually-hidden" id="se-t">Liste des sessions</h2><div class="toolbar">' +
        '<label class="field"><span class="mono">Scénario</span><select id="scn-filter"><option value="tous">Tous</option>' + SCN.map(function (s) { return '<option value="' + s.id + '"' + (state.scnFilter === s.id ? " selected" : "") + ">" + s.name + "</option>"; }).join("") + "</select></label>" +
        '<div class="seg" role="group" aria-label="Filtrer par résultat">' + [["toutes", "Toutes"], ["ok", "Réussies (80 et plus)"], ["ko", "Sous 80"]].map(function (r) { return '<button type="button" data-res="' + r[0] + '" aria-pressed="' + (state.res === r[0]) + '">' + r[1] + "</button>"; }).join("") + "</div>" +
        '<p class="count mono" aria-live="polite">' + all.length + " session" + (all.length > 1 ? "s" : "") + "</p>" +
      "</div>" +
      (all.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th scope="col">Date</th><th scope="col">Stagiaire</th><th scope="col" class="col-opt">Scénario</th><th scope="col" class="col-opt">Extincteur</th><th scope="col">Score</th><th scope="col" class="col-opt">Erreurs</th></tr></thead><tbody>' +
        shown.map(function (x) {
          return "<tr><td class=\"num muted\">" + dayStr(x.s.ago) + "</td><td>" + whoCell(x.t) + '</td><td class="col-opt">' + esc(scnById[x.s.scn].name) + '</td><td class="col-opt"><span class="chip' + (x.s.good ? "" : " hot") + '">' + EXT[x.s.ext] + (x.s.good ? "" : " · inadapté") + "</span></td><td>" + scoreCell(x.s.score) + '</td><td class="col-opt">' +
            (x.s.errors.length ? '<div class="chips">' + x.s.errors.map(function (e) { return '<span class="chip' + (e === ERR_AGENT ? " hot" : "") + '">' + esc(e) + "</span>"; }).join("") + "</div>" : '<span class="muted">Aucune</span>') + "</td></tr>";
        }).join("") + "</tbody></table></div>" +
        (all.length > shown.length ? '<button type="button" class="btn more" id="more">Afficher ' + Math.min(20, all.length - shown.length) + " de plus</button>" : "")
        : '<p class="empty">Aucune session pour ce filtre.</p>') +
      "</section>";
  } };

  VIEWS.scenarios = { title: "Scénarios", render: function () {
    var all = allSessions();
    return '<p class="intro">Scénarios complets d\'intervention incendie avec menaces dynamiques (fumées, coupures d\'urgence, propagation et stress). Une session est validée à partir de 80 sur 100.</p>' +
      '<section class="card" aria-labelledby="sc-t"><h2 class="visually-hidden" id="sc-t">Scénarios et taux de réussite</h2>' +
      SCN.map(function (s) {
        var ss = all.filter(function (x) { return x.s.scn === s.id; }).map(function (x) { return x.s; });
        var rate = ss.length ? Math.round(100 * ss.filter(function (x) { return x.score >= 80; }).length / ss.length) : null;
        var ec = {}; ss.forEach(function (x) { x.errors.forEach(function (e) { ec[e] = (ec[e] || 0) + 1; }); });
        var top = Object.keys(ec).sort(function (a, b) { return ec[b] - ec[a]; })[0];
        return '<article class="scn"><span class="scn__no" aria-hidden="true">0' + s.no + "</span>" +
          '<div><h3 class="scn__name">' + s.name + ' <span class="muted mono" style="font-size:.6rem;color:var(--bone3)">' + s.cls + '</span></h3><p class="scn__desc">' + s.desc + '</p><div class="chips" style="margin-top:10px">' + s.threats.map(function (th) { return '<span class="chip hot">' + esc(th) + "</span>"; }).join("") + "</div></div>" +
          '<div class="scn__agents"><span class="scn__k mono">Agents adaptés</span>' + s.agents + "</div>" +
          '<div class="scn__err"><span class="scn__k mono">Erreur la plus fréquente</span>' + (top ? esc(top) : "Aucune") + "</div>" +
          '<p class="scn__rate' + (rate !== null && rate < 60 ? " hot" : "") + '">' + (rate === null ? "–" : rate + "<small>%</small>") + '<span class="scn__k mono" style="margin:6px 0 0">' + ss.length + " session" + (ss.length > 1 ? "s" : "") + (ss.length ? " · moy. " + Math.round(avg(ss.map(function (x) { return x.score; }))) : "") + "</span></p>" +
          '<details class="scn__more"><summary>Déroulé complet du scénario</summary><dl><div><dt class="mono">Environnement</dt><dd>' + STORY[s.id].place + '</dd></div><div><dt class="mono">Situation évolutive</dt><dd>' + STORY[s.id].start + '</dd></div><div><dt class="mono">Durée prévue</dt><dd>' + STORY[s.id].time + '</dd></div><div><dt class="mono">Protocole attendu</dt><dd><ol>' + STORY[s.id].steps.map(function (x) { return "<li>" + x + "</li>"; }).join("") + '</ol></dd></div><div><dt class="mono">Risque critique</dt><dd>' + STORY[s.id].trap + "</dd></div></dl></details>" +
          "</article>";
      }).join("") + "</section>";
  } };

  VIEWS.rapports = { title: "Rapports HSE", render: function () {
    var ppl = people(), g = GROUPS.filter(function (x) { return x.id === state.group; })[0];
    var all = allSessions();
    var mean = Math.round(avg(all.map(function (x) { return x.s.score; })));
    var valid = ppl.filter(function (t) { return t.status === "valide"; }).length;
    var toReview = ppl.filter(function (t) { return t.status === "revoir"; });
    var good = Math.round(100 * all.filter(function (x) { return x.s.good; }).length / Math.max(1, all.length));
    var from = new Date(REF.getTime() - 55 * DAY);
    return '<div class="report-tools"><button type="button" class="btn btn--red" data-soon="L\'export PDF" aria-disabled="true">Exporter en PDF<span class="visually-hidden"> (bientôt disponible)</span></button><button type="button" class="btn" data-soon="L\'envoi par e-mail" aria-disabled="true">Envoyer au responsable HSE<span class="visually-hidden"> (bientôt disponible)</span></button><span class="tag mono" style="margin-left:0">Export bientôt disponible</span></div>' +
      '<article class="paper" aria-labelledby="rp-t">' +
        '<p class="paper__kicker mono">Luna Ignis · Rapport HSE</p>' +
        '<h2 id="rp-t">Rapport de formation incendie</h2>' +
        '<dl class="paper__meta"><div><dt>Groupe</dt><dd>' + esc(g.name) + "</dd></div><div><dt>Période</dt><dd>" + dateFmt.format(from) + " au " + dateLong.format(REF) + "</dd></div><div><dt>Stagiaires</dt><dd>" + ppl.length + "</dd></div><div><dt>Sessions</dt><dd>" + all.length + "</dd></div></dl>" +
        "<h3>1. Synthèse</h3><p>" + valid + " stagiaire" + (valid > 1 ? "s ont" : " a") + " validé la formation sur " + ppl.length + ". Le score moyen sur la période est de " + mean + " sur 100. Le bon agent extincteur a été choisi du premier coup dans " + good + " % des sessions.</p>" +
        '<h3>2. Résultats par scénario</h3><div class="table-wrap"><table class="tbl"><thead><tr><th scope="col">Scénario</th><th scope="col">Sessions</th><th scope="col">Score moyen</th><th scope="col">Réussite</th></tr></thead><tbody>' +
        SCN.map(function (s) {
          var ss = all.filter(function (x) { return x.s.scn === s.id; }).map(function (x) { return x.s.score; });
          return "<tr><td>" + s.name + '</td><td class="num">' + ss.length + '</td><td class="num">' + (ss.length ? Math.round(avg(ss)) : "–") + '</td><td class="num">' + (ss.length ? Math.round(100 * ss.filter(function (v) { return v >= 80; }).length / ss.length) + " %" : "–") + "</td></tr>";
        }).join("") + "</tbody></table></div>" +
        "<h3>3. Stagiaires à revoir</h3>" + (toReview.length ? "<ul>" + toReview.map(function (t) { var a = analysis(t); return "<li><b>" + esc(t.name) + "</b> · dernier score " + t.score + " · à refaire : « " + scnById[t.assigned || a.rec].name + " »</li>"; }).join("") + "</ul>" : "<p>Aucun stagiaire à revoir sur la période.</p>") +
        "<h3>4. Observations</h3><p>Zone réservée aux remarques du formateur. Elle sera remplie à la main dans la version complète.</p>" +
        '<div class="sign"><div class="mono">Formateur · nom et signature</div><div class="mono">Responsable HSE · nom et signature</div></div>' +
      "</article>";
  } };

  /* ------------------------------------------------------------ routing + render */
  var main = $("#main"), title = $("#view-title");
  function render(opts) {
    opts = opts || {};
    var v = VIEWS[state.view];
    main.innerHTML = v.render();
    title.textContent = v.title;
    document.title = v.title + " · Tableau de bord formateur (concept) · Luna Ignis";
    $$(".side__nav a").forEach(function (a) { if (a.dataset.view === state.view) a.setAttribute("aria-current", "page"); else a.removeAttribute("aria-current"); });
    if (opts.animate && !reduce) {
      main.classList.remove("is-in"); void main.offsetWidth; main.classList.add("is-in");
      var ch = $(".chart", main); if (ch) ch.classList.add("is-drawn");
    }
    if (drawerId) { var row = $('[data-row="' + drawerId + '"]', main); if (row) row.classList.add("is-sel"); }
  }
  function route(focus) {
    var h = location.hash.replace("#", "");
    state.view = VIEWS[h] ? h : "vue";
    state.limit = 20;
    render({ animate: true });
    if (focus) title.focus({ preventScroll: true });
    window.scrollTo(0, 0);
  }
  window.addEventListener("hashchange", function () { route(true); });

  // group selector
  var groupSel = $("#group");
  groupSel.innerHTML = GROUPS.map(function (g) { return '<option value="' + g.id + '">' + esc(g.name) + " · " + DATA[g.id].length + " stagiaires</option>"; }).join("");
  groupSel.addEventListener("change", function () { state.group = groupSel.value; closeDrawer(true); render({ animate: true }); });

  // delegated interactions inside views
  main.addEventListener("click", function (e) {
    var t = e.target.closest("button, a, tr.is-click");
    if (!t) return;
    if (t.dataset.open) { openDrawer(t.dataset.open, t); return; }
    if (t.matches("tr.is-click")) { var b = $("[data-open]", t); if (b) openDrawer(b.dataset.open, b); return; }
    if (t.dataset.status) { state.status = t.dataset.status; render(); $('[data-status="' + state.status + '"]').focus(); return; }
    if (t.dataset.res) { state.res = t.dataset.res; state.limit = 20; render(); $('[data-res="' + state.res + '"]').focus(); return; }
    if (t.id === "sort-score") { state.sort = state.sort === "score-desc" ? "score-asc" : "score-desc"; render(); $("#sort-score").focus(); return; }
    if (t.id === "more") { var n = state.limit; state.limit += 20; render(); var rows = $$("tbody tr", main); if (rows[n]) { var f = $("[data-open]", rows[n]); if (f) f.focus(); } return; }
    if (t.dataset.soon) { toast(t.dataset.soon + " sera bientôt disponible. Cette démo n'envoie et n'enregistre rien."); }
  });
  main.addEventListener("input", function (e) {
    if (e.target.id === "q") {
      state.q = e.target.value; var pos = e.target.selectionStart; render(); var q = $("#q"); q.focus(); q.setSelectionRange(pos, pos);
    }
  });
  main.addEventListener("change", function (e) {
    if (e.target.id === "sort") { state.sort = e.target.value; render(); $("#sort").focus(); }
    if (e.target.id === "scn-filter") { state.scnFilter = e.target.value; state.limit = 20; render(); $("#scn-filter").focus(); }
  });
  $$("[data-soon]", $(".side")).forEach(function (b) { b.addEventListener("click", function () { toast(b.dataset.soon + " : bientôt disponible dans la version complète."); }); });

  /* ------------------------------------------------------------ drawer (trainee detail) */
  var drawer = $("#drawer"), scrim = $("#scrim"), drawerId = null, opener = null, typer = null;
  function findT(id) { return people().filter(function (t) { return t.id === id; })[0]; }

  function openDrawer(id, from) {
    var t = findT(id); if (!t) return;
    drawerId = id; opener = from || document.activeElement;
    var a = analysis(t);
    var r = 54, c = 2 * Math.PI * r;
    var hist = t.sessions.slice().reverse();
    drawer.innerHTML =
      '<button type="button" class="icon-btn drawer__close" id="d-close" aria-label="Fermer la fiche"><svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg></button>' +
      '<div class="drawer__head">' + avatar(t, true) + '<div><h2 class="drawer__name" id="drawer-name">' + esc(t.name) + '</h2><p class="drawer__meta mono">' + esc(t.group.name) + " · " + t.sessions.length + " session" + (t.sessions.length > 1 ? "s" : "") + " · dernière : " + esc(scnById[t.last.scn].name.toLowerCase()) + '</p></div></div>' +
      '<div class="drawer__score"><svg class="ring" width="140" height="140" viewBox="0 0 140 140" role="img" aria-label="Dernier score : ' + t.score + ' sur 100"><circle class="ring__bg" cx="70" cy="70" r="' + r + '" fill="none" stroke-width="11"/><circle class="ring__fg" id="ring" cx="70" cy="70" r="' + r + '" fill="none" stroke-width="11" stroke-linecap="round" stroke-dasharray="' + c.toFixed(1) + '" stroke-dashoffset="' + (reduce ? c * (1 - t.score / 100) : c).toFixed(1) + '" transform="rotate(-90 70 70)"/><text class="ring__v" x="70" y="78" text-anchor="middle">' + t.score + '</text><text class="ring__u" x="70" y="100" text-anchor="middle">/ 100</text></svg>' +
        '<div class="drawer__gest"><h3>Score par objectif</h3><ul class="bars">' + GESTURES.map(function (g, i) {
          var v = t.gest[g.k];
          return '<li><div class="bar__row"><span>0' + (i + 1) + " · " + g.n + '</span><b class="' + (v < 70 ? "hot" : "") + '">' + v + "</b></div>" + bar(v, v < 70 ? "hot" : "ok") + "</li>";
        }).join("") + "</ul></div></div>" +
      '<section class="ai" aria-labelledby="ai-k"><div class="ai__head"><p class="mono ai__k" id="ai-k">Analyse IA · Synthèse formateur</p><p class="mono ai__note">Mise à jour après session</p></div>' +
        '<p class="ai__text"><span class="visually-hidden">' + esc(a.text) + '</span><span aria-hidden="true" id="ai-typed"></span></p>' +
        '<div class="assign"><label class="field"><span class="mono">Scénario</span><select id="assign-scn">' + SCN.map(function (s) { return '<option value="' + s.id + '"' + ((t.assigned || a.rec) === s.id ? " selected" : "") + ">" + s.name + "</option>"; }).join("") + '</select></label><button type="button" class="btn btn--red" id="assign-btn">Assigner un scénario</button></div>' +
        '<p class="assign__now mono" id="assign-now">' + (t.assigned ? "Assigné : " + esc(scnById[t.assigned].name) : "") + "</p></section>" +
      '<section class="hist" aria-labelledby="hi-t"><h3 id="hi-t">Historique des sessions</h3><ol>' + hist.map(function (s) {
        return '<li><span class="hist__d mono">' + dayStr(s.ago) + '</span><span class="hist__s">' + esc(scnById[s.scn].name) + '<span class="hist__e">' + EXT[s.ext] + (s.good ? "" : " (inadapté)") + " · " + (s.errors.length ? esc(s.errors.join(", ").toLowerCase()) : "aucune erreur") + '</span></span><span class="hist__v' + (s.score < 80 ? " hot" : "") + '">' + s.score + "</span></li>";
      }).join("") + "</ol></section>";

    drawer.hidden = false; scrim.hidden = false;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(function () {
      drawer.classList.add("is-on"); scrim.classList.add("is-on");
      if (!reduce) setTimeout(function () { var rg = $("#ring"); if (rg) rg.style.strokeDashoffset = (c * (1 - t.score / 100)).toFixed(1); }, 120);
    });
    $$(".is-sel", main).forEach(function (x) { x.classList.remove("is-sel"); });
    var row = $('[data-row="' + id + '"]', main); if (row) row.classList.add("is-sel");
    $("#d-close").focus({ preventScroll: true });
    typeText(a.text);
  }

  function typeText(text) {
    clearInterval(typer);
    var out = $("#ai-typed");
    if (reduce) { out.textContent = text; return; }
    var i = 0; out.innerHTML = '<span class="caret"></span>';
    setTimeout(function () {
      typer = setInterval(function () {
        i = Math.min(text.length, i + 2);
        out.innerHTML = esc(text.slice(0, i)) + (i < text.length ? '<span class="caret"></span>' : "");
        if (i >= text.length) clearInterval(typer);
      }, 22);
    }, 450);
  }

  function closeDrawer(silent) {
    if (!drawerId) return;
    clearInterval(typer);
    var id = drawerId; drawerId = null;
    drawer.classList.remove("is-on"); scrim.classList.remove("is-on");
    document.body.style.overflow = "";
    $$(".is-sel", main).forEach(function (x) { x.classList.remove("is-sel"); });
    setTimeout(function () { if (!drawerId) { drawer.hidden = true; scrim.hidden = true; } }, reduce ? 0 : 450);
    if (silent) return;
    var back = opener && document.body.contains(opener) ? opener : $('[data-open="' + id + '"]', main);
    if (back) back.focus({ preventScroll: true }); else title.focus();
  }

  drawer.addEventListener("click", function (e) {
    if (e.target.closest("#d-close")) closeDrawer();
    if (e.target.closest("#assign-btn")) {
      var t = findT(drawerId), s = scnById[$("#assign-scn").value];
      t.assigned = s.id;
      $("#assign-now").textContent = "Assigné : " + s.name;
      render();
      opener = $('[data-open="' + t.id + '"]', main) || opener;
      toast("Scénario « " + s.name + " » assigné à " + t.name + ".");
    }
  });
  scrim.addEventListener("click", function () { closeDrawer(); });
  document.addEventListener("keydown", function (e) {
    if (!drawerId) return;
    if (e.key === "Escape") { e.preventDefault(); closeDrawer(); return; }
    if (e.key === "Tab") {
      var f = $$('button, select, input, a[href], [tabindex]:not([tabindex="-1"])', drawer).filter(function (x) { return !x.disabled && x.offsetParent !== null; });
      if (!f.length) return;
      var first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      else if (!drawer.contains(document.activeElement)) { e.preventDefault(); first.focus(); }
    }
  });

  /* ------------------------------------------------------------ toasts */
  var toasts = $("#toasts");
  function toast(msg) {
    var el = document.createElement("p");
    el.className = "toast"; el.textContent = msg;
    toasts.appendChild(el);
    while (toasts.children.length > 3) toasts.removeChild(toasts.firstChild);
    setTimeout(function () { el.classList.add("out"); setTimeout(function () { el.remove(); }, 320); }, 4200);
  }

  /* ------------------------------------------------------------ theme (shares the site's "theme" key) */
  var themeBtn = $("#theme-btn"), metaTheme = $('meta[name="theme-color"]');
  function syncTheme() {
    var light = root.dataset.theme === "light";
    themeBtn.setAttribute("aria-label", light ? "Passer au thème sombre" : "Passer au thème clair");
    metaTheme.setAttribute("content", light ? "#f0e9df" : "#120c0a");
  }
  themeBtn.addEventListener("click", function () {
    root.dataset.theme = root.dataset.theme === "light" ? "dark" : "light";
    try { localStorage.setItem("theme", root.dataset.theme); } catch (e) {}
    syncTheme();
  });
  window.addEventListener("storage", function (e) { if (e.key === "theme" && e.newValue) { root.dataset.theme = e.newValue; syncTheme(); } });
  syncTheme();

  route(false);

  /* ------------------------------------------------------------ interactive walkthrough (desktop & mobile) */
  var TOUR_KEY = "lunaxr_demo_tour_v1";
  var tourEl = $("#tour"), tourSpot = $("#tour-spot"), tourCard = $("#tour-card"),
      tourStep = $("#tour-step"), tourTitle = $("#tour-title"), tourBody = $("#tour-body"),
      tourDots = $("#tour-dots"), tourPrev = $("#tour-prev"), tourNext = $("#tour-next"),
      tourClose = $("#tour-close"), tourBackdrop = $("#tour-backdrop"), tourBtn = $("#tour-btn");

  var TOUR_STEPS = [
    {
      view: "vue",
      target: ".top__group",
      title: "Filtrer par équipe",
      body: "Changez de groupe (Atelier sécurité B, Cuisine centrale, Maintenance électrique) : tous les indicateurs, courbes et rapports se recalculent en direct."
    },
    {
      view: "vue",
      target: ".kpis",
      title: "Indicateurs clés sur 30 jours",
      body: "Suivez en un coup d'œil le volume de sessions VR, le score moyen du groupe, le choix du bon agent dès le premier essai et le temps de réaction."
    },
    {
      view: "vue",
      target: ".duo",
      title: "Progression & erreurs fréquentes",
      body: "Visualisez l'évolution du groupe sur 8 semaines et repérez les erreurs récurrentes à retravailler lors du prochain briefing."
    },
    {
      view: "vue",
      target: ".tbl tbody tr",
      title: "Suivi individuel des stagiaires",
      body: "Chaque ligne donne accès au bilan complet d'un stagiaire. Passons à l'étape suivante pour ouvrir une fiche en direct."
    },
    {
      view: "vue",
      openFirstDrawer: true,
      target: ".drawer",
      title: "Analyse IA & assignation rapide",
      body: "Retrouvez la synthèse automatique des points forts et axes d'amélioration, l'historique des sessions VR, et assignez un scénario ciblé en un clic."
    },
    {
      view: "scenarios",
      target: ".scn",
      title: "Scénarios dynamiques multi-risques",
      body: "Explorez les 5 situations industrielles réalistes (propagation, fuite active, arc électrique, huile, crise combinée) et leurs menaces actives."
    },
    {
      view: "rapports",
      target: ".report-tools",
      title: "Rapports HSE prêts à exporter",
      body: "Générez et imprimez en un clic un compte rendu officiel de conformité HSE incluant les scores du groupe et les actions recommandées."
    }
  ];

  var tourIdx = -1, tourTimer = null, tourTouchX = null;
  var isMobile = function () { return window.innerWidth <= 860; };

  function placeTour() {
    if (tourIdx < 0) return;
    var step = TOUR_STEPS[tourIdx];
    var el = $(step.target);
    if (!el || el.hidden || el.offsetParent === null) {
      tourSpot.style.opacity = "0";
      if (!isMobile()) {
        tourCard.style.left = Math.round((window.innerWidth - tourCard.offsetWidth) / 2) + "px";
        tourCard.style.top = Math.round((window.innerHeight - tourCard.offsetHeight) / 2) + "px";
      }
      return;
    }

    var r = el.getBoundingClientRect();
    var pad = step.openFirstDrawer ? 0 : 6;
    var left = Math.max(4, r.left - pad);
    var top = Math.max(4, r.top - pad);
    var width = Math.min(window.innerWidth - left - 4, r.width + pad * 2);
    var height = Math.min(window.innerHeight - top - 4, r.height + pad * 2);

    tourSpot.style.opacity = "1";
    tourSpot.style.left = left + "px";
    tourSpot.style.top = top + "px";
    tourSpot.style.width = Math.max(24, width) + "px";
    tourSpot.style.height = Math.max(24, height) + "px";

    if (isMobile()) {
      var targetCenterY = top + height / 2;
      var putTop = !step.openFirstDrawer && targetCenterY > window.innerHeight * 0.52;
      tourCard.classList.toggle("is-top", putTop);
      return;
    }

    tourCard.classList.remove("is-top");
    var cw = tourCard.offsetWidth || 352;
    var ch = tourCard.offsetHeight || 200;
    var gap = 16;
    var cx, cy;

    if (step.openFirstDrawer) {
      cx = Math.max(16, left - cw - gap);
      cy = Math.max(24, Math.min(window.innerHeight - ch - 24, 96));
    } else if (top + height + gap + ch <= window.innerHeight - 14) {
      cx = clamp(left, 16, window.innerWidth - cw - 16);
      cy = top + height + gap;
    } else if (top - gap - ch >= 14) {
      cx = clamp(left, 16, window.innerWidth - cw - 16);
      cy = top - gap - ch;
    } else if (left + width + gap + cw <= window.innerWidth - 14) {
      cx = left + width + gap;
      cy = clamp(top, 16, window.innerHeight - ch - 16);
    } else {
      cx = clamp(left - cw - gap, 16, window.innerWidth - cw - 16);
      cy = clamp(top, 16, window.innerHeight - ch - 16);
    }

    tourCard.style.left = Math.round(cx) + "px";
    tourCard.style.top = Math.round(cy) + "px";
  }

  function showTourStep(idx) {
    clearTimeout(tourTimer);
    tourIdx = clamp(idx, 0, TOUR_STEPS.length - 1);
    var step = TOUR_STEPS[tourIdx];

    if (!step.openFirstDrawer && drawerId) closeDrawer(true);

    if (state.view !== step.view) {
      location.hash = "#" + step.view;
      route(false);
    }

    if (step.openFirstDrawer && !drawerId) {
      var ppl = people();
      var pick = ppl.find(function (p) { return p.status === "revoir"; }) || ppl[0];
      if (pick) openDrawer(pick.id, null);
    }

    tourStep.textContent = String(tourIdx + 1).padStart(2, "0") + " / " + String(TOUR_STEPS.length).padStart(2, "0");
    tourTitle.textContent = step.title;
    tourBody.textContent = step.body;
    tourPrev.disabled = tourIdx === 0;
    tourNext.textContent = tourIdx === TOUR_STEPS.length - 1 ? "Terminer" : "Suivant";
    tourDots.innerHTML = TOUR_STEPS.map(function (_, i) {
      return '<span class="tour__dot' + (i === tourIdx ? " is-active" : "") + '"></span>';
    }).join("");

    tourTimer = setTimeout(function () {
      var el = $(step.target);
      if (el && !step.openFirstDrawer) {
        el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
      }
      placeTour();
      setTimeout(placeTour, reduce ? 0 : 280);
    }, step.openFirstDrawer ? (reduce ? 20 : 260) : 60);
  }

  function startTour() {
    tourEl.hidden = false;
    requestAnimationFrame(function () { tourEl.classList.add("is-on"); });
    showTourStep(0);
    tourNext.focus({ preventScroll: true });
  }

  function endTour() {
    if (tourIdx < 0) return;
    clearTimeout(tourTimer);
    tourIdx = -1;
    tourEl.classList.remove("is-on");
    if (drawerId) closeDrawer(true);
    setTimeout(function () { if (tourIdx < 0) tourEl.hidden = true; }, reduce ? 0 : 260);
  }

  if (tourBtn) tourBtn.addEventListener("click", startTour);
  if (tourPrev) tourPrev.addEventListener("click", function () { if (tourIdx > 0) showTourStep(tourIdx - 1); });
  if (tourNext) tourNext.addEventListener("click", function () { if (tourIdx < TOUR_STEPS.length - 1) showTourStep(tourIdx + 1); else endTour(); });
  if (tourClose) tourClose.addEventListener("click", endTour);
  if (tourBackdrop) tourBackdrop.addEventListener("click", endTour);

  window.addEventListener("resize", placeTour);
  window.addEventListener("scroll", placeTour, { passive: true });
  document.addEventListener("keydown", function (e) {
    if (tourIdx < 0) return;
    if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); endTour(); }
    else if (e.key === "ArrowRight") { e.preventDefault(); if (tourIdx < TOUR_STEPS.length - 1) showTourStep(tourIdx + 1); else endTour(); }
    else if (e.key === "ArrowLeft") { e.preventDefault(); if (tourIdx > 0) showTourStep(tourIdx - 1); }
  }, true);

  if (tourCard) {
    tourCard.addEventListener("touchstart", function (e) {
      if (e.touches && e.touches.length === 1) tourTouchX = e.touches[0].clientX;
    }, { passive: true });
    tourCard.addEventListener("touchend", function (e) {
      if (tourTouchX === null || !e.changedTouches || !e.changedTouches.length) return;
      var dx = e.changedTouches[0].clientX - tourTouchX;
      tourTouchX = null;
      if (Math.abs(dx) < 48) return;
      if (dx < 0) { if (tourIdx < TOUR_STEPS.length - 1) showTourStep(tourIdx + 1); else endTour(); }
      else if (tourIdx > 0) showTourStep(tourIdx - 1);
    }, { passive: true });
  }

  setTimeout(startTour, reduce ? 60 : 180);
})();
