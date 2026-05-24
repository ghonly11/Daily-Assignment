const A_ROLES = ["IC", "2nd IC", "1", "2", "3", "4", "5+6", "8"];
const P_ROLES = ["IC", "2nd IC", "1", "2", "3", "4", "5+6", "7", "8"];
const SENIOR_RANKS = new Set(["DYWM", "APN", "NO"]);
const RN_ROLES = {
  A: ["1", "2", "3", "4", "5+6", "8"],
  P: ["1", "2", "3", "4", "5+6", "7", "8"]
};

let roster = { staff: [], dates: [] };
let assignments = [];
let allWarnings = [];
let uploadedImage = null;
let currentSetup = { role1: new Set(), role56: new Set(), senior: new Set(), male: new Set() };

const $ = (selector) => document.querySelector(selector);
const els = {
  fileInput: $("#fileInput"),
  parseStatus: $("#parseStatus"),
  rosterAudit: $("#rosterAudit"),
  rosterPreview: $("#rosterPreview"),
  generateBtn: $("#generateBtn"),
  assignments: $("#assignments"),
  warnings: $("#warnings"),
  dayCount: $("#dayCount"),
  tableCount: $("#tableCount"),
  warningCount: $("#warningCount"),
  role1List: $("#role1List"),
  role56List: $("#role56List"),
  seniorList: $("#seniorList"),
  maleList: $("#maleList"),
  rn78List: $("#rn78List"),
  juniorNo23List: $("#juniorNo23List"),
  saveSetupBtn: $("#saveSetupBtn"),
  exportSetupBtn: $("#exportSetupBtn"),
  setupFileInput: $("#setupFileInput"),
  printBtn: $("#printBtn"),
  exportCsvBtn: $("#exportCsvBtn"),
  exportExcelBtn: $("#exportExcelBtn"),
  ocrBox: $("#ocrBox"),
  runOcrBtn: $("#runOcrBtn"),
  ocrText: $("#ocrText"),
  importOcrBtn: $("#importOcrBtn")
};

document.addEventListener("DOMContentLoaded", () => {
  loadSetup();
  loadFolderSetupIfNeeded();
  bindEvents();
});

function bindEvents() {
  document.querySelectorAll(".tab").forEach((tab) => {
    tab.addEventListener("click", () => switchTab(tab.dataset.tab));
  });
  els.fileInput.addEventListener("change", handleFile);
  els.generateBtn.addEventListener("click", generateAssignments);
  els.saveSetupBtn.addEventListener("click", saveSetup);
  els.exportSetupBtn.addEventListener("click", exportSetup);
  els.setupFileInput.addEventListener("change", importSetupFile);
  els.printBtn.addEventListener("click", () => window.print());
  els.exportCsvBtn.addEventListener("click", exportCsv);
  els.exportExcelBtn.addEventListener("click", exportExcel);
  els.runOcrBtn.addEventListener("click", runOcr);
  els.importOcrBtn.addEventListener("click", () => importTextRoster(els.ocrText.value));
  els.assignments.addEventListener("input", syncEditedAssignments);
}

function switchTab(name) {
  document.querySelectorAll(".tab").forEach((tab) => tab.classList.toggle("active", tab.dataset.tab === name));
  document.querySelectorAll(".tab-panel").forEach((panel) => panel.classList.remove("active"));
  $(`#${name}Tab`).classList.add("active");
}

function loadSetup() {
  applySetup({
    role1: localStorage.getItem("nlah.role1") || "",
    role56: localStorage.getItem("nlah.role56") || "",
    senior: localStorage.getItem("nlah.senior") || "",
    male: localStorage.getItem("nlah.male") || "",
    rn78: localStorage.getItem("nlah.rn78") || "CHAN KAI SUN",
    juniorNo23: localStorage.getItem("nlah.juniorNo23") || ""
  });
}

function saveSetup() {
  persistSetup(getSetupText());
  els.parseStatus.textContent = "Setup saved. Generate again to apply the updated lists.";
}

async function loadFolderSetupIfNeeded() {
  if (hasStoredSetup()) return;
  try {
    const response = await fetch("setup.json", { cache: "no-store" });
    if (!response.ok) return;
    const setup = await response.json();
    applySetup(setup);
    persistSetup(getSetupText());
    els.parseStatus.textContent = "Loaded setup.json from the app folder.";
  } catch (error) {
    // Opening by file:// may block fetch in some browsers; Import Setup still works.
  }
}

