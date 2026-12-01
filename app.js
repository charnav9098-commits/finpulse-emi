const PRESETS = {
  home: { amount: 3500000, rate: 8.5, tenure: 20, unit: "years" },
  car: { amount: 900000, rate: 9.25, tenure: 5, unit: "years" },
  personal: { amount: 400000, rate: 12.5, tenure: 3, unit: "years" },
  education: { amount: 1500000, rate: 9.75, tenure: 10, unit: "years" },
};

function getDefaultStartMonth() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  return `${y}-${m}`;
}

const state = {
  amount: 3500000,
  rate: 8.5,
  tenure: 20,
  unit: "years",
  currency: "INR",
  symbol: "₹",
  locale: "en-IN",
  prepayEnabled: false,
  extraMonthly: 5000,
  lumpSum: 0,
  scheduleView: "yearly",
  startMonth: getDefaultStartMonth(),
  lastSchedule: null,
};

const el = {
  amountInput: document.getElementById("amountInput"),
  amountSlider: document.getElementById("amountSlider"),
  amountPrefix: document.getElementById("amountPrefix"),
  amountWords: document.getElementById("amountWords"),
  amountMinLabel: document.getElementById("amountMinLabel"),
  amountMaxLabel: document.getElementById("amountMaxLabel"),
  rateInput: document.getElementById("rateInput"),
  rateSlider: document.getElementById("rateSlider"),
  tenureInput: document.getElementById("tenureInput"),
  tenureSlider: document.getElementById("tenureSlider"),
  tenureMinLabel: document.getElementById("tenureMinLabel"),
  tenureMaxLabel: document.getElementById("tenureMaxLabel"),
  tenureTotalMonths: document.getElementById("tenureTotalMonths"),
  prepayToggle: document.getElementById("prepayToggle"),
  prepayFields: document.getElementById("prepayFields"),
  extraMonthlyInput: document.getElementById("extraMonthlyInput"),
  lumpSumInput: document.getElementById("lumpSumInput"),
  emiDisplay: document.getElementById("emiDisplay"),
  emiSubtext: document.getElementById("emiSubtext"),
  savingsBadge: document.getElementById("savingsBadge"),
  interestSavedDisplay: document.getElementById("interestSavedDisplay"),
  tenureSavedDisplay: document.getElementById("tenureSavedDisplay"),
  principalDisplay: document.getElementById("principalDisplay"),
  interestDisplay: document.getElementById("interestDisplay"),
  totalDisplay: document.getElementById("totalDisplay"),
  donutPrincipal: document.getElementById("donutPrincipal"),
  donutInterest: document.getElementById("donutInterest"),
  interestRatioDisplay: document.getElementById("interestRatioDisplay"),
  principalPct: document.getElementById("principalPct"),
  interestPct: document.getElementById("interestPct"),
  yearlyBarChart: document.getElementById("yearlyBarChart"),
  barReadout: document.getElementById("barReadout"),
  startMonthInput: document.getElementById("startMonthInput"),
  periodColHeader: document.getElementById("periodColHeader"),
  prepayColHeader: document.getElementById("prepayColHeader"),
  scheduleBody: document.getElementById("scheduleBody"),
  exportCsvBtn: document.getElementById("exportCsvBtn"),
  shareBtn: document.getElementById("shareBtn"),
  shareBtnText: document.getElementById("shareBtnText"),
  printBtn: document.getElementById("printBtn"),
  resetBtn: document.getElementById("resetBtn"),
  themeToggle: document.getElementById("themeToggle"),
};

const DONUT_CIRCUMFERENCE = 2 * Math.PI * 68;

function formatMoney(value, decimals = 0) {
  const num = Number.isFinite(value) ? value : 0;
  return (
    state.symbol +
    num.toLocaleString(state.locale, {
      minimumFractionDigits: decimals,
      maximumFractionDigits: decimals,
    })
  );
}

function formatCompactWords(value) {
  if (state.currency === "INR") {
    if (value >= 10000000) return `${(value / 10000000).toFixed(2)} Crores`;
    if (value >= 100000) return `${(value / 100000).toFixed(2)} Lakhs`;
    if (value >= 1000) return `${(value / 1000).toFixed(1)} Thousand`;
    return `${value}`;
  }
  if (value >= 1000000) return `${(value / 1000000).toFixed(2)} Million`;
  if (value >= 1000) return `${(value / 1000).toFixed(1)}K`;
  return `${value}`;
}

