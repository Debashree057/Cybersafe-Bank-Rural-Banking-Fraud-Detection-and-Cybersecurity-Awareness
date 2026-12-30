
'use strict';

/* ─── Constants ───────────────────────────── */
const STORAGE_KEYS = {
  USERS:          'rbc_users',
  SESSION:        'rbc_session',
  TRANSACTIONS:   'rbc_transactions',
  LOGIN_ATTEMPTS: 'rbc_login_attempts',
  LOCKOUT_TIME:   'rbc_lockout_time',
  OTP:            'rbc_otp',
  OTP_EXPIRES:    'rbc_otp_expires',
};

const MAX_LOGIN_ATTEMPTS  = 3;
const LOCKOUT_DURATION_MS = 10 * 60 * 1000; 
const OTP_VALID_SECONDS   = 30;
const INACTIVITY_MS       = 5 * 60 * 1000;  
const FRAUD_AMOUNT_LIMIT  = 10000;
const FRAUD_TX_COUNT      = 3;              
const FRAUD_TX_WINDOW_MS  = 60 * 1000;      
const INITIAL_BALANCE     = 50000;          

// Flask ML fraud API (backend must be running: python app.py)
const FRAUD_API_URL = 'http://127.0.0.1:5000/predict-fraud';

/* ─── Utility ─────────────────────────────── */

/**
 * Read a value from localStorage and parse JSON.
 * Returns defaultVal if key is absent or JSON is malformed.
 */
function lsGet(key, defaultVal = null) {
  try {
    const raw = localStorage.getItem(key);
    return raw === null ? defaultVal : JSON.parse(raw);
  } catch { return defaultVal; }
}

/** Serialise value to JSON and write to localStorage. */
function lsSet(key, value) {
  localStorage.setItem(key, JSON.stringify(value));
}

function lsRemove(key) { localStorage.removeItem(key); }

/**
 * Very simple (non-cryptographic) hash for password simulation.
 * illustrative only.
 */
function simpleHash(str) {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    const c = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + c;
    hash |= 0;
  }
  return 'h_' + Math.abs(hash).toString(16);
}

function showAlert(id, message, type = 'danger') {
  const el = document.getElementById(id);
  if (!el) return;
  el.className = `alert alert-${type} visible`;
  const icon = el.querySelector('.alert-icon');
  const text = el.querySelector('.alert-text');
  if (icon) icon.textContent = type === 'danger'  ? '⚠' :
                               type === 'success' ? '✓' :
                               type === 'warning' ? '⚠' : 'ℹ';
  if (text) text.textContent = message;
  // Auto-hide success after 4s
  if (type === 'success') setTimeout(() => { el.classList.remove('visible'); }, 4000);
}

/** Hide an alert element. */
function hideAlert(id) {
  const el = document.getElementById(id);
  if (el) el.classList.remove('visible');
}

/** Show a field-level error message. */
function showFieldError(fieldId, message) {
  const field = document.getElementById(fieldId);
  if (field) field.classList.add('input-error');
  const errEl = document.getElementById(fieldId + '_error');
  if (errEl) { errEl.textContent = message; errEl.classList.add('visible'); }
}

/** Clear field-level error. */
function clearFieldError(fieldId) {
  const field = document.getElementById(fieldId);
  if (field) { field.classList.remove('input-error'); field.classList.add('input-success'); }
  const errEl = document.getElementById(fieldId + '_error');
  if (errEl) errEl.classList.remove('visible');
}

/** Format a number as Indian Rupees. */
function formatCurrency(amount) {
  return '₹' + Number(amount).toLocaleString('en-IN');
}

/** Format a Date/timestamp for display. */
function formatDate(ts) {
  return new Date(ts).toLocaleString('en-IN', {
    day: '2-digit', month: 'short', year: 'numeric',
    hour: '2-digit', minute: '2-digit',
  });
}

/* ─── Session Helpers ─────────────────────── */

/** Return the current session object or null. */
function getSession() { return lsGet(STORAGE_KEYS.SESSION); }

/** Persist a session for the logged-in user. */
function createSession(user) {
  lsSet(STORAGE_KEYS.SESSION, {
    email:     user.email,
    name:      user.name,
    loginTime: Date.now(),
    lastActive: Date.now(),
  });
}

