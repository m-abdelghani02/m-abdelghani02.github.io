/* Shared behaviour: theme, language, nav, smooth scroll, reveals, 3D hand-off. */
(function () {
  "use strict";
  var root = document.documentElement;
  var reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  var params = new URLSearchParams(location.search);
  var isStatic = params.has("static");

  /* ---------- language ---------- */
  function applyLang(lang) {
    var dict = (window.I18N || {})[lang];
    if (!dict) return;
    root.lang = lang;
    document.querySelectorAll("[data-i18n]").forEach(function (el) {
      var v = dict[el.dataset.i18n];
      if (v != null) el.innerHTML = v;
    });
    document.querySelectorAll("[data-i18n-aria]").forEach(function (el) {
      var v = dict[el.dataset.i18nAria];
      if (v != null) el.setAttribute("aria-label", v);
    });
    document.querySelectorAll("[data-i18n-alt]").forEach(function (el) {
      var v = dict[el.dataset.i18nAlt];
      if (v != null) el.setAttribute("alt", v);
    });
    var t =document.querySelector("meta[name='page-title-" + lang + "']");
    if (t) document.title = t.content;
    syncTracks(lang);
  }
  // showcase video: captions stay off by default (users can enable them from the player CC button).
  function syncTracks() {
    document.querySelectorAll("video[data-showcase]").forEach(function (v) {
      for (var i = 0; i < v.textTracks.length; i++) {
        var tr = v.textTracks[i];
        if (tr.kind === "captions" || tr.kind === "subtitles") tr.mode = "disabled";
      }
      if (v._drawSubs) v._drawSubs();
    });
  }

  applyLang(root.lang === "en" ? "en" : "fr");
  document.querySelectorAll("[data-lang-toggle]").forEach(function (b) {
    b.addEventListener("click", function () {
      var next = root.lang === "en" ? "fr" : "en";
      try { localStorage.setItem("lang", next); } catch (e) {}
      applyLang(next);
      splitAll(true);
      if (window.ScrollTrigger) ScrollTrigger.refresh();
    });
  });

  /* ---------- theme ---------- */
  document.querySelectorAll("[data-theme-toggle]").forEach(function (b) {
    b.addEventListener("click", function () {
      var next = root.dataset.theme === "light" ? "dark" : "light";
      root.dataset.theme = next;
      try { localStorage.setItem("theme", next); } catch (e) {}
    });
  });

  /* ---------- nav ---------- */
  var nav = document.getElementById("nav");
  var menuBtn = document.querySelector("[data-menu]");
  function setMenu(open) {
    nav.classList.toggle("is-open", open);
    if (menuBtn) {
      menuBtn.setAttribute("aria-expanded", open);
      var d = window.I18N[root.lang === "en" ? "en" : "fr"];
      menuBtn.textContent = open ? d["nav.close"] : d["nav.menu"];
    }
  }
  if (menuBtn) {
    menuBtn.addEventListener("click", function () { setMenu(!nav.classList.contains("is-open")); });
    document.querySelectorAll("#menu a").forEach(function (a) { a.addEventListener("click", function () { setMenu(false); }); });
    addEventListener("keydown", function (e) { if (e.key === "Escape") setMenu(false); });
  }
  addEventListener("scroll", function () { nav.classList.toggle("is-scrolled", scrollY > 10); }, { passive: true });

  /* ---------- lazy videos (play only when visible) ---------- */
  var vids = document.querySelectorAll("video[data-lazy-video]");
  if ("IntersectionObserver" in window && !reduce) {
    var vio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting) { v.preload = "auto"; var p = v.play(); if (p) p.catch(function () {}); }
        else v.pause();
      });
    }, { rootMargin: "100px" });
    vids.forEach(function (v) { vio.observe(v); });
  }

  /* ---------- showcase video (starts only on request, with sound) ---------- */
  document.querySelectorAll("[data-film]").forEach(function (fig) {
    var v = fig.querySelector("video");
    var btn = fig.querySelector("[data-film-play]");
    var subs = fig.querySelector("[data-film-subs]");
    if (!v || !btn) return;
    function lang() { return root.lang === "en" ? "en" : "fr"; }
    v._drawSubs = function () {
      if (!subs) return;
      var txt = "";
      for (var i = 0; i < v.textTracks.length; i++) {
        var tr = v.textTracks[i];
        if (tr.mode === "hidden" && tr.activeCues && tr.activeCues.length) txt = tr.activeCues[0].text;
      }
      subs.textContent = "";
      if (txt) { var p = document.createElement("p"), s = document.createElement("span"); s.textContent = txt; p.appendChild(s); subs.appendChild(p); }
    };
    for (var i = 0; i < v.textTracks.length; i++) v.textTracks[i].addEventListener("cuechange", v._drawSubs);
    btn.addEventListener("click", function () {
      v.muted = false;
      v.controls = true;
      fig.classList.add("is-playing");
      var p = v.play(); if (p) p.catch(function () {});
      v.focus({ preventScroll: true });
    });
    v.addEventListener("play", function () { fig.classList.add("is-playing"); v.controls = true; });
    // version switch: the demo alone, or the demo followed by the dashboard concept
    var vbtns = fig.querySelectorAll("[data-film-version]");
    var dur = fig.querySelector("[data-film-dur]");
    vbtns.forEach(function (b) {
      b.addEventListener("click", function () {
        if (b.classList.contains("is-on")) return;
        vbtns.forEach(function (o) { o.classList.toggle("is-on", o === b); o.setAttribute("aria-pressed", o === b); });
        v.pause();
        var srcs = v.querySelectorAll("source");
        srcs[0].src = b.dataset.src + ".mp4";
        srcs[1].src = b.dataset.src + "-720.mp4";
        var trk = v.querySelector("track"); if (trk) trk.src = b.dataset.src + ".fr.vtt";
        v.poster = b.dataset.poster;
        if (dur) dur.textContent = b.dataset.dur;
        v.controls = false;
        fig.classList.remove("is-playing");
        if (subs) subs.textContent = "";
        v.load();
      });
    });
    v.addEventListener("loadedmetadata", function () { syncTracks(lang()); });
    ["fullscreenchange", "webkitfullscreenchange"].forEach(function (ev) { document.addEventListener(ev, function () { syncTracks(lang()); }); });
    syncTracks(lang());
  });

  /* ---------- 3D (lazy) ---------- */
  var hero = document.querySelector(".hero");
  function hasWebGL() {
    if (isStatic || reduce) return false;
    if (navigator.connection && navigator.connection.saveData) return false;
    try { var c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch (e) { return false; }
  }
  function can3D() { return !!(hero && hasWebGL()); }
  // layout variant 2 (big centred headset): ?v=2, remembered so links keep it
  var v2 = params.get("v") === "2" || (params.get("v") !== "1" && sessionStorage.getItem("v2") === "1");
  try { sessionStorage.setItem("v2", v2 ? "1" : "0"); } catch (e) {}
  if (v2) root.classList.add("v2");
  if (!can3D()) root.classList.add("no-3d");
  if (can3D()) {
    import(new URL("js/vr-hero.js?v=8", document.baseURI).href).then(function (m) {
      return m.mountVRHero(hero.querySelector(".hero__vr"), new URL("assets/models/quest3-touch-plus-right.glb", document.baseURI).href, new URL(v2 ? "assets/models/quest3-headset-hd.glb" : "assets/models/quest3-headset.glb", document.baseURI).href, { center: v2, leftModelUrl: new URL("assets/models/quest3-touch-plus-left.glb", document.baseURI).href });
    }).then(function () { hero.classList.add("has-vr"); }).catch(function (err) { console.warn("VR hero disabled:", err && err.message); });
  } else if (!hero && hasWebGL() && matchMedia("(pointer: fine)").matches && window.innerWidth > 900) {
    var base = document.querySelector("link[href*='css/site.css']");
    var rootUrl = base ? new URL("../", base.href).href : document.baseURI;
    import(new URL("js/vr-hero.js?v=8", rootUrl).href).then(function (m) {
      if (m.mountVRDock) return m.mountVRDock(new URL("assets/models/quest3-touch-plus-right.glb", rootUrl).href);
    }).catch(function (err) { console.warn("VR dock disabled:", err && err.message); });
  }

  /* ---------- VR headset immersion loader (Gemini Omni video + darkroom HUD UI) ---------- */
  function buildVisor(label, opts) {
    opts = opts || {};
    var el = document.querySelector(".vr-visor");
    if (el) el.remove();
    el = document.createElement("div");
    el.className = "vr-visor is-active";
    el.setAttribute("aria-hidden", "true");
    var sub = root.lang === "en" ? "LOADING" : "CHARGEMENT";
    var skipTxt = root.lang === "en" ? "Skip →" : "Passer →";
    el.innerHTML =
      (opts.videoUrl ? '<video class="vr-visor__video" src="' + opts.videoUrl + '" poster="' + (opts.posterUrl || "") + '" muted playsinline disablepictureinpicture preload="auto"></video>' : '') +
      '<div class="vr-visor__vignette"></div>' +
      '<div class="vr-visor__black"></div>' +
      '<div class="vr-visor__corners" aria-hidden="true"><span></span><span></span><span></span><span></span></div>' +
      '<div class="vr-visor__top">' +
        '<span class="vr-visor__sys"><span class="vr-visor__dot"></span><span>LunaXR</span></span>' +
        '<span class="vr-visor__top-r"><span class="vr-visor__spec">PC VR · Meta Quest</span>' + (opts.allowSkip ? '<button class="vr-visor__skip" type="button">' + skipTxt + '</button>' : '') + '</span>' +
      '</div>' +
      '<div class="vr-visor__hud">' +
        '<div class="vr-visor__meta"><span class="vr-visor__tag">' + sub + '</span><span class="vr-visor__pct">00%</span></div>' +
        (label ? '<span class="vr-visor__name">' + label + '</span>' : '') +
        '<span class="vr-visor__bar"><span class="vr-visor__fill"></span></span>' +
      '</div>';
    document.body.appendChild(el);
    return el;
  }

  function runVisorVideo(el, cfg) {
    var vid = el.querySelector(".vr-visor__video");
    var fill = el.querySelector(".vr-visor__fill");
    var tag = el.querySelector(".vr-visor__tag");
    var pct = el.querySelector(".vr-visor__pct");
    var corners = el.querySelector(".vr-visor__corners");
    var blk = el.querySelector(".vr-visor__black");
    var phases = cfg.phases;
    var done = false;
    var rafId = 0;
    var rate = cfg.rate || 3.1;
    var maxMs = cfg.maxMs || 3800;

    function finish() {
      if (done) return;
      done = true;
      cancelAnimationFrame(rafId);
      clearTimeout(guard);
      if (vid) { try { vid.pause(); } catch (e) {} }
      if (cfg.onDone) cfg.onDone();
    }

    var skipBtn = el.querySelector(".vr-visor__skip");
    if (skipBtn) skipBtn.addEventListener("click", finish);

    var guard = setTimeout(finish, maxMs);

    if (corners && window.gsap) {
      gsap.fromTo(corners, { scale: 1.06, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.55, ease: "expo.out" });
    }

    if (!vid) {
      if (fill && window.gsap) gsap.to(fill, { scaleX: 1, duration: 1.1, ease: "power2.inOut" });
      setTimeout(finish, 1200);
      return;
    }

    vid.playbackRate = rate;
    var pPlay = vid.play();
    if (pPlay && pPlay.catch) pPlay.catch(function () {});

    var startTs = performance.now();
    function tick() {
      if (done) return;
      var dur = (vid.duration && isFinite(vid.duration) && vid.duration > 0.5) ? vid.duration : 10.0;
      var p = Math.min(1, vid.currentTime > 0.02 ? (vid.currentTime / dur) : ((performance.now() - startTs) / (dur / rate * 1000)));
      // Smoothly ramp speed in the final tunnel pull
      if (p > 0.72 && vid.playbackRate < rate + 0.55) vid.playbackRate = rate + 0.55;
      if (fill) fill.style.transform = "scaleX(" + p.toFixed(3) + ")";
      if (pct) pct.textContent = String(Math.round(p * 100)).padStart(2, "0") + "%";
      if (tag && phases) {
        var idx = p < 0.30 ? 0 : (p < 0.72 ? 1 : 2);
        if (tag.textContent !== phases[idx]) tag.textContent = phases[idx];
      }
      // Subtle zoom-in on final warp pull (keeps mobile lenses uncropped during calibration, then pulls in)
      if (p > 0.74) {
        var wp = (p - 0.74) / 0.26;
        vid.style.transform = "scale(" + (1 + wp * 0.22).toFixed(3) + ")";
        if (cfg.fadeToBlack && blk) blk.style.opacity = Math.min(1, Math.max(0, (wp - 0.35) / 0.65)).toFixed(3);
      }
      if (p >= 0.985 || vid.ended) {
        finish();
        return;
      }
      rafId = requestAnimationFrame(tick);
    }
    vid.addEventListener("ended", finish);
    rafId = requestAnimationFrame(tick);
  }

  function initVisorTransitions() {
    if (reduce || isStatic || !window.gsap) return;
    var cssLink = document.querySelector("link[href*='css/site.css']");
    var siteRoot = cssLink ? new URL("../", cssLink.href).href : document.baseURI;
    var videoUrl = new URL("assets/video/vr-enter.mp4", siteRoot).href;
    var posterUrl = new URL("assets/video/vr-enter-poster.webp", siteRoot).href;
    var phases = root.lang === "en"
      ? ["LOADING", "LOADING", "OPENING"]
      : ["CHARGEMENT", "CHARGEMENT", "OUVERTURE"];

    // 1. Arrival reveal on project pages after headset navigation
    var entering = false;
    try {
      entering = sessionStorage.getItem("vr_visor_enter") === "1";
      if (entering) sessionStorage.removeItem("vr_visor_enter");
    } catch (e) {}
    if (entering) {
      var titleEl = document.querySelector("#p-title");
      var vIn = buildVisor(titleEl ? titleEl.textContent.trim() : "", { allowSkip: false });
      var blkIn = vIn.querySelector(".vr-visor__black");
      var hudIn = vIn.querySelector(".vr-visor__hud");
      var topIn = vIn.querySelector(".vr-visor__top");
      var fillIn = vIn.querySelector(".vr-visor__fill");
      var pctIn = vIn.querySelector(".vr-visor__pct");
      if (pctIn) pctIn.textContent = "100%";
      gsap.set(blkIn, { opacity: 1 });
      gsap.set(fillIn, { scaleX: 1 });
      var tlIn = gsap.timeline({ onComplete: function () { vIn.remove(); } });
      tlIn.to([hudIn, topIn], { opacity: 0, duration: 0.22, ease: "power2.in" }, 0.04)
          .to(vIn, { opacity: 0, duration: 0.52, ease: "expo.out" }, 0.08);
    }

    // 2. First-visit site intro on home page (once per session, or forced with ?intro=1)
    var forceIntro = params.get("intro") === "1";
    var introSeen = false;
    try { introSeen = sessionStorage.getItem("vr_intro_seen") === "1"; } catch (e) {}
    if (hero && !entering && (!introSeen || forceIntro) && !location.hash) {
      try { sessionStorage.setItem("vr_intro_seen", "1"); } catch (e) {}
      var vIntro = buildVisor("LunaXR", { videoUrl: videoUrl, posterUrl: posterUrl, allowSkip: true });
      var hudI = vIntro.querySelector(".vr-visor__hud");
      gsap.fromTo(hudI, { opacity: 0, y: 12 }, { opacity: 1, y: 0, duration: 0.38, ease: "power3.out" });
      runVisorVideo(vIntro, {
        phases: phases,
        rate: 3.3,
        maxMs: 3600,
        fadeToBlack: false,
        onDone: function () {
          gsap.to(vIntro, { opacity: 0, duration: 0.55, ease: "expo.out", onComplete: function () { vIntro.remove(); } });
        }
      });
    }

    // 3. Intercept clicks on project links for cinematic VR immersion transition
    document.querySelectorAll("a[href*='projects/'], a.p-next").forEach(function (a) {
      a.addEventListener("click", function (e) {
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        var href = a.getAttribute("href");
        if (!href || href.charAt(0) === "#") return;
        e.preventDefault();
        var roll = a.closest(".roll");
        var lbl = roll && roll.querySelector(".roll__name") ? roll.querySelector(".roll__name").textContent.trim()
          : (a.querySelector(".display") ? a.querySelector(".display").textContent.trim() : (a.getAttribute("aria-label") || "LunaXR"));
        var vOut = buildVisor(lbl, { videoUrl: videoUrl, posterUrl: posterUrl, allowSkip: false });
        var hudOut = vOut.querySelector(".vr-visor__hud");
        try { sessionStorage.setItem("vr_visor_enter", "1"); } catch (err) {}
        gsap.fromTo(vOut, { opacity: 0 }, { opacity: 1, duration: 0.26, ease: "power2.out" });
        gsap.fromTo(hudOut, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.36, ease: "power3.out", delay: 0.08 });
        runVisorVideo(vOut, {
          phases: phases,
          rate: 3.1,
          maxMs: 3800,
          fadeToBlack: true,
          onDone: function () { location.href = href; }
        });
      });
    });

    // Ensure browser back-button (bfcache) never leaves a visor stuck on screen
    addEventListener("pageshow", function (e) {
      if (e.persisted) {
        var stuck = document.querySelector(".vr-visor");
        if (stuck) stuck.remove();
      }
    });
  }

  /* ---------- interactive project gallery lightbox ---------- */
  function initGalleryLightbox() {
    var gallery = document.querySelector(".p-gallery");
    if (!gallery) return;
    var items = [];
    gallery.querySelectorAll(".frame").forEach(function (fig) {
      var img = fig.querySelector("img.frame__img");
      if (!img) return;
      fig.classList.add("is-zoomable");
      fig.setAttribute("tabindex", "0");
      fig.setAttribute("role", "button");
      var wrap = document.createElement("div");
      wrap.className = "frame__media";
      img.parentNode.insertBefore(wrap, img);
      wrap.appendChild(img);
      var icon = document.createElement("span");
      icon.className = "frame__zoom";
      icon.setAttribute("aria-hidden", "true");
      icon.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 3h6v6M9 21H3v-6M21 3l-7 7M3 21l7-7"/></svg>';
      wrap.appendChild(icon);
      var idx = items.length;
      items.push({ fig: fig, img: img });
      var open = function () { openLightbox(idx); };
      fig.addEventListener("click", open);
      fig.addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); open(); } });
    });
    if (!items.length) return;

    var lb = document.createElement("div");
    lb.className = "lightbox";
    lb.setAttribute("role", "dialog");
    lb.setAttribute("aria-modal", "true");
    lb.innerHTML =
      '<div class="lightbox__top"><span class="lightbox__count"></span><button class="lightbox__close" type="button">' + (root.lang === "en" ? "Close · ESC" : "Fermer · ESC") + '</button></div>' +
      '<div class="lightbox__stage">' +
        '<button class="lightbox__nav lightbox__nav--prev" type="button" aria-label="Précédent"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M15 18l-6-6 6-6"/></svg></button>' +
        '<img class="lightbox__img" alt="">' +
        '<button class="lightbox__nav lightbox__nav--next" type="button" aria-label="Suivant"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M9 18l6-6-6-6"/></svg></button>' +
      '</div>' +
      '<div class="lightbox__foot"><p class="lightbox__cap"></p><div class="lightbox__thumbs"></div></div>';
    document.body.appendChild(lb);

    var lbImg = lb.querySelector(".lightbox__img");
    var lbCap = lb.querySelector(".lightbox__cap");
    var lbCount = lb.querySelector(".lightbox__count");
    var lbThumbs = lb.querySelector(".lightbox__thumbs");
    var cur = 0;

    items.forEach(function (it, i) {
      var b = document.createElement("button");
      b.type = "button";
      b.className = "lightbox__thumb";
      b.innerHTML = '<img src="' + it.img.getAttribute("src") + '" alt="" loading="lazy">';
      b.addEventListener("click", function () { show(i); });
      lbThumbs.appendChild(b);
    });
    var thumbBtns = lbThumbs.querySelectorAll(".lightbox__thumb");

    function show(i) {
      cur = (i + items.length) % items.length;
      var it = items[cur];
      lbImg.src = it.img.getAttribute("src");
      lbImg.alt = it.img.getAttribute("alt") || "";
      lbCap.textContent = it.img.getAttribute("alt") || "";
      lbCount.textContent = String(cur + 1).padStart(2, "0") + " / " + String(items.length).padStart(2, "0");
      thumbBtns.forEach(function (b, k) { b.classList.toggle("is-active", k === cur); });
      if (thumbBtns[cur]) thumbBtns[cur].scrollIntoView({ inline: "center", block: "nearest", behavior: "smooth" });
      if (window.gsap && !reduce) {
        gsap.fromTo(lbImg, { opacity: 0.2, scale: 0.97 }, { opacity: 1, scale: 1, duration: 0.32, ease: "power3.out" });
      }
    }
    function openLightbox(i) {
      show(i);
      lb.classList.add("is-open");
      document.body.style.overflow = "hidden";
    }
    function closeLightbox() {
      lb.classList.remove("is-open");
      document.body.style.overflow = "";
    }
    lb.querySelector(".lightbox__close").addEventListener("click", closeLightbox);
    lb.querySelector(".lightbox__nav--prev").addEventListener("click", function () { show(cur - 1); });
    lb.querySelector(".lightbox__nav--next").addEventListener("click", function () { show(cur + 1); });
    lb.addEventListener("click", function (e) { if (e.target === lb || e.target.classList.contains("lightbox__stage")) closeLightbox(); });
    addEventListener("keydown", function (e) {
      if (!lb.classList.contains("is-open")) return;
      if (e.key === "Escape") closeLightbox();
      else if (e.key === "ArrowLeft") show(cur - 1);
      else if (e.key === "ArrowRight") show(cur + 1);
    });
    var touchX = 0;
    lb.addEventListener("touchstart", function (e) { touchX = e.touches[0].clientX; }, { passive: true });
    lb.addEventListener("touchend", function (e) {
      var dx = e.changedTouches[0].clientX - touchX;
      if (Math.abs(dx) > 45) show(cur + (dx < 0 ? 1 : -1));
    }, { passive: true });
  }
  initGalleryLightbox();

  /* ---------- motion ---------- */
  var splits = [];
  function splitAll(redo) {
    if (!window.SplitText || reduce) return;
    splits.forEach(function (s) { s.revert(); });
    splits = [];
    document.querySelectorAll("[data-split]").forEach(function (el) {
      splits.push(new SplitText(el, { type: "lines", linesClass: "line", mask: "lines" }));
    });
    return splits;
  }

  function initMotion() {
    if (!window.gsap || !window.ScrollTrigger) return;
    gsap.registerPlugin(ScrollTrigger);
    if (window.SplitText) gsap.registerPlugin(SplitText);

    if (reduce || isStatic) return;
    initVisorTransitions();

    // smooth scroll only for mouse/trackpad; touch screens keep native scrolling
    if (window.Lenis && matchMedia("(pointer: fine)").matches) {
      var lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1 });
      lenis.on("scroll", ScrollTrigger.update);
      gsap.ticker.add(function (t) { lenis.raf(t * 1000); });
      gsap.ticker.lagSmoothing(0);
      document.querySelectorAll("a[href^='#']").forEach(function (a) {
        a.addEventListener("click", function (e) {
          var id = a.getAttribute("href");
          if (id.length < 2) return;
          var t = document.querySelector(id);
          if (!t) return;
          e.preventDefault();
          lenis.scrollTo(t, { offset: id === "#top" ? 0 : -60, duration: 1.4 });
          history.replaceState(null, "", id);
        });
      });
    }

    var ease = "expo.out";
    var heroRule = document.querySelector(".hero__rule");
    if (heroRule) {
      gsap.fromTo(heroRule, { scaleX: 0 }, { scaleX: 1, duration: 1.2, ease: ease, delay: 0.25 });
    }
    splitAll();
    splits.forEach(function (s, i) {
      var el = s.elements ? s.elements[0] : null;
      var inHero = el && el.closest(".hero, .p-hero");
      gsap.from(s.lines, {
        yPercent: 105, duration: 1.3, ease: ease, stagger: 0.08, delay: inHero ? 0.15 : 0,
        scrollTrigger: inHero ? null : { trigger: el, start: "top 85%", once: true }
      });
    });

    /* infinite hero filmstrip marquee: clone BEFORE [data-develop] so all clones are visible & loop seamlessly */
    var heroStripTrack = document.querySelector(".hero__strip .strip");
    var origCount = 0;
    if (heroStripTrack && !heroStripTrack.dataset.marqueeInit) {
      heroStripTrack.dataset.marqueeInit = "1";
      var origFrames = Array.prototype.slice.call(heroStripTrack.children);
      origCount = origFrames.length;
      for (var rep = 0; rep < 2; rep++) {
        origFrames.forEach(function (f) {
          var clone = f.cloneNode(true);
          clone.setAttribute("aria-hidden", "true");
          clone.querySelectorAll("a").forEach(function (a) { a.setAttribute("tabindex", "-1"); });
          heroStripTrack.appendChild(clone);
        });
      }
      var marqueeTween = null;
      function buildMarquee() {
        if (marqueeTween) { marqueeTween.kill(); marqueeTween = null; }
        gsap.set(heroStripTrack, { x: 0 });
        var first = heroStripTrack.children[0];
        var nextSet = heroStripTrack.children[origCount];
        var loopDist = (first && nextSet) ? (nextSet.offsetLeft - first.offsetLeft) : (heroStripTrack.scrollWidth / 3);
        if (loopDist > 0) {
          marqueeTween = gsap.to(heroStripTrack, {
            x: -loopDist,
            duration: Math.max(18, loopDist / 58),
            ease: "none",
            repeat: -1
          });
        }
      }
      buildMarquee();
      var stripWrap = heroStripTrack.closest(".hero__strip");
      if (stripWrap) {
        stripWrap.addEventListener("pointerenter", function () { if (marqueeTween) gsap.to(marqueeTween, { timeScale: 0.15, duration: 0.55, ease: "power2.out" }); });
        stripWrap.addEventListener("pointerleave", function () { if (marqueeTween) gsap.to(marqueeTween, { timeScale: 1, duration: 0.55, ease: "power2.out" }); });
      }
      var mResizeTimer;
      addEventListener("resize", function () {
        clearTimeout(mResizeTimer);
        mResizeTimer = setTimeout(buildMarquee, 180);
      }, { passive: true });
    }

    /* develop frames: wipe from the bottom, warm tint fading out */
    document.querySelectorAll("[data-develop]").forEach(function (strip) {
      var isMarquee = !!strip.closest(".hero__strip");
      if (isMarquee) return; // marquee frames stay visible immediately for seamless infinite looping
      var frames = strip.querySelectorAll(".frame__img, .placeholder");
      var nums = strip.querySelectorAll(".frame__no");
      var inHero = strip.closest(".hero");
      var st = inHero ? null : { trigger: strip, start: "top 90%", once: true };
      gsap.fromTo(frames, { clipPath: "inset(100% 0 0 0)", y: 24, filter: "sepia(1) saturate(2.4) hue-rotate(-20deg) brightness(.6)" },
        { clipPath: "inset(0% 0 0 0)", y: 0, filter: "sepia(0) saturate(1) hue-rotate(0deg) brightness(1)", duration: 1.4, ease: ease, stagger: 0.08,
          delay: inHero ? 0.5 : 0, clearProps: "filter,transform", scrollTrigger: st });
      if (nums.length) {
        gsap.fromTo(nums, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.8, ease: ease, stagger: 0.08, clearProps: "transform", scrollTrigger: st });
      }
    });

    /* grease pencil draws itself on any picked frame */
    document.querySelectorAll(".pencil path").forEach(function (p) {
      gsap.fromTo(p, { strokeDasharray: 1, strokeDashoffset: 1 }, {
        strokeDashoffset: 0, duration: 1.25, ease: "power2.inOut", delay: 0.55,
        scrollTrigger: { trigger: p.closest(".strip") || p, start: "top 88%", once: true }
      });
    });

    /* magnetic CTA */
    if (matchMedia("(pointer: fine)").matches) {
      document.querySelectorAll("[data-magnetic]").forEach(function (b) {
        var xTo = gsap.quickTo(b, "x", { duration: 0.6, ease: "power3.out" }), yTo = gsap.quickTo(b, "y", { duration: 0.6, ease: "power3.out" });
        b.addEventListener("pointermove", function (e) { var r = b.getBoundingClientRect(); xTo((e.clientX - r.left - r.width / 2) * 0.25); yTo((e.clientY - r.top - r.height / 2) * 0.35); });
        b.addEventListener("pointerleave", function () { xTo(0); yTo(0); });
      });
    }

    /* hero stagger entrance */
    var heroLeft = document.querySelectorAll(".hero__tag, .hero__kicker");
    if (heroLeft.length) {
      gsap.from(heroLeft, { y: 22, opacity: 0, duration: 0.95, ease: ease, stagger: 0.09, delay: 0.28, clearProps: "transform,opacity" });
    }
    var heroSide = document.querySelectorAll(".hero__role, .hero__sub, .hero__actions");
    if (heroSide.length) {
      gsap.from(heroSide, { y: 20, opacity: 0, duration: 0.9, ease: ease, stagger: 0.08, delay: 0.36, clearProps: "transform,opacity" });
    }
    var heroTags = document.querySelectorAll(".hero__tags li");
    if (heroTags.length) {
      gsap.from(heroTags, { y: 12, opacity: 0, duration: 0.65, ease: ease, stagger: 0.04, delay: 0.48, clearProps: "transform,opacity" });
    }
    var heroBar = document.querySelector(".hero__bar");
    if (heroBar) {
      gsap.from(heroBar, { y: 12, opacity: 0, duration: 0.8, ease: ease, delay: 0.58, clearProps: "transform,opacity" });
    }

    /* section eyebrows */
    document.querySelectorAll(".sec-kicker").forEach(function (k) {
      gsap.from(k, {
        x: -18, opacity: 0, duration: 0.85, ease: ease, clearProps: "transform,opacity",
        scrollTrigger: { trigger: k, start: "top 90%", once: true }
      });
    });

    /* project rolls & credits */
    document.querySelectorAll(".roll").forEach(function (roll) {
      var head = roll.querySelectorAll(".roll__name, .roll__meta, .roll__lede");
      if (head.length) {
        gsap.from(head, {
          y: 26, opacity: 0, duration: 0.95, ease: ease, stagger: 0.08, clearProps: "transform,opacity",
          scrollTrigger: { trigger: roll, start: "top 86%", once: true }
        });
      }
      var foot = roll.querySelectorAll(".credits div, .roll__go");
      if (foot.length) {
        gsap.from(foot, {
          y: 16, opacity: 0, duration: 0.75, ease: ease, stagger: 0.05, clearProps: "transform,opacity",
          scrollTrigger: { trigger: roll.querySelector(".credits") || roll, start: "top 92%", once: true }
        });
      }
    });

    /* portrait darkroom reveal, scroll parallax & 3D tilt sheen */
    var portrait = document.querySelector("[data-portrait-fx]");
    if (portrait) {
      var pImg = portrait.querySelector(".frame__img");
      var pMedia = portrait.closest(".about__media");
      var pCap = pMedia ? pMedia.querySelector(".about__cap") : null;
      gsap.fromTo(portrait,
        { clipPath: "inset(100% 0 0 0)", y: 32, filter: "sepia(1) saturate(2.2) hue-rotate(-18deg) brightness(.65)" },
        { clipPath: "inset(0% 0 0 0)", y: 0, filter: "sepia(0) saturate(1) hue-rotate(0deg) brightness(1)", duration: 1.45, ease: ease, clearProps: "filter,clipPath",
          scrollTrigger: { trigger: portrait, start: "top 86%", once: true } }
      );
      if (pImg) {
        gsap.fromTo(pImg, { scale: 1.18 }, {
          scale: 1.06, duration: 1.6, ease: ease,
          scrollTrigger: { trigger: portrait, start: "top 86%", once: true }
        });
        gsap.fromTo(pImg, { yPercent: -4 }, {
          yPercent: 4, ease: "none",
          scrollTrigger: { trigger: ".about", start: "top bottom", end: "bottom top", scrub: 0.85 }
        });
      }
      if (pCap) {
        gsap.from(pCap, {
          y: 14, opacity: 0, duration: 0.85, ease: ease, delay: 0.25, clearProps: "transform,opacity",
          scrollTrigger: { trigger: portrait, start: "top 86%", once: true }
        });
      }
      if (pMedia && matchMedia("(pointer: fine)").matches) {
        var rxTo = gsap.quickTo(portrait, "rotationX", { duration: 0.55, ease: "power3.out" });
        var ryTo = gsap.quickTo(portrait, "rotationY", { duration: 0.55, ease: "power3.out" });
        var ixTo = pImg ? gsap.quickTo(pImg, "x", { duration: 0.65, ease: "power3.out" }) : null;
        var iyTo = pImg ? gsap.quickTo(pImg, "y", { duration: 0.65, ease: "power3.out" }) : null;
        pMedia.addEventListener("pointermove", function (e) {
          var r = portrait.getBoundingClientRect();
          var nx = (e.clientX - r.left) / r.width;
          var ny = (e.clientY - r.top) / r.height;
          portrait.style.setProperty("--px", (nx * 100).toFixed(1) + "%");
          portrait.style.setProperty("--py", (ny * 100).toFixed(1) + "%");
          rxTo((0.5 - ny) * 9);
          ryTo((nx - 0.5) * 9);
          if (ixTo && iyTo) { ixTo((0.5 - nx) * 10); iyTo((0.5 - ny) * 10); }
        });
        pMedia.addEventListener("pointerleave", function () {
          rxTo(0); ryTo(0);
          if (ixTo && iyTo) { ixTo(0); iyTo(0); }
        });
      }
    }

    /* about copy, timeline & tools */
    var aboutText = document.querySelectorAll(".about__text p");
    if (aboutText.length) {
      gsap.from(aboutText, {
        y: 22, opacity: 0, duration: 0.9, ease: ease, stagger: 0.12, clearProps: "transform,opacity",
        scrollTrigger: { trigger: ".about__text", start: "top 88%", once: true }
      });
    }
    var timelineItems = document.querySelectorAll(".timeline__item");
    if (timelineItems.length) {
      gsap.from(timelineItems, {
        y: 24, opacity: 0, duration: 0.85, ease: ease, stagger: 0.09, clearProps: "transform,opacity",
        scrollTrigger: { trigger: ".timeline", start: "top 88%", once: true }
      });
    }
    var toolRows = document.querySelectorAll(".tools div");
    if (toolRows.length) {
      gsap.from(toolRows, {
        y: 16, opacity: 0, duration: 0.7, ease: ease, stagger: 0.05, clearProps: "transform,opacity",
        scrollTrigger: { trigger: ".tools", start: "top 90%", once: true }
      });
    }

    /* contact reveal */
    var contactEls = document.querySelectorAll(".contact__lede, .contact__mail, .contact__list li");
    if (contactEls.length) {
      gsap.from(contactEls, {
        y: 22, opacity: 0, duration: 0.9, ease: ease, stagger: 0.09, clearProps: "transform,opacity",
        scrollTrigger: { trigger: ".contact", start: "top 84%", once: true }
      });
    }

    /* project page case blocks */
    var caseBlocks = document.querySelectorAll(".case__block");
    if (caseBlocks.length) {
      gsap.from(caseBlocks, {
        y: 24, opacity: 0, duration: 0.85, ease: ease, stagger: 0.1, clearProps: "transform,opacity",
        scrollTrigger: { trigger: ".p-body", start: "top 88%", once: true }
      });
    }

    /* subtle GPU-composited scroll parallax on section backgrounds */
    document.querySelectorAll(".work, .about, .contact").forEach(function (sec) {
      gsap.fromTo(sec, { "--bg-y": "-26px" }, {
        "--bg-y": "26px", ease: "none",
        scrollTrigger: { trigger: sec, start: "top bottom", end: "bottom top", scrub: 0.9 }
      });
    });

    addEventListener("load", function () { ScrollTrigger.refresh(); });
  }

  if (document.fonts && document.fonts.ready) document.fonts.ready.then(initMotion); else initMotion();
})();
