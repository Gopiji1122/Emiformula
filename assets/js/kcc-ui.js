/* EMIFORMULA — KCC (Kisan Credit Card) Farmer-First UI Controller (6 languages via window.KCC_I18N) */
(function () {
  "use strict";
  var E = window.EMIFORMULA_KCC, R = window.KCC_I18N;
  if (!E || !R) return;

  var doc = document;
  function $(s, c) { return (c || doc).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); }

  function grp(n, dec) {
    return Number(n).toLocaleString("en-IN", { minimumFractionDigits: dec || 0, maximumFractionDigits: dec || 0 });
  }
  function money(n) {
    if (!isFinite(n)) return "–";
    return (n < 0 ? "−₹" : "₹") + grp(Math.round(Math.abs(n)), 0);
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

  /* Floating ? Popover Window */
  var pop = $("#kcc-popover"), popTitle = $("#kcc-pop-title"), popText = $("#kcc-pop-text"), activeBtn = null;
  function closePop() {
    if (!pop) return;
    pop.hidden = true;
    if (activeBtn) { activeBtn.setAttribute("aria-expanded", "false"); activeBtn = null; }
  }
  function openPop(btn) {
    if (!pop) return;
    if (activeBtn === btn && !pop.hidden) { closePop(); return; }
    closePop();
    activeBtn = btn;
    btn.setAttribute("aria-expanded", "true");
    var key = btn.getAttribute("data-help");
    var info = (R.helps && R.helps[key]) || { t: R.helpFallbackTitle, b: "" };
    if (popTitle) popTitle.textContent = info.t;
    if (popText) popText.textContent = info.b;
    pop.hidden = false;
    var r = btn.getBoundingClientRect();
    var pw = pop.offsetWidth || 300, ph = pop.offsetHeight || 120;
    var left = Math.min(Math.max(12, r.left + r.width / 2 - pw / 2), window.innerWidth - pw - 12);
    var top = r.bottom + 8;
    if (top + ph > window.innerHeight - 12) top = Math.max(12, r.top - ph - 8);
    pop.style.left = left + "px";
    pop.style.top = top + "px";
  }
  doc.addEventListener("click", function (ev) {
    var btn = ev.target.closest(".kcc-q");
    if (btn) { ev.preventDefault(); ev.stopPropagation(); openPop(btn); return; }
    if (ev.target.closest(".kcc-pop-close")) { closePop(); return; }
    if (pop && !pop.hidden && !ev.target.closest("#kcc-popover")) closePop();
  });
  doc.addEventListener("keydown", function (ev) { if (ev.key === "Escape") closePop(); });

  /* Populate State Dropdown (All 28 States + 8 UTs) */
  var stateSel = $("#kcc-state"), bankSel = $("#kcc-bank"), langSel = $("#kcc-lang");
  if (stateSel) {
    stateSel.innerHTML = E.STATES.map(function (st) {
      var locName = (R.stateNames && R.stateNames[st.code]) || st.name;
      return '<option value="' + st.code + '">' + locName + "</option>";
    }).join("");
    stateSel.value = R.defaultState || "RJ";
  }

  function syncBankOptions() {
    if (!bankSel || !stateSel) return;
    var st = E.getState(stateSel.value);
    var cur = bankSel.value || "coop";
    var opts = [
      { v: "coop", t: R.bankCoop },
      { v: "commercial", t: R.bankComm },
      { v: "rrb", t: R.bankRrb }
    ];
    if (st.hasGopal) opts.push({ v: "gopal", t: R.bankGopal });
    bankSel.innerHTML = opts.map(function (o) {
      return '<option value="' + o.v + '">' + o.t + "</option>";
    }).join("");
    var valid = opts.some(function (o) { return o.v === cur; });
    bankSel.value = valid ? cur : "coop";
  }

  if (langSel) {
    langSel.addEventListener("change", function () {
      if (langSel.value) window.location.href = langSel.value;
    });
  }

  function animateResults(el) {
    if (!el) return;
    el.classList.remove("is-animating");
    void el.offsetWidth;
    el.classList.add("is-animating");
  }

  function syncChips(groupSel, val) {
    $$(groupSel).forEach(function (c) {
      c.classList.toggle("is-active", String(c.getAttribute("data-v")) === String(val));
    });
  }

  /* Tab 1: Interest & Subsidy Calculation */
  function calc1() {
    var stCode = stateSel ? stateSel.value : "RJ";
    var bankType = bankSel ? bankSel.value : "coop";
    var amountEl = $("#kcc-amount"), monthsEl = $("#kcc-months"), purpEl = $("#kcc-purpose");
    var aboveEl = $("#kcc-above-rate"), lateMoEl = $("#kcc-late-months"), penalEl = $("#kcc-penal-rate");
    var custEl = $("#kcc-custom-rebate"), prop5El = $("#kcc-prop-5l");

    var amt = E.num(amountEl.value);
    var mos = E.num(monthsEl.value);
    syncChips("[data-amt-chip]", amt);
    syncChips("[data-mo-chip]", mos);

    var r = E.calculateKCC({
      stateCode: stCode,
      bankType: bankType,
      purpose: purpEl ? purpEl.value : "crop",
      amount: amt,
      months: mos,
      aboveCapRate: aboveEl ? aboveEl.value : 10.5,
      lateExtraMonths: lateMoEl ? lateMoEl.value : 1,
      penalRate: penalEl ? penalEl.value : undefined,
      customStateRebate: custEl ? custEl.value : 0,
      useProposed5L: prop5El ? prop5El.checked : false
    });

    var msg = $("#kcc-msg"), res = $("#kcc-t1-res");
    if (!r.ok) {
      amountEl.classList.toggle("is-invalid", r.errors.indexOf("amount") > -1);
      monthsEl.classList.toggle("is-invalid", r.errors.indexOf("months") > -1);
      if (msg) { msg.textContent = R.errorGeneric; msg.hidden = false; }
      if (res) res.classList.add("is-stale");
      return;
    }
    amountEl.classList.remove("is-invalid");
    monthsEl.classList.remove("is-invalid");
    if (msg) msg.hidden = true;
    if (res) { res.classList.remove("is-stale"); animateResults(res); }

    // Active rule strip
    var stName = (R.stateNames && R.stateNames[r.state.code]) || r.state.name;
    var bankLabel = bankType === "gopal" ? R.bankGopal : (bankType === "coop" ? R.bankCoop : (bankType === "rrb" ? R.bankRrb : R.bankComm));
    var ruleSummary = r.bankType === "gopal"
      ? fill(R.ruleGopal, { state: stName })
      : (r.stateRuleApplied
          ? fill(R.ruleStateZero, { state: stName, bank: bankLabel, cap: money(r.stateCap), rate: pct(r.state.coopRate, 0) })
          : fill(R.ruleCentral, { state: stName, bank: bankLabel, cap: money(r.missCap) }));
    setText("kcc-active-rule", ruleSummary);

    // Plain-Language Farmer Sentences
    setHtml("kcc-line-good", fill(R.lineOnTime, {
      principal: "<strong>" + money(r.principal) + "</strong>",
      months: r.months,
      rate: "<strong>" + pct(r.effOnTimeRate) + "</strong>",
      interest: "<strong>" + money(r.onTimeInterest) + "</strong>",
      saved: "<strong>" + money(r.totalSubsidySaved) + "</strong>",
      total: "<strong>" + money(r.onTimeTotal) + "</strong>"
    }));

    var dueHint = (R.dueHints && R.dueHints[r.state.dueKey]) || (R.dueHints && R.dueHints.std) || "";
    setHtml("kcc-line-warn", fill(R.lineLate, {
      dueHint: dueHint,
      lateInt: "<strong>" + money(r.lateInterest) + "</strong>",
      lateTotal: "<strong>" + money(r.lateTotal) + "</strong>",
      loss: "<strong>" + money(r.lateLoss) + "</strong>"
    }));

    var colTxt = r.collateralStatus === "none" ? R.colNone : (r.collateralStatus === "tieup" ? R.colTieup : R.colReq);
    var feeTxt = r.feeWaived ? R.feeFree : R.feeBank;
    setHtml("kcc-line-info", colTxt + " · " + feeTxt);

    // 4 KPIs
    setText("k1-ontime-int", money(r.onTimeInterest));
    setText("k1-ontime-sub", fill(R.kpiRateSub, { rate: pct(r.effOnTimeRate) }));
    setText("k1-ontime-tot", money(r.onTimeTotal));
    setText("k1-ontime-tot-sub", r.bankType === "gopal" ? fill(R.kpiGopalEmi, { emi: money(r.monthlyEmi) }) : fill(R.kpiMonthsSub, { months: r.months }));
    setText("k1-saved", money(r.totalSubsidySaved));
    setText("k1-saved-sub", fill(R.kpiSavedSub, { cen: money(r.centralSubsidySaved), st: money(r.stateSubsidySaved) }));
    setText("k1-late-loss", money(r.lateLoss));
    setText("k1-late-sub", fill(R.kpiLateSub, { tot: money(r.lateTotal) }));

    // Comparison Table
    var tb = doc.getElementById("kcc-cmp-body");
    if (tb) {
      tb.innerHTML =
        '<tr class="kcc-row-good"><th scope="row">' + R.rowOnTime + "</th><td>" + pct(r.effOnTimeRate) + "</td><td>" + money(r.onTimeInterest) + "</td><td>" + money(r.onTimeTotal) + "</td></tr>" +
        '<tr class="kcc-row-warn"><th scope="row">' + R.rowLate + "</th><td>" + pct(r.effLateRate) + "</td><td>" + money(r.lateInterest) + "</td><td>" + money(r.lateTotal) + "</td></tr>";
    }

    // Slab Breakdown Table
    var sb = doc.getElementById("kcc-slab-body");
    if (sb) {
      sb.innerHTML = r.slabs.map(function (s) {
        var lbl = (R.slabLabels && R.slabLabels[s.label]) || s.label;
        var sInt = s.amount * (s.onTimeRate / 100) * (r.months / 12);
        return "<tr><th scope=\"row\">" + lbl + "</th><td>" + money(s.amount) + "</td><td>" + pct(s.onTimeRate, 1) + "</td><td>" + money(sInt) + "</td></tr>";
      }).join("");
    }
  }

  /* Tab 2: 6-Year KCC Limit Estimator */
  function calc2() {
    var areaEl = $("#kcc-area"), unitEl = $("#kcc-unit"), sofEl = $("#kcc-sof");
    var r = E.calculate6YearLimit({
      area: areaEl ? areaEl.value : 2,
      unit: unitEl ? unitEl.value : "acre",
      sofPerAcre: sofEl ? sofEl.value : 37000
    });
    var msg = $("#kcc-t2-msg"), res = $("#kcc-t2-res");
    if (!r.ok) {
      if (msg) { msg.textContent = R.errorGeneric; msg.hidden = false; }
      if (res) res.classList.add("is-stale");
      return;
    }
    if (msg) msg.hidden = true;
    if (res) { res.classList.remove("is-stale"); animateResults(res); }

    setHtml("kcc-t2-summary", fill(R.t2Summary, {
      acres: r.acres.toFixed(2),
      y1: "<strong>" + money(r.year1Limit) + "</strong>",
      y6: "<strong>" + money(r.year6Limit) + "</strong>"
    }));
    setText("k2-y1", money(r.year1Limit));
    setText("k2-y6", money(r.year6Limit));
    setText("k2-crop", money(r.cropCostY1));
    setText("k2-extras", money(r.postHarvestY1 + r.farmUpkeepY1));

    var tb = doc.getElementById("kcc-y6-body");
    if (tb) {
      tb.innerHTML = r.schedule.map(function (row) {
        var badge = row.collateralFree ? R.badgeNoCol : (row.feeWaived ? R.badgeZeroFee : R.badgeColReq);
        return "<tr><th scope=\"row\">" + fill(R.yearLbl, { y: row.year }) + "</th><td>" + money(row.cropPart) + "</td><td>" + money(row.extrasPart) + "</td><td><strong>" + money(row.limit) + "</strong></td><td>" + badge + "</td></tr>";
      }).join("");
    }
  }

  /* Wire Events */
  if (stateSel) {
    stateSel.addEventListener("change", function () {
      syncBankOptions();
      var st = E.getState(stateSel.value);
      var penalEl = $("#kcc-penal-rate");
      if (penalEl) penalEl.value = st.penalDefault;
      calc1();
    });
  }
  if (bankSel) bankSel.addEventListener("change", calc1);

  $$("[data-amt-chip]").forEach(function (c) {
    c.addEventListener("click", function () {
      var el = $("#kcc-amount");
      if (el) { el.value = Number(c.getAttribute("data-v")).toLocaleString("en-IN"); calc1(); }
    });
  });
  $$("[data-mo-chip]").forEach(function (c) {
    c.addEventListener("click", function () {
      var el = $("#kcc-months");
      if (el) { el.value = c.getAttribute("data-v"); calc1(); }
    });
  });
  $$("[data-crop-chip]").forEach(function (c) {
    c.addEventListener("click", function () {
      var el = $("#kcc-sof");
      if (el) { el.value = c.getAttribute("data-v"); syncChips("[data-crop-chip]", el.value); calc2(); }
    });
  });

  $$("#panel-kcc-interest input, #panel-kcc-interest select").forEach(function (el) {
    el.addEventListener("input", calc1);
    el.addEventListener("change", calc1);
  });
  $$("#panel-kcc-limit input, #panel-kcc-limit select").forEach(function (el) {
    el.addEventListener("input", calc2);
    el.addEventListener("change", calc2);
  });

  var b1 = $("#kcc-calc-btn"), r1 = $("#kcc-reset-btn"), b2 = $("#kcc-t2-btn");
  if (b1) b1.addEventListener("click", calc1);
  if (b2) b2.addEventListener("click", calc2);
  if (r1) {
    r1.addEventListener("click", function () {
      if (stateSel) stateSel.value = R.defaultState || "RJ";
      syncBankOptions();
      $("#kcc-amount").value = "1,50,000";
      $("#kcc-months").value = "12";
      if ($("#kcc-purpose")) $("#kcc-purpose").value = "crop";
      if ($("#kcc-above-rate")) $("#kcc-above-rate").value = "10.5";
      if ($("#kcc-late-months")) $("#kcc-late-months").value = "1";
      if ($("#kcc-penal-rate")) $("#kcc-penal-rate").value = "2";
      if ($("#kcc-custom-rebate")) $("#kcc-custom-rebate").value = "0";
      if ($("#kcc-prop-5l")) $("#kcc-prop-5l").checked = false;
      calc1();
    });
  }

  /* Tab Switching */
  $$(".kcc-tab").forEach(function (tab) {
    tab.addEventListener("click", function () {
      var target = tab.getAttribute("data-tab");
      $$(".kcc-tab").forEach(function (t) { t.setAttribute("aria-selected", t === tab ? "true" : "false"); });
      $("#panel-kcc-interest").hidden = target !== "interest";
      $("#panel-kcc-limit").hidden = target !== "limit";
      if (target === "limit") calc2();
    });
  });

  /* Init */
  syncBankOptions();
  calc1();
  calc2();
})();