function hasStoredSetup() {
  return ["role1", "role56", "senior", "male", "rn78", "juniorNo23"].some((key) => localStorage.getItem(`nlah.${key}`));
}

function getSetupText() {
  return {
    version: 1,
    role1: els.role1List.value,
    role56: els.role56List.value,
    senior: els.seniorList.value,
    male: els.maleList.value,
    rn78: els.rn78List.value,
    juniorNo23: els.juniorNo23List.value
  };
}

function applySetup(setup) {
  els.role1List.value = setup.role1 || "";
  els.role56List.value = setup.role56 || "";
  els.seniorList.value = setup.senior || "";
  els.maleList.value = setup.male || "";
  els.rn78List.value = setup.rn78 || "CHAN KAI SUN";
  els.juniorNo23List.value = setup.juniorNo23 || "";
}

function persistSetup(setup) {
  localStorage.setItem("nlah.role1", setup.role1 || "");
  localStorage.setItem("nlah.role56", setup.role56 || "");
  localStorage.setItem("nlah.senior", setup.senior || "");
  localStorage.setItem("nlah.male", setup.male || "");
  localStorage.setItem("nlah.rn78", setup.rn78 || "");
  localStorage.setItem("nlah.juniorNo23", setup.juniorNo23 || "");
}

function exportSetup() {
  const setup = JSON.stringify(getSetupText(), null, 2);
  downloadBlob(new Blob([setup], { type: "application/json;charset=utf-8" }), "setup.json");
}

async function importSetupFile(event) {
  const file = event.target.files[0];
  if (!file) return;
  try {
    const setup = JSON.parse(await file.text());
    applySetup(setup);
    persistSetup(getSetupText());
    els.parseStatus.textContent = "Setup imported and saved. Generate again to apply it.";
  } catch (error) {
    els.parseStatus.textContent = "Could not import setup file. Please choose a valid setup.json.";
  } finally {
    event.target.value = "";
  }
}

async function handleFile(event) {
  const file = event.target.files[0];
  if (!file) return;
  uploadedImage = null;
  els.ocrBox.classList.add("hidden");
  const name = file.name.toLowerCase();
  if (/\.(jpg|jpeg|png|webp)$/.test(name)) {
    uploadedImage = file;
    els.ocrBox.classList.remove("hidden");
    els.parseStatus.textContent = "Image loaded. Click Read Image, then correct OCR text if needed.";
    return;
  }
  if (/\.(xlsx|xls)$/.test(name)) {
    await importWorkbook(file);
    return;
  }
  const text = await file.text();
  importTextRoster(text);
}

async function importWorkbook(file) {
  if (!window.XLSX) {
    els.parseStatus.textContent = "Excel parser is not loaded. Save the roster as CSV, or connect to the internet and reload.";
    return;
  }
  const buffer = await file.arrayBuffer();
  const workbook = XLSX.read(buffer, { type: "array", cellDates: true });
  const sheet = workbook.Sheets[workbook.SheetNames[0]];
  const rows = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: "", raw: false });
  roster = parseRows(rows);
  renderRosterPreview();
}

function importTextRoster(text) {
  const rows = parseDelimitedText(text);
  roster = parseRows(rows);
  renderRosterPreview();
}

function parseDelimitedText(text) {
  const source = String(text || "").trim();
  if (!source) return [];
  const firstLine = source.split(/\r?\n/, 1)[0] || "";
  if (firstLine.includes(",")) return parseCsv(source, ",");
  if (firstLine.includes("\t")) return parseCsv(source, "\t");
  return source.split(/\r?\n/).map((line) => line.split(/\s{2,}/));
}

function parseCsv(text, delimiter) {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    const next = text[i + 1];
    if (char === "\"") {
      if (inQuotes && next === "\"") {
        cell += "\"";
        i += 1;
      } else {
        inQuotes = !inQuotes;
      }
    } else if (char === delimiter && !inQuotes) {
      row.push(cell.trim());
      cell = "";
    } else if ((char === "\n" || char === "\r") && !inQuotes) {
      if (char === "\r" && next === "\n") i += 1;
      row.push(cell.trim());
      if (row.some(Boolean)) rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += char;
    }
  }
  row.push(cell.trim());
  if (row.some(Boolean)) rows.push(row);
  return rows;
}

