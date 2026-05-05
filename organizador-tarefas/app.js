(function () {
  "use strict";

  const STORAGE_KEY = "organizador-tarefas-v1";

  /** @typedef {{ id: string, title: string, date: string, time: string, notes: string, done: boolean }} Task */

  /** @returns {Task[]} */
  function loadTasks() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  /** @param {Task[]} tasks */
  function saveTasks(tasks) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  }

  function todayISO() {
    const d = new Date();
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
  }

  /** @param {string} iso YYYY-MM-DD */
  function formatDateLong(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    const date = new Date(y, m - 1, d);
    return date.toLocaleDateString("pt-BR", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
    });
  }

  /** @param {string} iso */
  function isToday(iso) {
    return iso === todayISO();
  }

  /** @param {Task[]} tasks */
  function sortTasks(tasks) {
    return [...tasks].sort((a, b) => {
      if (a.date !== b.date) return a.date.localeCompare(b.date);
      return a.time.localeCompare(b.time);
    });
  }

  /** @param {Task[]} tasks @param {string|null} filterDate */
  function groupByDate(tasks, filterDate) {
    const list = filterDate
      ? tasks.filter((t) => t.date === filterDate)
      : sortTasks(tasks);
    if (filterDate) return { [filterDate]: sortTasks(list) };

    /** @type {Record<string, Task[]>} */
    const groups = {};
    for (const t of list) {
      if (!groups[t.date]) groups[t.date] = [];
      groups[t.date].push(t);
    }
    const dates = Object.keys(groups).sort();
    /** @type {Record<string, Task[]>} */
    const ordered = {};
    for (const d of dates) {
      ordered[d] = groups[d].sort((a, b) => a.time.localeCompare(b.time));
    }
    return ordered;
  }

  const form = document.getElementById("taskForm");
  const taskList = document.getElementById("taskList");
  const emptyState = document.getElementById("emptyState");
  const filterDateInput = document.getElementById("filterDate");
  const clearFilterBtn = document.getElementById("clearFilter");
  const todayBadge = document.getElementById("todayBadge");

  if (
    !form ||
    !taskList ||
    !emptyState ||
    !filterDateInput ||
    !clearFilterBtn ||
    !todayBadge
  ) {
    return;
  }

  const dateInput = form.querySelector('input[name="date"]');
  if (dateInput instanceof HTMLInputElement) {
    dateInput.value = todayISO();
  }

  /** @type {string|null} */
  let currentFilter = null;

  function renderTodayBadge() {
    const iso = todayISO();
    todayBadge.innerHTML = `Hoje<br /><strong>${formatDateLong(iso)}</strong>`;
  }

  function render() {
    const tasks = loadTasks();
    const groups = groupByDate(tasks, currentFilter);
    const dates = Object.keys(groups);

    taskList.innerHTML = "";
    const totalShown = dates.reduce((n, d) => n + groups[d].length, 0);

    emptyState.hidden = totalShown > 0;

    for (const date of dates) {
      const label = document.createElement("li");
      label.className = "group-label";
      label.textContent = isToday(date)
        ? `Hoje — ${formatDateLong(date)}`
        : formatDateLong(date);
      taskList.appendChild(label);

      for (const task of groups[date]) {
        taskList.appendChild(createTaskCard(task));
      }
    }
  }

  /** @param {Task} task */
  function createTaskCard(task) {
    const li = document.createElement("li");
    li.className = "task-card" + (task.done ? " task-card--done" : "");
    li.dataset.id = task.id;

    const check = document.createElement("input");
    check.type = "checkbox";
    check.className = "task-card__check";
    check.checked = task.done;
    check.setAttribute("aria-label", task.done ? "Marcar como pendente" : "Marcar como feita");
    check.addEventListener("change", () => {
      toggleDone(task.id, check.checked);
    });

    const body = document.createElement("div");
    body.className = "task-card__body";

    const meta = document.createElement("div");
    meta.className = "task-card__meta";
    const timeSpan = document.createElement("span");
    timeSpan.className = "task-card__time";
    timeSpan.textContent = task.time;
    const dateSpan = document.createElement("span");
    dateSpan.className = "task-card__date";
    dateSpan.textContent = formatDateLong(task.date);
    meta.appendChild(timeSpan);
    meta.appendChild(dateSpan);

    const title = document.createElement("h3");
    title.className = "task-card__title";
    title.textContent = task.title;

    body.appendChild(meta);
    body.appendChild(title);

    if (task.notes && task.notes.trim()) {
      const notes = document.createElement("p");
      notes.className = "task-card__notes";
      notes.textContent = task.notes.trim();
      body.appendChild(notes);
    }

    const actions = document.createElement("div");
    actions.className = "task-card__actions";
    const del = document.createElement("button");
    del.type = "button";
    del.className = "btn btn--small btn--ghost btn--danger";
    del.textContent = "Excluir";
    del.addEventListener("click", () => removeTask(task.id));
    actions.appendChild(del);

    li.appendChild(check);
    li.appendChild(body);
    li.appendChild(actions);

    return li;
  }

  /** @param {string} id @param {boolean} done */
  function toggleDone(id, done) {
    const tasks = loadTasks();
    const t = tasks.find((x) => x.id === id);
    if (t) {
      t.done = done;
      saveTasks(tasks);
      render();
    }
  }

  /** @param {string} id */
  function removeTask(id) {
    const tasks = loadTasks().filter((x) => x.id !== id);
    saveTasks(tasks);
    render();
  }

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const title = String(fd.get("title") || "").trim();
    const date = String(fd.get("date") || "");
    const time = String(fd.get("time") || "");
    const notes = String(fd.get("notes") || "").trim();

    if (!title || !date || !time) return;

    /** @type {Task} */
    const task = {
      id: crypto.randomUUID(),
      title,
      date,
      time,
      notes,
      done: false,
    };

    const tasks = loadTasks();
    tasks.push(task);
    saveTasks(tasks);

    form.reset();
    if (dateInput instanceof HTMLInputElement) {
      dateInput.value = todayISO();
    }

    render();
    const titleInput = form.querySelector('input[name="title"]');
    if (titleInput instanceof HTMLInputElement) titleInput.focus();
  });

  filterDateInput.addEventListener("change", () => {
    const v = filterDateInput.value;
    currentFilter = v || null;
    render();
  });

  clearFilterBtn.addEventListener("click", () => {
    filterDateInput.value = "";
    currentFilter = null;
    render();
  });

  renderTodayBadge();
  render();
})();