/** Destroy the current session. */
function destroySession() { lsRemove(STORAGE_KEYS.SESSION); }

/** Update lastActive timestamp. */
function touchSession() {
  const s = getSession();
  if (s) { s.lastActive = Date.now(); lsSet(STORAGE_KEYS.SESSION, s); }
}

/** Redirect to login if no active session. */
function requireSession() {
  const s = getSession();
  if (!s) { window.location.href = 'index.html'; return null; }
  if (Date.now() - s.lastActive > INACTIVITY_MS) {
    destroySession();
    alert('You were logged out due to inactivity. Please log in again.');
    window.location.href = 'index.html';
    return null;
  }
  touchSession();
  return s;
}

/* ─── User Helpers ────────────────────────── */

/** Retrieve all registered users. */
function getUsers() { return lsGet(STORAGE_KEYS.USERS, []); }

/** Find a user by email (case-insensitive). */
function findUser(email) {
  return getUsers().find(u => u.email.toLowerCase() === email.toLowerCase()) || null;
}

/** Persist a new user. */
function saveUser(user) {
  const users = getUsers();
  users.push(user);
  lsSet(STORAGE_KEYS.USERS, users);
}

/* ─── Login Attempt Tracking ─────────────── */

function getAttempts() { return lsGet(STORAGE_KEYS.LOGIN_ATTEMPTS, 0); }

function getLockoutTime() { return lsGet(STORAGE_KEYS.LOCKOUT_TIME, 0); }

function isLockedOut() {
  const lockTime = getLockoutTime();
  if (!lockTime) return false;
  const remaining = lockTime + LOCKOUT_DURATION_MS - Date.now();
  return remaining > 0;
}

function remainingLockoutMs() {
  const lockTime = getLockoutTime();
  if (!lockTime) return 0;
  return Math.max(0, lockTime + LOCKOUT_DURATION_MS - Date.now());
}

function incrementAttempts() {
  const attempts = getAttempts() + 1;
  lsSet(STORAGE_KEYS.LOGIN_ATTEMPTS, attempts);
  if (attempts >= MAX_LOGIN_ATTEMPTS) {
    lsSet(STORAGE_KEYS.LOCKOUT_TIME, Date.now());
  }
  return attempts;
}

function resetAttempts() {
  lsRemove(STORAGE_KEYS.LOGIN_ATTEMPTS);
  lsRemove(STORAGE_KEYS.LOCKOUT_TIME);
}

/* ─── OTP Helpers ─────────────────────────── */

/**
 * Generate a 6-digit OTP, store it with expiry.
 * Returns the OTP (shown in console for simulation).
 */
function generateOTP() {
  const otp = Math.floor(100000 + Math.random() * 900000).toString();
  lsSet(STORAGE_KEYS.OTP, otp);
  lsSet(STORAGE_KEYS.OTP_EXPIRES, Date.now() + OTP_VALID_SECONDS * 1000);
  console.log('%c🔐 Simulated OTP: ' + otp,
    'color:#1a56db; font-size:16px; font-weight:bold;');
  return otp;
}

/** Verify entered OTP against stored OTP. */
function verifyOTP(entered) {
  const stored  = lsGet(STORAGE_KEYS.OTP);
  const expires = lsGet(STORAGE_KEYS.OTP_EXPIRES, 0);
  if (!stored || !expires) return { valid: false, reason: 'No OTP generated.' };
  if (Date.now() > expires)  return { valid: false, reason: 'OTP has expired. Please resend.' };
  if (entered !== stored)    return { valid: false, reason: 'Wrong OTP. Please try again.' };
  return { valid: true };
}

/** Clear stored OTP data. */
function clearOTP() {
  lsRemove(STORAGE_KEYS.OTP);
  lsRemove(STORAGE_KEYS.OTP_EXPIRES);
}

/* ─── Transaction Helpers ─────────────────── */

/** Retrieve all transactions. */
function getTransactions() { return lsGet(STORAGE_KEYS.TRANSACTIONS, []); }

/**
 * Existing local rule checks (unchanged logic).
 * Used as fallback when Flask backend is unavailable.
 */
