import { PRICING_PAGE, venueRateForISO, formatUSD } from "./pricing-page-data.js";
import { WeddingCalculator } from "./wedding-calculator.js";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];
const STEP_LABELS = ["Check date", "Catering", "Bar service", "Add-ons", "Review"];
const calculator = new WeddingCalculator("nevada-city");

const state = {
  step: 1,
  year: 0,
  month: 0,
  today: "",
  dates: new Map(),
  selected: null,
  guestCount: 100,
  proteins: [],
  serviceStyle: "buffet",
  sides: [],
  appetizers: [],
  dessert: false,
  outside: false,
  beverage: null,
  floral: null,
  addOns: { photography: false, weddingPlanner: false, dj: false },
};

const grid = document.getElementById("cal-grid");
const monthLabel = document.getElementById("month-label");
const calStatus = document.getElementById("cal-status");

function money(amount) {
  return formatUSD(amount);
}

function monthBounds(year, month) {
  const from = `${year}-${String(month + 1).padStart(2, "0")}-01`;
  const last = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  const to = `${year}-${String(month + 1).padStart(2, "0")}-${String(last).padStart(2, "0")}`;
  return { from, to, last };
}

function setStatus(node, message, isError) {
  node.textContent = message || "";
  node.classList.toggle("is-error", Boolean(isError));
}

function cartPayload() {
  const protein1 = state.outside ? "outside" : state.proteins[0] || null;
  const protein2 = state.outside ? null : state.proteins[1] || null;
  return {
    guestCount: state.guestCount,
    venue: { date: state.selected?.date || null, type: "premiumEventCap", hours: null },
    catering: {
      mode: "custom",
      protein1,
      protein2,
      sidesQty: state.outside ? 0 : state.sides.length,
      appetizersQty: state.outside ? 0 : state.appetizers.length,
      serviceStyle: state.serviceStyle,
      dessert: state.outside ? false : state.dessert,
    },
    beverages: { package: state.beverage },
    addOns: {
      floral: state.floral,
      photography: state.addOns.photography,
      weddingPlanner: state.addOns.weddingPlanner,
      dj: state.addOns.dj,
    },
  };
}

function currentQuote() {
  if (!state.selected) return null;
  return calculator.calculateCompleteQuote(cartPayload());
}

function quoteLines(quote) {
  const lines = [["Venue rental", quote.venue.cost]];
  if (quote.catering.total) {
    const cateringName = quote.catering.protein1 === "outside"
      ? "Outside catering"
      : [quote.catering.protein1Name, quote.catering.protein2Name].filter(Boolean).join(" and ");
    lines.push([cateringName ? `Catering · ${cateringName}` : "Catering", quote.catering.total]);
  }
  if (quote.beverages.total) lines.push([quote.beverages.packageName || "Bar service", quote.beverages.total]);
  if (quote.serviceFee.amount) lines.push(["Service fee 25%", quote.serviceFee.amount]);
  if (quote.addOns.floral.cost) lines.push([quote.addOns.floral.packageName ? `Florals · ${quote.addOns.floral.packageName}` : "Florals", quote.addOns.floral.cost]);
  if (quote.addOns.photography.cost) lines.push(["Professional Photography", quote.addOns.photography.cost]);
  if (quote.addOns.weddingPlanner.cost) lines.push(["Event Planning", quote.addOns.weddingPlanner.cost]);
  if (quote.addOns.dj.cost) lines.push(["DJ Entertainment", quote.addOns.dj.cost]);
  if (quote.totals.salesTax) lines.push(["Sales tax", quote.totals.salesTax]);
  return lines;
}

function renderSummary() {
  const quote = currentQuote();
  const dateLabel = state.selected
    ? `${state.selected.weekday}, ${state.selected.date} · ${state.guestCount} guests`
    : "Select a date";
  const totalLabel = quote ? money(quote.totals.grandTotal) : "$0";
  document.getElementById("summary-date").textContent = dateLabel;
  document.getElementById("summary-total").textContent = totalLabel;
  document.getElementById("summary-date-dock").textContent = dateLabel;
  document.getElementById("summary-total-dock").textContent = totalLabel;
  const lines = document.getElementById("quote-lines");
  if (!quote) {
    lines.innerHTML = `<p class="quote-empty">Choose a date to see the venue price and running total.</p>`;
    return;
  }
  lines.innerHTML = quoteLines(quote).map(([label, amount]) => (
    `<div class="quote-line"><span>${label}</span><span>${money(amount)}</span></div>`
  )).join("");
}