function updateSliderFill(slider) {
  const min = parseFloat(slider.min);
  const max = parseFloat(slider.max);
  const val = Math.min(max, Math.max(min, parseFloat(slider.value) || min));
  const pct = max === min ? 0 : ((val - min) / (max - min)) * 100;
  slider.style.setProperty("--fill", `${pct}%`);
}

function calculateBaseEmi(principal, annualRate, totalMonths) {
  if (totalMonths <= 0 || principal <= 0) return 0;
  if (annualRate <= 0) return principal / totalMonths;
  const r = annualRate / 12 / 100;
  const factor = Math.pow(1 + r, totalMonths);
  return (principal * r * factor) / (factor - 1);
}

function buildSchedule(principal, annualRate, totalMonths, extraMonthly = 0, annualLumpSum = 0) {
  if (principal <= 0 || totalMonths <= 0) {
    return {
      baseEmi: 0,
      actualMonths: 0,
      totalInterest: 0,
      totalPrepayment: 0,
      totalPayable: 0,
      monthlyRows: [],
      yearlyRows: [],
    };
  }

  const monthlyRate = annualRate > 0 ? annualRate / 12 / 100 : 0;
  const baseEmi = calculateBaseEmi(principal, annualRate, totalMonths);

  let balance = principal;
  let totalInterest = 0;
  let totalPrepayment = 0;
  const monthlyRows = [];

  for (let month = 1; month <= totalMonths && balance > 0.01; month++) {
    const interest = balance * monthlyRate;
    let scheduledPrincipal = baseEmi - interest;
    if (scheduledPrincipal > balance) {
      scheduledPrincipal = balance;
    }

    let remainingAfterScheduled = Math.max(0, balance - scheduledPrincipal);
    let prepay = extraMonthly;
    if (annualLumpSum > 0 && month % 12 === 0) {
      prepay += annualLumpSum;
    }
    prepay = Math.min(prepay, remainingAfterScheduled);

    const principalPaid = scheduledPrincipal + prepay;
    balance = Math.max(0, balance - principalPaid);
    totalInterest += interest;
    totalPrepayment += prepay;

    const totalPayment = principalPaid + interest;
    const paidPct = ((principal - balance) / principal) * 100;

    monthlyRows.push({
      month,
      year: Math.ceil(month / 12),
      principalPaid,
      interestPaid: interest,
      prepayment: prepay,
      totalPayment,
      closingBalance: balance,
      paidPct,
    });
  }

  const yearlyMap = new Map();
  for (const row of monthlyRows) {
    if (!yearlyMap.has(row.year)) {
      yearlyMap.set(row.year, {
        year: row.year,
        principalPaid: 0,
        interestPaid: 0,
        prepayment: 0,
        totalPayment: 0,
        closingBalance: row.closingBalance,
        paidPct: row.paidPct,
      });
    }
    const y = yearlyMap.get(row.year);
    y.principalPaid += row.principalPaid;
    y.interestPaid += row.interestPaid;
    y.prepayment += row.prepayment;
    y.totalPayment += row.totalPayment;
    y.closingBalance = row.closingBalance;
    y.paidPct = row.paidPct;
  }

  return {
    baseEmi,
    actualMonths: monthlyRows.length,
    totalInterest,
    totalPrepayment,
    totalPayable: principal + totalInterest,
    monthlyRows,
    yearlyRows: Array.from(yearlyMap.values()),
  };
}

function renderDonut(principal, totalInterest) {
  const total = principal + totalInterest;
  const principalRatio = total > 0 ? principal / total : 1;
  const interestRatio = 1 - principalRatio;

  const principalLen = principalRatio * DONUT_CIRCUMFERENCE;
  const interestLen = interestRatio * DONUT_CIRCUMFERENCE;

  el.donutPrincipal.style.strokeDasharray = `${principalLen} ${DONUT_CIRCUMFERENCE}`;
  el.donutPrincipal.style.strokeDashoffset = "0";

  el.donutInterest.style.strokeDasharray = `${interestLen} ${DONUT_CIRCUMFERENCE}`;
  el.donutInterest.style.strokeDashoffset = `${-principalLen}`;

  const pPct = Math.round(principalRatio * 100);
  const iPct = 100 - pPct;
  el.interestRatioDisplay.textContent = `${iPct}%`;
  el.principalPct.textContent = `${pPct}%`;
  el.interestPct.textContent = `${iPct}%`;
}

const MONTH_FMT = new Intl.DateTimeFormat("en-US", { month: "short", year: "numeric" });