function runLocalFraudRules(sender, numericAmount, transactions, now) {
  let isSuspicious = false;
  const reasons = [];

  if (numericAmount > FRAUD_AMOUNT_LIMIT) {
    isSuspicious = true;
    reasons.push('Amount exceeds ₹10,000');
  }

  const recentCount = transactions.filter(
    t => t.sender === sender && (now - t.timestamp) < FRAUD_TX_WINDOW_MS
  ).length;

  if (recentCount >= FRAUD_TX_COUNT) {
    isSuspicious = true;
    reasons.push(`${recentCount + 1} transactions within 1 minute`);
  }

  return { isSuspicious, reasons, recentCount };
}

/**
 * Build feature object expected by Flask /predict-fraud endpoint.
 * Uses values we can derive from current frontend session/storage.
 */
function buildFraudFeatures(sender, numericAmount, recentCount) {
  const hour = new Date().getHours();
  const unusual_hour = (hour < 6 || hour >= 22) ? 1 : 0;

  return {
    transaction_amount: numericAmount,
    transaction_frequency: recentCount + 1,
    otp_failures: 0,
    login_attempts: getAttempts(),
    device_change: 0,
    unusual_hour,
  };
}

/**
 * Call Flask backend with fetch + async/await.
 * Throws on network/API errors so caller can fallback to local rules.
 */
async function fetchFraudPrediction(features) {
  const response = await fetch(FRAUD_API_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(features),
  });

  if (!response.ok) {
    throw new Error(`Fraud API returned status ${response.status}`);
  }

  return response.json();
}

/** Format reasons column text for fraud dashboard (includes ML fields when present). */
function formatTxReasons(tx) {
  const parts = [];
  if (tx.risk_level) parts.push(`Risk: ${tx.risk_level}`);
  if (tx.fraud_probability != null) {
    parts.push(`ML: ${(tx.fraud_probability * 100).toFixed(1)}%`);
  }
  if (tx.reasons && tx.reasons.length) parts.push(tx.reasons.join('; '));
  return parts.length ? escHtml(parts.join(' | ')) : '—';
}

/**
 * Save a new transaction.
 * 1) Runs local rules
 * 2) Calls Flask ML API
 * 3) Merges results; falls back to local rules if API fails
 */
async function saveTransaction(sender, receiver, amount) {
  const transactions = getTransactions();
  const now = Date.now();
  const numericAmount = parseFloat(amount);

  const local = runLocalFraudRules(sender, numericAmount, transactions, now);
  let isSuspicious = local.isSuspicious;
  let reasons = [...local.reasons];
  let fraud_probability = null;
  let risk_level = null;

  try {
    const features = buildFraudFeatures(sender, numericAmount, local.recentCount);
    const ml = await fetchFraudPrediction(features);

    fraud_probability = ml.fraud_probability;
    risk_level = ml.risk_level;

    if (Array.isArray(ml.reasons) && ml.reasons.length) {
      reasons = [...new Set([...reasons, ...ml.reasons])];
    }

    if (risk_level === 'High' || risk_level === 'Medium') {
      isSuspicious = true;
    }
  } catch (err) {
    console.warn('Fraud backend unavailable — using local rules only.', err);
  }

  const tx = {
    id:         'TXN' + now,
    sender,
    receiver,
    amount:     numericAmount,
    status:     isSuspicious ? 'Suspicious' : 'Normal',
    reasons,
    fraud_probability,
    risk_level,
    timestamp:  now,
  };

  transactions.unshift(tx);
  lsSet(STORAGE_KEYS.TRANSACTIONS, transactions);
  return tx;
}

/** Get transactions filtered by sender email. */
function getUserTransactions(email) {
  return getTransactions().filter(t => t.sender === email);
}

/* ─── Password Strength ───────────────────── */

/**
 * Score a password 0–4:
 * 0=empty, 1=weak, 2=fair, 3=strong, 4=very strong
 */
function scorePassword(pwd) {
  if (!pwd) return 0;
  let score = 0;
  if (pwd.length >= 6)  score++;
  if (pwd.length >= 10) score++;
  if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score++;
  if (/\d/.test(pwd))    score++;
  if (/[^A-Za-z0-9]/.test(pwd)) score++;
  return Math.min(4, score);
}

