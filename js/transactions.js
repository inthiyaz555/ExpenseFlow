// =========================================================
// transactions.js
// Manages adding, editing, deleting, rendering, searching,
// filtering, and sorting transactions stored in LocalStorage.
// =========================================================

(function () {
  'use strict';

  const TRANSACTIONS_STORAGE_KEY = 'expense_tracker_transactions';

  // Module state (kept private inside this IIFE)
  let currentUser = null;
  let onDataChangedCallback = null;
  let onNotifyCallback = null;
  let pendingDeleteId = null;
  let deleteModalInstance = null;

  // -------------------------------------------------------
  // Utility & Formatting Helpers
  // -------------------------------------------------------

  /**
   * Format a number as US dollars, e.g. 1250.5 -> "$1,250.50".
   */
  function formatCurrency(amount) {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: 'USD'
    }).format(Number(amount) || 0);
  }

  /**
   * Format a YYYY-MM-DD date string into a readable date like "Dec 27, 2026".
   */
  function formatDate(dateString) {
    if (!dateString) return '-';
    const parts = dateString.split('-');
    if (parts.length !== 3) return dateString;
    const dateObj = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    return dateObj.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric'
    });
  }

  /**
   * Return today's date in YYYY-MM-DD format for the date input default.
   */
  function getTodayInputDate() {
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, '0');
    const day = String(now.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  /**
   * Escape user-entered text before inserting it into HTML.
   * Prevents broken layouts and cross-site scripting (XSS).
   */
  function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text == null ? '' : String(text);
    return div.innerHTML;
  }

  // -------------------------------------------------------
  // LocalStorage CRUD Helpers
  // -------------------------------------------------------

  function loadAllTransactions() {
    try {
      const saved = localStorage.getItem(TRANSACTIONS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch (error) {
      console.error('Could not load transactions from LocalStorage:', error);
      return [];
    }
  }

  function saveAllTransactions(transactions) {
    localStorage.setItem(TRANSACTIONS_STORAGE_KEY, JSON.stringify(transactions));
  }

  /**
   * Return only transactions that belong to the logged-in user.
   */
  function getUserTransactions() {
    if (!currentUser) return [];
    return loadAllTransactions().filter((tx) => tx.userId === currentUser.id);
  }

  /**
   * Generate a readable, unique ID like TXN-0001, TXN-0002, etc.
   */
  function generateTransactionId() {
    const all = loadAllTransactions();
    let maxNumber = 0;

    all.forEach((tx) => {
      const match = /^TXN-(\d+)$/.exec(tx.id || '');
      if (match) {
        const num = Number(match[1]);
        if (num > maxNumber) maxNumber = num;
      }
    });

    return 'TXN-' + String(maxNumber + 1).padStart(4, '0');
  }

  // -------------------------------------------------------
  // Form Validation & Edit Mode Helpers
  // -------------------------------------------------------

  function setTxFieldError(inputId, errorId, message) {
    const input = document.getElementById(inputId);
    const errorEl = document.getElementById(errorId);
    if (input) input.classList.toggle('is-invalid', Boolean(message));
    if (errorEl) errorEl.textContent = message || '';
  }

  function clearAllTxErrors() {
    setTxFieldError('txTitle', 'txTitleError', '');
    setTxFieldError('txAmount', 'txAmountError', '');
    setTxFieldError('txType', 'txTypeError', '');
    setTxFieldError('txCategory', 'txCategoryError', '');
    setTxFieldError('txDate', 'txDateError', '');
  }

  function resetTransactionForm() {
    const form = document.getElementById('transactionForm');
    if (!form) return;

    form.reset();
    clearAllTxErrors();
    document.getElementById('editingTransactionId').value = '';
    document.getElementById('txDate').value = getTodayInputDate();

    // Restore heading and button to "Add" mode
    document.getElementById('transactionFormTitle').innerHTML =
      '<i class="bi bi-plus-circle text-brand me-2"></i>Add Transaction';
    document.getElementById('txSubmitBtn').innerHTML =
      '<i class="bi bi-check2-circle me-1"></i>Add Transaction';
    document.getElementById('cancelEditBtn').classList.add('d-none');
  }

  function startEditTransaction(txId) {
    const tx = getUserTransactions().find((item) => item.id === txId);
    if (!tx) return;

    clearAllTxErrors();
    document.getElementById('editingTransactionId').value = tx.id;
    document.getElementById('txTitle').value = tx.title;
    document.getElementById('txAmount').value = tx.amount;
    document.getElementById('txType').value = tx.type;
    document.getElementById('txCategory').value = tx.category;
    document.getElementById('txDate').value = tx.date;
    document.getElementById('txDescription').value = tx.description || '';

    document.getElementById('transactionFormTitle').innerHTML =
      `<i class="bi bi-pencil-square text-brand me-2"></i>Edit Transaction (${escapeHtml(tx.id)})`;
    document.getElementById('txSubmitBtn').innerHTML =
      '<i class="bi bi-save me-1"></i>Update Transaction';
    document.getElementById('cancelEditBtn').classList.remove('d-none');

    // Smoothly scroll up to the form so the user can edit immediately
    const section = document.getElementById('transaction-form-section');
    if (section) section.scrollIntoView({ behavior: 'smooth', block: 'start' });
    document.getElementById('txTitle').focus();
  }

  function notify(message, type) {
    if (typeof onNotifyCallback === 'function') {
      onNotifyCallback(message, type);
    }
  }

  function triggerDataRefresh() {
    const userTransactions = getUserTransactions();
    renderTransactionsTable(userTransactions);

    if (typeof onDataChangedCallback === 'function') {
      onDataChangedCallback(userTransactions);
    }
  }

  // -------------------------------------------------------
  // Add / Update Transaction Submit Handler
  // -------------------------------------------------------

  function handleTransactionSubmit(event) {
    event.preventDefault();

    const editingId = document.getElementById('editingTransactionId').value;
    const title = document.getElementById('txTitle').value.trim();
    const amountRaw = document.getElementById('txAmount').value;
    const amount = Number(amountRaw);
    const type = document.getElementById('txType').value;
    const category = document.getElementById('txCategory').value;
    const date = document.getElementById('txDate').value;
    const description = document.getElementById('txDescription').value.trim();

    let hasError = false;

    if (!title) {
      setTxFieldError('txTitle', 'txTitleError', 'Title is required.');
      hasError = true;
    } else {
      setTxFieldError('txTitle', 'txTitleError', '');
    }

    if (!amountRaw || Number.isNaN(amount) || amount <= 0) {
      setTxFieldError('txAmount', 'txAmountError', 'Enter an amount greater than 0.');
      hasError = true;
    } else {
      setTxFieldError('txAmount', 'txAmountError', '');
    }

    if (!type) {
      setTxFieldError('txType', 'txTypeError', 'Select Income or Expense.');
      hasError = true;
    } else {
      setTxFieldError('txType', 'txTypeError', '');
    }

    if (!category) {
      setTxFieldError('txCategory', 'txCategoryError', 'Select a category.');
      hasError = true;
    } else {
      setTxFieldError('txCategory', 'txCategoryError', '');
    }

    if (!date) {
      setTxFieldError('txDate', 'txDateError', 'Select a valid date.');
      hasError = true;
    } else {
      setTxFieldError('txDate', 'txDateError', '');
    }

    if (hasError) {
      notify('Please fill in all required transaction fields.', 'danger');
      return;
    }

    const allTransactions = loadAllTransactions();
    const roundedAmount = Math.round(amount * 100) / 100;

    if (editingId) {
      // Update existing transaction object inside the array
      const index = allTransactions.findIndex(
        (tx) => tx.id === editingId && tx.userId === currentUser.id
      );
      if (index !== -1) {
        allTransactions[index] = {
          ...allTransactions[index],
          title,
          amount: roundedAmount,
          type,
          category,
          date,
          description,
          updatedAt: new Date().toISOString()
        };
        saveAllTransactions(allTransactions);
        notify(`Transaction ${editingId} updated successfully.`, 'success');
      }
    } else {
      // Create a brand new transaction object and push it to the array
      const newTransaction = {
        id: generateTransactionId(),
        userId: currentUser.id,
        title,
        amount: roundedAmount,
        type,
        category,
        date,
        description,
        createdAt: new Date().toISOString()
      };
      allTransactions.push(newTransaction);
      saveAllTransactions(allTransactions);
      notify(`Transaction "${title}" added successfully.`, 'success');
    }

    resetTransactionForm();
    triggerDataRefresh();
  }

  // -------------------------------------------------------
  // Delete Confirmation Modal Logic
  // -------------------------------------------------------

  function openDeleteModal(txId) {
    const tx = getUserTransactions().find((item) => item.id === txId);
    if (!tx) return;

    pendingDeleteId = tx.id;
    document.getElementById('deleteTransactionName').textContent = `"${tx.title}" (${tx.id})`;

    if (deleteModalInstance) {
      deleteModalInstance.show();
    } else if (window.confirm(`Delete "${tx.title}" (${tx.id})?`)) {
      confirmDeleteTransaction();
    }
  }

  function confirmDeleteTransaction() {
    if (!pendingDeleteId) return;

    const remaining = loadAllTransactions().filter(
      (tx) => !(tx.id === pendingDeleteId && tx.userId === currentUser.id)
    );
    saveAllTransactions(remaining);

    // If the user deleted the transaction they were currently editing, reset the form
    if (document.getElementById('editingTransactionId').value === pendingDeleteId) {
      resetTransactionForm();
    }

    const deletedId = pendingDeleteId;
    pendingDeleteId = null;

    if (deleteModalInstance) {
      deleteModalInstance.hide();
    }

    notify(`Transaction ${deletedId} deleted.`, 'info');
    triggerDataRefresh();
  }

  // -------------------------------------------------------
  // Search, Filter & Sort Logic
  // -------------------------------------------------------

  function getFilteredAndSortedTransactions(userTransactions) {
    const searchQuery = document.getElementById('searchInput').value.trim().toLowerCase();
    const typeFilter = document.getElementById('filterType').value;
    const categoryFilter = document.getElementById('filterCategory').value;
    const dateFilter = document.getElementById('filterDate').value;
    const sortOrder = document.getElementById('sortOrder').value;

    const filtered = userTransactions.filter((tx) => {
      const matchesSearch = !searchQuery || tx.title.toLowerCase().includes(searchQuery);
      const matchesType = typeFilter === 'All' || tx.type === typeFilter;
      const matchesCategory = categoryFilter === 'All' || tx.category === categoryFilter;
      const matchesDate = !dateFilter || tx.date === dateFilter;
      return matchesSearch && matchesType && matchesCategory && matchesDate;
    });

    // Sort by date first, then by createdAt timestamp for ties on the same day
    filtered.sort((a, b) => {
      const dateCompare = a.date.localeCompare(b.date);
      if (dateCompare !== 0) {
        return sortOrder === 'newest' ? -dateCompare : dateCompare;
      }
      const timeA = a.createdAt || '';
      const timeB = b.createdAt || '';
      return sortOrder === 'newest'
        ? timeB.localeCompare(timeA)
        : timeA.localeCompare(timeB);
    });

    return filtered;
  }

  function resetFilters() {
    document.getElementById('searchInput').value = '';
    document.getElementById('filterType').value = 'All';
    document.getElementById('filterCategory').value = 'All';
    document.getElementById('filterDate').value = '';
    document.getElementById('sortOrder').value = 'newest';
    renderTransactionsTable(getUserTransactions());
  }

  // -------------------------------------------------------
  // Render Transaction Table Rows
  // -------------------------------------------------------

  function renderTransactionsTable(userTransactions) {
    const tbody = document.getElementById('transactionsTableBody');
    const emptyState = document.getElementById('emptyTransactionsState');
    const emptyTitle = document.getElementById('emptyStateTitle');
    const emptySubtitle = document.getElementById('emptyStateSubtitle');
    if (!tbody || !emptyState) return;

    const displayed = getFilteredAndSortedTransactions(userTransactions);

    if (displayed.length === 0) {
      tbody.innerHTML = '';
      emptyState.classList.remove('d-none');

      if (userTransactions.length === 0) {
        emptyTitle.textContent = 'No transactions yet';
        emptySubtitle.textContent = 'Add your first income or expense above to start tracking your finances.';
      } else {
        emptyTitle.textContent = 'No matching transactions found';
        emptySubtitle.textContent = 'Try changing your search keyword or clearing the filters.';
      }
      return;
    }

    emptyState.classList.add('d-none');

    tbody.innerHTML = displayed
      .map((tx) => {
        const isIncome = tx.type === 'Income';
        const typeBadgeClass = isIncome ? 'badge-income' : 'badge-expense';
        const amountClass = isIncome ? 'amount-income' : 'amount-expense';
        const amountPrefix = isIncome ? '+' : '-';
        const descriptionHtml = tx.description
          ? `<div class="small text-muted">${escapeHtml(tx.description)}</div>`
          : '';

        return `
          <tr>
            <td><span class="tx-id-badge">${escapeHtml(tx.id)}</span></td>
            <td>
              <div class="fw-semibold text-dark">${escapeHtml(tx.title)}</div>
              ${descriptionHtml}
            </td>
            <td>
              <span class="badge rounded-pill badge-category px-3 py-2">${escapeHtml(tx.category)}</span>
            </td>
            <td>
              <span class="badge rounded-pill ${typeBadgeClass} px-3 py-2">
                <i class="bi ${isIncome ? 'bi-arrow-down-left' : 'bi-arrow-up-right'} me-1"></i>${escapeHtml(tx.type)}
              </span>
            </td>
            <td class="text-end ${amountClass} text-nowrap">
              ${amountPrefix}${formatCurrency(tx.amount)}
            </td>
            <td class="text-nowrap text-muted">${formatDate(tx.date)}</td>
            <td class="text-end text-nowrap">
              <button
                type="button"
                class="btn btn-sm btn-soft-primary me-1"
                data-action="edit"
                data-id="${escapeHtml(tx.id)}"
                title="Edit transaction"
              >
                <i class="bi bi-pencil"></i>
                <span class="d-none d-xl-inline ms-1">Edit</span>
              </button>
              <button
                type="button"
                class="btn btn-sm btn-soft-danger"
                data-action="delete"
                data-id="${escapeHtml(tx.id)}"
                title="Delete transaction"
              >
                <i class="bi bi-trash"></i>
                <span class="d-none d-xl-inline ms-1">Delete</span>
              </button>
            </td>
          </tr>
        `;
      })
      .join('');
  }

  // -------------------------------------------------------
  // Initialization (called by dashboard.js)
  // -------------------------------------------------------

  function init(user, options) {
    currentUser = user;
    onDataChangedCallback = options && options.onDataChanged;
    onNotifyCallback = options && options.onNotify;

    // Default the date field to today
    const dateInput = document.getElementById('txDate');
    if (dateInput && !dateInput.value) {
      dateInput.value = getTodayInputDate();
    }

    // Initialize Bootstrap modal for delete confirmations
    const modalEl = document.getElementById('deleteConfirmModal');
    if (modalEl && typeof bootstrap !== 'undefined') {
      deleteModalInstance = new bootstrap.Modal(modalEl);
    }

    // Attach form listeners
    document.getElementById('transactionForm').addEventListener('submit', handleTransactionSubmit);
    document.getElementById('cancelEditBtn').addEventListener('click', resetTransactionForm);
    document.getElementById('confirmDeleteBtn').addEventListener('click', confirmDeleteTransaction);

    // Use event delegation for Edit and Delete buttons inside the table
    document.getElementById('transactionsTableBody').addEventListener('click', (event) => {
      const button = event.target.closest('button[data-action]');
      if (!button) return;

      const action = button.getAttribute('data-action');
      const txId = button.getAttribute('data-id');
      if (action === 'edit') {
        startEditTransaction(txId);
      } else if (action === 'delete') {
        openDeleteModal(txId);
      }
    });

    // Attach live listeners for search, filters, and sort controls
    document.getElementById('searchInput').addEventListener('input', () => {
      renderTransactionsTable(getUserTransactions());
    });
    document.getElementById('filterType').addEventListener('change', () => {
      renderTransactionsTable(getUserTransactions());
    });
    document.getElementById('filterCategory').addEventListener('change', () => {
      renderTransactionsTable(getUserTransactions());
    });
    document.getElementById('filterDate').addEventListener('change', () => {
      renderTransactionsTable(getUserTransactions());
    });
    document.getElementById('sortOrder').addEventListener('change', () => {
      renderTransactionsTable(getUserTransactions());
    });
    document.getElementById('resetFiltersBtn').addEventListener('click', resetFilters);

    // Render saved transactions right away on page load
    triggerDataRefresh();
  }

  // Expose helper API for dashboard.js
  window.TransactionsModule = {
    init,
    formatCurrency,
    escapeHtml
  };
})();