function getMonthDate(monthOffset) {
  const [yStr, mStr] = (state.startMonth || getDefaultStartMonth()).split("-");
  const baseYear = Number(yStr) || new Date().getFullYear();
  const baseMonth = (Number(mStr) || 1) - 1;
  return new Date(baseYear, baseMonth + monthOffset, 1);
}

function getPeriodLabel(row, isMonthly) {
  if (isMonthly) {
    return `${MONTH_FMT.format(getMonthDate(row.month - 1))} (#${row.month})`;
  }
  const startYear = getMonthDate((row.year - 1) * 12).getFullYear();
  const endMonthIndex = Math.min(row.year * 12 - 1, (state.lastSchedule?.actualMonths || row.year * 12) - 1);
  const endYear = getMonthDate(endMonthIndex).getFullYear();
  return startYear === endYear ? `Year ${row.year} (${startYear})` : `Year ${row.year} (${startYear}–${String(endYear).slice(-2)})`;
}

function clearActivePreset() {
  document.querySelectorAll(".preset-pill").forEach((btn) => btn.classList.remove("active"));
}

function renderYearlyBars(yearlyRows) {
  el.yearlyBarChart.innerHTML = "";
  el.barReadout.textContent = "Hover a bar for yearly details";
  if (!yearlyRows.length) return;

  const maxPayment = Math.max(...yearlyRows.map((r) => r.totalPayment), 1);

  for (const row of yearlyRows) {
    const heightPct = Math.max(4, (row.totalPayment / maxPayment) * 100);
    const interestShare = row.totalPayment > 0 ? (row.interestPaid / row.totalPayment) * 100 : 0;
    const principalShare = 100 - interestShare;
    const summaryText = `Year ${row.year}: Principal ${formatMoney(row.principalPaid)} · Interest ${formatMoney(row.interestPaid)}`;

    const col = document.createElement("div");
    col.className = "bar-col";
    col.title = summaryText;
    col.addEventListener("mouseenter", () => {
      el.barReadout.textContent = summaryText;
    });
    col.addEventListener("mouseleave", () => {
      el.barReadout.textContent = "Hover a bar for yearly details";
    });

    const stack = document.createElement("div");
    stack.className = "bar-stack";
    stack.style.height = `${heightPct}%`;

    const segInterest = document.createElement("div");
    segInterest.className = "bar-seg-interest";
    segInterest.style.height = `${interestShare}%`;

    const segPrincipal = document.createElement("div");
    segPrincipal.className = "bar-seg-principal";
    segPrincipal.style.height = `${principalShare}%`;

    stack.appendChild(segInterest);
    stack.appendChild(segPrincipal);

    const label = document.createElement("span");
    label.className = "bar-year";
    label.textContent = `Y${row.year}`;

    col.appendChild(stack);
    col.appendChild(label);
    el.yearlyBarChart.appendChild(col);
  }
}

function renderScheduleTable(schedule) {
  const isMonthly = state.scheduleView === "monthly";
  const rows = isMonthly ? schedule.monthlyRows : schedule.yearlyRows;
  const showPrepay = state.prepayEnabled && (state.extraMonthly > 0 || state.lumpSum > 0);

  el.periodColHeader.textContent = isMonthly ? "Month" : "Year";
  el.prepayColHeader.hidden = !showPrepay;
  el.scheduleBody.innerHTML = "";

  const fragment = document.createDocumentFragment();
  for (const row of rows) {
    const tr = document.createElement("tr");
    const periodLabel = getPeriodLabel(row, isMonthly);
    const pct = Math.min(100, Math.max(0, row.paidPct)).toFixed(1);

    tr.innerHTML = `
      <td>${periodLabel}</td>
      <td>${formatMoney(row.principalPaid)}</td>
      <td>${formatMoney(row.interestPaid)}</td>
      ${showPrepay ? `<td>${formatMoney(row.prepayment)}</td>` : ""}
      <td>${formatMoney(row.totalPayment)}</td>
      <td>${formatMoney(row.closingBalance)}</td>
      <td>
        <div class="progress-cell">
          <span>${pct}%</span>
          <span class="progress-track"><span class="progress-fill" style="width:${pct}%"></span></span>
        </div>
      </td>
    `;
    fragment.appendChild(tr);
  }
  el.scheduleBody.appendChild(fragment);
}

