/* EMIFORMULA — Committee / BC / Bhishi IRR Calculator UI (6 languages via window.CMT_I18N) */
(function () {
  "use strict";
  var E = window.EMIFORMULA_COMMITTEE, R = window.CMT_I18N;
  if (!E || !R) return;

  var doc = document;
  function $(s, c) { return (c || doc).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); }

  var CUR = {
    INR: { sym: "₹", loc: "en-IN" }, USD: { sym: "$", loc: "en-US" }, EUR: { sym: "€", loc: "en-IE" },
    GBP: { sym: "£", loc: "en-GB" }, CAD: { sym: "CA$", loc: "en-CA" }, AUD: { sym: "A$", loc: "en-AU" }, JPY: { sym: "¥", loc: "ja-JP" }
  };
  var isEn = (doc.documentElement.lang || "en").toLowerCase().indexOf("en") === 0;
  var state = { cur: isEn && CUR[window.__EF_CURRENCY] ? window.__EF_CURRENCY : "INR", last1: null, last2: null };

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
    return Number(n).toFixed(dec === undefined ? 1 : dec) + "%";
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
    if (el.type === "checkbox") return el.checked;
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

  function updatePotPill() {
    var v = collect($("#panel-borrow"));
    var pot = E.num(v.members) * E.num(v.installment);
    var el = $("#t1-pot-pill");
    if (!el) return;
    if (!(pot > 0)) { el.textContent = "–"; return; }
    el.innerHTML = fill(R.potPill, { pot: "<strong>" + money(pot) + "</strong>", n: grp(v.members, 0) });
  }

  /* ---------- Tab 1: Borrower Mode ---------- */
  function calc1() {
    updatePotPill();
    var panel = $("#panel-borrow"), msg = $("#t1-msg"), res = $("#t1-results");
    var v = collect(panel);
    var r = E.analyzeBorrower({
      members: v.members,
      installment: v.installment,
      liftMonth: v.liftMonth,
      bidAmount: v.bidAmount,
      commissionPct: v.commissionPct,
      loanRate: v.loanRate,
      loanFeePct: v.loanFeePct,
      avgOtherBidPct: v.avgOtherBidPct,
      commissionInsideBid: v.commissionMode !== "extra",
      dividendRule: v.dividendRule || "all",
      bidPattern: v.bidPattern || "decay"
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

    var heroBox = $("#t1-verdict-box");
    if (heroBox) {
      heroBox.className = "cmt-verdict " + (r.verdict === "loan_better" ? "is-warn" : "is-good");
    }

    var rateLabel = pct(r.irr.nominalApr, 1) + (r.irr.method === "mirr" ? " (MIRR)" : "");
    var earLabel = pct(r.irr.ear, 1);

    if (r.verdict === "saver") {
      setHtml("t1-hero", fill(R.heroSaver, {
        k: r.liftMonth,
        prize: "<strong>" + money(r.prizeMoney) + "</strong>",
        gain: "<strong>" + money(Math.abs(r.committeeNetCost)) + "</strong>",
        ear: "<strong>" + earLabel + "</strong>"
      }));
    } else if (r.verdict === "loan_better") {
      setHtml("t1-hero", fill(R.heroLoanBetter, {
        apr: "<strong>" + rateLabel + "</strong>",
        ear: "<strong>" + earLabel + "</strong>",
        loanRate: "<strong>" + pct(r.loanRate, 1) + "</strong>",
        save: "<strong>" + money(Math.max(0, r.savingsWithLoan)) + "</strong>"
      }));
    } else {
      setHtml("t1-hero", fill(R.heroCommitteeOk, {
        apr: "<strong>" + rateLabel + "</strong>",
        ear: "<strong>" + earLabel + "</strong>",
        loanRate: "<strong>" + pct(r.loanRate, 1) + "</strong>"
      }));
    }

    setHtml("t1-stop-bid", fill(R.stopBidLine, {
      maxBid: "<strong>" + money(r.maxSafeBid) + "</strong>",
      maxPct: pct(r.maxSafeBidPct, 1),
      loanRate: pct(r.loanRate, 1)
    }));

    setText("k1-apr", rateLabel);
    setText("k1-ear-sub", fill(R.earSub, { ear: earLabel }));
    setText("k1-prize", money(r.prizeMoney));
    setText("k1-pot-sub", fill(R.ofPot, { pot: money(r.potValue) }));
    setText("k1-paid", money(r.totalPaid));
    setText("k1-div-sub", fill(R.divSaved, { div: money(r.totalDividend) }));
    setText("k1-maxbid", money(r.maxSafeBid));
    setText("k1-maxbid-sub", fill(R.maxBidSub, { pct: pct(r.maxSafeBidPct, 1) }));

    /* Comparison bars (Committee APR vs Alternative Loan Rate) */
    var cmtBarVal = r.isSaver ? 0 : Math.max(0, r.irr.nominalApr);
    var maxBar = Math.max(cmtBarVal, r.loanRate, 1);
    setHtml("t1-bars",
      '<div class="cmt-bar"><span class="cmt-bar-l">' + R.barCmt + '</span><span class="cmt-bar-t"><i class="cmt-bar-f ' + (r.verdict === "loan_better" ? "is-high" : "is-low") + '" style="width:' + Math.max(4, (cmtBarVal / maxBar) * 100).toFixed(1) + '%"></i></span><b>' + (r.isSaver ? R.saverTag : pct(cmtBarVal, 1)) + '</b></div>' +
      '<div class="cmt-bar"><span class="cmt-bar-l">' + R.barLoan + '</span><span class="cmt-bar-t"><i class="cmt-bar-f is-loan" style="width:' + Math.max(4, (r.loanRate / maxBar) * 100).toFixed(1) + '%"></i></span><b>' + pct(r.loanRate, 1) + '</b></div>'
    );

    /* Side-by-side table */
    var L = R.t1rows;
    rows("t1-compare", [
      { cells: [L.cashInHand, money(r.prizeMoney), money(r.prizeMoney)] },
      { cells: [L.effRate, r.isSaver ? R.saverTag : rateLabel, pct(r.loanRate, 1)] },
      { cells: [L.earRate, earLabel, pct((Math.pow(1 + r.loanRate / 1200, 12) - 1) * 100, 1)] },
      { cells: [L.monthlyPay, money(r.totalPaid / r.members) + " (" + R.avg + ")", money(r.loanEmi) + " × " + r.remMonths] },
      { cells: [L.extraCost, money(r.committeeNetCost), money(r.loanTotalExtraCost)], cls: "is-key" },
      { cells: [L.netDiff, r.savingsWithLoan > 0 ? ("+ " + money(r.savingsWithLoan) + " " + R.costlier) : (money(Math.abs(r.savingsWithLoan)) + " " + R.cheaper), r.savingsWithLoan > 0 ? (money(r.savingsWithLoan) + " " + R.saved) : "–"], cls: "is-key" }
    ]);

    /* Month-by-month cash flow */
    rows("t1-schedule", r.schedule.map(function (m) {
      return {
        cls: m.isLift ? "is-lift" : "",
        cells: [
          String(m.month) + (m.isLift ? " ★" : ""),
          money(m.bid),
          money(m.dividend),
          money(m.installmentPaid),
          m.inflow > 0 ? money(m.inflow) : "–",
          money(m.netCf)
        ]
      };
    }));

    /* All-months decision matrix */
    rows("t1-matrix", r.matrix.map(function (m) {
      var tag = m.verdict === "saver" ? R.vSaver : (m.verdict === "loan_better" ? R.vLoan : R.vOk);
      return {
        cls: m.isCurrent ? "is-lift" : (m.verdict === "saver" ? "is-ok" : ""),
        cells: [
          String(m.month) + (m.isCurrent ? " ★" : ""),
          money(m.bid),
          money(m.prize),
          pct(m.nominalApr, 1),
          tag
        ]
      };
    }));
  }

  /* ---------- Tab 2: Saver Mode ---------- */
  function calc2() {
    var panel = $("#panel-saver"), msg = $("#t2-msg"), res = $("#t2-results");
    var v = collect(panel);
    var r = E.analyzeSaver({
      members: v.sMembers,
      installment: v.sInstallment,
      saverMonth: v.saverMonth,
      commissionPct: v.sCommissionPct,
      avgBidPct: v.sAvgBidPct,
      rdRate: v.rdRate,
      taxSlab: v.taxSlab,
      sipRate: v.sipRate,
      commissionInsideBid: true,
      dividendRule: "all"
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
    state.last2 = r;

    var cmtEar = pct(r.irr.ear, 1);
    setHtml("t2-hero", fill(R.t2Hero, {
      k: r.saverMonth,
      n: r.members,
      ear: "<strong>" + cmtEar + "</strong>",
      profit: "<strong>" + money(r.cmtProfit) + "</strong>",
      rdDiff: r.diffVsRd >= 0
        ? fill(R.beatsRd, { amt: "<strong>" + money(r.diffVsRd) + "</strong>" })
        : fill(R.trailsRd, { amt: "<strong>" + money(Math.abs(r.diffVsRd)) + "</strong>" })
    }));

    setText("k2-ear", cmtEar);
    setText("k2-profit-sub", fill(R.netGainSub, { amt: money(r.cmtProfit) }));
    setText("k2-prize", money(r.prizeMoney));
    setText("k2-paid-sub", fill(R.paidSub, { amt: money(r.totalPaid) }));
    setText("k2-rd", money(r.rdNet));
    setText("k2-rd-sub", fill(R.postTaxSub, { rate: pct(r.rdPostTaxRate, 1) }));
    setText("k2-sip", money(r.sipGross));
    setText("k2-sip-sub", fill(R.sipSub, { rate: pct(r.sipRate, 1) }));

    var L = R.t2rows;
    rows("t2-compare", [
      { cells: [L.invested, money(r.totalPaid), money(r.totalPaid), money(r.totalPaid)] },
      { cells: [L.avgMonth, money(r.avgMonthlyOutflow), money(r.avgMonthlyOutflow), money(r.avgMonthlyOutflow)] },
      { cells: [L.maturity, money(r.prizeMoney), money(r.rdNet), money(r.sipGross)], cls: "is-key" },
      { cells: [L.netProfit, money(r.cmtProfit), money(r.rdNetProfit), money(r.sipProfit)], cls: "is-key" },
      { cells: [L.effReturn, cmtEar, pct(r.rdPostTaxRate, 1) + " (" + R.postTax + ")", pct(r.sipRate, 1)] }
    ]);
  }

  /* ---------- Tabs ---------- */
  var tabs = $$(".cmt-tab");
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
    $$(".cmt-q[aria-expanded='true']").forEach(function (b) {
      if (b === except) return;
      b.setAttribute("aria-expanded", "false");
      var h = doc.getElementById(b.getAttribute("aria-controls"));
      if (h) h.hidden = true;
    });
  }
  doc.addEventListener("click", function (e) {
    var q = e.target.closest(".cmt-q");
    if (q) {
      var h = doc.getElementById(q.getAttribute("aria-controls"));
      var open = q.getAttribute("aria-expanded") === "true";
      closeHelp(q);
      q.setAttribute("aria-expanded", open ? "false" : "true");
      if (h) h.hidden = open;
      return;
    }
    if (!e.target.closest(".cmt-help")) closeHelp();
  });
  doc.addEventListener("keydown", function (e) { if (e.key === "Escape") closeHelp(); });

  /* ---------- Wiring ---------- */
  var timers = {};
  function later(key, fn) { clearTimeout(timers[key]); timers[key] = setTimeout(fn, 150); }
  $$("#panel-borrow [data-k]").forEach(function (el) {
    el.addEventListener(el.tagName === "SELECT" ? "change" : "input", function () { later("t1", calc1); updatePotPill(); });
    el.addEventListener("blur", function () { fmtField(el); });
    el.addEventListener("focus", function () { if (el.hasAttribute("data-money")) el.value = el.value.replace(/,/g, ""); });
  });
  $$("#panel-saver [data-k]").forEach(function (el) {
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
      if (panel.id === "panel-borrow") calc1(); else calc2();
    });
  });

  var syncBtn = $("#t1-sync-saver");
  if (syncBtn) {
    syncBtn.addEventListener("click", function () {
      if (!state.last1) calc1();
      if (!state.last1) return;
      var sm = $("#panel-saver [data-k='sMembers']");
      var si = $("#panel-saver [data-k='sInstallment']");
      var sk = $("#panel-saver [data-k='saverMonth']");
      var sc = $("#panel-saver [data-k='sCommissionPct']");
      if (sm) sm.value = state.last1.members;
      if (si) { si.value = state.last1.installment; fmtField(si); }
      if (sk) sk.value = state.last1.members;
      if (sc) sc.value = $("#panel-borrow [data-k='commissionPct']").value;
      calc2();
      selectTab("saver");
      scrollToEl($("#cmt-tabs"));
    });
  }

  /* ---------- Currency (English-only) ---------- */
  function applyCurrency() {
    var c = CUR[state.cur];
    $$("[data-cur-sym]").forEach(function (el) { el.textContent = c.sym; });
    $$("[data-money]").forEach(fmtField);
    var note = $("#cmt-cur-note");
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
  selectTab(h === "tab-saver" ? "saver" : "borrow");
  applyCurrency();
})();