async function runOcr() {
  if (!uploadedImage) return;
  if (!window.Tesseract) {
    els.parseStatus.textContent = "OCR library is not loaded. Connect to the internet, reload, and try again.";
    return;
  }
  els.parseStatus.textContent = "Reading image by OCR. This can take a minute.";
  const result = await Tesseract.recognize(uploadedImage, "eng", {
    logger: (m) => {
      if (m.status) els.parseStatus.textContent = `${m.status} ${Math.round((m.progress || 0) * 100)}%`;
    }
  });
  els.ocrText.value = result.data.text;
  els.parseStatus.textContent = "OCR complete. Please review the text before importing.";
}

function parseRows(rows) {
  const cleanRows = rows
    .map((row) => row.map((cell) => String(cell ?? "").trim()))
    .filter((row) => row.some(Boolean));
  const nameHeaderIndex = cleanRows.findIndex((row) => findNameIndex(row) >= 0);
  if (nameHeaderIndex >= 0) {
    const dateHeaderIndex = findBestDateHeader(cleanRows, nameHeaderIndex);
    if (dateHeaderIndex >= 0) return parseMatrixRoster(cleanRows, nameHeaderIndex, dateHeaderIndex);
  }
  return parseLongRoster(cleanRows);
}

function parseMatrixRoster(rows, nameHeaderIndex, dateHeaderIndex) {
  const nameHeader = rows[nameHeaderIndex];
  const dateHeader = rows[dateHeaderIndex];
  const nameIndex = findNameIndex(nameHeader);
  const rankIndex = findRankIndex(nameHeader);
  const dateColumns = findDateColumns(dateHeader);
  const dates = dateColumns.map((col) => ({ key: `d${col}`, label: formatDateLabel(dateHeader[col]) }));
  const staff = [];
  for (const row of rows.slice(Math.max(nameHeaderIndex, dateHeaderIndex) + 1)) {
    const name = tidyName(row[nameIndex]);
    if (!name || isSummaryRosterRow(name)) continue;
    const duties = {};
    dateColumns.forEach((col, i) => {
      duties[dates[i].key] = normalizeDuty(row[col]);
    });
    staff.push({
      name,
      rank: normalizeRank(rankIndex >= 0 ? row[rankIndex] : ""),
      duties
    });
  }
  return { staff, dates };
}

function isSummaryRosterRow(name) {
  return /^(total|10-7|a-\s|p-\s|n\*\s*-|n\s*-|9548)/i.test(name);
}

function parseLongRoster(rows) {
  const header = rows[0].map((cell) => cell.toLowerCase());
  const nameIndex = header.findIndex((h) => h.includes("name"));
  const rankIndex = header.findIndex((h) => h.includes("rank"));
  const dateIndex = header.findIndex((h) => h.includes("date"));
  const dutyIndex = header.findIndex((h) => h.includes("duty") || h.includes("shift"));
  if ([nameIndex, dateIndex, dutyIndex].some((i) => i < 0)) return { staff: [], dates: [] };
  const staffMap = new Map();
  const dateMap = new Map();
  for (const row of rows.slice(1)) {
    const name = tidyName(row[nameIndex]);
    const date = formatDateLabel(row[dateIndex]);
    if (!name || !date) continue;
    const key = dateKey(date);
    dateMap.set(key, { key, label: date });
    if (!staffMap.has(name)) {
      staffMap.set(name, { name, rank: normalizeRank(row[rankIndex] || ""), duties: {} });
    }
    staffMap.get(name).duties[key] = normalizeDuty(row[dutyIndex]);
  }
  return { staff: [...staffMap.values()], dates: [...dateMap.values()] };
}

function findNameIndex(row) {
  return row.findIndex((cell) => /^name$/i.test(cell) || /staff.*name/i.test(cell));
}

function findRankIndex(row) {
  return row.findIndex((cell) => /rank|grade|position/i.test(cell));
}

