// =========================================================
// dashboard.js
// Handles user profile display, current date, mobile sidebar,
// summary card calculations, and Chart.js expense analysis.
// =========================================================

(function () {
  'use strict';

  // Store chart instances so we can destroy & redraw cleanly when data changes
  let categoryChartInstance = null;
  let monthlyChartInstance = null;
  let alertTimeoutId = null;

  // Color palette matching our blue & purple theme
  const CATEGORY_COLORS = [
    '#4f46e5', // Indigo
    '#7c3aed', // Purple
    '#2563eb', // Blue
    '#0ea5e9', // Sky Blue
    '#10b981', // Emerald
    '#f59e0b', // Amber
    '#ef4444', // Red
    '#ec4899', // Pink
    '#64748b'  // Slate
  ];

  // -------------------------------------------------------
  // UI Helper Functions
  // -------------------------------------------------------

  function showDashboardAlert(message, type) {
    const alertBox = document.getElementById('dashboardAlert');
    if (!alertBox) return;

    alertBox.className = `alert alert-${type}`;
    alertBox.textContent = message;
    alertBox.classList.remove('d-none');

    if (alertTimeoutId) clearTimeout(alertTimeoutId);
    alertTimeoutId = setTimeout(() => {
      alertBox.classList.add('d-none');
    }, 4000);
  }

  function populateUserProfile(user) {
    const initials = window.ExpenseAuth.getInitials(user.name);
    document.getElementById('headerUserName').textContent = user.name;
    document.getElementById('sidebarUserName').textContent = user.name;
    document.getElementById('sidebarUserEmail').textContent = user.email;
    document.getElementById('headerUserAvatar').textContent = initials;
    document.getElementById('sidebarUserAvatar').textContent = initials;
  }

  function displayCurrentDate() {
    const today = new Date();
    const formatted = today.toLocaleDateString('en-US', {
      weekday: 'long',
      month: 'long',
      day: 'numeric',
      year: 'numeric'
    });
    document.getElementById('currentDateDisplay').textContent = formatted;
  }

  function setupSidebarNavigation() {
    const sidebar = document.getElementById('sidebar');
    const backdrop = document.getElementById('sidebarBackdrop');
    const openBtn = document.getElementById('openSidebarBtn');
    const closeBtn = document.getElementById('closeSidebarBtn');
    const navLinks = document.querySelectorAll('[data-nav-link]');

    function openSidebar() {
      sidebar.classList.add('show');
      backdrop.classList.add('show');
    }

    function closeSidebar() {
      sidebar.classList.remove('show');
      backdrop.classList.remove('show');
    }

    if (openBtn) openBtn.addEventListener('click', openSidebar);
    if (closeBtn) closeBtn.addEventListener('click', closeSidebar);
    if (backdrop) backdrop.addEventListener('click', closeSidebar);

    navLinks.forEach((link) => {
      link.addEventListener('click', () => {
        navLinks.forEach((item) => item.classList.remove('active'));
        link.classList.add('active');
        closeSidebar();
      });
    });
  }

  // -------------------------------------------------------
  // Summary Calculations
  // -------------------------------------------------------

  function calculateTotals(transactions) {
    let totalIncome = 0;
    let totalExpenses = 0;

    transactions.forEach((tx) => {
      const amount = Number(tx.amount) || 0;
      if (tx.type === 'Income') {
        totalIncome += amount;
      } else if (tx.type === 'Expense') {
        totalExpenses += amount;
      }
    });

    return {
      totalIncome,
      totalExpenses,
      balance: totalIncome - totalExpenses,
      count: transactions.length
    };
  }

  function updateSummaryCards(totals) {
    const { formatCurrency } = window.TransactionsModule;

    document.getElementById('summaryTotalIncome').textContent = formatCurrency(totals.totalIncome);
    document.getElementById('summaryTotalExpenses').textContent = formatCurrency(totals.totalExpenses);
    document.getElementById('summaryCount').textContent = String(totals.count);

    const balanceEl = document.getElementById('summaryBalance');
    balanceEl.textContent = formatCurrency(totals.balance);
    balanceEl.classList.remove('text-success', 'text-danger', 'text-dark');
    if (totals.balance > 0) {
      balanceEl.classList.add('text-success');
    } else if (totals.balance < 0) {
      balanceEl.classList.add('text-danger');
    } else {
      balanceEl.classList.add('text-dark');
    }

    // Mirror totals in the Expense Analysis strip
    document.getElementById('analysisIncome').textContent = formatCurrency(totals.totalIncome);
    document.getElementById('analysisExpenses').textContent = formatCurrency(totals.totalExpenses);
  }

  // -------------------------------------------------------
  // Expense Analysis: Category Breakdown + Doughnut Chart
  // -------------------------------------------------------

  function renderCategoryAnalysis(transactions) {
    const { formatCurrency, escapeHtml } = window.TransactionsModule;
    const categoryTotals = {};

    transactions
      .filter((tx) => tx.type === 'Expense')
      .forEach((tx) => {
        categoryTotals[tx.category] = (categoryTotals[tx.category] || 0) + Number(tx.amount);
      });

    // Sort categories from highest spending to lowest
    const sortedEntries = Object.entries(categoryTotals).sort((a, b) => b[1] - a[1]);
    const totalExpenses = sortedEntries.reduce((sum, entry) => sum + entry[1], 0);

    const topCategoryEl = document.getElementById('analysisTopCategory');
    topCategoryEl.textContent = sortedEntries.length > 0 ? sortedEntries[0][0] : 'None';

    const chartWrapper = document.getElementById('categoryChartWrapper');
    const emptyState = document.getElementById('categoryChartEmpty');
    const listContainer = document.getElementById('categoryBreakdownList');

    if (categoryChartInstance) {
      categoryChartInstance.destroy();
      categoryChartInstance = null;
    }

    if (sortedEntries.length === 0) {
      chartWrapper.classList.add('d-none');
      emptyState.classList.remove('d-none');
      listContainer.innerHTML = '';
      return;
    }

    chartWrapper.classList.remove('d-none');
    emptyState.classList.add('d-none');

    const labels = sortedEntries.map((entry) => entry[0]);
    const values = sortedEntries.map((entry) => Math.round(entry[1] * 100) / 100);
    const colors = labels.map((_, index) => CATEGORY_COLORS[index % CATEGORY_COLORS.length]);

    // Render Doughnut Chart if Chart.js is loaded
    if (typeof Chart !== 'undefined') {
      const ctx = document.getElementById('categoryChart').getContext('2d');
      categoryChartInstance = new Chart(ctx, {
        type: 'doughnut',
        data: {
          labels,
          datasets: [
            {
              data: values,
              backgroundColor: colors,
              borderWidth: 2,
              borderColor: '#ffffff'
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          cutout: '62%',
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                boxWidth: 12,
                padding: 12
              }
            },
            tooltip: {
              callbacks: {
                label(context) {
                  const value = context.parsed || 0;
                  const percent = totalExpenses > 0 ? ((value / totalExpenses) * 100).toFixed(1) : 0;
                  return `${context.label}: ${formatCurrency(value)} (${percent}%)`;
                }
              }
            }
          }
        }
      });
    }

    // Render accessible breakdown progress bars below the chart
    listContainer.innerHTML = sortedEntries
      .map(([category, amount]) => {
        const percent = totalExpenses > 0 ? Math.round((amount / totalExpenses) * 100) : 0;
        return `
          <div>
            <div class="d-flex justify-content-between small mb-1">
              <span class="fw-semibold">${escapeHtml(category)}</span>
              <span class="text-muted">${formatCurrency(amount)} (${percent}%)</span>
            </div>
            <div class="category-progress">
              <div class="category-progress-bar" data-bar-width="${percent}"></div>
            </div>
          </div>
        `;
      })
      .join('');

    // Apply progress widths via JavaScript (keeps HTML free of inline styles)
    listContainer.querySelectorAll('[data-bar-width]').forEach((bar) => {
      const width = bar.getAttribute('data-bar-width');
      bar.style.width = `${width}%`;
    });
  }

  // -------------------------------------------------------
  // Expense Analysis: Monthly Spending Summary Bar Chart
  // -------------------------------------------------------

  function formatMonthLabel(monthKey) {
    const [year, month] = monthKey.split('-');
    const dateObj = new Date(Number(year), Number(month) - 1, 1);
    return dateObj.toLocaleDateString('en-US', { month: 'short', year: 'numeric' });
  }

  function renderMonthlySummary(transactions) {
    const { formatCurrency } = window.TransactionsModule;
    const monthlyTotals = {};

    transactions.forEach((tx) => {
      if (!tx.date || tx.date.length < 7) return;
      const monthKey = tx.date.slice(0, 7); // "YYYY-MM"
      if (!monthlyTotals[monthKey]) {
        monthlyTotals[monthKey] = { income: 0, expense: 0 };
      }
      if (tx.type === 'Income') {
        monthlyTotals[monthKey].income += Number(tx.amount);
      } else {
        monthlyTotals[monthKey].expense += Number(tx.amount);
      }
    });

    const sortedMonths = Object.keys(monthlyTotals).sort();
    const chartWrapper = document.getElementById('monthlyChartWrapper');
    const emptyState = document.getElementById('monthlyChartEmpty');

    if (monthlyChartInstance) {
      monthlyChartInstance.destroy();
      monthlyChartInstance = null;
    }

    if (sortedMonths.length === 0) {
      chartWrapper.classList.add('d-none');
      emptyState.classList.remove('d-none');
      return;
    }

    chartWrapper.classList.remove('d-none');
    emptyState.classList.add('d-none');

    if (typeof Chart === 'undefined') return;

    const labels = sortedMonths.map(formatMonthLabel);
    const incomeData = sortedMonths.map((key) => Math.round(monthlyTotals[key].income * 100) / 100);
    const expenseData = sortedMonths.map((key) => Math.round(monthlyTotals[key].expense * 100) / 100);

    const ctx = document.getElementById('monthlyChart').getContext('2d');
    monthlyChartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [
          {
            label: 'Income',
            data: incomeData,
            backgroundColor: '#10b981',
            borderRadius: 6
          },
          {
            label: 'Expenses',
            data: expenseData,
            backgroundColor: '#7c3aed',
            borderRadius: 6
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              callback(value) {
                return '$' + value;
              }
            }
          }
        },
        plugins: {
          legend: {
            position: 'bottom'
          },
          tooltip: {
            callbacks: {
              label(context) {
                return `${context.dataset.label}: ${formatCurrency(context.parsed.y)}`;
              }
            }
          }
        }
      }
    });
  }

  /**
   * Called automatically whenever transactions load, get added, edited, or deleted.
   */
  function updateDashboardAnalytics(userTransactions) {
    const totals = calculateTotals(userTransactions);
    updateSummaryCards(totals);
    renderCategoryAnalysis(userTransactions);
    renderMonthlySummary(userTransactions);
  }

  // -------------------------------------------------------
  // Bootstrap the Dashboard
  // -------------------------------------------------------

  document.addEventListener('DOMContentLoaded', () => {
    const currentUser = window.ExpenseAuth.requireAuth();
    if (!currentUser) return;

    populateUserProfile(currentUser);
    displayCurrentDate();
    setupSidebarNavigation();

    window.TransactionsModule.init(currentUser, {
      onDataChanged: updateDashboardAnalytics,
      onNotify: showDashboardAlert
    });
  });
})();
