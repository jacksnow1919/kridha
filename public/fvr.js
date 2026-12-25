(function () {
  var $ = function (id) { return document.getElementById(id); };
  var inr = function (n) { return "₹" + Math.round(n).toLocaleString("en-IN"); };
  var pct = function (n) { return (Math.round(n * 100) / 100).toFixed(2).replace(/\.00$/, "") + "%"; };

  function emiReducing(P, annual, N) {
    var r = annual / 12 / 100;
    return r === 0 ? P / N : (P * r * Math.pow(1 + r, N)) / (Math.pow(1 + r, N) - 1);
  }
  function flatEmi(P, annual, N) { return (P + P * annual / 100 * N / 12) / N; }
  // reducing rate that gives the same EMI as the flat rate (bisection)
  function flatToReducing(P, flat, N) {
    var target = flatEmi(P, flat, N), lo = 0, hi = 400;
    for (var i = 0; i < 90; i++) {
      var mid = (lo + hi) / 2;
      if (emiReducing(P, mid, N) > target) hi = mid; else lo = mid;
    }
    return (lo + hi) / 2;
  }
  function reducingToFlat(P, red, N) {
    return (emiReducing(P, red, N) * N - P) / P / (N / 12) * 100;
  }

  function calc() {
    var P = +$("loanamt").value, T = +$("tenure").value;
    var months = document.querySelector('input[name="tunit"]:checked').value === "months";
    var N = Math.round(months ? T : T * 12);
    var F = +$("flatRate").value, R = +$("redRate").value;
    if (!(P > 0) || !(N > 0)) return;

    if (F > 0) {
      var fe = Math.round(flatEmi(P, F, N)), fTot = fe * N, fInt = fTot - P;
      var sameRedInt = Math.round(emiReducing(P, F, N)) * N - P;
      $("aFlat").textContent = pct(F);
      $("aRed").textContent = pct(flatToReducing(P, F, N));
      $("aEmi").textContent = inr(fe);
      $("aInt").textContent = inr(fInt);
      $("aTot").textContent = inr(fTot);
      $("aDiff").textContent = "You pay " + inr(fInt - sameRedInt) + " more";
    }
    if (R > 0) {
      var re = Math.round(emiReducing(P, R, N)), rTot = re * N, rInt = rTot - P;
      var sameFlatInt = P * R / 100 * N / 12;
      $("bRed").textContent = pct(R);
      $("bFlat").textContent = pct(reducingToFlat(P, R, N));
      $("bEmi").textContent = inr(re);
      $("bInt").textContent = inr(rInt);
      $("bTot").textContent = inr(rTot);
      $("bDiff").textContent = "You pay " + inr(sameFlatInt - rInt) + " less";
    }
    $("fvrApply").href = "/apply?amount=" + Math.round(P);
  }

  ["loanamt", "tenure", "flatRate", "redRate"].forEach(function (id) { $(id).addEventListener("input", calc); });
  document.querySelectorAll('input[name="tunit"]').forEach(function (r) { r.addEventListener("change", calc); });
  calc();
})();