function findDateColumns(row) {
  return row.map((cell, index) => ({ cell, index }))
    .filter(({ cell }) => isDateHeader(cell))
    .map(({ index }) => index);
}

function findBestDateHeader(rows, nameHeaderIndex) {
  const start = Math.max(0, nameHeaderIndex - 4);
  const end = Math.min(rows.length, nameHeaderIndex + 5);
  let best = { index: -1, count: 0 };
  for (let i = start; i < end; i += 1) {
    const count = findDateColumns(rows[i]).length;
    if (count > best.count) best = { index: i, count };
  }
  return best.count ? best.index : -1;
}

function isDateHeader(value) {
  const text = String(value || "").trim();
  return /^(\d{1,2})(\/|-)(\d{1,2})(\/|-)?(\d{2,4})?$/.test(text) || /^\d{1,2}$/.test(text);
}

function formatDateLabel(value) {
  if (value instanceof Date) return value.toLocaleDateString("en-GB");
  const text = String(value || "").trim();
  if (/^\d{1,2}$/.test(text)) return text.padStart(2, "0");
  return text;
}

function dateKey(label) {
  return `date_${label.replace(/[^a-z0-9]/gi, "_")}`;
}

function tidyName(value) {
  return String(value || "").replace(/\s+/g, " ").trim();
}

function normalizeRank(value) {
  return String(value || "").trim().toUpperCase();
}

function normalizeDuty(value) {
  let text = String(value || "").toUpperCase().trim();
  text = text.replace(/[▲▶►✓*()[\]]/g, "").replace(/^[^A-Z0-9]+/, "").trim();
  if (text === "P" || /^P\b/.test(text)) return "P";
  if (text === "A" || /^A\b/.test(text)) return "A";
  if (text === "N" || /^N\b/.test(text)) return "N";
  return text;
}

function renderRosterPreview() {
  const dates = roster.dates.slice(0, 8);
  if (!roster.staff.length || !roster.dates.length) {
    els.parseStatus.textContent = "Could not identify roster rows. Use Excel/CSV with Name, Rank, and date duty columns.";
    els.rosterAudit.innerHTML = "";
    els.rosterPreview.innerHTML = "";
    return;
  }
  els.parseStatus.textContent = `Loaded ${roster.staff.length} staff and ${roster.dates.length} dates.`;
  renderRosterAudit();
  const rows = roster.staff.slice(0, 12).map((person) => `
    <tr>
      <td>${escapeHtml(person.name)}</td>
      <td>${escapeHtml(person.rank || "RN?")}</td>
      ${dates.map((date) => `<td>${escapeHtml(person.duties[date.key] || "")}</td>`).join("")}
    </tr>`).join("");
  els.rosterPreview.innerHTML = `
    <table>
      <thead><tr><th>Name</th><th>Rank</th>${dates.map((date) => `<th>${escapeHtml(date.label)}</th>`).join("")}</tr></thead>
      <tbody>${rows}</tbody>
    </table>`;
}

function renderRosterAudit() {
  els.rosterAudit.innerHTML = roster.dates.map((date) => {
    const pStaff = roster.staff.filter((person) => person.duties[date.key] === "P");
    const aStaff = roster.staff.filter((person) => person.duties[date.key] === "A");
    return `
      <div class="audit-day">
        <strong>${escapeHtml(date.label)}</strong>
        <p>P (${pStaff.length}): ${escapeHtml(pStaff.map(formatAuditPerson).join(", ") || "-")}</p>
        <p>A (${aStaff.length}): ${escapeHtml(aStaff.map(formatAuditPerson).join(", ") || "-")}</p>
      </div>`;
  }).join("");
}

function formatAuditPerson(person) {
  return `${person.name}${person.rank ? ` [${person.rank}]` : ""}`;
}

function generateAssignments() {
  const setup = readSetup();
  currentSetup = setup;
  assignments = [];
  allWarnings = [];
  const state = {
    counts: new Map(),
    roleCounts: new Map(),
    lastByStaff: new Map(),
    icByDateShift: new Map()
  };

  roster.dates.forEach((date, index) => {
    ["A", "P"].forEach((shift) => {
      const workers = roster.staff.filter((person) => person.duties[date.key] === shift);
      if (!workers.length) return;
      const result = assignShift(date, index, shift, workers, setup, state);
      assignments.push(result);
    });
  });
  validateAssignments();
  renderAssignments();
}