function renderSteps() {
  document.getElementById("steps").innerHTML = STEP_LABELS.map((label, index) => {
    const step = index + 1;
    const cls = step === state.step ? "active" : step < state.step ? "done" : "";
    return `<div class="step-pill ${cls}">${step}. ${label}</div>`;
  }).join("");
  document.querySelectorAll(".panel").forEach((panel) => {
    panel.classList.toggle("active", Number(panel.dataset.step) === state.step);
  });
}

function showStep(step) {
  state.step = step;
  renderSteps();
  if (step === 2) renderCatering();
  if (step === 5) renderReview();
  window.scrollTo({ top: 0, behavior: "smooth" });
}

async function loadMonth() {
  const { from, to } = monthBounds(state.year, state.month);
  setStatus(calStatus, "Loading dates…");
  const response = await fetch(`/api/availability?from=${from}&to=${to}`);
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || "Could not load availability.");
  state.today = data.today || state.today;
  state.dates = new Map((data.dates || []).map((item) => [item.date, item]));
  renderCalendar();
  setStatus(calStatus, "");
}

function selectable(item) {
  return item && item.state !== "past" && item.state !== "booked";
}

function dayTag(item) {
  if (item.state === "booked") return "Booked";
  if (item.state === "hold") return "Hold";
  if (item.state === "past") return "Past";
  return money(venueRateForISO(item.date));
}

