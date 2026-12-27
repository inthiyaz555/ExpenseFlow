# Personal Expense Tracker (ExpenseFlow)

A beginner-friendly **Personal Expense Tracker** web application built with:

- **HTML5** — Semantic structure and responsive layout
- **CSS3** — Clean light financial theme with blue & purple accents
- **Vanilla JavaScript (ES6+)** — DOM manipulation, event listeners, arrays/objects, and LocalStorage
- **Bootstrap 5 & Bootstrap Icons** — Responsive grid, forms, tables, and modals
- **Chart.js** — Doughnut chart (expenses by category) and bar chart (monthly summary)
- **Browser LocalStorage** — Data persistence across refreshes (no backend required)

## Project Structure

```text
Expense_Tracker/
├── index.html          # Login page
├── register.html       # Registration page
├── dashboard.html      # Main expense tracker dashboard
├── css/
│   └── style.css       # Custom stylesheet
├── js/
│   ├── auth.js         # Registration, login, session & logout logic
│   ├── dashboard.js    # Dashboard UI, summary cards & Chart.js analysis
│   └── transactions.js # CRUD, search, filter, sort & LocalStorage persistence
└── README.md           # Project documentation
```

## Features

- **Authentication (Demo / LocalStorage)**:
  - Register with name, email, password, and confirm password.
  - Login validation, duplicate email protection, and show/hide password toggle.
  - Automatic session redirect & logout button.
- **Dashboard Summary**:
  - Live **Total Income**, **Total Expenses**, **Current Balance**, and **Number of Transactions** cards.
- **Transactions CRUD**:
  - Add, edit, and delete transactions with validation and a confirmation modal.
  - 9 categories: Food, Transportation, Shopping, Education, Healthcare, Entertainment, Bills, Salary, Other.
  - Data saved per user in LocalStorage so it persists after refreshing.
- **Search, Filter & Sort**:
  - Search by title, filter by type (Income/Expense), filter by category, filter by date, and sort by newest/oldest.
- **Expense Analysis**:
  - Total income vs expenses strip, top spending category, doughnut chart by category with progress bars, and monthly income vs expenses bar chart.

## How to Run

1. Open `index.html` directly in your browser, **or**
2. Serve it locally using Python:
   ```powershell
   python -m http.server 8000
   ```
   Then visit `http://localhost:8000`.
3. Click **Create one here** to register a demo account and start adding transactions!

> **Note:** This app uses browser `LocalStorage` purely for frontend learning/demo purposes. Do not reuse real passwords.
