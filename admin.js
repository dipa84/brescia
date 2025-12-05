let configData = null;

const weekdayDefs = [
  { key: "lun", label: "Lunedì" },
  { key: "mar", label: "Martedì" },
  { key: "mer", label: "Mercoledì" },
  { key: "gio", label: "Giovedì" },
  { key: "ven", label: "Venerdì" },
  { key: "sab", label: "Sabato" }
];

function parseLines(text) {
  return text
    .split(/\r?\n/)
    .map(s => s.trim())
    .filter(s => s.length > 0);
}

function defaultDayColor(dayKey) {
  if (!dayKey) return "#ffffff";
  const k = String(dayKey).toLowerCase().slice(0, 3);
  if (k === "ven") return "#e4f3ce";
  if (k === "sab") return "#dce9ff";
  return "#ffffff";
}

async function loadAdminConfig() {
  const status = document.getElementById("status");
  if (status) {
    status.textContent = "Caricamento dati...";
    status.className = "";
  }

  try {
    const res = await fetch("api.php?action=config");
    if (!res.ok) {
      if (status) {
        status.textContent = "Errore nel caricamento della configurazione";
        status.className = "error";
      }
      return;
    }

    configData = await res.json();

    document.getElementById("students").value = (configData.students || []).join("\n");
    document.getElementById("days").value     = (configData.days || []).join("\n");
    document.getElementById("slots").value    = (configData.slots || []).join("\n");

    renderDayColorsTable();
    renderStudentsColorsTable();

    if (status) {
      status.textContent = "";
      status.className = "";
    }
  } catch (e) {
    console.error("Errore caricamento admin", e);
    if (status) {
      status.textContent = "Errore di rete nel caricamento";
      status.className = "error";
    }
  }
}

function renderDayColorsTable() {
  const body = document.getElementById("days-body");
  if (!body) return;
  body.innerHTML = "";

  const dayColors = (configData && configData.dayColors) ? configData.dayColors : {};

  weekdayDefs.forEach(def => {
    const tr = document.createElement("tr");

    const tdName = document.createElement("td");
    tdName.textContent = def.label;

    const tdColor = document.createElement("td");
    const wrapper = document.createElement("div");
    wrapper.className = "color-cell";

    const input = document.createElement("input");
    input.type = "color";
    input.className = "color-input day-color-input";
    input.dataset.day = def.key;

    const col = dayColors[def.key] || defaultDayColor(def.key);
    input.value = col;

    const badge = document.createElement("div");
    badge.className = "badge-preview";
    badge.textContent = def.label;
    badge.style.backgroundColor = col;
    badge.style.color = getContrastColor(col);

    input.addEventListener("input", () => {
      const c = input.value;
      badge.style.backgroundColor = c;
      badge.style.color = getContrastColor(c);
    });

    wrapper.appendChild(input);
    wrapper.appendChild(badge);
    tdColor.appendChild(wrapper);

    tr.appendChild(tdName);
    tr.appendChild(tdColor);
    body.appendChild(tr);
  });
}

function renderStudentsColorsTable() {
  const body = document.getElementById("students-body");
  if (!body) return;
  body.innerHTML = "";

  const studentColors = (configData && configData.studentColors) ? configData.studentColors : {};
  const students = Array.isArray(configData.students) ? configData.students.slice() : [];

  students.sort((a, b) => a.localeCompare(b, "it"));

  students.forEach(student => {
    const tr = document.createElement("tr");

    const tdName = document.createElement("td");
    tdName.textContent = student;

    const tdColor = document.createElement("td");
    const wrapper = document.createElement("div");
    wrapper.className = "color-cell";

    const input = document.createElement("input");
    input.type = "color";
    input.className = "color-input student-color-input";
    input.dataset.name = student;
    const col = studentColors[student] || "#dcfce7";
    input.value = col;

    const badge = document.createElement("div");
    badge.className = "badge-preview";
    badge.textContent = student;
    badge.style.backgroundColor = col;
    badge.style.color = getContrastColor(col);

    input.addEventListener("input", () => {
      const c = input.value;
      badge.style.backgroundColor = c;
      badge.style.color = getContrastColor(c);
    });

    wrapper.appendChild(input);
    wrapper.appendChild(badge);
    tdColor.appendChild(wrapper);

    tr.appendChild(tdName);
    tr.appendChild(tdColor);
    body.appendChild(tr);
  });
}

async function saveConfig() {
  const status = document.getElementById("status");
  if (status) {
    status.textContent = "Salvataggio configurazione...";
    status.className = "";
  }

  const payload = {
    students: parseLines(document.getElementById("students").value),
    days:     parseLines(document.getElementById("days").value),
    slots:    parseLines(document.getElementById("slots").value)
  };

  try {
    const res = await fetch("api.php?action=admin_config", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });

    const data = await res.json().catch(() => ({}));

    if (!res.ok || data.error) {
      if (status) {
        status.textContent = "Errore configurazione: " + (data.error || "impossibile salvare");
        status.className = "error";
      }
      return;
    }

    if (status) {
      status.textContent = "Configurazione salvata";
      status.className = "ok";
    }

    await loadAdminConfig();
  } catch (e) {
    console.error("Errore salvataggio configurazione", e);
    if (status) {
      status.textContent = "Errore di rete durante il salvataggio configurazione";
      status.className = "error";
    }
  }
}

async function saveColors() {
  const status = document.getElementById("status");
  if (status) {
    status.textContent = "Salvataggio colori...";
    status.className = "";
  }

  const studentColors = {};
  document.querySelectorAll(".student-color-input").forEach(input => {
    const name = input.dataset.name;
    if (name) {
      studentColors[name] = input.value;
    }
  });

  const dayColors = {};
  document.querySelectorAll(".day-color-input").forEach(input => {
    const day = input.dataset.day;
    if (day) {
      dayColors[day] = input.value;
    }
  });

  try {
    const res = await fetch("api.php?action=saveColors", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ studentColors, dayColors })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      if (status) {
        status.textContent = "Errore colori: " + (data.error || "impossibile salvare");
        status.className = "error";
      }
      return;
    }

    if (status) {
      status.textContent = "Colori salvati";
      status.className = "ok";
    }
  } catch (e) {
    console.error("Errore salvataggio colori", e);
    if (status) {
      status.textContent = "Errore di rete durante il salvataggio colori";
      status.className = "error";
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const saveConfigBtn = document.getElementById("saveConfigBtn");
  const saveColorsBtn = document.getElementById("saveColorsBtn");

  if (saveConfigBtn) {
    saveConfigBtn.addEventListener("click", saveConfig);
  }
  if (saveColorsBtn) {
    saveColorsBtn.addEventListener("click", saveColors);
  }

  loadAdminConfig();
});