const STRENGTH_LABELS = ['', 'Weak', 'Fair', 'Good', 'Strong'];
const STRENGTH_COLORS = ['', '#e02424', '#d97706', '#1a56db', '#057a55'];
const STRENGTH_WIDTHS = ['0%', '25%', '50%', '75%', '100%'];

/** Update password strength bar and label in the DOM. */
function updateStrengthIndicator(pwd) {
  const bar   = document.getElementById('strength_bar');
  const label = document.getElementById('strength_label');
  if (!bar || !label) return;
  const score = scorePassword(pwd);
  bar.style.width      = STRENGTH_WIDTHS[score];
  bar.style.background = STRENGTH_COLORS[score];
  label.textContent    = pwd ? STRENGTH_LABELS[score] + ' Password' : '';
  label.style.color    = STRENGTH_COLORS[score];
}

/* ─── Email / Input Validation ────────────── */

function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim());
}

function isNotEmpty(value) {
  return value.trim().length > 0;
}

/* ============================================
   PAGE INITIALISATION
   Each init function is called on page load.
============================================ */

/* ─── Init: Login Page ────────────────────── */
function initLogin() {
  // Redirect if already logged in
  if (getSession()) { window.location.href = 'dashboard.html'; return; }

  const form     = document.getElementById('login_form');
  const emailEl  = document.getElementById('email');
  const passEl   = document.getElementById('password');

  if (!form) return;

  // Check lockout on load
  checkLockoutDisplay();

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    handleLogin(emailEl.value, passEl.value);
  });

  // Clear field errors on typing
  emailEl.addEventListener('input', () => clearFieldError('email'));
  passEl.addEventListener('input',  () => clearFieldError('password'));
}

function checkLockoutDisplay() {
  if (isLockedOut()) {
    const mins = Math.ceil(remainingLockoutMs() / 60000);
    showAlert('login_alert',
      `🔒 Account Locked! Too many failed attempts. Try again in ${mins} minute(s).`,
      'danger');
    const btn = document.getElementById('login_btn');
    if (btn) btn.disabled = true;

    // Countdown to re-enable
    const interval = setInterval(() => {
      if (!isLockedOut()) {
        clearInterval(interval);
        hideAlert('login_alert');
        const b = document.getElementById('login_btn');
        if (b) b.disabled = false;
      } else {
        const m = Math.ceil(remainingLockoutMs() / 60000);
        showAlert('login_alert',
          `🔒 Account Locked! Try again in ${m} minute(s).`, 'danger');
      }
    }, 15000);
  }
}

function handleLogin(email, password) {
  let valid = true;

  if (!isNotEmpty(email)) {
    showFieldError('email', 'Please enter your email address.');
    valid = false;
  } else if (!isValidEmail(email)) {
    showFieldError('email', 'Please enter a valid email address.');
    valid = false;
  } else { clearFieldError('email'); }

  if (!isNotEmpty(password)) {
    showFieldError('password', 'Please enter your password.');
    valid = false;
  } else { clearFieldError('password'); }

  if (!valid) return;

  if (isLockedOut()) {
    const mins = Math.ceil(remainingLockoutMs() / 60000);
    showAlert('login_alert',
      `🔒 Account Locked! Try again in ${mins} minute(s).`, 'danger');
    return;
  }

  const user = findUser(email);
  const hashedInput = simpleHash(password);

  if (!user || user.password !== hashedInput) {
    const attempts = incrementAttempts();
    const remaining = MAX_LOGIN_ATTEMPTS - attempts;

    if (isLockedOut()) {
      showAlert('login_alert',
        '🔒 Account Locked for 10 minutes due to too many failed attempts.', 'danger');
      const btn = document.getElementById('login_btn');
      if (btn) btn.disabled = true;
    } else {
      showAlert('login_alert',
        `❌ Wrong email or password. ${remaining} attempt(s) remaining.`, 'danger');
    }
    return;
  }

  // Successful login
  resetAttempts();
  generateOTP();

  // Store pending session (pre-OTP)
  lsSet('rbc_pending_user', { email: user.email, name: user.name });

  showAlert('login_alert', '✓ Login successful! Redirecting to OTP verification…', 'success');
  setTimeout(() => window.location.href = 'otp.html', 1200);
}