function update() {
  const totalMonths = state.unit === "years" ? Math.round(state.tenure * 12) : Math.round(state.tenure);
  const clampedMonths = Math.max(1, totalMonths);

  const baseline = buildSchedule(state.amount, state.rate, clampedMonths, 0, 0);
  const extraMonthly = state.prepayEnabled ? Math.max(0, state.extraMonthly) : 0;
  const lumpSum = state.prepayEnabled ? Math.max(0, state.lumpSum) : 0;
  const active =
    extraMonthly > 0 || lumpSum > 0
      ? buildSchedule(state.amount, state.rate, clampedMonths, extraMonthly, lumpSum)
      : baseline;

  state.lastSchedule = active;

  el.amountWords.textContent = formatCompactWords(state.amount);
  el.tenureTotalMonths.textContent = `${clampedMonths} Month${clampedMonths === 1 ? "" : "s"}`;

  el.emiDisplay.textContent = formatMoney(active.baseEmi);
  if (active.actualMonths > 0) {
    const payoffDate = MONTH_FMT.format(getMonthDate(active.actualMonths - 1));
    el.emiSubtext.textContent = `For ${active.actualMonths} months at ${state.rate.toFixed(2)}% p.a. · Payoff by ${payoffDate}`;
  } else {
    el.emiSubtext.textContent = "Enter a valid loan amount";
  }

  el.principalDisplay.textContent = formatMoney(state.amount);
  el.interestDisplay.textContent = formatMoney(active.totalInterest);
  el.totalDisplay.textContent = formatMoney(active.totalPayable);

  const interestSaved = Math.max(0, baseline.totalInterest - active.totalInterest);
  const monthsSaved = Math.max(0, baseline.actualMonths - active.actualMonths);

  if (state.prepayEnabled && (interestSaved > 1 || monthsSaved > 0)) {
    el.savingsBadge.hidden = false;
    el.interestSavedDisplay.textContent = `${formatMoney(interestSaved)} saved`;
    el.tenureSavedDisplay.textContent = `${monthsSaved} month${monthsSaved === 1 ? "" : "s"} faster`;
  } else {
    el.savingsBadge.hidden = true;
  }

  renderDonut(state.amount, active.totalInterest);
  renderYearlyBars(active.yearlyRows);
  renderScheduleTable(active);

  updateSliderFill(el.amountSlider);
  updateSliderFill(el.rateSlider);
  updateSliderFill(el.tenureSlider);
}

function syncTenureUnit(newUnit) {
  if (state.unit === newUnit) return;
  if (newUnit === "months") {
    state.tenure = Math.min(360, Math.max(1, Math.round(state.tenure * 12)));
    el.tenureInput.min = "1";
    el.tenureInput.max = "360";
    el.tenureSlider.min = "6";
    el.tenureSlider.max = "360";
    el.tenureSlider.step = "1";
    el.tenureMinLabel.textContent = "6 Mo";
    el.tenureMaxLabel.textContent = "360 Mo";
  } else {
    state.tenure = Math.min(30, Math.max(1, Math.round(state.tenure / 12)));
    el.tenureInput.min = "1";
    el.tenureInput.max = "30";
    el.tenureSlider.min = "1";
    el.tenureSlider.max = "30";
    el.tenureSlider.step = "1";
    el.tenureMinLabel.textContent = "1 Yr";
    el.tenureMaxLabel.textContent = "30 Yrs";
  }
  state.unit = newUnit;
  el.tenureInput.value = state.tenure;
  el.tenureSlider.value = state.tenure;

  document.querySelectorAll(".unit-btn").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.unit === newUnit);
  });
  update();
}

function applyPreset(key) {
  const preset = PRESETS[key];
  if (!preset) return;
  state.amount = preset.amount;
  state.rate = preset.rate;
  if (state.unit !== preset.unit) {
    syncTenureUnit(preset.unit);
  }
  state.tenure = preset.tenure;

  el.amountInput.value = state.amount;
  el.amountSlider.value = Math.min(parseFloat(el.amountSlider.max), state.amount);
  el.rateInput.value = state.rate;
  el.rateSlider.value = state.rate;
  el.tenureInput.value = state.tenure;
  el.tenureSlider.value = state.tenure;

  document.querySelectorAll(".preset-pill").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.preset === key);
  });
  update();
}