function assignShift(date, dateIndex, shift, workers, setup, state) {
  if (!state.icByDateShift) state.icByDateShift = new Map();
  const roles = shift === "P" ? P_ROLES : A_ROLES;
  const warnings = [];
  const rows = roles.map((role) => ({ role, name: "", reason: "" }));
  const used = new Set();
  const senior = workers.filter((person) => isSenior(person, setup));
  const rn = workers.filter((person) => !isSenior(person, setup));
  const nextDate = roster.dates[dateIndex + 1];
  const seniorWithNextN = shift === "A" ? senior.filter((person) => nextDate && person.duties[nextDate.key] === "N") : [];

  const icPool = senior.filter((person) => !seniorWithNextN.includes(person));
  const continuityIc = findContinuityIc(dateIndex, shift, senior, seniorWithNextN, state);
  const ic = continuityIc || chooseBest(icPool.length ? icPool : senior, "IC", state, setup, used);
  setRole(rows, "IC", ic, used, state, continuityIc ? "Continues IC for P to A duty pattern" : (ic && seniorWithNextN.includes(ic) ? "Only senior available; A to N warning" : "Senior rotation"));
  if (ic && seniorWithNextN.includes(ic)) warnings.push(`${date.label} ${shift}: ${ic.name} has A to N pattern and was assigned IC.`);
  if (ic) state.icByDateShift.set(`${dateIndex}|${shift}`, ic.name);

  const secondPool = [...seniorWithNextN, ...senior].filter((person) => !used.has(person.name));
  const second = chooseBest(secondPool, "2nd IC", state, setup, used);
  setRole(rows, "2nd IC", second, used, state, seniorWithNextN.includes(second) ? "A to N senior preferred for 2nd IC" : "Senior rotation");

  const extraSenior = senior.filter((person) => !used.has(person.name));
  if (extraSenior.length) {
    const targetRoles = shift === "P" ? ["7"] : ["8", "4"];
    const targetRole = rows.find((row) => targetRoles.includes(row.role) && !row.name)?.role;
    const third = chooseBest(extraSenior, targetRole || targetRoles[0], state, setup, used);
    if (targetRole) {
      const reason = shift === "P" ? "Third senior limited to P duty role 7" : "Third senior assigned to A duty role 8";
      setRole(rows, targetRole, third, used, state, reason);
    }
  }

  assignRnRoles(rows, shift, rn, senior, used, state, setup, warnings, date.label);

  roles.forEach((role) => {
    const row = rows.find((item) => item.role === role);
    if (!row.name && ["IC", "1", "5+6"].includes(role)) warnings.push(`${date.label} ${shift}: role ${role} is unfilled.`);
  });

  return { date: date.label, shift, rows, warnings };
}

function findContinuityIc(dateIndex, shift, senior, seniorWithNextN, state) {
  if (shift !== "A" || dateIndex <= 0) return null;
  const previousPName = state.icByDateShift.get(`${dateIndex - 1}|P`);
  if (!previousPName) return null;
  const candidate = senior.find((person) => person.name === previousPName);
  if (!candidate || seniorWithNextN.includes(candidate)) return null;
  const previousDate = roster.dates[dateIndex - 1];
  const currentDate = roster.dates[dateIndex];
  const nextDate = roster.dates[dateIndex + 1];
  const hasPaPattern = previousDate && currentDate && candidate.duties[previousDate.key] === "P" && candidate.duties[currentDate.key] === "A";
  const hasPanPattern = hasPaPattern && nextDate && candidate.duties[nextDate.key] === "N";
  return hasPaPattern && !hasPanPattern ? candidate : null;
}

