"use strict";

const ui = {
  task: document.querySelector("#task"),
  status: document.querySelector("#bank-status"),
  retry: document.querySelector("#retry"),
  navigation: document.querySelector("#navigation"),
  previous: document.querySelector("#previous"),
  next: document.querySelector("#next"),
  progress: document.querySelector("#progress"),
  mixed: document.querySelector("#mixed-practice"),
  switchMode: document.querySelector("#switch-mode"),
};

const searchUi = {
  panel: document.querySelector("#task-search"),
  title: document.querySelector("#search-title"),
  filters: document.querySelector("#search-filters"),
  number: document.querySelector("#search-number"),
  filterTopics: document.querySelector("#topic-filter"),
  topics: document.querySelector("#search-topics"),
  clear: document.querySelector("#clear-search"),
  status: document.querySelector("#search-status"),
  retry: document.querySelector("#search-retry"),
  draw: document.querySelector("#draw-result"),
  results: document.querySelector("#search-results"),
  selectedPanel: document.querySelector("#selected-practice"),
  back: document.querySelector("#back-to-search"),
  selectedStatus: document.querySelector("#selected-status"),
  selectedTask: document.querySelector("#selected-task"),
};

let bank = [];
let queue = [];
let history = [];
let current = -1;
let busy = false;
let mode = "mixed";
let searchCatalog = null;
let loadingSearch = false;
let matches = [];
let returnFocus = null;
let selectedRequest = 0;
const selectedViews = new Map();

const MESSAGES = {
  correct: "Helyes.",
  wrong: "Hibás. Próbáld újra!",
  empty: "Üres.",
  invalid: "Írj be egy számot!",
  incomplete: "Tölts ki minden mezőt a felvett sorokban!",
};
const INVALID_STATES = ["wrong", "invalid", "incomplete"];

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function unitOf(question) {
  return question.mertekegyseg ?? "°";
}

function numberFromInput(raw, unit) {
  const trimmed = raw.trim();
  if (!trimmed) return null;

  const value = trimmed.endsWith(unit)
    ? trimmed.slice(0, -unit.length).trimEnd()
    : trimmed;
  const normalized = value.replace("−", "-").replace(",", ".");
  if (!/^[+-]?(?:\d+(?:\.\d+)?|\.\d+)$/.test(normalized)) return NaN;

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : NaN;
}

function readNumber(input, question) {
  const value = numberFromInput(input.value, unitOf(question));
  if (value === null) return "empty";
  if (Number.isNaN(value)) return "invalid";
  return value === question.valasz ? "correct" : "wrong";
}

function caseKeys(values) {
  return values.map(row => JSON.stringify([...row].sort((a, b) => a - b))).sort();
}

function readCases(rows, question) {
  const answers = rows.map(row => row.map(input => numberFromInput(input.value, unitOf(question))));
  const values = answers.flat();
  if (values.every(value => value === null)) return "empty";
  if (values.some(Number.isNaN)) return "invalid";
  if (values.includes(null)) return "incomplete";

  const actual = caseKeys(answers);
  const expected = caseKeys(question.valasz);
  return actual.length === expected.length && actual.every((key, i) => key === expected[i])
    ? "correct"
    : "wrong";
}

function numberField(question, label, feedbackId) {
  const wrapper = element("div", "number-field");
  const input = element("input");
  input.type = "text";
  input.inputMode = "decimal";
  input.autocomplete = "off";
  if (label) input.setAttribute("aria-labelledby", label);
  input.setAttribute("aria-describedby", feedbackId);
  const suffix = element("span", "unit", unitOf(question));
  suffix.setAttribute("aria-hidden", "true");
  wrapper.append(input, suffix);
  return { wrapper, input };
}

function caseEditor(question, feedbackId, reset) {
  const container = element("div");
  container.append(element(
    "p", "list-hint", "Egy sorba egy eset kerüljön. A szögek és a sorok sorrendje szabad."
  ));
  const rowList = element("div");
  const addButton = element("button", "text-button", "+ Új eset");
  const rows = [];
  addButton.type = "button";
  const rowSize = question.valasz[0].length;

  function relabelRows() {
    rows.forEach((row, index) => {
      row.inputs.forEach((input, column) => {
        input.setAttribute("aria-label", `${index + 1}. eset, ${column + 1}. érték`);
      });
      if (row.removeButton) {
        row.removeButton.setAttribute("aria-label", `${index + 1}. eset törlése`);
      }
    });
  }

  function addRow(moveFocus) {
    const line = element("div", "case-row");
    const row = { inputs: [], removeButton: null };
    for (let column = 0; column < rowSize; column += 1) {
      const { wrapper, input } = numberField(question, null, feedbackId);
      row.inputs.push(input);
      line.append(wrapper);
    }

    if (rows.length > 0) {
      row.removeButton = element("button", "text-button", "Törlés");
      row.removeButton.type = "button";
      row.removeButton.addEventListener("click", () => {
        const index = rows.indexOf(row);
        rows.splice(index, 1);
        line.remove();
        reset();
        relabelRows();
        addButton.focus();
      });
      line.append(row.removeButton);
    }

    rows.push(row);
    rowList.append(line);
    relabelRows();
    if (moveFocus) {
      reset();
      row.inputs[0].focus();
    }
  }

  container.append(rowList, addButton);
  addButton.addEventListener("click", () => addRow(true));
  addRow(false);
  return {
    container,
    read: () => readCases(rows.map(row => row.inputs), question),
  };
}

