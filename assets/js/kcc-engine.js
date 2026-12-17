/* EMIFORMULA — KCC (Kisan Credit Card) Official Math & All-India State Rules Engine
   Grounded in: RBI KCC Master Directions (June 19, 2026; w.e.f. Jan 1, 2027),
   RBI Collateral-Free Circular (₹2L w.e.f. Jan 1, 2025), RBI MISS Circular (Jan 13, 2026),
   and State Cooperative 0%/2% Crop Loan Subvention Rules. */
(function (root) {
  "use strict";

  function num(v) {
    var t = String(v === undefined || v === null ? "" : v).replace(/,/g, "").trim();
    if (t === "") return NaN;
    var n = Number(t);
    return isFinite(n) ? n : NaN;
  }

  function round1000(v) {
    return Math.round(v / 1000) * 1000;
  }

  /* All 28 States + 8 UTs with verified official state-level subvention rules.
     coopCap: max ₹ covered by state extra subsidy in Cooperative/PACS (0 = follows Central MISS 4% only)
     coopRate: effective farmer interest % on-time up to coopCap in Cooperative/PACS
     commCovered: true if state extra subsidy also applies to Commercial Banks (e.g., MH, OR, GA)
     tier2Cap / tier2Rate: optional second slab (Odisha: ₹1L–₹3L at 2%)
     penalDefault: typical overdue penal rate % (e.g., Haryana DCCB 5%, standard 2%)
     dueKey: due date hint key ("rj" | "mh" | "mp" | "std")
     hasGopal: true for Rajasthan Gopal Credit Card (₹1L @ 0%, 12 months)
  */
  var STATES = [
    { code: "RJ", name: "Rajasthan", coopCap: 150000, coopRate: 0, commCovered: false, penalDefault: 2, dueKey: "rj", hasGopal: true, schemeTag: "Rajasthan Interest-Free Crop Loan (Coop/PACS ≤ ₹1.5L @ 0%)" },
    { code: "GJ", name: "Gujarat", coopCap: 300000, coopRate: 0, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Gujarat Zero-Interest Crop Loan (Coop/PACS ≤ ₹3L @ 0%)" },
    { code: "MP", name: "Madhya Pradesh", coopCap: 300000, coopRate: 0, commCovered: false, penalDefault: 2, dueKey: "mp", schemeTag: "MP Zero-Interest Crop Loan (PACS/DCCB ≤ ₹3L @ 0%)" },
    { code: "MH", name: "Maharashtra", coopCap: 300000, coopRate: 0, commCovered: true, penalDefault: 2, dueKey: "mh", schemeTag: "Dr. Panjabrao Deshmukh Interest Rebate (≤ ₹3L @ 0%)" },
    { code: "OR", name: "Odisha", coopCap: 100000, coopRate: 0, tier2Cap: 300000, tier2Rate: 2, commCovered: true, penalDefault: 2, dueKey: "std", schemeTag: "Odisha Interest Subvention (≤ ₹1L @ 0%; ₹1L–₹3L @ 2%)" },
    { code: "GA", name: "Goa", coopCap: 300000, coopRate: 0, commCovered: true, penalDefault: 2, dueKey: "std", schemeTag: "Goa Farm Loan Interest Subsidy 2025–28 (≤ ₹3L @ 0%)" },
    { code: "TN", name: "Tamil Nadu", coopCap: 300000, coopRate: 0, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Tamil Nadu Coop Interest-Free Crop Loan (PACS @ 0%)" },
    { code: "HR", name: "Haryana", coopCap: 300000, coopRate: 0, commCovered: false, penalDefault: 5, dueKey: "std", schemeTag: "Haryana Coop Crop Loan Subvention (PACS ≤ ₹3L @ 0%)" },
    { code: "PB", name: "Punjab", coopCap: 300000, coopRate: 0, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Punjab Coop Zero-Interest Crop Loan (PACS @ 0%)" },
    { code: "KA", name: "Karnataka", coopCap: 300000, coopRate: 0, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Karnataka Coop Zero-Interest Crop Loan (≤ ₹3L @ 0%)" },
    { code: "CG", name: "Chhattisgarh", coopCap: 300000, coopRate: 0, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Chhattisgarh Coop Zero-Interest Crop Loan (≤ ₹3L @ 0%)" },
    { code: "AP", name: "Andhra Pradesh", coopCap: 100000, coopRate: 0, commCovered: true, penalDefault: 2, dueKey: "std", schemeTag: "AP Zero-Interest Crop Loan (≤ ₹1L @ 0%; ₹1L–₹3L @ 4%)" },
    { code: "UP", name: "Uttar Pradesh", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" },
    { code: "BR", name: "Bihar", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" },
    { code: "WB", name: "West Bengal", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" },
    { code: "JH", name: "Jharkhand", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" },
    { code: "UK", name: "Uttarakhand", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" },
    { code: "HP", name: "Himachal Pradesh", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" },
    { code: "AS", name: "Assam", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" },
    { code: "KL", name: "Kerala", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" },
    { code: "TS", name: "Telangana", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" },
    { code: "AR", name: "Arunachal Pradesh", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" },
    { code: "MN", name: "Manipur", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" },
    { code: "ML", name: "Meghalaya", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" },
    { code: "MZ", name: "Mizoram", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" },
    { code: "NL", name: "Nagaland", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" },
    { code: "SK", name: "Sikkim", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" },
    { code: "TR", name: "Tripura", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" },
    { code: "AN", name: "Andaman & Nicobar (UT)", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" },
    { code: "CH", name: "Chandigarh (UT)", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" },
    { code: "DN", name: "Dadra & Nagar Haveli and Daman & Diu (UT)", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" },
    { code: "DL", name: "Delhi (NCT)", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" },
    { code: "JK", name: "Jammu & Kashmir (UT)", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" },
    { code: "LA", name: "Ladakh (UT)", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" },
    { code: "LD", name: "Lakshadweep (UT)", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" },
    { code: "PY", name: "Puducherry (UT)", coopCap: 0, coopRate: 4, commCovered: false, penalDefault: 2, dueKey: "std", schemeTag: "Central RBI MISS Rule (≤ ₹3L @ 4% on-time)" }
  ];

  var STATE_MAP = {};
  for (var i = 0; i < STATES.length; i++) STATE_MAP[STATES[i].code] = STATES[i];

  function getState(code) {
    return STATE_MAP[code] || STATE_MAP.RJ;
  }

  /* Main Tab 1 Calculation:
     Inputs:
       stateCode: "RJ", "GJ", ...
       bankType: "coop" | "commercial" | "rrb" | "gopal"
       purpose: "crop" | "allied"
       amount: ₹ loan amount (>0)
       months: duration in months (1..36, typically 6/12/18)
       aboveCapRate: bank normal agri rate above MISS cap (default 10.5%)
       lateExtraMonths: extra overdue months if late (default 1)
       penalRate: penal interest % on overdue period (default state.penalDefault)
       customStateRebate: optional user override % (0..4)
       useProposed5L: boolean (Budget 2025-26 ₹5L what-if cap)
  */
  function calculateKCC(inp) {
    var st = getState(inp.stateCode || "RJ");
    var bankType = inp.bankType || "coop";
    if (bankType === "gopal" && !st.hasGopal) bankType = "coop";
    var purpose = inp.purpose || "crop";
    var P = num(inp.amount);
    var months = num(inp.months);
    var aboveCapRate = isFinite(num(inp.aboveCapRate)) ? num(inp.aboveCapRate) : 10.5;
    var lateExtraMonths = isFinite(num(inp.lateExtraMonths)) ? Math.max(0, num(inp.lateExtraMonths)) : 1;
    var penalRate = isFinite(num(inp.penalRate)) ? Math.max(0, num(inp.penalRate)) : st.penalDefault;
    var customRebate = isFinite(num(inp.customStateRebate)) ? Math.max(0, Math.min(4, num(inp.customStateRebate))) : 0;
    var use5L = Boolean(inp.useProposed5L);

    var errs = [];
    if (!(P > 0 && P <= 100000000)) errs.push("amount");
    if (!(months >= 1 && months <= 36)) errs.push("months");
    if (!(aboveCapRate >= 4 && aboveCapRate <= 24)) errs.push("aboveCapRate");
    if (errs.length) return { ok: false, errors: errs };

    var yrs = months / 12;
    var baseRate = 7.0; // Central MISS subsidized base rate
    var centralPRI = 3.0; // Central Prompt Repayment Incentive

    // Special Mode: Rajasthan Gopal Credit Card (₹1L @ 0%, 12 months, 12 EMIs)
    if (bankType === "gopal") {
      var gCap = 100000;
      var subAmt = Math.min(P, gCap);
      var excessAmt = Math.max(0, P - gCap);
      var onTimeInt = excessAmt * (aboveCapRate / 100) * yrs;
      var stateSaved = subAmt * (baseRate / 100) * yrs;
      var lateBaseInt = (subAmt * (baseRate / 100) * yrs) + (excessAmt * (aboveCapRate / 100) * yrs);
      var overdueInt = P * ((aboveCapRate + penalRate) / 100) * (lateExtraMonths / 12);
      var lateTotalInt = lateBaseInt + overdueInt;
      var effOnTimeRate = (onTimeInt / (P * yrs)) * 100;
      var effLateRate = (lateTotalInt / (P * (yrs + lateExtraMonths / 12))) * 100;
      return {
        ok: true,
        state: st,
        bankType: bankType,
        purpose: "allied",
        principal: P,
        months: months,
        missCap: gCap,
        stateCap: gCap,
        slabs: [
          { amount: subAmt, onTimeRate: 0, baseRate: baseRate, label: "gopal" },
          excessAmt > 0 ? { amount: excessAmt, onTimeRate: aboveCapRate, baseRate: aboveCapRate, label: "excess" } : null
        ].filter(Boolean),
        onTimeInterest: onTimeInt,
        onTimeTotal: P + onTimeInt,
        monthlyEmi: (P + onTimeInt) / months,
        effOnTimeRate: effOnTimeRate,
        centralSubsidySaved: 0,
        stateSubsidySaved: stateSaved,
        totalSubsidySaved: stateSaved,
        lateInterest: lateTotalInt,
        lateTotal: P + lateTotalInt,
        effLateRate: effLateRate,
        lateLoss: Math.max(0, lateTotalInt - onTimeInt),
        collateralStatus: P <= 200000 ? "none" : (P <= 300000 ? "tieup" : "required"),
        feeWaived: P <= 300000,
        stateRuleApplied: true
      };
    }

    // Standard KCC Split-Slab Logic
    var missCap = purpose === "allied" ? 200000 : (use5L ? 500000 : 300000);
    var stateEligible = (purpose === "crop") && (st.coopCap > 0) && (bankType === "coop" || st.commCovered);
    var activeStateCap = stateEligible ? Math.min(st.coopCap, missCap) : 0;

    // Build slabs cleanly up to P
    var rem = P;
    var slabs = [];

    // Slab 1: State-subsidized tier (e.g., RJ ≤ 1.5L @ 0%, GJ/MP/MH ≤ 3L @ 0%, OR ≤ 1L @ 0%)
    if (activeStateCap > 0 && rem > 0) {
      var s1 = Math.min(rem, activeStateCap);
      var s1Rate = Math.max(0, st.coopRate - customRebate);
      slabs.push({
        amount: s1,
        onTimeRate: s1Rate,
        baseRate: baseRate,
        centralSavedPct: centralPRI,
        stateSavedPct: Math.max(0, (baseRate - centralPRI) - s1Rate),
        label: "state"
      });
      rem -= s1;
    }

    // Slab 1b: Optional State Tier 2 (Odisha ₹1L–₹3L @ 2%)
    if (stateEligible && st.tier2Cap && st.tier2Cap > activeStateCap && rem > 0) {
      var s1bCap = Math.min(st.tier2Cap, missCap) - activeStateCap;
      var s1b = Math.min(rem, Math.max(0, s1bCap));
      if (s1b > 0) {
        var s1bRate = Math.max(0, st.tier2Rate - customRebate);
        slabs.push({
          amount: s1b,
          onTimeRate: s1bRate,
          baseRate: baseRate,
          centralSavedPct: centralPRI,
          stateSavedPct: Math.max(0, (baseRate - centralPRI) - s1bRate),
          label: "state2"
        });
        rem -= s1b;
      }
    }

    // Slab 2: Remaining Central MISS tier up to missCap (4% on-time, or reduced by customRebate)
    var usedSoFar = P - rem;
    var remMiss = Math.max(0, missCap - usedSoFar);
    if (remMiss > 0 && rem > 0) {
      var s2 = Math.min(rem, remMiss);
      var s2Rate = Math.max(0, (baseRate - centralPRI) - customRebate);
      slabs.push({
        amount: s2,
        onTimeRate: s2Rate,
        baseRate: baseRate,
        centralSavedPct: centralPRI,
        stateSavedPct: customRebate,
        label: "central"
      });
      rem -= s2;
    }

    // Slab 3: Excess above missCap at bank's normal agri rate
    if (rem > 0) {
      slabs.push({
        amount: rem,
        onTimeRate: aboveCapRate,
        baseRate: aboveCapRate,
        centralSavedPct: 0,
        stateSavedPct: 0,
        label: "excess"
      });
    }

    var onTimeInt = 0, baseTotalInt = 0, centralSaved = 0, stateSaved = 0;
    for (var j = 0; j < slabs.length; j++) {
      var sl = slabs[j];
      onTimeInt += sl.amount * (sl.onTimeRate / 100) * yrs;
      baseTotalInt += sl.amount * (sl.baseRate / 100) * yrs;
      centralSaved += sl.amount * (sl.centralSavedPct / 100) * yrs;
      stateSaved += sl.amount * (sl.stateSavedPct / 100) * yrs;
    }

    // Late repayment: loses 3% Central PRI + any State extra rebate on base period,
    // plus pays normal agri rate + penalRate during overdue extra months.
    var overdueInt = P * ((aboveCapRate + penalRate) / 100) * (lateExtraMonths / 12);
    var lateTotalInt = baseTotalInt + overdueInt;
    var effOnTimeRate = (onTimeInt / (P * yrs)) * 100;
    var effLateRate = (lateTotalInt / (P * (yrs + lateExtraMonths / 12))) * 100;

    return {
      ok: true,
      state: st,
      bankType: bankType,
      purpose: purpose,
      principal: P,
      months: months,
      missCap: missCap,
      stateCap: activeStateCap,
      slabs: slabs,
      onTimeInterest: onTimeInt,
      onTimeTotal: P + onTimeInt,
      effOnTimeRate: effOnTimeRate,
      centralSubsidySaved: centralSaved,
      stateSubsidySaved: stateSaved,
      totalSubsidySaved: centralSaved + stateSaved,
      lateInterest: lateTotalInt,
      lateTotal: P + lateTotalInt,
      effLateRate: effLateRate,
      lateLoss: Math.max(0, lateTotalInt - onTimeInt),
      lateExtraMonths: lateExtraMonths,
      penalRate: penalRate,
      collateralStatus: P <= 200000 ? "none" : (P <= 300000 ? "tieup" : "required"),
      feeWaived: P <= 300000,
      stateRuleApplied: stateEligible
    };
  }

  /* Tab 2: 6-Year KCC Limit Estimator (RBI KCC Master Directions, 2026 — w.e.f. Jan 1, 2027)
     area: land area in chosen unit
     unit: "acre" | "bigha" | "hectare"
     sofPerAcre: Scale of Finance in ₹ per acre
     bighaToAcre: default 0.625 (standard Pucca Bigha)
  */
  function calculate6YearLimit(inp) {
    var area = num(inp.area);
    var sof = num(inp.sofPerAcre);
    var unit = inp.unit || "acre";
    var bighaFactor = isFinite(num(inp.bighaToAcre)) && num(inp.bighaToAcre) > 0 ? num(inp.bighaToAcre) : 0.625;
    var errs = [];
    if (!(area > 0 && area <= 1000)) errs.push("area");
    if (!(sof >= 5000 && sof <= 500000)) errs.push("sofPerAcre");
    if (errs.length) return { ok: false, errors: errs };

    var acres = unit === "hectare" ? area * 2.47105 : (unit === "bigha" ? area * bighaFactor : area);
    var cropCostY1 = acres * sof;
    var postHarvestY1 = cropCostY1 * 0.10; // 10% post-harvest / household
    var farmUpkeepY1 = cropCostY1 * 0.20;  // 20% farm asset upkeep + soil test/drone/digital (2027 RBI rule)
    var y1Raw = cropCostY1 + postHarvestY1 + farmUpkeepY1;

    var schedule = [];
    for (var y = 1; y <= 6; y++) {
      var mult = Math.pow(1.10, y - 1);
      var raw = y1Raw * mult;
      var limit = round1000(raw);
      schedule.push({
        year: y,
        cropPart: Math.round(cropCostY1 * mult),
        extrasPart: Math.round((postHarvestY1 + farmUpkeepY1) * mult),
        limit: limit,
        collateralFree: limit <= 200000,
        feeWaived: limit <= 300000
      });
    }

    return {
      ok: true,
      acres: acres,
      cropCostY1: Math.round(cropCostY1),
      postHarvestY1: Math.round(postHarvestY1),
      farmUpkeepY1: Math.round(farmUpkeepY1),
      year1Limit: schedule[0].limit,
      year6Limit: schedule[5].limit,
      schedule: schedule
    };
  }

  root.EMIFORMULA_KCC = {
    STATES: STATES,
    getState: getState,
    calculateKCC: calculateKCC,
    calculate6YearLimit: calculate6YearLimit,
    num: num
  };
})(typeof window !== "undefined" ? window : globalThis);
