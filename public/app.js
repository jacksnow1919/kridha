(function () {
  var inr = function (n) { return "₹" + Math.round(n).toLocaleString("en-IN"); };
  var $ = function (id) { return document.getElementById(id); };
  $("yr").textContent = new Date().getFullYear();

  // ---------- Calculator tabs ----------
  document.querySelectorAll(".calc-tabs button").forEach(function (b) {
    b.addEventListener("click", function () {
      document.querySelectorAll(".calc-tabs button").forEach(function (x) {
        var on = x === b;
        x.classList.toggle("on", on); x.setAttribute("aria-selected", on);
        $(x.getAttribute("data-tab")).hidden = !on;
      });
    });
  });

  // ---------- Flat vs reducing calculator ----------
  var mode = "flat";
  function emiReducing(P, annual, N) {
    var r = annual / 12 / 100;
    return r === 0 ? P / N : (P * r * Math.pow(1 + r, N)) / (Math.pow(1 + r, N) - 1);
  }
  // reducing rate that gives the same EMI as a flat rate (bisection)
  function flatToReducing(P, flat, N) {
    var target = (P + P * flat / 100 * N / 12) / N, lo = 0, hi = 300;
    for (var i = 0; i < 80; i++) {
      var mid = (lo + hi) / 2;
      if (emiReducing(P, mid, N) > target) hi = mid; else lo = mid;
    }
    return (lo + hi) / 2;
  }
  function reducingToFlat(P, red, N) {
    var total = emiReducing(P, red, N) * N;
    return (total - P) / P / (N / 12) * 100;
  }
  var pct = function (n) { return (Math.round(n * 100) / 100) + "%"; };

  function calc() {
    var P = +$("fvAmt").value, R = +$("fvRate").value, N = Math.round(+$("fvTen").value);
    if (!(P > 0) || !(R > 0) || !(N > 0)) return;
    var fInt = P * R / 100 * N / 12, fTot = P + fInt, fEmi = fTot / N;
    var rEmi = emiReducing(P, R, N), rTot = rEmi * N, rInt = rTot - P;
    var equiv = mode === "flat" ? flatToReducing(P, R, N) : reducingToFlat(P, R, N);

    $("convOut").textContent = mode === "flat"
      ? pct(R) + " flat = " + pct(equiv) + " reducing"
      : pct(R) + " reducing = " + pct(equiv) + " flat";
    $("fRate").textContent = pct(R); $("rRate").textContent = pct(R);
    $("fEmi").textContent = inr(fEmi); $("rEmi").textContent = inr(rEmi);
    $("fInt").textContent = inr(fInt); $("rInt").textContent = inr(rInt);
    $("fTot").textContent = inr(fTot); $("rTot").textContent = inr(rTot);
    $("cmpNote").textContent = "At the same " + pct(R) + " rate, a flat rate costs " + inr(fInt - rInt) +
      " more in interest over " + N + " months.";
  }

  ["fvAmt", "fvRate", "fvTen"].forEach(function (id) {
    $(id).addEventListener("input", calc);
    $(id).addEventListener("keydown", function (e) { if (e.key === "Enter") calc(); });
  });
  $("fvBtn").addEventListener("click", calc);

  document.querySelectorAll(".mode-toggle button").forEach(function (b) {
    b.addEventListener("click", function () {
      mode = b.getAttribute("data-mode");
      document.querySelectorAll(".mode-toggle button").forEach(function (x) {
        x.classList.toggle("on", x === b); x.setAttribute("aria-selected", x === b);
      });
      $("rateLbl").textContent = (mode === "flat" ? "Flat" : "Reducing balance") + " interest rate (% per year)";
      calc();
    });
  });

  $("calcApply").addEventListener("click", function () {
    $("f_amount").value = $("fvAmt").value;
  });

  calc();

  // ---------- Apply form ----------
  var form = $("applyForm"), msg = $("formMsg"), btn = $("submitBtn");
  function show(type, text) { msg.className = "form-msg " + type; msg.textContent = text; }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var d = Object.fromEntries(new FormData(form).entries());
    d.consent = $("f_consent").checked;
    var digits = function (s) { return String(s || "").replace(/\D/g, ""); };
    d.phone = digits(d.phone); d.income = digits(d.income); d.amount = digits(d.amount);

    if (!d.name || d.name.trim().length < 2) return show("err", "Please enter your full name.");
    if (!/^[6-9]\d{9}$/.test(d.phone)) return show("err", "Please enter a valid 10-digit mobile number.");
    if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return show("err", "Please enter a valid email or leave it blank.");
    if (!d.city) return show("err", "Please enter your city.");
    if (!d.employment) return show("err", "Please select your employment type.");
    if (!d.income) return show("err", "Please enter your monthly income.");
    if (!d.amount || +d.amount < 10000 || +d.amount > 500000) return show("err", "Loan amount should be between ₹10,000 and ₹5,00,000.");
    if (!d.consent) return show("err", "Please tick the consent box to continue.");

    btn.disabled = true; btn.textContent = "Submitting...";
    fetch("/api/apply", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok) throw new Error(res.j.error || "Something went wrong");
        form.reset();
        show("ok", "Thank you! Your application is received (Ref: " + res.j.ref + "). Our team will call you shortly.");
      })
      .catch(function (err) { show("err", err.message + ". Please try again."); })
      .finally(function () { btn.disabled = false; btn.textContent = "Submit Application"; });
  });
})();