function solutionFor(question, directory) {
  const details = element("details", "solution");
  details.append(
    element("summary", null, "Mintamegoldás"),
    element("p", null, question.mintamegoldas),
  );
  if (question.megoldoabra) {
    const image = element("img");
    image.src = `${directory}/${question.megoldoabra}`;
    image.alt = "A mintamegoldás ábrája";
    image.loading = "lazy";
    details.append(image);
  }
  return details;
}

function questionTitle(question, index, id) {
  const heading = element("legend", "question-heading");
  heading.id = id;
  const label = question.jel ?? String.fromCharCode(97 + index);
  heading.append(element("span", "question-letter", `${label})`), element("span", null, question.szoveg));
  return heading;
}

function renderQuestion(question, index, directory, scope) {
  const group = element("fieldset", "question");
  const titleId = `${scope}-question-${index + 1}`;
  const feedbackId = `${scope}-feedback-${index + 1}`;
  const feedback = element("p", "feedback");
  feedback.id = feedbackId;
  feedback.setAttribute("aria-live", "polite");

  group.append(questionTitle(question, index, titleId));

  function resetFeedback() {
    if (!feedback.textContent) return;
    feedback.textContent = "";
    delete feedback.dataset.state;
    for (const input of group.querySelectorAll("[aria-invalid]")) {
      input.removeAttribute("aria-invalid");
    }
  }

  let read;
  switch (question.tipus ?? "szam") {
    case "szam": {
      const { wrapper, input } = numberField(question, titleId, feedbackId);
      group.append(wrapper);
      read = () => readNumber(input, question);
      break;
    }
    case "szamlistak": {
      const cases = caseEditor(question, feedbackId, resetFeedback);
      group.append(cases.container);
      read = cases.read;
      break;
    }
    case "valasztas": {
      const select = element("select", "choice");
      select.setAttribute("aria-labelledby", titleId);
      select.setAttribute("aria-describedby", feedbackId);
      const placeholder = element("option", null, "Válassz!");
      placeholder.value = "";
      select.append(placeholder);
      for (const choice of question.lehetosegek) {
        const option = element("option", null, choice);
        option.value = choice;
        select.append(option);
      }
      group.append(select);
      read = () => {
        if (!select.value) return "empty";
        return select.value === question.valasz ? "correct" : "wrong";
      };
      break;
    }
    case "onellenorzes":
      break;
  }

  if (read) {
    group.append(feedback);
    group.addEventListener("input", resetFeedback);
    group.addEventListener("change", resetFeedback);
  }

  if (question.mintamegoldas) group.append(solutionFor(question, directory));

  return {
    group,
    check: read && (() => {
      const state = read();
      feedback.dataset.state = state === "invalid" || state === "incomplete" ? "wrong" : state;
      feedback.textContent = MESSAGES[state];
      for (const input of group.querySelectorAll("input, select")) {
        if (INVALID_STATES.includes(state)) input.setAttribute("aria-invalid", "true");
        else input.removeAttribute("aria-invalid");
      }
    }),
  };
}

function renderTask(task, directory, id, scope) {
  const card = element("article", "task-card");
  const title = element("h2", "task-heading", task.cim);
  title.tabIndex = -1;
  const workArea = element("div", "work-area");
  const form = element("form", "answers");
  const checks = [];

  card.append(
    element("p", "task-number", `${taskNumber(id)}. feladat`),
    title,
    element("p", "prompt", task.szoveg),
    workArea,
  );
  if (task.abra) {
    workArea.classList.add("has-diagram");
    const figure = element("figure", "diagram");
    const image = element("img");
    image.src = `${directory}/${task.abra}`;
    image.alt = task.abra_leiras;
    image.addEventListener("error", () => {
      figure.append(element("p", "bank-status", "Az ábra betöltése nem sikerült."));
    }, { once: true });
    figure.append(image, element("figcaption", null, "Az ábra tájékoztató jellegű."));
    workArea.append(figure);
  }

  for (const [index, question] of task.kerdesek.entries()) {
    const { group, check } = renderQuestion(question, index, directory, scope);
    form.append(group);
    if (check) checks.push(check);
  }

  if (checks.length) {
    const actions = element("div", "actions");
    const submit = element("button", "primary", "Ellenőrzés");
    submit.type = "submit";
    actions.append(submit);
    form.append(actions);
    form.addEventListener("submit", event => {
      event.preventDefault();
      checks.forEach(check => check());
    });
  }

  workArea.append(form);
  return { card, title };
}

