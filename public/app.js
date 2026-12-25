(function () {
  var inr = function (n) { return "₹" + Math.round(n).toLocaleString("en-IN"); };
  var $ = function (id) { return document.getElementById(id); };
  if ($("yr")) $("yr").textContent = new Date().getFullYear();

  // ---------- Apply form ----------
  var form = $("applyForm"), msg = $("formMsg"), btn = $("submitBtn");
  if (!form) return;
  var qa = new URLSearchParams(location.search).get("amount");
  if (qa && /^\d{4,7}$/.test(qa)) $("f_amount").value = qa;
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
