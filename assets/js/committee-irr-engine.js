/* EMIFORMULA — Committee / BC / Bhishi / Chit Fund True IRR & Gold Loan Comparator Engine (pure JS, no DOM) */
(function () {
  "use strict";

  function num(v, d) {
    var n = typeof v === "string" ? Number(v.replace(/,/g, "")) : Number(v);
    return isFinite(n) ? n : (d === undefined ? 0 : d);
  }

  /* Standard reducing-balance EMI */
  function emi(principal, annualRate, months) {
    principal = num(principal);
    months = Math.round(num(months));
    if (principal <= 0 || months <= 0) return 0;
    var r = num(annualRate) / 1200;
    if (r === 0) return principal / months;
    var f = Math.pow(1 + r, months);
    return (principal * r * f) / (f - 1);
  }

  /* NPV and derivative for cash flows cf[0..N-1] occurring at t = 1..N */
  function npvAndDeriv(cf, r) {
    var npv = 0, dnpv = 0, base = 1 + r;
    if (base <= 1e-6) return { npv: NaN, dnpv: NaN };
    var pow = base;
    for (var t = 1; t <= cf.length; t++) {
      var c = cf[t - 1];
      npv += c / pow;
      dnpv -= (t * c) / (pow * base);
      pow *= base;
    }
    return { npv: npv, dnpv: dnpv };
  }

  /* Safeguarded Newton-Raphson + Bisection inside bracket [lo, hi] */
  function refineRoot(cf, lo, hi) {
    var flo = npvAndDeriv(cf, lo).npv;
    var fhi = npvAndDeriv(cf, hi).npv;
    if (!isFinite(flo) || !isFinite(fhi)) return NaN;
    if (Math.abs(flo) < 1e-10) return lo;
    if (Math.abs(fhi) < 1e-10) return hi;
    if (flo * fhi > 0) return NaN;

    var r = 0.5 * (lo + hi);
    for (var iter = 0; iter < 60; iter++) {
      var res = npvAndDeriv(cf, r);
      var f = res.npv, df = res.dnpv;
      if (!isFinite(f)) return 0.5 * (lo + hi);
      if (Math.abs(f) < 1e-9) return r;
      if (flo * f < 0) { hi = r; fhi = f; } else { lo = r; flo = f; }
      var next = (isFinite(df) && Math.abs(df) > 1e-12) ? (r - f / df) : 0.5 * (lo + hi);
      if (!(next > lo && next < hi)) next = 0.5 * (lo + hi);
      if (Math.abs(next - r) < 1e-10) return next;
      r = next;
    }
    return r;
  }

  /* Compute MIRR (monthly) for arbitrary cash flows when IRR has 0 or >1 economically ambiguous roots */
  function solveMIRR(cf, financeAnnualPct, reinvestAnnualPct) {
    var rf = num(financeAnnualPct, 10) / 1200;
    var rr = num(reinvestAnnualPct, 6) / 1200;
    var N = cf.length;
    var pvNeg = 0, fvPos = 0;
    for (var t = 1; t <= N; t++) {
      var c = cf[t - 1];
      if (c < 0) pvNeg += (-c) / Math.pow(1 + rf, t);
      else if (c > 0) fvPos += c * Math.pow(1 + rr, N - t);
    }
    if (pvNeg <= 0 || fvPos <= 0) return NaN;
    return Math.pow(fvPos / pvNeg, 1 / N) - 1;
  }

  /* Find monthly IRR (returns { monthly, nominalApr, ear, method, rootsFound }) */
  function solveIRR(cf, preferDirection) {
    // preferDirection: 'borrow' (net cash < 0, expect positive borrowing rate) or 'save' (net cash > 0, expect positive saving return)
    var roots = [];
    var step = 0.0025;
    var prevR = -0.06;
    var prevF = npvAndDeriv(cf, prevR).npv;

    for (var r = prevR + step; r <= 0.3501; r += step) {
      var f = npvAndDeriv(cf, r).npv;
      if (isFinite(prevF) && isFinite(f)) {
        if (Math.abs(f) < 1e-10) {
          roots.push(r);
        } else if (prevF * f < 0) {
          var root = refineRoot(cf, prevR, r);
          if (isFinite(root)) {
            if (!roots.length || Math.abs(root - roots[roots.length - 1]) > 1e-5) {
              roots.push(root);
            }
          }
        }
      }
      prevR = r;
      prevF = f;
    }

    if (roots.length === 1) {
      var rm = roots[0];
      return {
        monthly: rm,
        nominalApr: rm * 12 * 100,
        ear: (Math.pow(1 + rm, 12) - 1) * 100,
        method: "irr",
        rootsFound: 1
      };
    }

    if (roots.length > 1) {
      // Pick the economically sensible root closest to typical monthly rates (0% to 8%/mo)
      var sorted = roots.slice().sort(function (a, b) {
        var scoreA = (a >= -0.02 && a <= 0.12) ? Math.abs(a - 0.015) : 10 + Math.abs(a);
        var scoreB = (b >= -0.02 && b <= 0.12) ? Math.abs(b - 0.015) : 10 + Math.abs(b);
        return scoreA - scoreB;
      });
      var chosen = sorted[0];
      return {
        monthly: chosen,
        nominalApr: chosen * 12 * 100,
        ear: (Math.pow(1 + chosen, 12) - 1) * 100,
        method: "irr",
        rootsFound: roots.length
      };
    }

    // Fallback to MIRR when NPV never crosses zero cleanly
    var mirr = solveMIRR(cf, 10, 6);
    if (isFinite(mirr)) {
      return {
        monthly: mirr,
        nominalApr: mirr * 12 * 100,
        ear: (Math.pow(1 + mirr, 12) - 1) * 100,
        method: "mirr",
        rootsFound: 0
      };
    }
    return { monthly: 0, nominalApr: 0, ear: 0, method: "none", rootsFound: 0 };
  }

  /* Build monthly bid schedule for months 1..N */
  function buildBids(N, pot, liftMonth, userBid, commissionAmt, bidPattern, avgOtherBidPct) {
    var bids = [];
    var avgPct = Math.max(0, Math.min(50, num(avgOtherBidPct, 12))) / 100;
    // In decay mode, start bid is scaled so average across months ~= avgPct * pot, tapering linearly to 0 in month N
    var startBid = Math.min(pot * 0.45, Math.max(commissionAmt, 2 * avgPct * pot));
    for (var t = 1; t <= N; t++) {
      if (t === liftMonth) {
        bids.push(userBid);
      } else if (t === N) {
        bids.push(commissionAmt); // Last month usually has no competitive discount beyond commission
      } else if (bidPattern === "flat") {
        bids.push(Math.max(commissionAmt, avgPct * pot));
      } else {
        var frac = (N - t) / Math.max(1, N - 1);
        bids.push(Math.max(commissionAmt, startBid * frac));
      }
    }
    return bids;
  }

  /* Build cash-flow rows for a member lifting in month k with bid userBid */
  function buildCashFlows(params) {
    var N = Math.round(num(params.members));
    var C = num(params.installment);
    var V = N * C;
    var k = Math.round(num(params.liftMonth));
    var fPct = Math.max(0, num(params.commissionPct));
    var F = V * (fPct / 100);
    var userBid = Math.max(0, num(params.bidAmount));
    var commInside = params.commissionInsideBid !== false;
    var divRule = params.dividendRule === "non_prized" ? "non_prized" : "all";
    var bidPattern = params.bidPattern === "flat" ? "flat" : "decay";
    var avgOtherBidPct = num(params.avgOtherBidPct, 12);

    var bids = buildBids(N, V, k, userBid, commInside ? F : 0, bidPattern, avgOtherBidPct);
    var prize = commInside ? Math.max(0, V - userBid) : Math.max(0, V - userBid - F);

    var schedule = [];
    var cf = [];
    var totalPaid = 0, totalDividend = 0;

    for (var t = 1; t <= N; t++) {
      var bt = bids[t - 1];
      var distributable = commInside ? Math.max(0, bt - F) : Math.max(0, bt);
      var div = distributable / N;
      if (divRule === "non_prized" && t > k) {
        div = 0;
      }
      var netInstallment = Math.max(0, C - div);
      var inflow = (t === k) ? prize : 0;
      var netCf = inflow - netInstallment;

      totalPaid += netInstallment;
      totalDividend += div;
      cf.push(netCf);
      schedule.push({
        month: t,
        bid: bt,
        dividend: div,
        installmentPaid: netInstallment,
        inflow: inflow,
        netCf: netCf,
        isLift: t === k
      });
    }

    return {
      N: N, C: C, V: V, k: k, F: F, userBid: userBid, prize: prize,
      totalPaid: totalPaid, totalDividend: totalDividend,
      netGainOrCost: prize - totalPaid, // negative = net cost paid (borrower), positive = net gain (saver)
      cf: cf, schedule: schedule
    };
  }

  /* Solve for Maximum Safe Bid (B_max) where committee NPV at target monthly loan rate = 0 */
  function solveMaxSafeBid(params, targetAnnualRatePct) {
    var N = Math.round(num(params.members));
    var C = num(params.installment);
    var V = N * C;
    var fPct = Math.max(0, num(params.commissionPct));
    var F = V * (fPct / 100);
    var commInside = params.commissionInsideBid !== false;
    var rTarget = num(targetAnnualRatePct) / 1200;

    function npvAtBid(bid) {
      var p = Object.assign({}, params, { bidAmount: bid });
      var built = buildCashFlows(p);
      return npvAndDeriv(built.cf, rTarget).npv;
    }

    var lo = commInside ? F : 0;
    var hi = V * 0.55;
    var fLo = npvAtBid(lo);
    var fHi = npvAtBid(hi);

    // As bid increases, prize decreases -> NPV decreases (fLo > fHi)
    if (fLo <= 0) return lo; // Even at minimum bid, committee is already costlier than target loan rate
    if (fHi >= 0) return hi;

    for (var iter = 0; iter < 45; iter++) {
      var mid = 0.5 * (lo + hi);
      var fMid = npvAtBid(mid);
      if (fMid > 0) lo = mid; else hi = mid;
    }
    return 0.5 * (lo + hi);
  }

  /* ---------- Tab 1: Borrower Analysis (Committee Bid vs Gold/Personal Loan) ---------- */
  function analyzeBorrower(i) {
    var errors = [];
    var N = Math.round(num(i.members, NaN));
    var C = num(i.installment, NaN);
    var k = Math.round(num(i.liftMonth, NaN));
    var bid = num(i.bidAmount, NaN);
    var commPct = num(i.commissionPct, 5);
    var loanRate = num(i.loanRate, 10.5);
    var loanFeePct = Math.max(0, num(i.loanFeePct, 0.5));
    var avgOtherBidPct = Math.max(0, num(i.avgOtherBidPct, 12));

    if (!(N >= 3 && N <= 120)) errors.push("members");
    if (!(C >= 100)) errors.push("installment");
    if (!(k >= 1 && k <= N)) errors.push("liftMonth");
    var V = N * C;
    if (!(bid >= 0 && bid < V)) errors.push("bidAmount");
    if (!(commPct >= 0 && commPct <= 20)) errors.push("commissionPct");
    if (!(loanRate >= 0 && loanRate <= 48)) errors.push("loanRate");
    if (errors.length) return { ok: false, errors: errors };

    var baseParams = {
      members: N, installment: C, liftMonth: k, bidAmount: bid,
      commissionPct: commPct,
      commissionInsideBid: i.commissionInsideBid !== false,
      dividendRule: i.dividendRule || "all",
      bidPattern: i.bidPattern || "decay",
      avgOtherBidPct: avgOtherBidPct
    };

    var built = buildCashFlows(baseParams);
    var irr = solveIRR(built.cf, "borrow");

    // Alternative loan comparison: borrowing exact prize money P_k for remaining tenure m = max(1, N - k)
    // Wait: if user lifts in month k, they have (N - k) months left to repay; if k === N, remaining = 1 for display safety
    var remMonths = Math.max(1, N - k);
    var loanEmi = emi(built.prize, loanRate, remMonths);
    var loanRepayment = loanEmi * remMonths;
    var loanInterest = Math.max(0, loanRepayment - built.prize);
    var loanFeeWithGst = built.prize * (loanFeePct / 100) * 1.18;
    var loanTotalExtraCost = loanInterest + loanFeeWithGst;

    // Committee's extra cost over prize received = totalPaid - prize (if positive, user paid more than received)
    var committeeNetCost = built.totalPaid - built.prize;
    var savingsWithLoan = committeeNetCost - loanTotalExtraCost; // > 0 means Loan is cheaper

    // Solve Maximum Safe Bid for user's liftMonth k at loanRate
    var maxSafeBid = solveMaxSafeBid(baseParams, loanRate);
    var maxSafeBidPct = V > 0 ? (maxSafeBid / V) * 100 : 0;

    // Decision status
    var isSaver = built.netGainOrCost >= 0;
    var verdict = isSaver ? "saver" : (irr.nominalApr > loanRate + 0.25 ? "loan_better" : "committee_ok");

    // Build All-Months Decision Matrix (using realistic decaying bid curve across every month 1..N)
    var matrix = [];
    var avgPct = Math.max(0, Math.min(50, avgOtherBidPct)) / 100;
    var startBid = Math.min(V * 0.45, Math.max(built.F, 2 * avgPct * V));
    for (var m = 1; m <= N; m++) {
      var mBid = (m === k) ? bid : (m === N ? (baseParams.commissionInsideBid ? built.F : 0) : Math.max(baseParams.commissionInsideBid ? built.F : 0, startBid * ((N - m) / Math.max(1, N - 1))));
      var mp = Object.assign({}, baseParams, { liftMonth: m, bidAmount: mBid });
      var mb = buildCashFlows(mp);
      var mi = solveIRR(mb.cf, mb.netGainOrCost < 0 ? "borrow" : "save");
      var mVerdict = mb.netGainOrCost >= 0 ? "saver" : (mi.nominalApr > loanRate + 0.25 ? "loan_better" : "committee_ok");
      matrix.push({
        month: m,
        bid: mBid,
        prize: mb.prize,
        totalPaid: mb.totalPaid,
        netCostOrGain: mb.netGainOrCost,
        nominalApr: mi.nominalApr,
        ear: mi.ear,
        verdict: mVerdict,
        isCurrent: m === k
      });
    }

    return {
      ok: true,
      potValue: V,
      members: N,
      installment: C,
      liftMonth: k,
      bidAmount: bid,
      bidPct: (bid / V) * 100,
      commissionAmt: built.F,
      prizeMoney: built.prize,
      totalPaid: built.totalPaid,
      totalDividend: built.totalDividend,
      committeeNetCost: committeeNetCost,
      isSaver: isSaver,
      irr: irr,
      loanRate: loanRate,
      remMonths: remMonths,
      loanEmi: loanEmi,
      loanInterest: loanInterest,
      loanFeeWithGst: loanFeeWithGst,
      loanTotalExtraCost: loanTotalExtraCost,
      savingsWithLoan: savingsWithLoan,
      maxSafeBid: maxSafeBid,
      maxSafeBidPct: maxSafeBidPct,
      verdict: verdict,
      schedule: built.schedule,
      matrix: matrix
    };
  }

  /* ---------- Bank RD (quarterly compounded, Indian bank formula) & SIP helpers ---------- */
  function rdMaturity(monthlyDeposit, annualRatePct, months) {
    var r = num(annualRatePct) / 100;
    var total = 0;
    for (var m = 0; m < months; m++) {
      var quarters = (months - m) / 3;
      total += monthlyDeposit * Math.pow(1 + r / 4, quarters);
    }
    return total;
  }

  function sipMaturity(monthlyDeposit, annualRatePct, months) {
    var i = num(annualRatePct) / 1200;
    if (i === 0) return monthlyDeposit * months;
    return monthlyDeposit * ((Math.pow(1 + i, months) - 1) / i) * (1 + i);
  }

  /* ---------- Tab 2: Saver Analysis (Waiting for Last Months vs RD & SIP) ---------- */
  function analyzeSaver(i) {
    var errors = [];
    var N = Math.round(num(i.members, NaN));
    var C = num(i.installment, NaN);
    var k = Math.round(num(i.saverMonth, N));
    var commPct = num(i.commissionPct, 5);
    var avgBidPct = num(i.avgBidPct, 14);
    var rdRate = num(i.rdRate, 7.0);
    var taxSlab = num(i.taxSlab, 20);
    var sipRate = num(i.sipRate, 12.0);

    if (!(N >= 3 && N <= 120)) errors.push("sMembers");
    if (!(C >= 100)) errors.push("sInstallment");
    if (!(k >= 1 && k <= N)) errors.push("saverMonth");
    if (!(commPct >= 0 && commPct <= 20)) errors.push("sCommissionPct");
    if (!(avgBidPct >= 0 && avgBidPct <= 45)) errors.push("sAvgBidPct");
    if (!(rdRate >= 0 && rdRate <= 20)) errors.push("rdRate");
    if (!(sipRate >= 0 && sipRate <= 30)) errors.push("sipRate");
    if (errors.length) return { ok: false, errors: errors };

    var V = N * C;
    var F = V * (commPct / 100);
    var commInside = i.commissionInsideBid !== false;
    var startBid = Math.min(V * 0.45, Math.max(F, 2 * (avgBidPct / 100) * V));
    var kBid = (k === N) ? (commInside ? F : 0) : Math.max(commInside ? F : 0, startBid * ((N - k) / Math.max(1, N - 1)));

    var built = buildCashFlows({
      members: N, installment: C, liftMonth: k, bidAmount: kBid,
      commissionPct: commPct, commissionInsideBid: commInside,
      dividendRule: i.dividendRule || "all", bidPattern: "decay", avgOtherBidPct: avgBidPct
    });

    var irr = solveIRR(built.cf, "save");
    var avgMonthlyOutflow = built.totalPaid / N;

    // Compare same total cash invested (avgMonthlyOutflow per month for N months) in Bank RD & SIP
    var rdGross = rdMaturity(avgMonthlyOutflow, rdRate, N);
    var rdInterest = Math.max(0, rdGross - built.totalPaid);
    var rdTax = rdInterest * (Math.max(0, Math.min(40, taxSlab)) / 100);
    var rdNet = rdGross - rdTax;
    var rdNetProfit = rdNet - built.totalPaid;
    var rdPostTaxRate = rdRate * (1 - Math.max(0, Math.min(40, taxSlab)) / 100);

    var sipGross = sipMaturity(avgMonthlyOutflow, sipRate, N);
    var sipProfit = Math.max(0, sipGross - built.totalPaid);

    var cmtProfit = built.prize - built.totalPaid;
    var winner = "committee";
    var bestVal = built.prize;
    if (rdNet > bestVal) { winner = "rd"; bestVal = rdNet; }
    if (sipGross > bestVal) { winner = "sip"; bestVal = sipGross; }

    return {
      ok: true,
      potValue: V,
      members: N,
      installment: C,
      saverMonth: k,
      prizeMoney: built.prize,
      totalPaid: built.totalPaid,
      totalDividend: built.totalDividend,
      cmtProfit: cmtProfit,
      avgMonthlyOutflow: avgMonthlyOutflow,
      irr: irr,
      rdRate: rdRate,
      taxSlab: taxSlab,
      rdPostTaxRate: rdPostTaxRate,
      rdGross: rdGross,
      rdNet: rdNet,
      rdNetProfit: rdNetProfit,
      sipRate: sipRate,
      sipGross: sipGross,
      sipProfit: sipProfit,
      diffVsRd: built.prize - rdNet,
      diffVsSip: built.prize - sipGross,
      winner: winner,
      schedule: built.schedule
    };
  }

  window.EMIFORMULA_COMMITTEE = {
    emi: emi,
    solveIRR: solveIRR,
    solveMIRR: solveMIRR,
    solveMaxSafeBid: solveMaxSafeBid,
    analyzeBorrower: analyzeBorrower,
    analyzeSaver: analyzeSaver,
    num: num
  };
})();
