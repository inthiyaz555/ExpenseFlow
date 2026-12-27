// =========================================================
// auth.js
// Handles user registration, login, password visibility,
// session protection, and logout using LocalStorage.
// =========================================================

(function () {
  'use strict';

  // Keys used to store data inside browser LocalStorage
  const USERS_STORAGE_KEY = 'expense_tracker_users';
  const CURRENT_USER_KEY = 'expense_tracker_current_user';

  // -------------------------------------------------------
  // LocalStorage Helper Functions
  // -------------------------------------------------------

  /**
   * Read the list of registered users from LocalStorage.
   * Returns an empty array if no users are saved yet.
   */
  function getUsers() {
    try {
      const saved = localStorage.getItem(USERS_STORAGE_KEY);
      return saved ? JSON.parse(saved) : [];
    } catch (error) {
      console.error('Could not read users from LocalStorage:', error);
      return [];
    }
  }

  /**
   * Save the updated users array back to LocalStorage as JSON text.
   */
  function saveUsers(users) {
    localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(users));
  }

  /**
   * Get the currently logged-in user object, or null if logged out.
   */
  function getCurrentUser() {
    try {
      const saved = localStorage.getItem(CURRENT_USER_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch (error) {
      console.error('Could not read current session:', error);
      return null;
    }
  }

  /**
   * Store the logged-in user's public info (without password) as the session.
   */
  function setCurrentUser(user) {
    const sessionUser = {
      id: user.id,
      name: user.name,
      email: user.email
    };
    localStorage.setItem(CURRENT_USER_KEY, JSON.stringify(sessionUser));
  }

  /**
   * Remove the active user session from LocalStorage.
   */
  function clearCurrentUser() {
    localStorage.removeItem(CURRENT_USER_KEY);
  }

  /**
   * Protect private pages (like dashboard.html).
   * Redirects visitors to index.html if they are not logged in.
   */
  function requireAuth() {
    const user = getCurrentUser();
    if (!user) {
      window.location.href = 'index.html';
      return null;
    }
    return user;
  }

  /**
   * Log the user out and return to the login page.
   */
  function logout() {
    clearCurrentUser();
    window.location.href = 'index.html?loggedOut=1';
  }

  /**
   * Convert a full name like "Alex Johnson" into initials "AJ".
   */
  function getInitials(name) {
    if (!name) return 'U';
    const parts = name.trim().split(/\s+/);
    if (parts.length === 1) {
      return parts[0].charAt(0).toUpperCase();
    }
    return (parts[0].charAt(0) + parts[parts.length - 1].charAt(0)).toUpperCase();
  }

  // Expose helper functions so dashboard.js and transactions.js can use them
  window.ExpenseAuth = {
    getUsers,
    getCurrentUser,
    requireAuth,
    logout,
    getInitials
  };

  // -------------------------------------------------------
  // UI Feedback & Validation Helpers
  // -------------------------------------------------------

  function showAuthAlert(message, type) {
    const alertBox = document.getElementById('authAlert');
    if (!alertBox) return;

    alertBox.className = `alert alert-${type}`;
    alertBox.textContent = message;
    alertBox.classList.remove('d-none');
  }

  function hideAuthAlert() {
    const alertBox = document.getElementById('authAlert');
    if (!alertBox) return;
    alertBox.classList.add('d-none');
  }

  function setFieldError(inputId, errorId, message) {
    const input = document.getElementById(inputId);
    const errorEl = document.getElementById(errorId);
    if (input) input.classList.toggle('is-invalid', Boolean(message));
    if (errorEl) errorEl.textContent = message || '';
  }

  function isValidEmail(email) {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  }

  /**
   * Wire up all Show/Hide Password buttons using data attributes.
   */
  function setupPasswordToggles() {
    const toggleButtons = document.querySelectorAll('[data-toggle-password]');

    toggleButtons.forEach((button) => {
      button.addEventListener('click', () => {
        const targetId = button.getAttribute('data-toggle-password');
        const input = document.getElementById(targetId);
        const icon = button.querySelector('i');
        if (!input) return;

        const isHidden = input.type === 'password';
        input.type = isHidden ? 'text' : 'password';

        if (icon) {
          icon.classList.toggle('bi-eye', !isHidden);
          icon.classList.toggle('bi-eye-slash', isHidden);
        }
      });
    });
  }

  // -------------------------------------------------------
  // Registration Form Logic
  // -------------------------------------------------------
  function setupRegisterForm() {
    const form = document.getElementById('registerForm');
    if (!form) return;

    // If user is already logged in, send them straight to the dashboard
    if (getCurrentUser()) {
      window.location.href = 'dashboard.html';
      return;
    }

    form.addEventListener('submit', (event) => {
      event.preventDefault(); // Stop the browser from reloading the page
      hideAuthAlert();

      const name = document.getElementById('registerName').value.trim();
      const email = document.getElementById('registerEmail').value.trim().toLowerCase();
      const password = document.getElementById('registerPassword').value;
      const confirmPassword = document.getElementById('registerConfirmPassword').value;

      let hasError = false;

      if (!name) {
        setFieldError('registerName', 'registerNameError', 'Please enter your full name.');
        hasError = true;
      } else if (name.length < 2) {
        setFieldError('registerName', 'registerNameError', 'Name must be at least 2 characters.');
        hasError = true;
      } else {
        setFieldError('registerName', 'registerNameError', '');
      }

      if (!email) {
        setFieldError('registerEmail', 'registerEmailError', 'Please enter your email address.');
        hasError = true;
      } else if (!isValidEmail(email)) {
        setFieldError('registerEmail', 'registerEmailError', 'Please enter a valid email address.');
        hasError = true;
      } else {
        setFieldError('registerEmail', 'registerEmailError', '');
      }

      if (!password) {
        setFieldError('registerPassword', 'registerPasswordError', 'Please create a password.');
        hasError = true;
      } else if (password.length < 6) {
        setFieldError('registerPassword', 'registerPasswordError', 'Password must be at least 6 characters.');
        hasError = true;
      } else {
        setFieldError('registerPassword', 'registerPasswordError', '');
      }

      if (!confirmPassword) {
        setFieldError('registerConfirmPassword', 'registerConfirmPasswordError', 'Please confirm your password.');
        hasError = true;
      } else if (password !== confirmPassword) {
        setFieldError('registerConfirmPassword', 'registerConfirmPasswordError', 'Passwords do not match.');
        hasError = true;
      } else {
        setFieldError('registerConfirmPassword', 'registerConfirmPasswordError', '');
      }

      if (hasError) {
        showAuthAlert('Please fix the highlighted fields above.', 'danger');
        return;
      }

      // Check whether this email is already registered
      const users = getUsers();
      const existingUser = users.find((user) => user.email === email);
      if (existingUser) {
        setFieldError('registerEmail', 'registerEmailError', 'An account with this email already exists.');
        showAuthAlert('That email is already registered. Try logging in instead.', 'warning');
        return;
      }

      // Create a new user object and save it in the users array
      // Note: Plaintext password is only for this beginner LocalStorage demo.
      const newUser = {
        id: 'USR-' + Date.now(),
        name,
        email,
        password,
        createdAt: new Date().toISOString()
      };

      users.push(newUser);
      saveUsers(users);

      form.reset();
      showAuthAlert('Registration successful! Redirecting to the login page...', 'success');

      setTimeout(() => {
        window.location.href = 'index.html?registered=1';
      }, 900);
    });
  }

  // -------------------------------------------------------
  // Login Form Logic
  // -------------------------------------------------------
  function setupLoginForm() {
    const form = document.getElementById('loginForm');
    if (!form) return;

    // If user is already logged in, send them straight to the dashboard
    if (getCurrentUser()) {
      window.location.href = 'dashboard.html';
      return;
    }

    // Show helpful status messages passed through the URL query string
    const params = new URLSearchParams(window.location.search);
    if (params.get('registered') === '1') {
      showAuthAlert('Account created successfully! Please log in with your email and password.', 'success');
    } else if (params.get('loggedOut') === '1') {
      showAuthAlert('You have been logged out successfully.', 'info');
    }

    form.addEventListener('submit', (event) => {
      event.preventDefault();
      hideAuthAlert();

      const email = document.getElementById('loginEmail').value.trim().toLowerCase();
      const password = document.getElementById('loginPassword').value;

      let hasError = false;

      if (!email) {
        setFieldError('loginEmail', 'loginEmailError', 'Please enter your email address.');
        hasError = true;
      } else if (!isValidEmail(email)) {
        setFieldError('loginEmail', 'loginEmailError', 'Please enter a valid email address.');
        hasError = true;
      } else {
        setFieldError('loginEmail', 'loginEmailError', '');
      }

      if (!password) {
        setFieldError('loginPassword', 'loginPasswordError', 'Please enter your password.');
        hasError = true;
      } else {
        setFieldError('loginPassword', 'loginPasswordError', '');
      }

      if (hasError) {
        showAuthAlert('Please enter both a valid email and password.', 'danger');
        return;
      }

      const users = getUsers();
      const matchedUser = users.find(
        (user) => user.email === email && user.password === password
      );

      if (!matchedUser) {
        showAuthAlert('Invalid email or password. If you are new, create an account first.', 'danger');
        return;
      }

      setCurrentUser(matchedUser);
      showAuthAlert(`Welcome back, ${matchedUser.name}! Redirecting to your dashboard...`, 'success');

      setTimeout(() => {
        window.location.href = 'dashboard.html';
      }, 600);
    });
  }

  // -------------------------------------------------------
  // Logout Buttons (used on dashboard.html)
  // -------------------------------------------------------
  function setupLogoutButtons() {
    const logoutButtons = document.querySelectorAll('[data-logout-btn]');
    logoutButtons.forEach((button) => {
      button.addEventListener('click', logout);
    });
  }

  // Run setup once the HTML document has finished loading
  document.addEventListener('DOMContentLoaded', () => {
    setupPasswordToggles();
    setupRegisterForm();
    setupLoginForm();
    setupLogoutButtons();
  });
})();