function assignRnRoles(rows, shift, rn, senior, used, state, setup, warnings, dateLabel) {
  const slots = RN_ROLES[shift]
    .filter((role) => {
      const row = rows.find((item) => item.role === role);
      return row && !row.name;
    })
    .map((role) => ({ role, pool: candidatePoolForRole(role, rn, senior, used, setup) }));

  slots.forEach((slot) => {
    if (!slot.pool.length && slot.role === "1") warnings.push(`${dateLabel} ${shift}: no eligible RN available for role 1.`);
    if (!slot.pool.length && slot.role === "5+6") warnings.push(`${dateLabel} ${shift}: no eligible RN available for role 5+6.`);
  });

  const planned = planRnAssignments(slots.filter((slot) => slot.pool.length), state, used, setup);
  planned.forEach(({ role, person }) => {
    const trained = role === "1" || role === "5+6";
    const reason = trained ? "Eligible trained RN; consecutive repeat avoided" : "RN rotation; consecutive repeat avoided";
    setRole(rows, role, person, used, state, reason);
  });
}

function candidatePoolForRole(role, rn, senior, used, setup) {
  let pool = rn.filter((person) => !used.has(person.name));
  pool = pool.filter((person) => isRnAllowedForRole(person, role, setup));
  if (role === "1") pool = pool.filter((person) => setup.role1.has(keyName(person.name)));
  if (role === "5+6") pool = pool.filter((person) => setup.role56.has(keyName(person.name)));
  if (role === "1") {
    const maleRnOnDuty = rn.filter((person) => setup.male.has(keyName(person.name)));
    const maleSeniorOnDuty = senior.filter((person) => setup.male.has(keyName(person.name)));
    const eligibleMale = pool.filter((person) => setup.male.has(keyName(person.name)));
    const maleRuleApplies = maleRnOnDuty.length >= 4 || (maleSeniorOnDuty.length >= 1 && maleRnOnDuty.length >= 3);
    if (maleRuleApplies && eligibleMale.length) pool = eligibleMale;
  }
  return pool;
}

function isRnAllowedForRole(person, role, setup) {
  const name = keyName(person.name);
  if (setup.rn78.has(name) && !["7", "8"].includes(role)) return false;
  return true;
}

function planRnAssignments(slots, state, used, setup) {
  const orderedSlots = [...slots].sort((a, b) => a.pool.length - b.pool.length || rolePriority(a.role) - rolePriority(b.role));
  let best = null;

  function search(index, picked, pickedNames, repeatCount, score, juniorRole23Count, fillValue) {
    const partialPlan = { picked: [...picked], repeatCount, score, fillValue };
    if (!best || comparePlans(partialPlan, best) < 0) best = partialPlan;
    if (best && picked.length + (orderedSlots.length - index) < best.picked.length) return;
    if (index === orderedSlots.length) {
      const plan = { picked: [...picked], repeatCount, score, fillValue };
      if (!best || comparePlans(plan, best) < 0) best = plan;
      return;
    }

    const slot = orderedSlots[index];
    const candidates = slot.pool
      .filter((person) => !used.has(person.name) && !pickedNames.has(person.name))
      .map((person) => ({
        person,
        repeat: state.lastByStaff.get(person.name) === slot.role ? 1 : 0,
        score: scoreCandidate(person, slot.role, state)
      }))
      .sort((a, b) => a.repeat - b.repeat || a.score - b.score || a.person.name.localeCompare(b.person.name));

    candidates.forEach((candidate) => {
      const addsJuniorRole23 = ["2", "3"].includes(slot.role) && setup.juniorNo23.has(keyName(candidate.person.name));
      const nextJuniorRole23Count = juniorRole23Count + (addsJuniorRole23 ? 1 : 0);
      if (nextJuniorRole23Count > 1) return;
      picked.push({ role: slot.role, person: candidate.person });
      pickedNames.add(candidate.person.name);
      search(index + 1, picked, pickedNames, repeatCount + candidate.repeat, score + candidate.score, nextJuniorRole23Count, fillValue + roleFillValue(slot.role));
      pickedNames.delete(candidate.person.name);
      picked.pop();
    });
    search(index + 1, picked, pickedNames, repeatCount, score, juniorRole23Count, fillValue);
  }

  search(0, [], new Set(), 0, 0, 0, 0);
  return best ? best.picked.sort((a, b) => rolePriority(a.role) - rolePriority(b.role)) : [];
}

function comparePlans(a, b) {
  if (a.picked.length !== b.picked.length) return b.picked.length - a.picked.length;
  if (a.repeatCount !== b.repeatCount) return a.repeatCount - b.repeatCount;
  if ((a.fillValue || 0) !== (b.fillValue || 0)) return (b.fillValue || 0) - (a.fillValue || 0);
  return a.score - b.score;
}

