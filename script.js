(function () {
  "use strict";

  const STORAGE_KEYS = {
    expenses: "painelGastos_gastos",
    budget: "painelGastos_orcamento",
  };

  const ALERT_THRESHOLD = 0.4; // 40% do orçamento total

  const CATEGORIES = [
    { name: "Alimentação", color: "var(--cat-alimentacao)" },
    { name: "Transporte", color: "var(--cat-transporte)" },
    { name: "Lazer", color: "var(--cat-lazer)" },
    { name: "Outros", color: "var(--cat-outros)" },
  ];

  const el = {
    budgetForm: document.getElementById("budget-form"),
    budgetInput: document.getElementById("budget-input"),
    summarySpent: document.getElementById("summary-spent"),
    summaryBudget: document.getElementById("summary-budget"),
    summaryProgress: document.getElementById("summary-progress"),
    summaryPercentText: document.getElementById("summary-percent-text"),
    categoriesList: document.getElementById("categories-list"),
    expenseForm: document.getElementById("expense-form"),
    expenseDesc: document.getElementById("expense-desc"),
    expenseCategory: document.getElementById("expense-category"),
    expenseValue: document.getElementById("expense-value"),
    expensesList: document.getElementById("expenses-list"),
    emptyState: document.getElementById("empty-state"),
  };

  let state = {
    expenses: [],
    budget: 0,
  };

  function loadState() {
    try {
      const storedExpenses = localStorage.getItem(STORAGE_KEYS.expenses);
      const storedBudget = localStorage.getItem(STORAGE_KEYS.budget);
      state.expenses = storedExpenses ? JSON.parse(storedExpenses) : [];
      state.budget = storedBudget ? parseFloat(storedBudget) : 0;
    } catch (err) {
      state.expenses = [];
      state.budget = 0;
    }
  }

  function saveExpenses() {
    localStorage.setItem(STORAGE_KEYS.expenses, JSON.stringify(state.expenses));
  }

  function saveBudget() {
    localStorage.setItem(STORAGE_KEYS.budget, String(state.budget));
  }

  function formatCurrency(value) {
    return value.toLocaleString("pt-BR", { style: "currency", currency: "BRL" });
  }

  function getCurrentMonthExpenses() {
    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth();
    return state.expenses.filter((exp) => {
      const d = new Date(exp.data);
      return d.getFullYear() === year && d.getMonth() === month;
    });
  }

  function computeCategoryTotals(monthExpenses) {
    const totals = {};
    CATEGORIES.forEach((c) => (totals[c.name] = 0));
    monthExpenses.forEach((exp) => {
      if (totals[exp.categoria] === undefined) totals[exp.categoria] = 0;
      totals[exp.categoria] += exp.valor;
    });
    return totals;
  }

  function renderSummary(monthExpenses) {
    const totalSpent = monthExpenses.reduce((sum, e) => sum + e.valor, 0);
    el.summarySpent.textContent = formatCurrency(totalSpent);
    el.summaryBudget.textContent = formatCurrency(state.budget);

    let percent = 0;
    if (state.budget > 0) {
      percent = (totalSpent / state.budget) * 100;
    }
    const clampedPercent = Math.min(percent, 100);
    el.summaryProgress.style.width = clampedPercent + "%";

    el.summaryProgress.classList.remove("warning", "danger");
    if (percent >= 100) {
      el.summaryProgress.classList.add("danger");
    } else if (percent >= 80) {
      el.summaryProgress.classList.add("warning");
    }

    if (state.budget > 0) {
      el.summaryPercentText.textContent = `${percent.toFixed(1)}% do orçamento utilizado`;
    } else {
      el.summaryPercentText.textContent = "Defina um orçamento mensal para acompanhar o progresso.";
    }
  }

  function renderCategories(monthExpenses) {
    const totals = computeCategoryTotals(monthExpenses);
    el.categoriesList.innerHTML = "";

    CATEGORIES.forEach((cat) => {
      const catTotal = totals[cat.name] || 0;
      const percentOfBudget = state.budget > 0 ? (catTotal / state.budget) * 100 : 0;
      const isAlert = state.budget > 0 && percentOfBudget > ALERT_THRESHOLD * 100;

      const item = document.createElement("div");
      item.className = "category-item" + (isAlert ? " alert" : "");

      const barPercent = Math.min(percentOfBudget, 100);
      let barClass = "";
      if (percentOfBudget >= 100) barClass = "danger";
      else if (isAlert) barClass = "warning";

      item.innerHTML = `
        <div class="category-header">
          <span class="category-name">
            <span class="category-dot" style="background:${cat.color}"></span>
            ${cat.name}
          </span>
          <span class="category-values">${formatCurrency(catTotal)} (${percentOfBudget.toFixed(1)}%)</span>
        </div>
        <div class="progress-bar-outer">
          <div class="progress-bar-inner ${barClass}" style="width:${barPercent}%; ${barClass ? "" : `background:${cat.color}`}"></div>
        </div>
        ${isAlert ? `<p class="category-alert-text">⚠️ Ultrapassou 40% do orçamento mensal</p>` : ""}
      `;

      el.categoriesList.appendChild(item);
    });
  }

  function renderExpensesList(monthExpenses) {
    el.expensesList.innerHTML = "";

    if (monthExpenses.length === 0) {
      el.emptyState.style.display = "block";
      return;
    }
    el.emptyState.style.display = "none";

    const sorted = [...monthExpenses].sort((a, b) => new Date(b.data) - new Date(a.data));

    sorted.forEach((exp) => {
      const li = document.createElement("li");
      li.className = "expense-item";
      const dateStr = new Date(exp.data).toLocaleDateString("pt-BR");
      li.innerHTML = `
        <div class="expense-info">
          <span class="expense-desc">${escapeHtml(exp.descricao)}</span>
          <span class="expense-meta">${exp.categoria} · ${dateStr}</span>
        </div>
        <div class="expense-right">
          <span class="expense-value">${formatCurrency(exp.valor)}</span>
          <button type="button" class="delete-btn" data-id="${exp.id}">Excluir</button>
        </div>
      `;
      el.expensesList.appendChild(li);
    });
  }

  function escapeHtml(str) {
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  function renderAll() {
    const monthExpenses = getCurrentMonthExpenses();
    renderSummary(monthExpenses);
    renderCategories(monthExpenses);
    renderExpensesList(monthExpenses);
  }

  function addExpense(descricao, categoria, valor) {
    state.expenses.push({
      id: Date.now().toString(36) + Math.random().toString(36).slice(2),
      descricao,
      categoria,
      valor,
      data: new Date().toISOString(),
    });
    saveExpenses();
    renderAll();
  }

  function deleteExpense(id) {
    state.expenses = state.expenses.filter((e) => e.id !== id);
    saveExpenses();
    renderAll();
  }

  function setBudget(value) {
    state.budget = value;
    saveBudget();
    renderAll();
  }

  el.budgetForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const value = parseFloat(el.budgetInput.value);
    if (isNaN(value) || value < 0) return;
    setBudget(value);
    el.budgetInput.value = "";
  });

  el.expenseForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const descricao = el.expenseDesc.value.trim();
    const categoria = el.expenseCategory.value;
    const valor = parseFloat(el.expenseValue.value);
    if (!descricao || isNaN(valor) || valor <= 0) return;
    addExpense(descricao, categoria, valor);
    el.expenseForm.reset();
    el.expenseDesc.focus();
  });

  el.expensesList.addEventListener("click", (e) => {
    const btn = e.target.closest(".delete-btn");
    if (!btn) return;
    deleteExpense(btn.dataset.id);
  });

  function init() {
    loadState();
    el.budgetInput.value = state.budget > 0 ? state.budget : "";
    renderAll();
  }

  init();
})();
