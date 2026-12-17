/* EMIFORMULA — Break Old FD & Reinvest Calculator UI (6 languages via window.FDB_I18N) */
(function () {
  "use strict";
  var E = window.EMIFORMULA_FD_BREAK, R = window.FDB_I18N;
  if (!E || !R) return;

  var doc = document;
  function $(s, c) { return (c || doc).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); }

  var CUR = {
    INR: { sym: "₹", loc: "en-IN" }, USD: { sym: "$", loc: "en-US" }, EUR: { sym: "€", loc: "en-IE" },
    GBP: { sym: "£", loc: "en-GB" }, CAD: { sym: "CA$", loc: "en-CA" }, AUD: { sym: "A$", loc: "en-AU" }, JPY: { sym: "¥", loc: "ja-JP" }
  };
  var isEn = (doc.documentElement.lang || "en").toLowerCase().indexOf("en") === 0;
  var state = { cur: isEn && CUR[window.__EF_CURRENCY] ? window.__EF_CURRENCY : "INR", last1: null };

  function grp(n, dec) {
    var c = CUR[state.cur];
    return Number(n).toLocaleString(c.loc, { minimumFractionDigits: dec || 0, maximumFractionDigits: dec || 0 });
  }
  function money(n, dec) {
    if (!isFinite(n)) return "–";
    var neg = n < 0 && Math.abs(n) >= (dec ? 0.005 : 0.5);
    return (neg ? "−" : "") + CUR[state.cur].sym + grp(Math.abs(n), dec || 0);
  }
  function pct(n, dec) {
    if (!isFinite(n)) return "–";
    return Number(n).toFixed(dec === undefined ? 2 : dec) + "%";
  }
  function fill(tpl, map) {
    return String(tpl || "").replace(/\{(\w+)\}/g, function (m, k) { return map[k] === undefined ? m : map[k]; });
  }
  function setText(id, v) { var el = doc.getElementById(id); if (el) el.textContent = v; }
  function setHtml(id, v) { var el = doc.getElementById(id); if (el) el.innerHTML = v; }
  function rows(id, list) {
    var tb = doc.getElementById(id); if (!tb) return;
    tb.innerHTML = list.map(function (r) {
      return "<tr" + (r.cls ? ' class="' + r.cls + '"' : "") + ">" + r.cells.map(function (c, i) {
        return (i === 0 ? '<th scope="row">' : "<td>") + c + (i === 0 ? "</th>" : "</td>");
      }).join("") + "</tr>";
    }).join("");
  }

  function readVal(el) {
    if (el.tagName === "SELECT") return el.value;
    var t = String(el.value).replace(/,/g, "").trim();
    return t === "" ? NaN : Number(t);
  }
  function collect(panel) {
    var o = {};
    $$("[data-k]", panel).forEach(function (el) { o[el.getAttribute("data-k")] = readVal(el); });
    return o;
  }
  function markInvalid(panel, keys) {
    $$("[data-k]", panel).forEach(function (el) { el.classList.toggle("is-invalid", keys.indexOf(el.getAttribute("data-k")) > -1); });
  }
  function fmtField(el) {
    if (!el.hasAttribute("data-money") || el.value.trim() === "") return;
    var n = Number(el.value.replace(/,/g, ""));
    if (isFinite(n)) el.value = n.toLocaleString(CUR[state.cur].loc, { maximumFractionDigits: 2 });
  }

  function updateRemPill() {
    var v = collect($("#panel-same"));
    var rem = E.num(v.totalMonths) - E.num(v.elapsedMonths);
    var el = $("#t1-rem-pill");
    if (!el) return;
    if (!(rem > 0)) { el.textContent = "–"; return; }
    el.innerHTML = fill(R.remPill, { rem: "<strong>" + grp(rem, 0) + "</strong>", total: grp(v.totalMonths, 0) });
  }

  /* ---------- Tab 1 ---------- */
  function calc1() {
    updateRemPill();
    var panel = $("#panel-same"), msg = $("#t1-msg"), res = $("#t1-results");
    var v = collect(panel);
    var r = E.analyzeBreakEven({
      principal: v.principal, oldRate: v.oldRate, totalMonths: v.totalMonths,
      elapsedMonths: v.elapsedMonths, slabRate: v.slabRate, penaltyPct: v.penaltyPct,
      newRate: v.newRate, taxSlab: v.taxSlab, compoundingFreq: v.compoundingFreq || 4
    });

    if (!r.ok) {
      markInvalid(panel, r.errors);
      msg.textContent = R.errorGeneric;
      msg.hidden = false;
      res.classList.add("is-stale");
      return;
    }
    markInvalid(panel, []);
    msg.hidden = true;
    res.classList.remove("is-stale");
    state.last1 = r;

    var box = $("#t1-verdict-box");
    if (box) box.className = "fdb-verdict " + (r.verdict === "break" ? "is-good" : "is-warn");

    if (r.verdict === "break") {
      setHtml("t1-hero", fill(R.heroBreak, {
        netGain: "<strong>" + money(r.netGain) + "</strong>",
        grossGain: money(r.grossGain),
        newRate: "<strong>" + pct(r.newRate) + "</strong>",
        rem: r.remMonths
      }));
    } else {
      setHtml("t1-hero", fill(R.heroHold, {
        netLoss: "<strong>" + money(Math.abs(r.netGain)) + "</strong>",
        newRate: "<strong>" + pct(r.newRate) + "</strong>",
        beRate: "<strong>" + pct(r.breakEvenRate) + "</strong>"
      }));
    }

    setHtml("t1-be-line", fill(R.beLine, {
      beRate: "<strong>" + pct(r.breakEvenRate) + "</strong>",
      haircut: "<strong>" + money(r.immediateHaircut) + "</strong>"
    }));

    setText("k1-be", pct(r.breakEvenRate));
    setText("k1-be-sub", fill(R.beSub, { diff: (r.rateMargin >= 0 ? "+" : "") + pct(r.rateMargin) }));
    setText("k1-gain", (r.netGain >= 0 ? "+" : "") + money(r.netGain));
    setText("k1-gain-sub", fill(R.grossSub, { amt: (r.grossGain >= 0 ? "+" : "") + money(r.grossGain) }));
    setText("k1-hold", money(r.holdNet));
    setText("k1-hold-sub", fill(R.cagrSub, { r: pct(r.holdPostTaxCagr) }));
    setText("k1-reinv", money(r.reinvNet));
    setText("k1-reinv-sub", fill(R.cagrSub, { r: pct(r.reinvPostTaxCagr) }));

    /* Bars */
    var maxRate = Math.max(r.oldRate, r.newRate, r.breakEvenRate, 1);
    setHtml("t1-bars",
      '<div class="fdb-bar"><span class="fdb-bar-l">' + R.barOld + '</span><span class="fdb-bar-t"><i class="fdb-bar-f is-old" style="width:' + Math.max(4, (r.oldRate / maxRate) * 100).toFixed(1) + '%"></i></span><b>' + pct(r.oldRate) + '</b></div>' +
      '<div class="fdb-bar"><span class="fdb-bar-l">' + R.barBe + '</span><span class="fdb-bar-t"><i class="fdb-bar-f is-be" style="width:' + Math.max(4, (r.breakEvenRate / maxRate) * 100).toFixed(1) + '%"></i></span><b>' + pct(r.breakEvenRate) + '</b></div>' +
      '<div class="fdb-bar"><span class="fdb-bar-l">' + R.barNew + '</span><span class="fdb-bar-t"><i class="fdb-bar-f ' + (r.verdict === "break" ? "is-win" : "is-lose") + '" style="width:' + Math.max(4, (r.newRate / maxRate) * 100).toFixed(1) + '%"></i></span><b>' + pct(r.newRate) + '</b></div>'
    );

    var L = R.t1rows;
    rows("t1-compare", [
      { cells: [L.elapsedRate, pct(r.oldRate), pct(r.effElapsedRate) + " (" + R.afterPen + ")"] },
      { cells: [L.payoutToday, "–", money(r.breakPayout)] },
      { cells: [L.haircut, "₹0", "−" + money(r.immediateHaircut)] },
      { cells: [L.grossMat, money(r.holdGross), money(r.reinvGross)] },
      { cells: [L.taxPaid, money(r.holdTax), money(r.reinvTax)] },
      { cells: [L.netMat, money(r.holdNet), money(r.reinvNet)], cls: "is-key" },
      { cells: [L.netCagr, pct(r.holdPostTaxCagr), pct(r.reinvPostTaxCagr)], cls: "is-key" }
    ]);

    rows("t1-scenarios", r.scenarios.map(function (s) {
      return {
        cls: s.verdict === "break" ? "is-ok" : "",
        cells: [
          "+" + s.delta.toFixed(2) + "%",
          pct(s.newRate),
          money(s.reinvNet),
          (s.netGain >= 0 ? "+" : "") + money(s.netGain),
          s.verdict === "break" ? R.vBreak : R.vHold
        ]
      };
    }));

    rows("t1-penalties", r.penalties.map(function (p) {
      return {
        cls: Math.abs(p.penalty - r.penaltyPct) < 0.01 ? "is-key" : "",
        cells: [
          pct(p.penalty),
          money(p.breakPayout),
          pct(p.beRate),
          (p.netGain >= 0 ? "+" : "") + money(p.netGain)
        ]
      };
    }));
  }

  /* ---------- Tab 2: Special-Tenure Promo FD ---------- */
  function calc2() {
    var panel = $("#panel-promo"), msg = $("#t2-msg"), res = $("#t2-results");
    var v = collect(panel);
    var r = E.analyzeSpecialTenure({
      principal: v.sPrincipal, oldRate: v.sOldRate, totalMonths: v.sTotalMonths,
      elapsedMonths: v.sElapsedMonths, slabRate: v.sSlabRate, penaltyPct: v.sPenaltyPct,
      promoRate: v.promoRate, promoMonths: v.promoMonths, taxSlab: v.sTaxSlab, compoundingFreq: 4
    });

    if (!r.ok) {
      markInvalid(panel, r.errors);
      msg.textContent = R.errorGeneric;
      msg.hidden = false;
      res.classList.add("is-stale");
      return;
    }
    markInvalid(panel, []);
    msg.hidden = true;
    res.classList.remove("is-stale");

    var box = $("#t2-verdict-box");
    if (box) box.className = "fdb-verdict " + (r.verdict === "break" ? "is-good" : "is-warn");

    var lockTxt = r.extraLockMonths > 0
      ? fill(R.lockMore, { m: r.extraLockMonths })
      : (r.extraLockMonths < 0 ? fill(R.lockLess, { m: Math.abs(r.extraLockMonths) }) : R.lockSame);

    setHtml("t2-hero", fill(r.verdict === "break" ? R.t2Break : R.t2Hold, {
      promoCagr: "<strong>" + pct(r.promoNetCagr) + "</strong>",
      holdCagr: "<strong>" + pct(r.holdNetCagr) + "</strong>",
      lock: lockTxt
    }));

    setText("k2-pcagr", pct(r.promoNetCagr));
    setText("k2-pcagr-sub", fill(R.totalMoSub, { m: r.promoTotalMonths }));
    setText("k2-hcagr", pct(r.holdNetCagr));
    setText("k2-hcagr-sub", fill(R.remMoSub, { m: r.remMonths }));
    setText("k2-pmat", money(r.promoNet));
    setText("k2-pmat-sub", fill(R.payoutSub, { amt: money(r.breakPayout) }));
    setText("k2-hmat", money(r.holdNet));
    setText("k2-hmat-sub", fill(R.diffSub, { amt: (r.netValueDiff >= 0 ? "+" : "") + money(r.netValueDiff) }));
  }

  /* ---------- Tabs ---------- */
  var tabs = $$(".fdb-tab");
  function selectTab(name, focus) {
    tabs.forEach(function (t) {
      var on = t.getAttribute("data-tab") === name;
      t.setAttribute("aria-selected", on ? "true" : "false");
      t.tabIndex = on ? 0 : -1;
      var p = doc.getElementById(t.getAttribute("aria-controls"));
      if (p) p.hidden = !on;
      if (on && focus) t.focus();
    });
  }
  tabs.forEach(function (t, i) {
    t.addEventListener("click", function () { selectTab(t.getAttribute("data-tab")); });
    t.addEventListener("keydown", function (e) {
      if (e.key === "ArrowRight" || e.key === "ArrowLeft") {
        e.preventDefault();
        var n = tabs[(i + (e.key === "ArrowRight" ? 1 : tabs.length - 1)) % tabs.length];
        selectTab(n.getAttribute("data-tab"), true);
      }
    });
  });

  /* ---------- Help Popovers ---------- */
  function closeHelp(except) {
    $$(".fdb-q[aria-expanded='true']").forEach(function (b) {
      if (b === except) return;
      b.setAttribute("aria-expanded", "false");
      var h = doc.getElementById(b.getAttribute("aria-controls"));
      if (h) h.hidden = true;
    });
  }
  doc.addEventListener("click", function (e) {
    var q = e.target.closest(".fdb-q");
    if (q) {
      var h = doc.getElementById(q.getAttribute("aria-controls"));
      var open = q.getAttribute("aria-expanded") === "true";
      closeHelp(q);
      q.setAttribute("aria-expanded", open ? "false" : "true");
      if (h) h.hidden = open;
      return;
    }
    if (!e.target.closest(".fdb-help")) closeHelp();
  });
  doc.addEventListener("keydown", function (e) { if (e.key === "Escape") closeHelp(); });

  /* ---------- Wiring ---------- */
  var timers = {};
  function later(key, fn) { clearTimeout(timers[key]); timers[key] = setTimeout(fn, 150); }
  $$("#panel-same [data-k]").forEach(function (el) {
    el.addEventListener(el.tagName === "SELECT" ? "change" : "input", function () { later("t1", calc1); updateRemPill(); });
    el.addEventListener("blur", function () { fmtField(el); });
    el.addEventListener("focus", function () { if (el.hasAttribute("data-money")) el.value = el.value.replace(/,/g, ""); });
  });
  $$("#panel-promo [data-k]").forEach(function (el) {
    el.addEventListener(el.tagName === "SELECT" ? "change" : "input", function () { later("t2", calc2); });
    el.addEventListener("blur", function () { fmtField(el); });
    el.addEventListener("focus", function () { if (el.hasAttribute("data-money")) el.value = el.value.replace(/,/g, ""); });
  });

  function scrollToEl(el) {
    if (!el) return;
    var reduce = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "start" });
  }
  $$("[data-calc]").forEach(function (b) {
    b.addEventListener("click", function () {
      var t = b.getAttribute("data-calc");
      if (t === "1") { calc1(); scrollToEl($("#t1-results")); } else { calc2(); scrollToEl($("#t2-results")); }
    });
  });
  $$("[data-reset]").forEach(function (b) {
    b.addEventListener("click", function () {
      var panel = doc.getElementById(b.getAttribute("data-reset"));
      $$("[data-k]", panel).forEach(function (el) {
        if (el.tagName === "SELECT") el.selectedIndex = 0;
        else { el.value = el.getAttribute("data-default"); fmtField(el); }
        el.classList.remove("is-invalid");
      });
      closeHelp();
      if (panel.id === "panel-same") calc1(); else calc2();
    });
  });

  var syncBtn = $("#t1-sync-promo");
  if (syncBtn) {
    syncBtn.addEventListener("click", function () {
      if (!state.last1) calc1();
      if (!state.last1) return;
      var map = {
        sPrincipal: state.last1.principal, sOldRate: state.last1.oldRate,
        sTotalMonths: state.last1.totalMonths, sElapsedMonths: state.last1.elapsedMonths,
        sSlabRate: state.last1.slabRate, sPenaltyPct: state.last1.penaltyPct,
        promoRate: state.last1.newRate
      };
      Object.keys(map).forEach(function (k) {
        var el = $("#panel-promo [data-k='" + k + "']");
        if (el) { el.value = map[k]; fmtField(el); }
      });
      calc2();
      selectTab("promo");
      scrollToEl($("#fdb-tabs"));
    });
  }

  /* ---------- Currency (English-only) ---------- */
  function applyCurrency() {
    var c = CUR[state.cur];
    $$("[data-cur-sym]").forEach(function (el) { el.textContent = c.sym; });
    $$("[data-money]").forEach(fmtField);
    var note = $("#fdb-cur-note");
    if (note) { note.hidden = state.cur === "INR"; note.textContent = R.curNote ? fill(R.curNote, { c: state.cur }) : ""; }
    calc1();
    calc2();
  }
  window.addEventListener("ef:currency-change", function (e) {
    if (!isEn) return;
    var code = e && e.detail && e.detail.currency;
    if (CUR[code]) { state.cur = code; applyCurrency(); }
  });

  var h = (location.hash || "").replace("#", "");
  selectTab(h === "tab-promo" ? "promo" : "same");
  applyCurrency();
})();
