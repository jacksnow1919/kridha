(function () {
  var $ = function (id) { return document.getElementById(id); };
  var inr = function (n) { return "₹" + Math.round(n).toLocaleString("en-IN"); };
  var defaults = {
    "Personal Loan": { rate: 13.75, years: 5 },
    "Home Loan": { rate: 8.5, years: 20 },
    "Car Loan": { rate: 9.5, years: 7 },
    "Business Loan": { rate: 14.5, years: 5 }
  };
  var data = [], chart, usePrepay = false;

  function build() {
    var L = +$("loanAmount").value, R = +$("rate").value, Y = +$("years").value;
    if (!(L > 0) || !(Y > 0) || R < 0) return;
    var r = R / 12 / 100, n = Math.round(Y * 12);
    var emi = r === 0 ? L / n : L * r * Math.pow(1 + r, n) / (Math.pow(1 + r, n) - 1);
    var pm = usePrepay ? +$("preMonth").value : 0, pa = usePrepay ? +$("preAmount").value : 0;

    var rows = [], bal = L, totalI = 0, totalP = 0;
    for (var m = 1; m <= n && bal > 0.005; m++) {
      var interest = bal * r;
      var principal = Math.min(emi - interest, bal);
      bal -= principal;
      var pre = 0;
      if (m === pm && pa > 0) { pre = Math.min(pa, bal); bal -= pre; }
      totalI += interest; totalP += interest + principal + pre;
      rows.push({ m: m, emi: interest + principal, interest: interest, principal: principal, pre: pre, bal: Math.max(bal, 0) });
    }
    return { emi: emi, n: n, rows: rows, totalI: totalI, totalP: totalP, L: L, R: R };
  }

  function calculate() {
    var base = usePrepay ? (function () { var u = usePrepay; usePrepay = false; var b = build(); usePrepay = u; return b; })() : null;
    var res = build();
    if (!res) return;
    data = res.rows;

    $("emi").textContent = inr(res.emi);
    $("totalInterest").textContent = inr(res.totalI);
    $("totalPay").textContent = inr(res.totalP);
    $("closeMonth").textContent = data.length;

    if (base) {
      $("preOut").textContent = "With this prepayment the loan closes " + (base.rows.length - data.length) +
        " months earlier and you save " + inr(base.totalI - res.totalI) + " in interest.";
    } else {
      $("preOut").textContent = "";
    }

    var html = "", opts = "";
    data.forEach(function (d, i) {
      html += "<tr><td>" + d.m + "</td><td>" + inr(d.emi) + "</td><td>" + inr(d.interest) + "</td><td>" + inr(d.principal) +
        "</td><td>" + (d.pre ? inr(d.pre) : "-") + "</td><td>" + inr(d.bal) + "</td></tr>";
      opts += '<option value="' + i + '">Month ' + d.m + "</option>";
    });
    $("tbody").innerHTML = html;
    var keep = $("monthSelect").value;
    $("monthSelect").innerHTML = opts;
    if (keep && +keep < data.length) $("monthSelect").value = keep;
    showBreakup();
    drawChart();
  }

  function showBreakup() {
    var d = data[+$("monthSelect").value];
    if (!d) return;
    $("bInterest").textContent = inr(d.interest);
    $("bPrincipal").textContent = inr(d.principal);
    $("bBalance").textContent = inr(d.bal);
  }

  function grad(top, bottom) {
    return function (ctx) {
      var g = ctx.chart.ctx.createLinearGradient(0, 0, 0, 400);
      g.addColorStop(0, top); g.addColorStop(1, bottom);
      return g;
    };
  }

  function drawChart() {
    if (typeof Chart === "undefined") return;
    var labels = data.map(function (d) { return d.m; });
    var cfg = {
      type: "bar",
      data: {
        labels: labels,
        datasets: [
          { label: "Interest", data: data.map(function (d) { return Math.round(d.interest); }), backgroundColor: grad("#ff4d4d", "#ff9999") },
          { label: "Principal", data: data.map(function (d) { return Math.round(d.principal); }), backgroundColor: grad("#28a745", "#81c784") }
        ]
      },
      options: {
        responsive: true, animation: false,
        plugins: { legend: { position: "top" }, tooltip: { callbacks: { label: function (c) { return c.dataset.label + ": " + inr(c.raw); } } } },
        scales: { x: { stacked: true, title: { display: true, text: "Month" } }, y: { stacked: true, ticks: { callback: function (v) { return "₹" + v.toLocaleString("en-IN"); } } } }
      }
    };
    if (chart) chart.destroy();
    chart = new Chart($("loanChart"), cfg);
  }

  function downloadCSV() {
    var csv = "Month,EMI,Interest,Principal,Prepayment,Balance\n";
    data.forEach(function (d) {
      csv += [d.m, Math.round(d.emi), Math.round(d.interest), Math.round(d.principal), Math.round(d.pre), Math.round(d.bal)].join(",") + "\n";
    });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    a.download = "kridha-loan-schedule.csv";
    a.click();
  }

  function downloadPDF() {
    var btn = $("pdfBtn");
    function go() {
      window.html2pdf().set({
        margin: 0.3, filename: "kridha-loan-calculator.pdf",
        image: { type: "jpeg", quality: 0.95 }, html2canvas: { scale: 2 },
        jsPDF: { unit: "in", format: "a4", orientation: "portrait" },
        pagebreak: { mode: ["css", "legacy"] }
      }).from($("lcReport")).save().then(function () { btn.disabled = false; btn.textContent = "Download PDF"; });
    }
    btn.disabled = true; btn.textContent = "Preparing PDF...";
    if (window.html2pdf) return go();
    var s = document.createElement("script");
    s.src = "https://cdnjs.cloudflare.com/ajax/libs/html2pdf.js/0.10.1/html2pdf.bundle.min.js";
    s.onload = go;
    s.onerror = function () { btn.disabled = false; btn.textContent = "Download PDF"; alert("Could not load the PDF tool. Please check your connection."); };
    document.head.appendChild(s);
  }

  $("loanType").addEventListener("change", function () {
    var d = defaults[this.value];
    $("rate").value = d.rate; $("years").value = d.years;
    calculate();
  });
  ["loanAmount", "rate", "years"].forEach(function (id) { $(id).addEventListener("change", calculate); });
  $("calcBtn").addEventListener("click", calculate);
  $("preBtn").addEventListener("click", function () { usePrepay = true; calculate(); });
  $("preClear").addEventListener("click", function () { usePrepay = false; $("preMonth").value = ""; $("preAmount").value = ""; calculate(); });
  $("monthSelect").addEventListener("change", showBreakup);
  $("csvBtn").addEventListener("click", downloadCSV);
  $("pdfBtn").addEventListener("click", downloadPDF);

  calculate();
})();
