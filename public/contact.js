(function () {
  var $ = function (id) { return document.getElementById(id); };
  var form = $("contactForm"), msg = $("contactMsg"), btn = $("contactBtn");
  function show(type, text) { msg.className = "form-msg " + type; msg.textContent = text; }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var d = Object.fromEntries(new FormData(form).entries());
    d.consent = $("c_consent").checked;
    d.phone = String(d.phone || "").replace(/\D/g, "");

    if (!d.name || d.name.trim().length < 2) return show("err", "Please enter your full name.");
    if (!/^[6-9]\d{9}$/.test(d.phone)) return show("err", "Please enter a valid 10-digit mobile number.");
    if (d.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(d.email)) return show("err", "Please enter a valid email or leave it blank.");
    if (!d.message || d.message.trim().length < 5) return show("err", "Please write your message.");
    if (!d.consent) return show("err", "Please tick the consent box to continue.");

    btn.disabled = true; btn.textContent = "Sending...";
    fetch("/api/contact", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(d) })
      .then(function (r) { return r.json().then(function (j) { return { ok: r.ok, j: j }; }); })
      .then(function (res) {
        if (!res.ok) throw new Error(res.j.error || "Something went wrong");
        form.reset();
        show("ok", "Thank you! Your message is received (Ref: " + res.j.ref + "). Our team will get back to you soon.");
      })
      .catch(function (err) { show("err", err.message + ". Please try again."); })
      .finally(function () { btn.disabled = false; btn.textContent = "Send Message"; });
  });
})();