function renderCalendar() {
  monthLabel.textContent = `${MONTHS[state.month]} ${state.year}`;
  const { last } = monthBounds(state.year, state.month);
  const firstWeekday = new Date(Date.UTC(state.year, state.month, 1)).getUTCDay();
  grid.innerHTML = "";
  for (let i = 0; i < firstWeekday; i += 1) {
    const blank = document.createElement("div");
    blank.className = "cal-blank";
    grid.appendChild(blank);
  }
  for (let day = 1; day <= last; day += 1) {
    const iso = `${state.year}-${String(state.month + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const item = state.dates.get(iso) || { date: iso, state: "past", weekday: "" };
    const button = document.createElement("button");
    button.type = "button";
    button.className = `cal-day is-${item.state}${state.selected?.date === iso ? " is-selected" : ""}`;
    button.disabled = !selectable(item);
    button.setAttribute("aria-label", `${item.weekday || ""} ${iso}, ${dayTag(item)}`);
    button.innerHTML = `<span class="num">${day}</span><span class="tag">${dayTag(item)}</span>`;
    if (selectable(item)) button.addEventListener("click", () => selectDate(item));
    grid.appendChild(button);
  }
}

function isWeekday(item) {
  return item && item.weekday !== "Saturday" && item.weekday !== "Sunday";
}

function clearCatering() {
  state.proteins = [];
  state.sides = [];
  state.appetizers = [];
  state.dessert = false;
  state.outside = false;
  state.serviceStyle = "buffet";
}

function selectDate(item) {
  state.selected = item;
  if (!isWeekday(item)) state.outside = false;
  const reveal = document.getElementById("price-reveal");
  reveal.hidden = false;
  document.getElementById("selected-date-label").textContent = `${item.weekday}, ${item.date}`;
  document.getElementById("venue-price").textContent = money(venueRateForISO(item.date));
  document.getElementById("venue-copy").textContent = "Venue rental only. Plates and table settings are included only if you use our catering. Rental options are available.";
  document.getElementById("hold-note").hidden = item.state !== "hold";
  document.getElementById("to-catering").disabled = false;
  document.getElementById("venue-only").disabled = false;
  renderCalendar();
  renderSummary();
}

function toggleLimited(list, value, max) {
  if (list.includes(value)) return list.filter((item) => item !== value);
  if (list.length >= max) return [...list.slice(1), value];
  return [...list, value];
}

function renderCatering() {
  document.getElementById("catering-lead").textContent = PRICING_PAGE.catering.lead;
  document.getElementById("catering-note").textContent = "Stone House catering includes plates, flatware, and table settings. Those are not included with venue rental alone.";
  const outsideNote = document.getElementById("outside-catering-note");
  outsideNote.textContent = isWeekday(state.selected)
    ? "On this weekday, you can bring an outside caterer for a $1,000 outside catering fee. No kitchen use is allowed. Plates and table settings are included only if you use our catering. Rental options are available."
    : "The $1,000 outside catering fee is for weekday dates. No kitchen use is allowed. Plates and table settings are included only if you use our catering. Rental options are available.";
  document.getElementById("protein-grid").innerHTML = PRICING_PAGE.catering.proteins.map((protein) => `
    <button type="button" class="photo-card${state.proteins.includes(protein.id) ? " selected" : ""}" data-protein="${protein.id}">
      ${protein.badge ? `<div class="photo-card-badge">${protein.badge}</div>` : ""}
      <img src="${protein.image}" alt="${protein.name}">
      <div class="photo-card-body">
        <div class="photo-card-name">${protein.name}</div>
        <div class="photo-card-price">${money(protein.pricePerPerson)}<span>/person</span></div>
        <div class="photo-card-sub">${protein.description}</div>
        <ul class="photo-card-includes">${protein.includes.map((item) => `<li>${item}</li>`).join("")}</ul>
      </div>
    </button>
  `).join("");
  document.getElementById("style-grid").innerHTML = PRICING_PAGE.catering.serviceStyles.map((style) => `
    <button type="button" class="sst-card${state.serviceStyle === style.id ? " selected def" : ""}" data-style="${style.id}">
      <div class="sst-name">${style.name}</div>
      <div class="sst-price">${style.priceLabel}</div>
      <div class="sst-desc">${style.description}</div>
    </button>
  `).join("");
  const sides = PRICING_PAGE.catering.sides;
  const apps = PRICING_PAGE.catering.appetizers;
  const dessert = PRICING_PAGE.catering.dessert;
  const outside = PRICING_PAGE.catering.outsideCatering;
  document.getElementById("catering-addons").innerHTML = `
    <div class="ppa-row">
      <div class="ppa-head"><div><div class="ppa-label">${sides.name}</div><div class="ppa-sub">${sides.description}</div></div><div class="ppa-price">${money(sides.pricePerPerson)}/person <small>${sides.unitLabel}</small></div></div>
      <div class="choice-row">${sides.options.map((name) => `<button type="button" class="choice${state.sides.includes(name) ? " selected" : ""}" data-side="${name}">${name}</button>`).join("")}</div>
    </div>
    <div class="ppa-row">
      <div class="ppa-head"><div><div class="ppa-label">${apps.name}</div><div class="ppa-sub">${apps.description}</div></div><div class="ppa-price">${money(apps.pricePerPerson)}/person <small>${apps.unitLabel}</small></div></div>
      <div class="choice-row">${apps.options.map((name) => `<button type="button" class="choice${state.appetizers.includes(name) ? " selected" : ""}" data-app="${name}">${name}</button>`).join("")}</div>
    </div>
    <div class="ppa-row">
      <div class="ppa-head"><div><div class="ppa-label">${dessert.name}</div><div class="ppa-sub">${dessert.description}</div></div><div class="ppa-price">${money(dessert.pricePerPerson)}/person</div></div>
      <div class="choice-row"><button type="button" class="choice${state.dessert ? " selected" : ""}" data-dessert="1">Add dessert course</button></div>
    </div>
    ${isWeekday(state.selected) ? `<div class="ppa-row">
      <div class="ppa-head"><div><div class="ppa-label">${outside.name}</div><div class="ppa-sub">${outside.description}</div></div><div class="ppa-price">${outside.priceLabel}</div></div>
      <div class="choice-row"><button type="button" class="choice${state.outside ? " selected" : ""}" data-outside="1">Pay the $1,000 outside catering fee</button></div>
    </div>` : ""}
  `;
}

function renderBar() {
  document.getElementById("bar-lead").textContent = PRICING_PAGE.beverages.lead;
  document.getElementById("bar-grid").innerHTML = PRICING_PAGE.beverages.packages.map((pkg) => `
    <button type="button" class="photo-card${state.beverage === pkg.id ? " selected" : ""}${pkg.badge ? " feat" : ""}" data-bar="${pkg.id}">
      ${pkg.badge ? `<div class="photo-card-badge">${pkg.badge}</div>` : ""}
      <img src="${pkg.image}" alt="${pkg.name}">
      <div class="photo-card-body">
        <div class="photo-card-name">${pkg.name}</div>
        <div class="photo-card-price">${money(pkg.pricePerPerson)}<span>/person</span></div>
        <div class="photo-card-sub">${pkg.description}</div>
        <ul class="photo-card-includes">${pkg.includes.map((item) => `<li>${item}</li>`).join("")}</ul>
      </div>
    </button>
  `).join("");
}

function renderAddOns() {
  document.getElementById("floral-lead").textContent = PRICING_PAGE.florals.lead;
  document.getElementById("floral-tax").textContent = PRICING_PAGE.florals.taxNote;
  document.getElementById("floral-image").src = PRICING_PAGE.florals.image;
  document.getElementById("floral-grid").innerHTML = PRICING_PAGE.florals.packages.map((pkg) => `
    <button type="button" class="card${state.floral === pkg.id ? " selected" : ""}${pkg.badge === "Popular" ? " feat" : ""}" data-floral="${pkg.id}">
      ${pkg.badge ? `<div class="card-badge">${pkg.badge}</div>` : ""}
      <div class="card-name">${pkg.name}</div>
      <div class="card-price">${money(pkg.price)}</div>
      <ul class="card-includes">${pkg.includes.map((item) => `<li>${item}</li>`).join("")}</ul>
    </button>
  `).join("");
  document.getElementById("addon-lead").textContent = PRICING_PAGE.addOns.lead;
  document.getElementById("addon-tax").textContent = PRICING_PAGE.addOns.taxNote;
  document.getElementById("addon-grid").innerHTML = PRICING_PAGE.addOns.services.map((service) => `
    <button type="button" class="addon-card${state.addOns[service.id] ? " selected" : ""}" data-addon="${service.id}">
      <div class="addon-card-header"><i class="fas ${service.icon}"></i><div class="addon-name">${service.name}</div></div>
      <div class="addon-card-body">
        <div class="addon-price">${money(service.price)}</div>
        <ul class="addon-includes">${service.includes.map((item) => `<li>${item}</li>`).join("")}</ul>
        <div class="addon-note">${service.note}</div>
      </div>
    </button>
  `).join("");
}

function renderReview() {
  const quote = currentQuote();
  if (!quote) return;
  const lines = [
    `${state.selected.weekday}, ${state.selected.date}`,
    `${state.guestCount} guests`,
    `Venue ${money(quote.venue.cost)}`,
  ];
  if (quote.catering.total) lines.push(`Catering ${money(quote.catering.total)}`);
  if (quote.beverages.total) lines.push(`${quote.beverages.packageName} ${money(quote.beverages.total)}`);
  if (quote.serviceFee.amount) lines.push(`Service fee ${money(quote.serviceFee.amount)}`);
  if (quote.addOns.total) lines.push(`Add-ons ${money(quote.addOns.total)}`);
  lines.push(`Sales tax ${money(quote.totals.salesTax)}`);
  lines.push(`Estimated total ${money(quote.totals.grandTotal)}`);
  document.getElementById("review-list").innerHTML = lines.map((line) => `<div>${line}</div>`).join("");
}

function bindCatalogClicks() {
  document.body.addEventListener("click", (event) => {
    const protein = event.target.closest("[data-protein]");
    if (protein) {
      state.outside = false;
      state.proteins = toggleLimited(state.proteins, protein.dataset.protein, 2);
      renderCatering();
      renderSummary();
      return;
    }
    const style = event.target.closest("[data-style]");
    if (style) {
      state.serviceStyle = style.dataset.style;
      renderCatering();
      renderSummary();
      return;
    }
    const side = event.target.closest("[data-side]");
    if (side) {
      state.sides = toggleLimited(state.sides, side.dataset.side, 8);
      renderCatering();
      renderSummary();
      return;
    }
    const app = event.target.closest("[data-app]");
    if (app) {
      state.appetizers = toggleLimited(state.appetizers, app.dataset.app, 8);
      renderCatering();
      renderSummary();
      return;
    }
    if (event.target.closest("[data-dessert]")) {
      state.dessert = !state.dessert;
      renderCatering();
      renderSummary();
      return;
    }
    if (event.target.closest("[data-outside]")) {
      state.outside = !state.outside;
      if (state.outside) {
        state.proteins = [];
        state.sides = [];
        state.appetizers = [];
        state.dessert = false;
      }
      renderCatering();
      renderSummary();
      return;
    }
    const bar = event.target.closest("[data-bar]");
    if (bar) {
      state.beverage = state.beverage === bar.dataset.bar ? null : bar.dataset.bar;
      renderBar();
      renderSummary();
      return;
    }
    const floral = event.target.closest("[data-floral]");
    if (floral) {
      state.floral = state.floral === floral.dataset.floral ? null : floral.dataset.floral;
      renderAddOns();
      renderSummary();
      return;
    }
    const addon = event.target.closest("[data-addon]");
    if (addon) {
      const id = addon.dataset.addon;
      state.addOns[id] = !state.addOns[id];
      renderAddOns();
      renderSummary();
    }
  });
}

document.getElementById("guest-count").addEventListener("input", (event) => {
  state.guestCount = Number(event.target.value);
  document.getElementById("guest-count-label").textContent = String(state.guestCount);
  renderSummary();
});

document.getElementById("to-catering").addEventListener("click", () => showStep(2));
document.getElementById("venue-only").addEventListener("click", () => {
  clearCatering();
  state.beverage = null;
  state.floral = null;
  state.addOns = { photography: false, weddingPlanner: false, dj: false };
  showStep(5);
});
document.getElementById("skip-catering").addEventListener("click", () => {
  clearCatering();
  renderCatering();
  renderSummary();
  showStep(3);
});
document.querySelectorAll("[data-next]").forEach((button) => {
  button.addEventListener("click", () => showStep(Number(button.dataset.next)));
});
document.querySelectorAll("[data-back]").forEach((button) => {
  button.addEventListener("click", () => showStep(Number(button.dataset.back)));
});

document.getElementById("prev-month").addEventListener("click", async () => {
  const previous = new Date(Date.UTC(state.year, state.month - 1, 1));
  const todayMonth = state.today.slice(0, 7);
  const target = `${previous.getUTCFullYear()}-${String(previous.getUTCMonth() + 1).padStart(2, "0")}`;
  if (target < todayMonth) return;
  state.year = previous.getUTCFullYear();
  state.month = previous.getUTCMonth();
  try { await loadMonth(); } catch (error) { setStatus(calStatus, error.message, true); }
});

document.getElementById("next-month").addEventListener("click", async () => {
  const next = new Date(Date.UTC(state.year, state.month + 1, 1));
  state.year = next.getUTCFullYear();
  state.month = next.getUTCMonth();
  try { await loadMonth(); } catch (error) { setStatus(calStatus, error.message, true); }
});

document.getElementById("quote-form").addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.currentTarget;
  const status = document.getElementById("quote-status");
  const quote = currentQuote();
  setStatus(status, "Sending quote…");
  try {
    const response = await fetch("/api/wedding/quote", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        cart: cartPayload(),
        quote,
        contact: {
          name: form.name.value.trim(),
          email: form.email.value.trim(),
          phone: form.phone.value.trim(),
          message: form.message.value.trim(),
        },
      }),
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "Could not submit that quote.");
    form.hidden = true;
    document.getElementById("success").hidden = false;
    document.getElementById("quote-reference").textContent = data.quoteNumber || "";
    setStatus(status, "");
  } catch (error) {
    setStatus(status, error.message, true);
  }
});

const pacific = new Intl.DateTimeFormat("en-CA", {
  timeZone: "America/Los_Angeles",
  year: "numeric",
  month: "2-digit",
}).format(new Date());
state.year = Number(pacific.slice(0, 4));
state.month = Number(pacific.slice(5, 7)) - 1;

renderSteps();
renderCatering();
renderBar();
renderAddOns();
bindCatalogClicks();
renderSummary();
loadMonth().catch((error) => setStatus(calStatus, error.message, true));
