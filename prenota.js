// prenota.js

let config = null;
let bookings = {};
let colorMap = {};
let dayColorMap = {};

let dragSourceKey = null;
let dragSourceBox = null;
let globalClickBound = false;

function getColorForStudent(name) {
  if (!name) return "";
  if (colorMap[name]) return colorMap[name];
  const idx = Object.keys(colorMap).length;
  const col = pastelPalette[idx % pastelPalette.length];
  colorMap[name] = col;
  return col;
}

async function loadPrenota() {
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

    renderPrenota();

    if (status) {
      status.textContent = "";
      status.classList.remove("error");
    }

    if (!globalClickBound) {
      document.addEventListener("click", closeAllMenus);
      globalClickBound = true;
    }
  } catch (e) {
    console.error("Errore caricamento prenota", e);
    if (status) {
      status.textContent = "Errore nel caricamento dei dati";
      status.classList.add("error");
    }
  }
}

function closeAllMenus() {
  document.querySelectorAll(".slot-wrapper.open").forEach(w => w.classList.remove("open"));
}

function createMenu(key) {
  const menu = document.createElement("div");
  menu.className = "dropdown-menu";

  const clearItem = document.createElement("button");
  clearItem.type = "button";
  clearItem.className = "dropdown-item clear";
  const clearLabel = document.createElement("span");
  clearLabel.textContent = "Rimuovi prenotazione";
  clearItem.appendChild(clearLabel);
  clearItem.addEventListener("click", async (event) => {
    event.stopPropagation();
    await applyBookingChange(key, "");
  });
  menu.appendChild(clearItem);

  if (config && Array.isArray(config.students)) {
    config.students.forEach(student => {
      const item = document.createElement("button");
      item.type = "button";
      item.className = "dropdown-item";
      const nameSpan = document.createElement("span");
      nameSpan.textContent = student;
      item.appendChild(nameSpan);
      item.addEventListener("click", async (event) => {
        event.stopPropagation();
        await applyBookingChange(key, student);
      });
      menu.appendChild(item);
    });
  }

  return menu;
}

function renderPrenota() {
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
      wrapper.dataset.key = key;

      const box = document.createElement("div");
      box.className = "slot-box";
      box.dataset.key = key;
      box.draggable = true;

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

      const arrow = document.createElement("span");
      arrow.className = "slot-arrow";
      arrow.textContent = "▾";

      box.appendChild(label);
      box.appendChild(arrow);

      box.addEventListener("dragstart", onDragStart);
      box.addEventListener("dragend", onDragEnd);
      box.addEventListener("dragover", onDragOver);
      box.addEventListener("drop", onDrop);

      box.addEventListener("click", (event) => {
        event.stopPropagation();
        const isOpen = wrapper.classList.contains("open");
        closeAllMenus();
        if (!isOpen) {
          wrapper.classList.add("open");
        }
      });

      const menu = createMenu(key);

      wrapper.appendChild(box);
      wrapper.appendChild(menu);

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

async function applyBookingChange(key, student) {
  const status = document.getElementById("status");
  if (!key) return;
  const parts = key.split("|");
  const day = parts[0];
  const slot = parts[1];

  const payload = { day, slot, student: student || "" };
  if (status) {
    status.textContent = "Salvataggio in corso";
    status.classList.remove("error");
  }

  try {
    const res = await fetch("api.php?action=book", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload)
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      if (status) {
        status.textContent = "Errore: " + (data.error || "impossibile salvare");
        status.classList.add("error");
      }
    } else {
      if (!student) {
        delete bookings[key];
      } else {
        bookings[key] = student;
      }
      renderPrenota();

      if (status) {
        status.textContent = "Prenotazione aggiornata";
        status.classList.remove("error");
      }
      closeAllMenus();
    }
  } catch (e) {
    console.error("Errore salvataggio prenotazione", e);
    if (status) {
      status.textContent = "Errore di rete durante il salvataggio";
      status.classList.add("error");
    }
  }
}

function onDragStart(event) {
  const box = event.target;
  if (!box.dataset.key) return;
  dragSourceKey = box.dataset.key;
  dragSourceBox = box;
  event.dataTransfer.effectAllowed = "move";
  event.dataTransfer.setData("text/plain", dragSourceKey);
  box.classList.add("dragging");
  closeAllMenus();
}

function onDragEnd() {
  if (dragSourceBox) {
    dragSourceBox.classList.remove("dragging");
  }
  dragSourceBox = null;
  dragSourceKey = null;
  document
    .querySelectorAll(".slot-box.drop-target")
    .forEach(el => el.classList.remove("drop-target"));
}

function onDragOver(event) {
  event.preventDefault();
  event.dataTransfer.dropEffect = "move";

  const box = event.currentTarget;
  if (!dragSourceKey || !box.dataset.key || box.dataset.key === dragSourceKey) {
    return;
  }

  document.querySelectorAll(".slot-box.drop-target").forEach(el => {
    if (el !== box) {
      el.classList.remove("drop-target");
    }
  });

  box.classList.add("drop-target");
}

async function onDrop(event) {
  event.preventDefault();
  const targetBox = event.currentTarget;
  targetBox.classList.remove("drop-target");

  if (!dragSourceKey) return;
  const targetKey = targetBox.dataset.key;
  if (!targetKey || targetKey === dragSourceKey) return;

  const status = document.getElementById("status");

  const [fromDay, fromSlot] = dragSourceKey.split("|");
  const [toDay, toSlot] = targetKey.split("|");

  try {
    if (status) {
      status.textContent = "Spostamento in corso";
      status.classList.remove("error");
    }

    const res = await fetch("api.php?action=swap", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        fromDay,
        fromSlot,
        toDay,
        toSlot
      })
    });

    const data = await res.json().catch(() => ({}));
    if (!res.ok || data.error) {
      if (status) {
        status.textContent = "Errore nello spostamento: " + (data.error || "operazione non riuscita");
        status.classList.add("error");
      }
    } else {
      const fromKey = dragSourceKey;
      const toKey = targetKey;
      const fromVal = bookings[fromKey] || "";
      const toVal = bookings[toKey] || "";

      if (toVal) {
        bookings[fromKey] = toVal;
      } else {
        delete bookings[fromKey];
      }

      if (fromVal) {
        bookings[toKey] = fromVal;
      } else {
        delete bookings[toKey];
      }

      renderPrenota();

      if (status) {
        status.textContent = "Slot aggiornati";
        status.classList.remove("error");
      }
    }
  } catch (e) {
    console.error("Errore spostamento", e);
    if (status) {
      status.textContent = "Errore di rete nello spostamento";
      status.classList.add("error");
    }
  } finally {
    onDragEnd();
  }
}

async function checkAdminPassword(pwd) {
  try {
    const res = await fetch("api.php?action=admin_check_password", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ password: pwd })
    });

    const data = await res.json().catch(() => ({}));
    if (res.ok && data.ok) {
      window.location.href = "admin.html";
    } else {
      alert("Password errata");
    }
  } catch (e) {
    console.error("Errore verifica password admin", e);
    alert("Errore di rete durante la verifica");
  }
}

function handleAdminAccess() {
  const pwd = window.prompt("Password amministratore");
  if (pwd === null) return;
  const trimmed = pwd.trim();
  if (!trimmed) return;
  checkAdminPassword(trimmed);
}

document.addEventListener("DOMContentLoaded", () => {
  loadPrenota();

  const adminBtn = document.getElementById("adminAccessBtn");
  if (adminBtn) {
    adminBtn.addEventListener("click", handleAdminAccess);
  }
});