/* ─── Init: Signup Page ───────────────────── */
function initSignup() {
  if (getSession()) { window.location.href = 'dashboard.html'; return; }

  const form    = document.getElementById('signup_form');
  const passEl  = document.getElementById('password');

  if (!form) return;

  passEl.addEventListener('input', () => updateStrengthIndicator(passEl.value));

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    handleSignup();
  });

  // Live validation
  document.getElementById('name').addEventListener('input',   () => clearFieldError('name'));
  document.getElementById('email').addEventListener('input',  () => clearFieldError('email'));
  passEl.addEventListener('input',                             () => clearFieldError('password'));
  document.getElementById('confirm_password').addEventListener('input',
    () => clearFieldError('confirm_password'));
}

function handleSignup() {
  const name     = document.getElementById('name').value.trim();
  const email    = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  const confirm  = document.getElementById('confirm_password').value;

  let valid = true;

  if (!isNotEmpty(name) || name.length < 2) {
    showFieldError('name', 'Please enter your full name (at least 2 characters).');
    valid = false;
  } else { clearFieldError('name'); }

  if (!isValidEmail(email)) {
    showFieldError('email', 'Please enter a valid email address.');
    valid = false;
  } else { clearFieldError('email'); }

  if (password.length < 6) {
    showFieldError('password', 'Password must be at least 6 characters.');
    valid = false;
  } else { clearFieldError('password'); }

  if (password !== confirm) {
    showFieldError('confirm_password', 'Passwords do not match.');
    valid = false;
  } else if (confirm) { clearFieldError('confirm_password'); }

  if (!valid) return;

  if (findUser(email)) {
    showAlert('signup_alert', '⚠ This email is already registered. Please log in.', 'warning');
    return;
  }

  saveUser({
    name,
    email,
    password: simpleHash(password),
    createdAt: Date.now(),
    balance: INITIAL_BALANCE,
  });

  showAlert('signup_alert', '✓ Account created successfully! Redirecting to login…', 'success');
  setTimeout(() => window.location.href = 'index.html', 1500);
}

/* ─── Init: OTP Page ─────────────────────── */
function initOTP() {
  const pending = lsGet('rbc_pending_user');
  if (!pending) { window.location.href = 'index.html'; return; }

  const inputs  = document.querySelectorAll('.otp-digit');
  let timerInterval;

  if (!inputs.length) return;

  setupOTPInputBehaviour(inputs);
  startOTPTimer(inputs);

  document.getElementById('verify_btn').addEventListener('click', () => {
    const otp = Array.from(inputs).map(i => i.value).join('');
    if (otp.length < 6) {
      showAlert('otp_alert', 'Please enter all 6 digits of the OTP.', 'warning');
      return;
    }
    const result = verifyOTP(otp);
    if (result.valid) {
      clearOTP();
      createSession(pending);
      lsRemove('rbc_pending_user');
      showAlert('otp_alert', '✓ OTP Verified! Welcome to Rural Banking.', 'success');
      setTimeout(() => window.location.href = 'dashboard.html', 1200);
    } else {
      showAlert('otp_alert', '❌ ' + result.reason, 'danger');
      inputs.forEach(i => { i.value = ''; i.classList.add('input-error'); });
      inputs[0].focus();
    }
  });

  document.getElementById('resend_btn').addEventListener('click', () => {
    generateOTP();
    inputs.forEach(i => { i.value = ''; i.classList.remove('input-error'); });
    inputs[0].focus();
    startOTPTimer(inputs);
    showAlert('otp_alert', 'ℹ New OTP generated. Check your browser console.', 'info');
  });

  function startOTPTimer(inputs) {
    clearInterval(timerInterval);
    let seconds = OTP_VALID_SECONDS;
    updateTimerDisplay(seconds);
    document.getElementById('resend_btn').disabled = true;

    timerInterval = setInterval(() => {
      seconds--;
      updateTimerDisplay(seconds);
      if (seconds <= 0) {
        clearInterval(timerInterval);
        document.getElementById('resend_btn').disabled = false;
        showAlert('otp_alert', '⏰ OTP expired. Please click Resend OTP.', 'warning');
        inputs.forEach(i => i.disabled = true);
      }
    }, 1000);
  }

  function updateTimerDisplay(seconds) {
    const el = document.getElementById('timer_count');
    if (!el) return;
    el.textContent = `${seconds}s`;
    el.className = 'timer-count' + (seconds <= 10 ? ' expiring' : '');
  }
}