function rolePriority(role) {
  return ["1", "2", "3", "4", "5+6", "7", "8"].indexOf(role);
}

function roleFillValue(role) {
  const values = { "1": 100, "5+6": 95, "2": 60, "3": 55, "4": 45, "8": 35, "7": 10 };
  return values[role] || 0;
}

function chooseBest(pool, role, state, setup, used) {
  return pool
    .filter((person) => person && !used.has(person.name))
    .map((person) => ({ person, score: scoreCandidate(person, role, state) }))
    .sort((a, b) => a.score - b.score || a.person.name.localeCompare(b.person.name))[0]?.person || null;
}

function scoreCandidate(person, role, state) {
  const name = person.name;
  const total = state.counts.get(name) || 0;
  const roleKey = `${name}|${role}`;
  const roleCount = state.roleCounts.get(roleKey) || 0;
  const last = state.lastByStaff.get(name);
  let score = total * 3 + roleCount * 8;
  if (last === role) score += 100;
  if (["IC", "2nd IC", "1", "5+6"].includes(role)) score += roleCount * 6;
  return score;
}

function setRole(rows, role, person, used, state, reason) {
  const row = rows.find((item) => item.role === role);
  if (!row || !person) return;
  row.name = person.name;
  row.reason = reason;
  used.add(person.name);
  state.counts.set(person.name, (state.counts.get(person.name) || 0) + 1);
  state.roleCounts.set(`${person.name}|${role}`, (state.roleCounts.get(`${person.name}|${role}`) || 0) + 1);
  state.lastByStaff.set(person.name, role);
}

function isSenior(person, setup = currentSetup) {
  return SENIOR_RANKS.has(normalizeRank(person.rank)) || setup.senior.has(keyName(person.name));
}

function readSetup() {
  return {
    role1: listToSet(els.role1List.value),
    role56: listToSet(els.role56List.value),
    senior: listToSet(els.seniorList.value),
    male: listToSet(els.maleList.value),
    rn78: listToSet(els.rn78List.value),
    juniorNo23: listToSet(els.juniorNo23List.value)
  };
}

function listToSet(text) {
  return new Set(String(text || "").split(/\r?\n|;/).map(keyName).filter(Boolean));
}

function keyName(name) {
  return tidyName(name).toUpperCase().replace(/[.,]/g, "").replace(/\s+/g, " ");
}

function validateAssignments() {
  const seenByDateShift = new Map();
  const lastRoleByName = new Map();
  assignments.forEach((assignment) => {
    const names = assignment.rows.map((row) => row.name).filter(Boolean);
    const duplicates = names.filter((name, index) => names.indexOf(name) !== index);
    if (duplicates.length) assignment.warnings.push(`${assignment.date} ${assignment.shift}: repeated name ${[...new Set(duplicates)].join(", ")}.`);
    if (assignment.shift === "A" && assignment.rows.some((row) => row.role === "7")) {
      assignment.warnings.push(`${assignment.date} A: role 7 is present by mistake.`);
    }
    assignment.rows.forEach((row) => {
      const person = roster.staff.find((item) => item.name === row.name);
      if (!person) return;
      const allowedSeniorRoles = assignment.shift === "P" ? ["IC", "2nd IC", "7"] : ["IC", "2nd IC", "4", "8"];
      if (isSenior(person) && !allowedSeniorRoles.includes(row.role)) {
        assignment.warnings.push(`${assignment.date} ${assignment.shift}: senior staff ${row.name} assigned to role ${row.role}.`);
      }
      if (!isSenior(person) && currentSetup.rn78.has(keyName(row.name)) && !["7", "8"].includes(row.role)) {
        assignment.warnings.push(`${assignment.date} ${assignment.shift}: ${row.name} can only be assigned role 7 or 8.`);
      }
      const previous = lastRoleByName.get(row.name);
      if (!isSenior(person) && previous === row.role && !["IC", "2nd IC"].includes(row.role)) {
        assignment.warnings.push(`${assignment.date} ${assignment.shift}: ${row.name} has same RN role ${row.role} on consecutive duty days.`);
      }
      if (row.name) lastRoleByName.set(row.name, row.role);
    });
    const juniorRole23Rows = assignment.rows.filter((row) => {
      const person = roster.staff.find((item) => item.name === row.name);
      return person && !isSenior(person) && ["2", "3"].includes(row.role) && currentSetup.juniorNo23.has(keyName(row.name));
    });
    if (juniorRole23Rows.length > 1) {
      assignment.warnings.push(`${assignment.date} ${assignment.shift}: roles 2 and 3 cannot both be junior RN (${juniorRole23Rows.map((row) => row.name).join(", ")}).`);
    }
    seenByDateShift.set(`${assignment.date}|${assignment.shift}`, assignment);
    allWarnings.push(...assignment.warnings);
  });
}