function shuffledBank(last) {
  const result = [...bank];
  for (let i = result.length - 1; i > 0; i -= 1) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  if (result.length > 1 && result[0] === last) {
    const j = 1 + Math.floor(Math.random() * (result.length - 1));
    [result[0], result[j]] = [result[j], result[0]];
  }
  return result;
}

function showStatus(message = "") {
  ui.status.textContent = message;
  ui.status.hidden = !message;
}

function updateNavigation() {
  ui.navigation.hidden = current < 0;
  ui.progress.hidden = mode !== "mixed" || current < 0;
  ui.previous.disabled = busy || current < 1;
  ui.next.disabled = busy;
  ui.next.textContent = current < history.length - 1 ? "Következő feladat →" : "Új feladat →";
  if (current >= 0) ui.progress.textContent = `Feladat ${current + 1} / ${bank.length}`;
}

function showTask(focus) {
  const entry = history[current];
  ui.task.replaceChildren(entry.card);
  showStatus();
  updateNavigation();
  if (focus && mode === "mixed") entry.title.focus();
}

async function loadJson(url) {
  const response = await fetch(url, { cache: "no-store" });
  if (!response.ok) throw new Error(`${response.status} ${url}`);
  return response.json();
}

async function nextTask(focus = true) {
  if (busy || bank.length === 0) return;

  if (current < history.length - 1) {
    current += 1;
    showTask(focus);
    return;
  }

  busy = true;
  showStatus("Feladat betöltése…");
  updateNavigation();
  const newRound = queue.length === 0;
  const available = newRound ? shuffledBank(history[current]?.id) : queue;
  const id = available[0];
  try {
    const view = await loadTaskView(id, "mixed");
    if (newRound) history = [];
    history.push({ id, ...view });
    queue = available.slice(1);
    current = history.length - 1;
    ui.retry.hidden = true;
    showTask(focus);
  } catch (error) {
    console.error(error);
    showStatus("A feladat betöltése nem sikerült. Próbáld újra!");
    ui.retry.hidden = current >= 0;
  } finally {
    busy = false;
    updateNavigation();
  }
}

async function loadBank() {
  if (location.protocol === "file:") {
    showStatus("Helyi megnyitáshoz indítsd el a HTTP-kiszolgálót a README szerint.");
    return;
  }

  ui.retry.hidden = true;
  showStatus("Feladatok betöltése…");
  try {
    bank = await loadJson("./data/index.json");
    if (!Array.isArray(bank) || bank.some(id => typeof id !== "string" || !/^f[0-9]{3,}$/.test(id))) {
      throw new Error("Érvénytelen feladatlista.");
    }
    ui.switchMode.hidden = false;
    if (bank.length === 0) {
      showStatus("Még nincs feladat az adatbankban.");
      return;
    }
    await nextTask(false);
  } catch (error) {
    console.error(error);
    showStatus("A feladatlista betöltése nem sikerült. Próbáld újra!");
    ui.retry.hidden = false;
  }
}

async function loadTaskView(id, scope) {
  const directory = `./data/${id}`;
  const task = await loadJson(`${directory}/feladat.json`);
  return renderTask(task, directory, id, scope);
}

function setMode(next) {
  mode = next;
  ui.mixed.hidden = mode !== "mixed";
  searchUi.panel.hidden = mode !== "search";
  searchUi.selectedPanel.hidden = mode !== "selected";
  ui.switchMode.textContent = mode === "mixed" ? "Feladatkereső" : "Vissza a vegyes gyakorláshoz";
  updateNavigation();
}

function openSearch(restoreFocus = false) {
  setMode("search");
  const target = restoreFocus && returnFocus?.isConnected ? returnFocus : searchUi.title;
  target.focus();
  if (!searchCatalog) loadSearch();
}