/** Handle OTP input — auto-advance, backspace, paste. */
function setupOTPInputBehaviour(inputs) {
  inputs.forEach((input, idx) => {
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Backspace' && !input.value && idx > 0) {
        inputs[idx - 1].focus();
      }
    });

    input.addEventListener('input', () => {
      input.value = input.value.replace(/\D/g, '').slice(-1);
      if (input.value && idx < inputs.length - 1) inputs[idx + 1].focus();
    });

    input.addEventListener('paste', (e) => {
      e.preventDefault();
      const pasted = (e.clipboardData || window.clipboardData)
        .getData('text').replace(/\D/g, '').slice(0, 6);
      [...pasted].forEach((ch, i) => { if (inputs[i]) inputs[i].value = ch; });
      const next = Math.min(pasted.length, inputs.length - 1);
      inputs[next].focus();
    });
  });
}

/* ─── Init: Dashboard ─────────────────────── */
function initDashboard() {
  const session = requireSession();
  if (!session) return;

  // Populate user info
  document.getElementById('welcome_name').textContent = session.name;
  document.getElementById('topbar_name').textContent  = session.name;

  // Load balance (from user record)
  const user = findUser(session.email);
  if (user) {
    document.getElementById('balance_display').textContent =
      formatCurrency(user.balance ?? INITIAL_BALANCE);
  }

  // Recent transactions
  renderRecentTransactions(session.email);

  // Logout
  document.getElementById('logout_btn').addEventListener('click', () => {
    destroySession();
    window.location.href = 'index.html';
  });
}

function renderRecentTransactions(email) {
  const container = document.getElementById('recent_tx');
  if (!container) return;
  const txList = getUserTransactions(email).slice(0, 5);

  if (!txList.length) {
    container.innerHTML = '<p class="tx-empty">No transactions yet. Send money to get started!</p>';
    return;
  }

  container.innerHTML = txList.map(tx => `
    <div class="tx-item tx-${tx.status.toLowerCase()}">
      <div class="tx-meta">
        <strong>To: ${escHtml(tx.receiver)}</strong>
        <span>${formatDate(tx.timestamp)}</span>
      </div>
      <div class="tx-right">
        <div class="tx-amount">${formatCurrency(tx.amount)}</div>
        <span class="tx-status status-${tx.status.toLowerCase()}">${tx.status}</span>
      </div>
    </div>
  `).join('');
}

/* ─── Init: Transaction Page ──────────────── */
function initTransaction() {
  const session = requireSession();
  if (!session) return;

  // Auto-fill sender
  const senderEl = document.getElementById('sender');
  if (senderEl) senderEl.value = session.name + ' (' + session.email + ')';

  const form = document.getElementById('tx_form');
  if (!form) return;

  const receiverEl = document.getElementById('receiver');
  const amountEl   = document.getElementById('amount');

  receiverEl.addEventListener('input', () => clearFieldError('receiver'));
  amountEl.addEventListener('input',   () => {
    clearFieldError('amount');
    updateTxSummary(amountEl.value);
  });

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    handleTransaction(session);
  });
}

function updateTxSummary(amount) {
  const el = document.getElementById('amount_preview');
  if (el) el.textContent = amount ? formatCurrency(amount) : '—';
}