function updateCurrency(btn) {
  state.currency = btn.dataset.currency;
  state.symbol = btn.dataset.symbol;
  state.locale = btn.dataset.locale;

  el.amountPrefix.textContent = state.symbol;
  document.querySelectorAll(".curr-sym").forEach((node) => {
    node.textContent = state.symbol;
  });

  if (state.currency === "INR") {
    el.amountMinLabel.textContent = "₹50K";
    el.amountMaxLabel.textContent = "₹5 Cr";
  } else {
    el.amountMinLabel.textContent = `${state.symbol}50K`;
    el.amountMaxLabel.textContent = `${state.symbol}50M`;
  }

  document.querySelectorAll(".currency-btn").forEach((b) => {
    b.classList.toggle("active", b === btn);
  });
  update();
}

function exportCsv() {
  if (!state.lastSchedule) return;
  const isMonthly = state.scheduleView === "monthly";
  const rows = isMonthly ? state.lastSchedule.monthlyRows : state.lastSchedule.yearlyRows;
  const headers = [
    isMonthly ? "Month" : "Year",
    "Principal Paid",
    "Interest Paid",
    "Prepayment",
    "Total Payment",
    "Closing Balance",
    "Loan Paid %",
  ];
  const lines = [headers.join(",")];
  for (const row of rows) {
    lines.push(
      [
        `"${getPeriodLabel(row, isMonthly)}"`,
        row.principalPaid.toFixed(2),
        row.interestPaid.toFixed(2),
        row.prepayment.toFixed(2),
        row.totalPayment.toFixed(2),
        row.closingBalance.toFixed(2),
        row.paidPct.toFixed(2),
      ].join(",")
    );
  }

  const blob = new Blob([lines.join("\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `emi-schedule-${state.scheduleView}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function copyShareLink() {
  const params = new URLSearchParams({
    amount: String(state.amount),
    rate: String(state.rate),
    tenure: String(state.tenure),
    unit: state.unit,
    currency: state.currency,
    start: state.startMonth,
  });
  if (state.prepayEnabled) {
    params.set("prepay", "1");
    params.set("extra", String(state.extraMonthly));
    params.set("lump", String(state.lumpSum));
  }
  const shareUrl = `${window.location.origin}${window.location.pathname}?${params.toString()}`;
  const showCopied = () => {
    el.shareBtnText.textContent = "Copied!";
    setTimeout(() => {
      el.shareBtnText.textContent = "Share";
    }, 1800);
  };

  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(shareUrl).then(showCopied).catch(() => {
      window.history.replaceState(null, "", `?${params.toString()}`);
      showCopied();
    });
  } else {
    window.history.replaceState(null, "", `?${params.toString()}`);
    showCopied();
  }
}

function loadFromUrlParams() {
  const params = new URLSearchParams(window.location.search);
  if (params.has("currency")) {
    const matchBtn = document.querySelector(`.currency-btn[data-currency="${params.get("currency")}"]`);
    if (matchBtn) updateCurrency(matchBtn);
  }
  if (params.get("unit") === "months") {
    syncTenureUnit("months");
  }
  if (params.has("amount")) {
    const val = Math.max(0, Number(params.get("amount")) || state.amount);
    state.amount = val;
    el.amountInput.value = val;
    el.amountSlider.value = Math.min(Number(el.amountSlider.max), Math.max(Number(el.amountSlider.min), val));
    clearActivePreset();
  }
  if (params.has("rate")) {
    const val = Math.min(30, Math.max(0, Number(params.get("rate")) || state.rate));
    state.rate = val;
    el.rateInput.value = val;
    el.rateSlider.value = Math.min(Number(el.rateSlider.max), Math.max(Number(el.rateSlider.min), val));
    clearActivePreset();
  }
  if (params.has("tenure")) {
    const max = state.unit === "years" ? 30 : 360;
    const val = Math.min(max, Math.max(1, Number(params.get("tenure")) || state.tenure));
    state.tenure = val;
    el.tenureInput.value = val;
    el.tenureSlider.value = Math.min(Number(el.tenureSlider.max), Math.max(Number(el.tenureSlider.min), val));
    clearActivePreset();
  }
  if (params.has("start") && /^\d{4}-\d{2}$/.test(params.get("start"))) {
    state.startMonth = params.get("start");
  }
  el.startMonthInput.value = state.startMonth;

  if (params.get("prepay") === "1") {
    state.prepayEnabled = true;
    el.prepayToggle.checked = true;
    el.prepayFields.hidden = false;
    if (params.has("extra")) {
      state.extraMonthly = Math.max(0, Number(params.get("extra")) || 0);
      el.extraMonthlyInput.value = state.extraMonthly;
    }
    if (params.has("lump")) {
      state.lumpSum = Math.max(0, Number(params.get("lump")) || 0);
      el.lumpSumInput.value = state.lumpSum;
    }
  }
}

// Event Listeners
el.amountSlider.addEventListener("input", () => {
  state.amount = Number(el.amountSlider.value);
  el.amountInput.value = state.amount;
  clearActivePreset();
  update();
});

el.amountInput.addEventListener("input", () => {
  const val = Math.max(0, Number(el.amountInput.value) || 0);
  state.amount = val;
  el.amountSlider.value = Math.min(Number(el.amountSlider.max), Math.max(Number(el.amountSlider.min), val));
  clearActivePreset();
  update();
});

el.rateSlider.addEventListener("input", () => {
  state.rate = Number(el.rateSlider.value);
  el.rateInput.value = state.rate;
  clearActivePreset();
  update();
});

el.rateInput.addEventListener("input", () => {
  const val = Math.min(30, Math.max(0, Number(el.rateInput.value) || 0));
  state.rate = val;
  el.rateSlider.value = Math.min(Number(el.rateSlider.max), Math.max(Number(el.rateSlider.min), val));
  clearActivePreset();
  update();
});

el.tenureSlider.addEventListener("input", () => {
  state.tenure = Number(el.tenureSlider.value);
  el.tenureInput.value = state.tenure;
  clearActivePreset();
  update();
});

el.tenureInput.addEventListener("input", () => {
  const max = state.unit === "years" ? 30 : 360;
  const val = Math.min(max, Math.max(1, Number(el.tenureInput.value) || 1));
  state.tenure = val;
  el.tenureSlider.value = Math.min(Number(el.tenureSlider.max), Math.max(Number(el.tenureSlider.min), val));
  clearActivePreset();
  update();
});

el.startMonthInput.addEventListener("change", () => {
  state.startMonth = el.startMonthInput.value || getDefaultStartMonth();
  update();
});

document.querySelectorAll(".unit-btn").forEach((btn) => {
  btn.addEventListener("click", () => syncTenureUnit(btn.dataset.unit));
});

document.querySelectorAll(".preset-pill").forEach((btn) => {
  btn.addEventListener("click", () => applyPreset(btn.dataset.preset));
});

document.querySelectorAll(".currency-btn").forEach((btn) => {
  btn.addEventListener("click", () => updateCurrency(btn));
});

el.prepayToggle.addEventListener("change", () => {
  state.prepayEnabled = el.prepayToggle.checked;
  el.prepayFields.hidden = !state.prepayEnabled;
  update();
});

el.extraMonthlyInput.addEventListener("input", () => {
  state.extraMonthly = Math.max(0, Number(el.extraMonthlyInput.value) || 0);
  update();
});

el.lumpSumInput.addEventListener("input", () => {
  state.lumpSum = Math.max(0, Number(el.lumpSumInput.value) || 0);
  update();
});

document.querySelectorAll(".tab-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    state.scheduleView = btn.dataset.view;
    document.querySelectorAll(".tab-btn").forEach((b) => {
      const active = b === btn;
      b.classList.toggle("active", active);
      b.setAttribute("aria-selected", active ? "true" : "false");
    });
    update();
  });
});