async function loadSearch() {
  if (loadingSearch) return;
  loadingSearch = true;
  searchUi.status.textContent = "A feladattérkép betöltése…";
  searchUi.retry.hidden = true;

  try {
    const catalog = await loadJson("./data/kereso.json");
    if (!Array.isArray(catalog.feladatok) || !catalog.cimkek) {
      throw new Error("Érvénytelen keresőindex.");
    }
    const topics = Object.entries(catalog.cimkek).map(([id, title]) => {
      const label = element("label", "topic-option");
      const checkbox = element("input");
      checkbox.type = "checkbox";
      checkbox.value = id;
      label.append(checkbox, element("span", null, title));
      return label;
    });
    searchUi.topics.replaceChildren(...topics);
    searchUi.filters.hidden = false;
    searchCatalog = catalog;
    refreshSearch();
  } catch (error) {
    console.error(error);
    searchCatalog = null;
    matches = [];
    searchUi.filters.hidden = true;
    searchUi.draw.hidden = true;
    searchUi.results.replaceChildren();
    searchUi.status.textContent = "A feladatkereső betöltése nem sikerült.";
    searchUi.retry.hidden = false;
  } finally {
    loadingSearch = false;
  }
}

function stripZeroes(digits) {
  return digits.replace(/^0+(?=[0-9])/, "");
}

function taskNumber(id) {
  return stripZeroes(id.slice(1));
}

function renderResult(record) {
  const row = element("li");
  const button = element("button", "result-button");
  button.type = "button";
  button.append(
    element("span", "result-number", `${taskNumber(record.id)}.`),
    element("span", "result-title", record.cim),
  );
  if (record.cimkek.length) {
    const labels = record.cimkek.map(tag => searchCatalog.cimkek[tag]);
    button.append(element("span", "result-topics", labels.join(" · ")));
  }
  button.addEventListener("click", () => openSelectedTask(record.id, button));
  row.append(button);
  return row;
}

function refreshSearch() {
  const term = searchUi.number.value.trim();
  const digits = term.match(/^(?:f|#)?([0-9]+)\.?$/i)?.[1];
  const topics = [...searchUi.topics.querySelectorAll("input:checked")].map(input => input.value);
  searchUi.filterTopics.disabled = Boolean(term);
  searchUi.clear.hidden = !term && topics.length === 0;

  if (term) {
    matches = digits
      ? searchCatalog.feladatok.filter(record => taskNumber(record.id) === stripZeroes(digits))
      : [];
  } else {
    matches = searchCatalog.feladatok.filter(record => topics.every(tag => record.cimkek.includes(tag)));
  }

  let status = `${matches.length} találat`;
  if (term && !digits) status = "Írj be egy feladatsorszámot, például 25.";
  else if (term && !matches.length) status = "Nincs ilyen sorszámú feladat.";
  else if (!matches.length && topics.length) status = "Ezekkel a témákkal nincs találat.";
  else if (!matches.length) status = "Még nincs feladat az adatbankban.";

  searchUi.status.textContent = status;
  searchUi.draw.hidden = matches.length < 2;
  searchUi.results.replaceChildren(...matches.map(renderResult));
}

async function openSelectedTask(id, origin) {
  const request = ++selectedRequest;
  returnFocus = origin;
  setMode("selected");
  searchUi.back.focus({ preventScroll: true });
  searchUi.selectedTask.replaceChildren();
  searchUi.selectedStatus.textContent = "Feladat betöltése…";
  searchUi.selectedStatus.hidden = false;

  try {
    let view = selectedViews.get(id);
    if (!view) {
      view = await loadTaskView(id, "selected");
      if (request !== selectedRequest) return;
      selectedViews.set(id, view);
    }
    searchUi.selectedTask.replaceChildren(view.card);
    searchUi.selectedStatus.hidden = true;
    if (mode === "selected") view.title.focus();
  } catch (error) {
    if (request !== selectedRequest) return;
    console.error(error);
    searchUi.selectedStatus.textContent = "A feladat betöltése nem sikerült. A találatoknál újrapróbálhatod.";
  }
}

ui.switchMode.addEventListener("click", () => {
  if (mode === "mixed") {
    openSearch();
  } else {
    setMode("mixed");
    (history[current]?.title ?? ui.switchMode).focus();
  }
});
searchUi.number.addEventListener("input", refreshSearch);
searchUi.topics.addEventListener("change", refreshSearch);
searchUi.filters.addEventListener("submit", event => {
  event.preventDefault();
  if (matches.length === 1) openSelectedTask(matches[0].id, searchUi.number);
});
searchUi.clear.addEventListener("click", () => {
  searchUi.filters.reset();
  refreshSearch();
  searchUi.title.focus({ preventScroll: true });
});
searchUi.retry.addEventListener("click", loadSearch);
searchUi.draw.addEventListener("click", () => {
  const pick = matches[Math.floor(Math.random() * matches.length)];
  openSelectedTask(pick.id, searchUi.draw);
});
searchUi.back.addEventListener("click", () => openSearch(true));

ui.previous.addEventListener("click", () => {
  if (busy || current < 1) return;
  current -= 1;
  showTask(true);
});
ui.next.addEventListener("click", () => nextTask());
ui.retry.addEventListener("click", loadBank);
loadBank();