function renderAssignments() {
  const uniqueDays = new Set(assignments.map((item) => item.date));
  els.dayCount.textContent = uniqueDays.size;
  els.tableCount.textContent = assignments.length;
  els.warningCount.textContent = allWarnings.length;
  renderWarnings();
  if (!assignments.length) {
    els.assignments.className = "assignment-grid empty";
    els.assignments.innerHTML = "<p>No P or A duty staff found in the loaded roster.</p>";
    return;
  }
  els.assignments.className = "assignment-grid";
  els.assignments.innerHTML = assignments.map((assignment, assignmentIndex) => `
    <article class="duty-card" data-assignment-index="${assignmentIndex}">
      <header><h3>${escapeHtml(assignment.date)} - ${assignment.shift} Duty</h3></header>
      <table>
        <thead><tr><th>Role</th><th>Name</th></tr></thead>
        <tbody>
          ${assignment.rows.map((row, rowIndex) => `
            <tr>
              <td>${escapeHtml(row.role)}</td>
              <td>
                <div class="name-cell" contenteditable="true" data-row-index="${rowIndex}">${escapeHtml(row.name)}</div>
                <span class="reason">${escapeHtml(row.reason)}</span>
              </td>
            </tr>`).join("")}
        </tbody>
      </table>
    </article>`).join("");
  highlightDuplicates();
}

function renderWarnings() {
  if (!allWarnings.length) {
    els.warnings.classList.add("hidden");
    els.warnings.innerHTML = "";
    return;
  }
  els.warnings.classList.remove("hidden");
  els.warnings.innerHTML = `<strong>Review warnings</strong><ul>${allWarnings.map((warning) => `<li>${escapeHtml(warning)}</li>`).join("")}</ul>`;
}

function syncEditedAssignments(event) {
  const cell = event.target.closest(".name-cell");
  if (!cell) return;
  const card = event.target.closest(".duty-card");
  const assignmentIndex = Number(card.dataset.assignmentIndex);
  const rowIndex = Number(cell.dataset.rowIndex);
  assignments[assignmentIndex].rows[rowIndex].name = tidyName(cell.textContent);
  highlightDuplicates();
}

function highlightDuplicates() {
  document.querySelectorAll(".duty-card").forEach((card) => {
    const cells = [...card.querySelectorAll(".name-cell")];
    const names = cells.map((cell) => keyName(cell.textContent)).filter(Boolean);
    cells.forEach((cell) => {
      const name = keyName(cell.textContent);
      cell.classList.toggle("duplicate", name && names.filter((item) => item === name).length > 1);
    });
  });
}

function exportRows() {
  const rows = [["Date", "Shift", "Role", "Name"]];
  assignments.forEach((assignment) => {
    assignment.rows.forEach((row) => rows.push([assignment.date, assignment.shift, row.role, row.name]));
  });
  return rows;
}

function exportCsv() {
  const csv = exportRows().map((row) => row.map(csvCell).join(",")).join("\r\n");
  downloadBlob(new Blob([csv], { type: "text/csv;charset=utf-8" }), "ae-duty-assignments.csv");
}

function exportExcel() {
  if (!window.XLSX) {
    exportCsv();
    return;
  }
  const worksheet = XLSX.utils.aoa_to_sheet(exportRows());
  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Assignments");
  XLSX.writeFile(workbook, "ae-duty-assignments.xlsx");
}

function csvCell(value) {
  const text = String(value ?? "");
  return /[",\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}

function escapeHtml(value) {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}
