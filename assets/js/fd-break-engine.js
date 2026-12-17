/* EMIFORMULA — Break Old FD & Reinvest at Higher Rate Break-Even Engine (pure JS, no DOM) */
(function () {
  "use strict";

  function num(v, d) {
    var n = typeof v === "string" ? Number(v.replace(/,/g, "")) : Number(v);
    return isFinite(n) ? n : (d === undefined ? 0 : d);
  }

  /* Indian bank FD compounding (quarterly default: freq=4; supports 1,2,4,12) */
  function fdMaturity(principal, annualRatePct, months, freq) {
    var P = num(principal), R = num(annualRatePct), m = num(months), f = num(freq, 4);
    if (P <= 0 || m <= 0) return Math.max(0, P);
    if (R <= 0) return P;
    return P * Math.pow(1 + R / (100 * f), (m / 12) * f);
  }

  /* Solve exact closed-form break-even annual rate R_BE (%) such that fdMaturity(P_break, R_BE, remMonths, f) = target */
  function breakEvenRate(pBreak, targetMaturity, remMonths, freq) {
    var f = num(freq, 4);
    if (pBreak <= 0 || remMonths <= 0 || targetMaturity <= pBreak) return 0;
    var ratio = targetMaturity / pBreak;
    var exp = 12 / (remMonths * f);
    return (Math.pow(ratio, exp) - 1) * 100 * f;
  }

  /* Effective annualized CAGR (%) from start P to end M over totalMonths */
  function cagrPct(startP, endM, totalMonths) {
    if (startP <= 0 || endM <= 0 || totalMonths <= 0) return 0;
    return (Math.pow(endM / startP, 12 / totalMonths) - 1) * 100;
  }

  /* ---------- Tab 1: Same-Maturity Horizon (Hold vs Break & Reinvest for Remaining Months) ---------- */
  function analyzeBreakEven(i) {
    var errors = [];
    var P = num(i.principal, NaN);
    var oldRate = num(i.oldRate, NaN);
    var totalMonths = num(i.totalMonths, NaN);
    var elapsedMonths = num(i.elapsedMonths, NaN);
    var slabRate = num(i.slabRate, NaN);
    var penaltyPct = num(i.penaltyPct, 0.5);
    var newRate = num(i.newRate, NaN);
    var taxSlab = Math.max(0, Math.min(42.744, num(i.taxSlab, 20)));
    var freq = num(i.compoundingFreq, 4);

    if (!(P >= 1000)) errors.push("principal");
    if (!(oldRate > 0 && oldRate <= 25)) errors.push("oldRate");
    if (!(totalMonths >= 2 && totalMonths <= 240)) errors.push("totalMonths");
    if (!(elapsedMonths >= 1 && elapsedMonths < totalMonths)) errors.push("elapsedMonths");
    if (!(slabRate >= 0 && slabRate <= 25)) errors.push("slabRate");
    if (!(penaltyPct >= 0 && penaltyPct <= 5)) errors.push("penaltyPct");
    if (!(newRate > 0 && newRate <= 25)) errors.push("newRate");
    if (errors.length) return { ok: false, errors: errors };

    var remMonths = totalMonths - elapsedMonths;
    var taxRate = taxSlab / 100;

    // Path A: Hold existing FD to maturity
    var holdGross = fdMaturity(P, oldRate, totalMonths, freq);
    var holdInterest = Math.max(0, holdGross - P);
    var holdTax = holdInterest * taxRate;
    var holdNet = holdGross - holdTax;

    // Path B: Break today & reinvest for remaining remMonths at newRate
    // Indian bank rule: applicable rate for elapsed period = min(oldRate, slabRate) - penaltyPct
    var baseElapsedRate = Math.min(oldRate, slabRate);
    var effElapsedRate = Math.max(0, baseElapsedRate - penaltyPct);
    var breakPayout = fdMaturity(P, effElapsedRate, elapsedMonths, freq);
    var phase1Interest = Math.max(0, breakPayout - P);

    // Penalty/downgrade loss incurred today vs what FD had accrued at oldRate
    var accruedAtOld = fdMaturity(P, oldRate, elapsedMonths, freq);
    var immediateHaircut = Math.max(0, accruedAtOld - breakPayout);

    var reinvGross = fdMaturity(breakPayout, newRate, remMonths, freq);
    var totalReinvInterest = Math.max(0, reinvGross - P);
    var phase2Interest = Math.max(0, reinvGross - breakPayout);
    var reinvTax = totalReinvInterest * taxRate;
    var reinvNet = reinvGross - reinvTax;

    var grossGain = reinvGross - holdGross;
    var netGain = reinvNet - holdNet;
    var beRate = breakEvenRate(breakPayout, holdGross, remMonths, freq);
    var rateMargin = newRate - beRate;

    var verdict = netGain > 1 ? "break" : (netGain < -1 ? "hold" : "tie");

    // Scenario matrix: new rate from oldRate + 0.25% to +2.00%
    var deltas = [0.25, 0.5, 0.75, 1.0, 1.25, 1.5, 2.0];
    var scenarios = deltas.map(function (d) {
      var rTest = oldRate + d;
      var rg = fdMaturity(breakPayout, rTest, remMonths, freq);
      var rn = rg - Math.max(0, rg - P) * taxRate;
      var ng = rn - holdNet;
      return {
        delta: d,
        newRate: rTest,
        reinvNet: rn,
        netGain: ng,
        verdict: ng > 1 ? "break" : "hold"
      };
    });

    // Penalty sensitivity (0%, 0.5%, 1.0%)
    var penalties = [0, 0.5, 1.0].map(function (pen) {
      var er = Math.max(0, baseElapsedRate - pen);
      var bp = fdMaturity(P, er, elapsedMonths, freq);
      var rg = fdMaturity(bp, newRate, remMonths, freq);
      var rn = rg - Math.max(0, rg - P) * taxRate;
      return {
        penalty: pen,
        breakPayout: bp,
        beRate: breakEvenRate(bp, holdGross, remMonths, freq),
        netGain: rn - holdNet
      };
    });

    return {
      ok: true,
      principal: P,
      oldRate: oldRate,
      totalMonths: totalMonths,
      elapsedMonths: elapsedMonths,
      remMonths: remMonths,
      slabRate: slabRate,
      penaltyPct: penaltyPct,
      effElapsedRate: effElapsedRate,
      newRate: newRate,
      taxSlab: taxSlab,
      holdGross: holdGross,
      holdInterest: holdInterest,
      holdTax: holdTax,
      holdNet: holdNet,
      holdPostTaxCagr: cagrPct(P, holdNet, totalMonths),
      breakPayout: breakPayout,
      phase1Interest: phase1Interest,
      phase2Interest: phase2Interest,
      immediateHaircut: immediateHaircut,
      reinvGross: reinvGross,
      totalReinvInterest: totalReinvInterest,
      reinvTax: reinvTax,
      reinvNet: reinvNet,
      reinvPostTaxCagr: cagrPct(P, reinvNet, totalMonths),
      grossGain: grossGain,
      netGain: netGain,
      breakEvenRate: beRate,
      rateMargin: rateMargin,
      verdict: verdict,
      scenarios: scenarios,
      penalties: penalties
    };
  }

  /* ---------- Tab 2: Special-Tenure Reinvestment (e.g., 444-day / 18-mo / 24-mo Promo FD) ---------- */
  function analyzeSpecialTenure(i) {
    var errors = [];
    var P = num(i.principal, NaN);
    var oldRate = num(i.oldRate, NaN);
    var totalMonths = num(i.totalMonths, NaN);
    var elapsedMonths = num(i.elapsedMonths, NaN);
    var slabRate = num(i.slabRate, NaN);
    var penaltyPct = num(i.penaltyPct, 0.5);
    var promoRate = num(i.promoRate, NaN);
    var promoMonths = num(i.promoMonths, NaN);
    var taxSlab = Math.max(0, Math.min(42.744, num(i.taxSlab, 20)));
    var freq = num(i.compoundingFreq, 4);

    if (!(P >= 1000)) errors.push("sPrincipal");
    if (!(oldRate > 0 && oldRate <= 25)) errors.push("sOldRate");
    if (!(totalMonths >= 2 && totalMonths <= 240)) errors.push("sTotalMonths");
    if (!(elapsedMonths >= 1 && elapsedMonths < totalMonths)) errors.push("sElapsedMonths");
    if (!(slabRate >= 0 && slabRate <= 25)) errors.push("sSlabRate");
    if (!(penaltyPct >= 0 && penaltyPct <= 5)) errors.push("sPenaltyPct");
    if (!(promoRate > 0 && promoRate <= 25)) errors.push("promoRate");
    if (!(promoMonths >= 3 && promoMonths <= 120)) errors.push("promoMonths");
    if (errors.length) return { ok: false, errors: errors };

    var taxRate = taxSlab / 100;
    var remMonths = totalMonths - elapsedMonths;
    var holdGross = fdMaturity(P, oldRate, totalMonths, freq);
    var holdNet = holdGross - Math.max(0, holdGross - P) * taxRate;
    var holdNetCagr = cagrPct(P, holdNet, totalMonths);

    var effElapsed = Math.max(0, Math.min(oldRate, slabRate) - penaltyPct);
    var breakPayout = fdMaturity(P, effElapsed, elapsedMonths, freq);
    var promoGross = fdMaturity(breakPayout, promoRate, promoMonths, freq);
    var promoTotalMonths = elapsedMonths + promoMonths;
    var promoNet = promoGross - Math.max(0, promoGross - P) * taxRate;
    var promoNetCagr = cagrPct(P, promoNet, promoTotalMonths);

    var extraLockMonths = promoMonths - remMonths;
    var cagrDiff = promoNetCagr - holdNetCagr;

    return {
      ok: true,
      principal: P,
      remMonths: remMonths,
      promoMonths: promoMonths,
      promoTotalMonths: promoTotalMonths,
      extraLockMonths: extraLockMonths,
      breakPayout: breakPayout,
      holdGross: holdGross,
      holdNet: holdNet,
      holdNetCagr: holdNetCagr,
      promoGross: promoGross,
      promoNet: promoNet,
      promoNetCagr: promoNetCagr,
      cagrDiff: cagrDiff,
      netValueDiff: promoNet - holdNet,
      verdict: cagrDiff > 0.05 ? "break" : "hold"
    };
  }

  window.EMIFORMULA_FD_BREAK = {
    fdMaturity: fdMaturity,
    breakEvenRate: breakEvenRate,
    cagrPct: cagrPct,
    analyzeBreakEven: analyzeBreakEven,
    analyzeSpecialTenure: analyzeSpecialTenure,
    num: num
  };
})();