async function handleTransaction(session) {
  const receiver = document.getElementById('receiver').value.trim();
  const amount   = document.getElementById('amount').value.trim();

  let valid = true;

  if (!isNotEmpty(receiver)) {
    showFieldError('receiver', 'Please enter the receiver name or account number.');
    valid = false;
  } else { clearFieldError('receiver'); }

  const num = parseFloat(amount);
  if (!amount || isNaN(num) || num <= 0) {
    showFieldError('amount', 'Please enter a valid amount greater than ₹0.');
    valid = false;
  } else if (num > 100000) {
    showFieldError('amount', 'Single transaction limit is ₹1,00,000.');
    valid = false;
  } else { clearFieldError('amount'); }

  if (!valid) return;

  // Disable submit while Flask ML check runs (prevents double submit).
  const submitBtn = document.querySelector('#tx_form button[type="submit"]');
  if (submitBtn) submitBtn.disabled = true;

  try {
    // await calls saveTransaction, which uses fetch() to Flask backend.
    const tx = await saveTransaction(session.email, receiver, num);

    if (tx.status === 'Suspicious') {
      let msg = `⚠ Suspicious Transaction Detected!\nReason: ${tx.reasons.join(', ')}`;
      if (tx.risk_level) msg += `\nRisk Level: ${tx.risk_level}`;
      if (tx.fraud_probability != null) {
        msg += `\nML Fraud Probability: ${(tx.fraud_probability * 100).toFixed(1)}%`;
      }
      msg += '\nTransaction saved for review.';
      showAlert('tx_alert', msg, 'danger');
    } else {
      let msg = `✓ Transaction of ${formatCurrency(num)} sent to ${receiver} successfully!`;
      if (tx.risk_level) msg += `\nRisk Level: ${tx.risk_level}`;
      if (tx.fraud_probability != null) {
        msg += `\nML Fraud Probability: ${(tx.fraud_probability * 100).toFixed(1)}%`;
      }
      showAlert('tx_alert', msg, 'success');
    }

    document.getElementById('receiver').value = '';
    document.getElementById('amount').value   = '';
    updateTxSummary('');
    document.getElementById('tx_alert').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (err) {
    showAlert('tx_alert', '❌ Transaction failed. Please try again.', 'danger');
  } finally {
    if (submitBtn) submitBtn.disabled = false;
  }
}

/* ─── Init: Fraud Dashboard ───────────────── */
function initFraud() {
  const session = requireSession();
  if (!session) return;

  let currentFilter = 'all';
  const allTx = getUserTransactions(session.email);

  renderFraudStats(allTx);
  renderFraudTable(allTx, currentFilter);

  // Filter buttons
  document.querySelectorAll('.filter-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.filter-btn').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      currentFilter = btn.dataset.filter;
      renderFraudTable(allTx, currentFilter);
    });
  });
}

function renderFraudStats(txList) {
  const total = txList.length;
  const sus   = txList.filter(t => t.status === 'Suspicious').length;
  const norm  = total - sus;

  const safe = (id, val) => { const el = document.getElementById(id); if (el) el.textContent = val; };
  safe('stat_total', total);
  safe('stat_sus',   sus);
  safe('stat_norm',  norm);
}

function renderFraudTable(txList, filter) {
  const tbody = document.getElementById('fraud_tbody');
  if (!tbody) return;

  const filtered = filter === 'all' ? txList
    : txList.filter(t => t.status.toLowerCase() === filter.toLowerCase());

  if (!filtered.length) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center;color:var(--gray-400);padding:24px;">
      No transactions to show.</td></tr>`;
    return;
  }

  tbody.innerHTML = filtered.map((tx, idx) => `
    <tr class="${tx.status === 'Suspicious' ? 'row-suspicious' : ''}">
      <td>${escHtml(tx.id)}</td>
      <td>${escHtml(tx.receiver)}</td>
      <td><strong>${formatCurrency(tx.amount)}</strong></td>
      <td><span class="badge badge-${tx.status.toLowerCase()}">${tx.status}</span></td>
      <td>${formatTxReasons(tx)}</td>
    </tr>
  `).join('');
}

/** Escape HTML to prevent XSS in dynamic content. */
function escHtml(str) {
  const div = document.createElement('div');
  div.appendChild(document.createTextNode(String(str)));
  return div.innerHTML;
}

/* ─── Auto-Router ─────────────────────────── */

/** Detect page and run the right init function. */
(function autoInit() {
  const page = window.location.pathname.split('/').pop() || 'index.html';
  if (page === 'index.html'       || page === '')  initLogin();
  if (page === 'signup.html')                      initSignup();
  if (page === 'otp.html')                         initOTP();
  if (page === 'dashboard.html')                   initDashboard();
  if (page === 'transaction.html')                 initTransaction();
  if (page === 'fraud.html')                       initFraud();
})();