el.exportCsvBtn.addEventListener("click", exportCsv);
el.shareBtn.addEventListener("click", copyShareLink);
el.printBtn.addEventListener("click", () => window.print());

el.resetBtn.addEventListener("click", () => {
  el.prepayToggle.checked = false;
  state.prepayEnabled = false;
  el.prepayFields.hidden = true;
  state.extraMonthly = 5000;
  state.lumpSum = 0;
  el.extraMonthlyInput.value = 5000;
  el.lumpSumInput.value = 0;
  state.startMonth = getDefaultStartMonth();
  el.startMonthInput.value = state.startMonth;
  if (window.location.search) {
    window.history.replaceState(null, "", window.location.pathname);
  }
  applyPreset("home");
});

function initTheme() {
  try {
    const saved = localStorage.getItem("finpulse-theme");
    if (saved === "dark" || saved === "light") {
      document.documentElement.setAttribute("data-theme", saved);
    }
  } catch {
    // Ignore storage access errors
  }
}

el.themeToggle.addEventListener("click", () => {
  const html = document.documentElement;
  const next = html.getAttribute("data-theme") === "dark" ? "light" : "dark";
  html.setAttribute("data-theme", next);
  try {
    localStorage.setItem("finpulse-theme", next);
  } catch {
    // Ignore storage access errors
  }
});

// Initialize
initTheme();
loadFromUrlParams();
update();
