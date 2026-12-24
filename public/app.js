(function () {
  var inr = function (n) { return "₹" + Math.round(n).toLocaleString("en-IN"); };
  var $ = function (id) { return document.getElementById(id); };
  $("yr").textContent = new Date().getFullYear();

  // ---------- EMI calculator ----------
  var pairs = [["amt", "amtTxt"], ["rate", "rateTxt"], ["ten", "tenTxt"]];

  function fill(r) {
    var p = ((r.value - r.min) / (r.max - r.min)) * 100;
    r.style.setProperty("--p", p + "%");
  }

  function calc() {
    var P = +$("amt").value, R = +$("rate").value, N = +$("ten").value;
    var r = R / 12 / 100;
    var emi = r === 0 ? P / N : (P * r * Math.pow(1 + r, N)) / (Math.pow(1 + r, N) - 1);
    var total = emi * N, interest = total - P;
    $("emiOut").textContent = inr(emi);
    $("pOut").textContent = inr(P);
    $("iOut").textContent = inr(interest);
    $("tOut").textContent = inr(total);
    $("donut").style.setProperty("--a", (P / total) * 100 + "%");
    $("amtTxt").value = P.toLocaleString("en-IN");
    $("rateTxt").value = R;
    $("tenTxt").value = N;
    pairs.forEach(function (pr) { fill($(pr[0])); });
    if ($("sched").classList.contains("open")) schedule(P, r, N, emi);
  }

  function schedule(P, r, N, emi) {
    var bal = P, rows = "";
    for (var m = 1; m <= N; m++) {
      var int = bal * r, prin = emi - int;
      bal = Math.max(0, bal - prin);
      rows += "<tr><td>" + m + "</td><td>" + inr(emi) + "</td><td>" + inr(prin) + "</td><td>" + inr(int) + "</td><td>" + inr(bal) + "</td></tr>";
    }
    $("schedBody").innerHTML = rows;
  }

  pairs.forEach(function (pr) {
    var range = $(pr[0]), txt = $(pr[1]);
    range.addEventListener("input", calc);
    txt.addEventListener("change", function () {
      var v = parseFloat(String(txt.value).replace(/[^0-9.]/g, ""));
      if (isNaN(v)) v = +range.value;
      v = Math.min(+range.max, Math.max(+range.min, v));
      range.value = v;
      calc();
    });
    txt.addEventListener("keydown", function (e) { if (e.key === "Enter") txt.blur(); });
  });

  $("schedBtn").addEventListener("click", function () {
    var s = $("sched");
    s.classList.toggle("open");
    this.textContent = s.classList.contains("open") ? "Hide schedule" : "Show month-by-month schedule";
    calc();
  });

  $("calcApply").addEventListener("click", function () {
    $("f_amount").value = $("amt").value;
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
