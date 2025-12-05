let config = null;
let bookings = {};
let colorMap = {};
let dayColorMap = {};

let bookingAttentionTimeout = null;

function highlightBookingButton() {
  const btn = document.getElementById("gotoBooking");
  if (!btn) return;

  btn.scrollIntoView({
    behavior: "smooth",
    block: "center"
  });

  btn.classList.add("attention");

  if (bookingAttentionTimeout) {
    clearTimeout(bookingAttentionTimeout);
  }

  bookingAttentionTimeout = setTimeout(() => {
    btn.classList.remove("attention");
  }, 4000);
}

function setupBookingHintOnEmptySlots() {
  document.addEventListener("click", event => {
    const slotBox = event.target.closest(".slot-box.empty");
    if (!slotBox) return;
    highlightBookingButton();
  });
}

function getColorForStudent(name) {
  if (!name) return "";
  if (colorMap[name]) return colorMap[name];

  const idx = Object.keys(colorMap).length;
  const col = pastelPalette[idx % pastelPalette.length];
  colorMap[name] = col;
  return col;
}

async function loadTabellone() {
  const status = document.getElementById("status");

  try {
    const [cfgRes, bookRes] = await Promise.all([
      fetch("api.php?action=config"),
      fetch("api.php?action=bookings")
    ]);

    config = await cfgRes.json();
    bookings = await bookRes.json();

    colorMap = {};
    dayColorMap = {};

    if (config.studentColors) {
      Object.keys(config.studentColors).forEach(name => {
        const col = config.studentColors[name];
        if (typeof col === "string" && col.trim()) {
          colorMap[name] = col.trim();
        }
      });
    }

    if (config.dayColors) {
      dayColorMap = config.dayColors;
    }

    if (Object.keys(colorMap).length === 0 && Array.isArray(config.students)) {
      config.students.forEach((s, idx) => {
        if (s && !colorMap[s]) {
          colorMap[s] = pastelPalette[idx % pastelPalette.length];
        }
      });
    }

    renderTabellone();
    renderSummary();

    if (status) {
      status.textContent = "";
      status.classList.remove("error");
    }
  } catch (e) {
    console.error("Errore caricamento tabellone", e);
    if (status) {
      status.textContent = "Errore nel caricamento dei dati";
      status.classList.add("error");
    }
  }
}

function renderTabellone() {
  if (!config) return;

  const headerRow = document.getElementById("header-row");
  const body = document.getElementById("grid");
  if (!headerRow || !body) return;

  headerRow.innerHTML = "";
  body.innerHTML = "";

  const thDay = document.createElement("th");
  thDay.textContent = "Giorno";
  headerRow.appendChild(thDay);

  config.slots.forEach(slot => {
    const th = document.createElement("th");
    th.textContent = slot;
    headerRow.appendChild(th);
  });

  config.days.forEach(day => {
    const tr = document.createElement("tr");

    const dayStr = String(day).trim();
    const dayLower = dayStr.toLowerCase();
    const dow = dayLower.slice(0, 3);
    const customRowColor = dayColorMap[dow] || "";

    if (!customRowColor) {
      if (dow === "ven") tr.classList.add("dow-ven");
      if (dow === "sab") tr.classList.add("dow-sab");
    }

    const tdDay = document.createElement("td");
    tdDay.textContent = dayStr;
    tr.appendChild(tdDay);

    config.slots.forEach(slot => {
      const key = day + "|" + slot;

      const td = document.createElement("td");
      td.classList.add("slot-cell");

      const timeLabel = document.createElement("span");
      timeLabel.className = "slot-time-label";
      timeLabel.textContent = slot;

      const wrapper = document.createElement("div");
      wrapper.className = "slot-wrapper";

      const box = document.createElement("div");
      box.className = "slot-box";

      const label = document.createElement("span");
      label.className = "slot-label";

      const val = bookings[key] || "";

      if (!val) {
        box.classList.add("empty");
        label.textContent = "Libero";
      } else {
        label.textContent = val;
        const col = getColorForStudent(val);
        if (col) {
          box.style.backgroundColor = col;
          box.style.color = getContrastColor(col);
        }
      }

      box.appendChild(label);
      wrapper.appendChild(box);

      td.appendChild(timeLabel);
      td.appendChild(wrapper);
      tr.appendChild(td);
    });

    if (customRowColor) {
      const cells = tr.querySelectorAll("td");
      cells.forEach(td => {
        td.style.backgroundColor = customRowColor;
      });
    }

    body.appendChild(tr);
  });
}

function renderSummary() {
  const summaryBody = document.getElementById("summary-body");
  if (!summaryBody) return;

  const counts = {};

  Object.keys(bookings).forEach(key => {
    const student = bookings[key];
    if (!student) return;
    counts[student] = (counts[student] || 0) + 1;
  });

  const entries = Object.entries(counts).sort((a, b) =>
    a[0].localeCompare(b[0], "it")
  );

  summaryBody.innerHTML = "";

  if (entries.length === 0) {
    const tr = document.createElement("tr");
    const td = document.createElement("td");
    td.colSpan = 2;
    td.textContent = "Nessuna prenotazione attiva";
    td.style.fontSize = "0.85rem";
    tr.appendChild(td);
    summaryBody.appendChild(tr);
    return;
  }

  entries.forEach(([name, count]) => {
    const tr = document.createElement("tr");

    const tdName = document.createElement("td");
    const nameWrapper = document.createElement("span");
    nameWrapper.className = "summary-row-name";

    const badge = document.createElement("span");
    badge.className = "summary-color-badge";

    const col = getColorForStudent(name);
    if (col) {
      badge.style.backgroundColor = col;
      badge.style.color = getContrastColor(col);
    }

    const nameSpan = document.createElement("span");
    nameSpan.textContent = name;

    nameWrapper.appendChild(badge);
    nameWrapper.appendChild(nameSpan);
    tdName.appendChild(nameWrapper);

    const tdCount = document.createElement("td");
    tdCount.textContent = count + " ore";

    tr.appendChild(tdName);
    tr.appendChild(tdCount);
    summaryBody.appendChild(tr);
  });

  const total = entries.reduce((sum, [, c]) => sum + c, 0);

  const trTotal = document.createElement("tr");

  const tdLabel = document.createElement("td");
  tdLabel.textContent = "Totale ore prenotate";
  tdLabel.style.fontWeight = "600";

  const tdValue = document.createElement("td");
  tdValue.textContent = total + " ore";
  tdValue.style.fontWeight = "600";

  trTotal.appendChild(tdLabel);
  trTotal.appendChild(tdValue);
  summaryBody.appendChild(trTotal);
}

document.addEventListener("DOMContentLoaded", () => {
  loadTabellone();

  const printBtn = document.getElementById("printBtn");
  if (printBtn) {
    printBtn.addEventListener("click", () => {
      window.print();
    });
  }

  setupBookingHintOnEmptySlots();
});
