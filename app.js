const app = document.getElementById('app');

const state = {
  user: null,
  checking: true,
  page: 'dashboard',
  loans: [],
  payments: [],
  loading: false,
  authMode: 'signin',
  authStep: 'form',
  authError: '',
  authSuccess: '',
  authBusy: false,
  needsVerify: false,
  resendSeconds: 0,
  email: '',
  password: '',
  confirmPassword: '',
  fullName: '',
  code: '',
  filter: 'All',
  search: '',
  sort: 'date',
  tablePage: 1,
  editingLoan: null,
  selectedLoan: null,
  confirmDelete: null,
  toast: null,
  dark: localStorage.getItem('loan-manager-theme') === 'dark',
};

let supabaseClient;

function escapeHTML(value) {
  return String(value ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#039;');
}

function currency(value) {
  return `₹${Number(value || 0).toLocaleString('en-IN', {
    maximumFractionDigits: 2,
  })}`;
}

function calculateEMI(amount, rate, months) {
  const principal = Number(amount);
  const tenure = Number(months);
  const monthlyRate = Number(rate) / 12 / 100;
  if (!principal || !tenure || principal <= 0 || tenure <= 0) return 0;
  if (monthlyRate === 0) return principal / tenure;
  const factor = Math.pow(1 + monthlyRate, tenure);
  return (principal * monthlyRate * factor) / (factor - 1);
}

function addMonths(dateValue, months) {
  if (!dateValue || !months) return '';
  const date = new Date(`${dateValue}T00:00:00`);
  date.setMonth(date.getMonth() + Number(months));
  return date.toISOString().slice(0, 10);
}

function formatDate(value) {
  if (!value) return '—';
  return new Date(`${value}T00:00:00`).toLocaleDateString('en-IN');
}

function isValidEmail(value) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function showToast(text, type = 'success') {
  state.toast = { text, type };
  render();
  window.setTimeout(() => {
    state.toast = null;
    render();
  }, 3000);
}

async function fetchLoans() {
  state.loading = true;
  render();
  try {
    const { data, error } = await supabaseClient
      .from('loans')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    state.loans = data || [];
  } catch (error) {
    showToast(`Could not load loans. ${error.message}`, 'error');
  } finally {
    state.loading = false;
    render();
  }
}

async function fetchPayments() {
  try {
    const { data, error } = await supabaseClient
      .from('payments')
      .select('*')
      .order('payment_date', { ascending: false });
    if (error) throw error;
    state.payments = data || [];
  } catch (error) {
    showToast(`Could not load payments. ${error.message}`, 'error');
  }
  render();
}

async function init() {
  const config = window.APP_CONFIG || {};
  if (!config.url || !config.key || !window.supabase) {
    app.innerHTML = `
      <main class="loading-page">
        <div class="card">
          <h1>Supabase configuration missing</h1>
          <p>Add VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY to .env.</p>
        </div>
      </main>`;
    return;
  }

  supabaseClient = window.supabase.createClient(config.url, config.key);

  try {
    const { data, error } = await supabaseClient.auth.getSession();
    if (error) throw error;
    state.user = data.session?.user || null;
  } catch (error) {
    state.authError = error.message;
  } finally {
    state.checking = false;
  }

  supabaseClient.auth.onAuthStateChange((_event, session) => {
    state.user = session?.user || null;
    if (state.user) fetchLoans();
    render();
  });

  if (state.user) fetchLoans();
  render();
}

function renderAuth() {
  if (state.authStep === 'otp') {
    app.innerHTML = `
      <main class="auth-page">
        <section class="card auth-card">
          <h1>Verify your email</h1>
          <p class="auth-help">We sent a 6-digit code to <strong>${escapeHTML(state.email)}</strong>.</p>
          <form id="otp-form">
            <label class="form-field">Verification code
              <input class="otp-input" name="code" inputmode="numeric" maxlength="6" value="${escapeHTML(state.code)}" placeholder="000000" />
            </label>
            ${state.authError ? `<p class="message error">${escapeHTML(state.authError)}</p>` : ''}
            ${state.authSuccess ? `<p class="message success">${escapeHTML(state.authSuccess)}</p>` : ''}
            <button class="btn full" type="submit" ${state.authBusy ? 'disabled' : ''}>
              ${state.authBusy ? 'Verifying...' : 'Verify Email'}
            </button>
          </form>
          <div class="auth-actions">
            <button class="link-btn" id="resend" ${state.resendSeconds > 0 || state.authBusy ? 'disabled' : ''}>
              ${state.resendSeconds > 0 ? `Resend code in ${state.resendSeconds}s` : 'Resend code'}
            </button>
            <button class="link-btn" id="change-email">Change email</button>
          </div>
        </section>
      </main>`;
    return;
  }

  app.innerHTML = `
    <main class="auth-page">
      <section class="card auth-card">
        <h1>Loan Manager</h1>
        <p class="auth-help">${state.authMode === 'signin' ? 'Sign in to manage your loans.' : 'Create an account and verify your email.'}</p>
        <form id="auth-form">
          ${state.authMode === 'signup' ? `
            <label class="form-field">Full name
              <input name="fullName" value="${escapeHTML(state.fullName)}" placeholder="Your full name" />
            </label>` : ''}
          <label class="form-field">Email
            <input name="email" type="email" value="${escapeHTML(state.email)}" placeholder="you@example.com" />
          </label>
          <label class="form-field">Password
            <input name="password" type="password" value="${escapeHTML(state.password)}" placeholder="At least 6 characters" />
          </label>
          ${state.authMode === 'signup' ? `
            <label class="form-field">Confirm password
              <input name="confirmPassword" type="password" value="${escapeHTML(state.confirmPassword)}" placeholder="Repeat password" />
            </label>` : ''}
          ${state.authError ? `<p class="message error">${escapeHTML(state.authError)}</p>` : ''}
          ${state.authSuccess ? `<p class="message success">${escapeHTML(state.authSuccess)}</p>` : ''}
          ${state.needsVerify ? `<button class="btn light full" type="button" id="send-code">Send a new verification code</button>` : ''}
          <button class="btn full" type="submit" ${state.authBusy ? 'disabled' : ''}>
            ${state.authBusy ? 'Sending...' : state.authMode === 'signin' ? 'Sign In' : 'Create Account'}
          </button>
        </form>
        <p class="auth-switch">
          ${state.authMode === 'signin' ? "Don't have an account?" : 'Already have an account?'}
          <button class="link-btn" id="switch-mode">${state.authMode === 'signin' ? 'Create one' : 'Sign in'}</button>
        </p>
      </section>
    </main>`;
}

function renderSidebar() {
  const items = [
    ['dashboard', 'Dashboard', '🏠'],
    ['loans', 'Loans', '📋'],
    ['add', 'Add Loan', '➕'],
    ['emi', 'EMI Calculator', '🧮'],
    ['payments', 'Payments', '💳'],
    ['about', 'About / Help', 'ℹ️'],
  ];

  return `
    <aside class="sidebar">
      <div>
        <div class="brand"><span>💰</span><div><strong>Loan Manager</strong><small>Simple loan tracking</small></div></div>
        <nav>
          ${items.map(([page, label, icon]) => `
            <button class="nav-item ${state.page === page ? 'active' : ''}" data-page="${page}">
              <span>${icon}</span>${label}
            </button>`).join('')}
        </nav>
      </div>
      <div class="sidebar-bottom">
        <button class="nav-item" id="toggle-theme">${state.dark ? '☀️ Light mode' : '🌙 Dark mode'}</button>
        <p class="user-email">${escapeHTML(state.user.email)}</p>
        <button class="btn light full" id="sign-out">Sign Out</button>
      </div>
    </aside>`;
}

function renderDashboard() {
  const approved = state.loans.filter((loan) => loan.status === 'Approved');
  const approvedAmount = approved.reduce((sum, loan) => sum + Number(loan.amount || 0), 0);
  const pending = state.loans.filter((loan) => loan.status === 'Pending').length;
  const closed = state.loans.filter((loan) => loan.status === 'Closed').length;
  const recent = [...state.loans].slice(0, 5);

  return `
    <section class="page">
      <div class="page-heading"><div><h1>Dashboard</h1><p>A quick view of your loan records.</p></div></div>
      <div class="summary-grid">
        <div class="summary-card"><span>Total Loans</span><strong>${state.loans.length}</strong></div>
        <div class="summary-card"><span>Approved Amount</span><strong>${currency(approvedAmount)}</strong></div>
        <div class="summary-card"><span>Pending</span><strong>${pending}</strong></div>
        <div class="summary-card"><span>Approved</span><strong>${approved.length}</strong></div>
        <div class="summary-card"><span>Closed</span><strong>${closed}</strong></div>
        <div class="summary-card"><span>Rejected</span><strong>${state.loans.filter((loan) => loan.status === 'Rejected').length}</strong></div>
      </div>
      <section class="card">
        <h2>Recent 5 loans</h2>
        ${recent.length ? recent.map((loan) => `
          <div class="recent-row">
            <strong>${escapeHTML(loan.borrower_name)}</strong>
            <span class="${`status-pill status-${String(loan.status).toLowerCase()}`}">${escapeHTML(loan.status)}</span>
            <strong>${currency(loan.amount)}</strong>
          </div>`).join('') : '<p class="empty">No loans yet.</p>'}
      </section>
    </section>`;
}

function renderLoans() {
  let visible = state.loans
    .filter((loan) => state.filter === 'All' || loan.status === state.filter)
    .filter((loan) => (loan.borrower_name || '').toLowerCase().includes(state.search.toLowerCase()));

  if (state.sort === 'amount') visible.sort((a, b) => Number(b.amount) - Number(a.amount));
  if (state.sort === 'name') visible.sort((a, b) => (a.borrower_name || '').localeCompare(b.borrower_name || ''));
  if (state.sort === 'date') visible.sort((a, b) => new Date(b.created_at) - new Date(a.created_at));

  const pageCount = Math.max(1, Math.ceil(visible.length / 10));
  state.tablePage = Math.min(state.tablePage, pageCount);
  visible = visible.slice((state.tablePage - 1) * 10, state.tablePage * 10);

  return `
    <section class="page">
      <div class="page-heading">
        <div><h1>Loans</h1><p>Search, filter, edit, and manage all loans.</p></div>
        <button class="btn light" id="export-csv">Export CSV</button>
      </div>
      <div class="card">
        <div class="toolbar">
          <label class="form-field">Filter
            <select id="filter">
              ${['All', 'Pending', 'Approved', 'Rejected', 'Closed'].map((value) => `<option ${state.filter === value ? 'selected' : ''}>${value}</option>`).join('')}
            </select>
          </label>
          <label class="form-field">Search
            <input id="search" value="${escapeHTML(state.search)}" placeholder="Borrower name" />
          </label>
          <label class="form-field">Sort
            <select id="sort">
              <option value="date" ${state.sort === 'date' ? 'selected' : ''}>Newest date</option>
              <option value="amount" ${state.sort === 'amount' ? 'selected' : ''}>Largest amount</option>
              <option value="name" ${state.sort === 'name' ? 'selected' : ''}>Borrower name</option>
            </select>
          </label>
        </div>
        <div class="table-wrap">
          <table>
            <thead><tr><th>Name</th><th>Phone</th><th>Amount</th><th>Rate</th><th>Tenure</th><th>EMI</th><th>Purpose</th><th>Due</th><th>Status</th><th>Actions</th></tr></thead>
            <tbody>
              ${visible.length ? visible.map((loan) => `
                <tr>
                  <td>${escapeHTML(loan.borrower_name)}</td>
                  <td>${escapeHTML(loan.phone)}</td>
                  <td>${currency(loan.amount)}</td>
                  <td>${escapeHTML(loan.interest_rate)}%</td>
                  <td>${escapeHTML(loan.tenure_months)} mo</td>
                  <td>${currency(calculateEMI(loan.amount, loan.interest_rate, loan.tenure_months))}</td>
                  <td>${escapeHTML(loan.purpose)}</td>
                  <td>${formatDate(addMonths(loan.start_date, loan.tenure_months))}</td>
                  <td>
                    <select class="status-pill status-${String(loan.status).toLowerCase()}" data-status-id="${loan.id}">
                      ${['Pending', 'Approved', 'Rejected', 'Closed'].map((status) => `<option ${loan.status === status ? 'selected' : ''}>${status}</option>`).join('')}
                    </select>
                  </td>
                  <td><div class="table-actions">
                    <button class="btn small light" data-view="${loan.id}">View</button>
                    <button class="btn small light" data-edit="${loan.id}">Edit</button>
                    <button class="btn small danger" data-delete="${loan.id}">Delete</button>
                  </div></td>
                </tr>`).join('') : '<tr><td colspan="10" class="empty">No loans found.</td></tr>'}
            </tbody>
          </table>
        </div>
        <div class="pagination">
          <button class="btn light" id="prev-page" ${state.tablePage <= 1 ? 'disabled' : ''}>Previous</button>
          <span>Page ${state.tablePage} of ${pageCount}</span>
          <button class="btn light" id="next-page" ${state.tablePage >= pageCount ? 'disabled' : ''}>Next</button>
        </div>
      </div>
    </section>`;
}

function renderLoanForm() {
  const loan = state.editingLoan || {};
  return `
    <section class="page">
      <div class="page-heading"><div><h1>${loan.id ? 'Edit Loan' : 'Add Loan'}</h1><p>Enter the loan details.</p></div></div>
      <form class="card" id="loan-form">
        <div class="form-grid">
          ${[
            ['borrower_name', 'Borrower name', 'text', loan.borrower_name || ''],
            ['phone', 'Phone (10 digits)', 'text', loan.phone || ''],
            ['email', 'Email', 'email', loan.email || ''],
            ['address', 'Address', 'text', loan.address || ''],
            ['amount', 'Amount', 'number', loan.amount || ''],
            ['interest_rate', 'Interest rate', 'number', loan.interest_rate ?? ''],
            ['tenure_months', 'Tenure (months)', 'number', loan.tenure_months || ''],
            ['start_date', 'Start date', 'date', loan.start_date || ''],
          ].map(([name, label, type, value]) => `
            <label class="form-field">${label}
              <input name="${name}" type="${type}" value="${escapeHTML(value)}" ${name === 'phone' ? 'maxlength="10"' : ''} />
            </label>`).join('')}
          <label class="form-field">Purpose
            <select name="purpose">
              ${['Education', 'Home', 'Vehicle', 'Business', 'Personal'].map((value) => `<option ${loan.purpose === value ? 'selected' : ''}>${value}</option>`).join('')}
            </select>
          </label>
          <label class="form-field">Notes<textarea name="notes" rows="3">${escapeHTML(loan.notes || '')}</textarea></label>
        </div>
        <div class="button-row">
          <button class="btn" type="submit">${loan.id ? 'Update Loan' : 'Add Loan'}</button>
          <button class="btn light" type="button" id="cancel-loan">Cancel</button>
        </div>
      </form>
    </section>`;
}

function renderEMI() {
  return `
    <section class="page">
      <div class="page-heading"><div><h1>EMI Calculator</h1><p>Calculate monthly repayment.</p></div></div>
      <div class="card">
        <div class="form-grid">
          <label class="form-field">Amount<input id="emi-amount" type="number" /></label>
          <label class="form-field">Rate (% per year)<input id="emi-rate" type="number" step="0.01" /></label>
          <label class="form-field">Tenure (months)<input id="emi-months" type="number" /></label>
        </div>
        <div id="emi-result" class="card">Enter values to calculate EMI.</div>
      </div>
    </section>`;
}

function renderPayments() {
  const paidByLoan = state.payments.reduce((totals, payment) => {
    totals[payment.loan_id] = (totals[payment.loan_id] || 0) + Number(payment.amount || 0);
    return totals;
  }, {});

  return `
    <section class="page">
      <div class="page-heading"><div><h1>Payments</h1><p>Record payments and see balances.</p></div></div>
      <form class="card" id="payment-form">
        <div class="form-grid">
          <label class="form-field">Loan
            <select name="loan_id">
              <option value="">Choose a loan</option>
              ${state.loans.map((loan) => `<option value="${loan.id}">${escapeHTML(loan.borrower_name)} — ${currency(loan.amount)}</option>`).join('')}
            </select>
          </label>
          <label class="form-field">Amount<input name="amount" type="number" /></label>
          <label class="form-field">Payment date<input name="payment_date" type="date" /></label>
          <label class="form-field">Note<input name="note" /></label>
        </div>
        <button class="btn" type="submit">Record Payment</button>
      </form>
      <section class="card">
        <h2>Balance per loan</h2>
        ${state.loans.map((loan) => {
          const paid = paidByLoan[loan.id] || 0;
          return `<div class="recent-row"><div><strong>${escapeHTML(loan.borrower_name)}</strong><small>Paid ${currency(paid)}</small></div><strong>Balance ${currency(Number(loan.amount) - paid)}</strong></div>`;
        }).join('') || '<p class="empty">No loans yet.</p>'}
      </section>
      <section class="card">
        <h2>Payment history</h2>
        <div class="table-wrap"><table><thead><tr><th>Loan</th><th>Amount</th><th>Date</th><th>Note</th><th>Action</th></tr></thead>
          <tbody>${state.payments.map((payment) => {
            const loan = state.loans.find((item) => String(item.id) === String(payment.loan_id));
            return `<tr><td>${escapeHTML(loan?.borrower_name || payment.loan_id)}</td><td>${currency(payment.amount)}</td><td>${formatDate(payment.payment_date)}</td><td>${escapeHTML(payment.note || '—')}</td><td><button class="btn small danger" data-payment-delete="${payment.id}">Delete</button></td></tr>`;
          }).join('') || '<tr><td colspan="5" class="empty">No payments yet.</td></tr>'}</tbody>
        </table></div>
      </section>
    </section>`;
}

function renderPage() {
  if (state.page === 'dashboard') return renderDashboard();
  if (state.page === 'loans') return renderLoans();
  if (state.page === 'add') return renderLoanForm();
  if (state.page === 'emi') return renderEMI();
  if (state.page === 'payments') return renderPayments();
  return `
    <section class="page">
      <div class="page-heading"><div><h1>About / Help</h1><p>How the app works.</p></div></div>
      <section class="card"><ol><li>Create an account and verify your email.</li><li>Add a loan with its details.</li><li>Use Loans to search, edit, view, or delete records.</li><li>Record payments in Payments.</li><li>Use EMI Calculator for repayment estimates.</li></ol></section>
    </section>`;
}

function renderApp() {
  document.documentElement.classList.toggle('dark', state.dark);
  app.innerHTML = `
    <div class="app-shell">
      ${renderSidebar()}
      <main class="main-content">${state.loading ? '<p class="empty">Loading loans...</p>' : ''}${renderPage()}</main>
      ${state.selectedLoan ? renderDetails(state.selectedLoan) : ''}
      ${state.confirmDelete ? renderConfirm() : ''}
      ${state.toast ? `<div class="toast ${state.toast.type === 'error' ? 'error' : ''}">${escapeHTML(state.toast.text)}</div>` : ''}
    </div>`;
}

function renderDetails(loan) {
  return `
    <div class="modal-backdrop" id="details-backdrop">
      <section class="card modal">
        <div class="modal-heading"><h2>Loan Details</h2><button class="btn light" id="close-details">Close</button></div>
        <div class="form-grid">
          ${[
            ['Borrower', loan.borrower_name],
            ['Phone', loan.phone],
            ['Email', loan.email || '—'],
            ['Address', loan.address || '—'],
            ['Amount', currency(loan.amount)],
            ['Interest', `${loan.interest_rate}%`],
            ['Tenure', `${loan.tenure_months} months`],
            ['Start date', formatDate(loan.start_date)],
            ['Due date', formatDate(addMonths(loan.start_date, loan.tenure_months))],
            ['Purpose', loan.purpose],
            ['Status', loan.status],
            ['Notes', loan.notes || '—'],
          ].map(([label, value]) => `<p><strong>${label}</strong><br>${escapeHTML(value)}</p>`).join('')}
        </div>
      </section>
    </div>`;
}

function renderConfirm() {
  return `
    <div class="modal-backdrop">
      <section class="card modal">
        <h2>Delete this record?</h2>
        <p>This action cannot be undone.</p>
        <div class="button-row"><button class="btn light" id="cancel-delete">Cancel</button><button class="btn danger" id="confirm-delete">Delete</button></div>
      </section>
    </div>`;
}

function render() {
  if (state.checking) {
    app.innerHTML = '<main class="loading-page"><p>Loading your account...</p></main>';
  } else if (!state.user) {
    renderAuth();
  } else {
    renderApp();
  }
}

async function handleAuthSubmit(form) {
  state.authError = '';
  state.authSuccess = '';
  state.needsVerify = false;
  state.authBusy = true;
  render();

  const data = new FormData(form);
  state.fullName = data.get('fullName') || state.fullName;
  state.email = data.get('email') || '';
  state.password = data.get('password') || '';
  state.confirmPassword = data.get('confirmPassword') || '';

  try {
    if (state.authMode === 'signup') {
      if (!state.fullName.trim()) throw new Error('Full name is required.');
      if (!isValidEmail(state.email.trim())) throw new Error('Enter a valid email.');
      if (state.password.length < 6) throw new Error('Password must be at least 6 characters.');
      if (state.password !== state.confirmPassword) throw new Error('Passwords do not match.');

      const response = await supabaseClient.auth.signUp({
        email: state.email.trim(),
        password: state.password,
        options: { data: { full_name: state.fullName.trim() } },
      });
      if (response.error) throw response.error;

      if (response.data.session) {
        state.user = response.data.session.user;
      } else {
        state.authStep = 'otp';
        state.authSuccess = `We sent a 6-digit code to ${state.email.trim()}.`;
        startResendCountdown();
      }
    } else {
      const response = await supabaseClient.auth.signInWithPassword({
        email: state.email.trim(),
        password: state.password,
      });
      if (response.error) throw response.error;
      state.user = response.data.user;
    }
  } catch (error) {
    const message = error.message || 'Authentication failed.';
    state.authError = message.toLowerCase().includes('email not confirmed')
      ? 'Please verify your email first.'
      : message;
    state.needsVerify = message.toLowerCase().includes('email not confirmed');
  } finally {
    state.authBusy = false;
    render();
  }
}

function startResendCountdown() {
  state.resendSeconds = 30;
  const timer = window.setInterval(() => {
    state.resendSeconds -= 1;
    if (state.resendSeconds <= 0) window.clearInterval(timer);
    render();
  }, 1000);
}

async function sendCode() {
  state.authBusy = true;
  state.authError = '';
  render();
  try {
    const { error } = await supabaseClient.auth.resend({
      type: 'signup',
      email: state.email.trim(),
    });
    if (error) throw error;
    state.authStep = 'otp';
    state.authSuccess = `We sent a 6-digit code to ${state.email.trim()}.`;
    startResendCountdown();
  } catch (error) {
    state.authError = `Could not send the code. ${error.message}`;
  } finally {
    state.authBusy = false;
    render();
  }
}

async function verifyCode(form) {
  const code = new FormData(form).get('code') || '';
  state.code = code;
  state.authError = '';
  if (!/^\d{6}$/.test(code)) {
    state.authError = 'Enter the 6-digit code from your email.';
    render();
    return;
  }

  state.authBusy = true;
  render();
  try {
    const { error } = await supabaseClient.auth.verifyOtp({
      email: state.email.trim(),
      token: code,
      type: 'signup',
    });
    if (error) throw error;
    const session = await supabaseClient.auth.getSession();
    state.user = session.data.session?.user || null;
  } catch (error) {
    state.authError = error.message.toLowerCase().includes('expired')
      ? 'That code has expired. Resend a new code.'
      : 'That code is not correct.';
  } finally {
    state.authBusy = false;
    render();
  }
}

async function saveLoan(form) {
  const data = new FormData(form);
  const record = {
    borrower_name: data.get('borrower_name').trim(),
    phone: data.get('phone').trim(),
    email: data.get('email').trim() || null,
    address: data.get('address').trim() || null,
    amount: Number(data.get('amount')),
    interest_rate: Number(data.get('interest_rate')),
    tenure_months: Number(data.get('tenure_months')),
    start_date: data.get('start_date'),
    purpose: data.get('purpose'),
    notes: data.get('notes').trim() || null,
  };

  if (!record.borrower_name || !/^\d{10}$/.test(record.phone)) {
    showToast('Name and a 10-digit phone number are required.', 'error');
    return;
  }
  if (record.amount < 1000 || record.interest_rate < 0 || record.interest_rate > 50 ||
      record.tenure_months < 1 || record.tenure_months > 360 || !record.start_date) {
    showToast('Check the amount, rate, tenure, and start date.', 'error');
    return;
  }

  try {
    let response;
    if (state.editingLoan) {
      response = await supabaseClient.from('loans').update(record).eq('id', state.editingLoan.id);
    } else {
      response = await supabaseClient.from('loans').insert({ ...record, status: 'Pending' });
    }
    if (response.error) throw response.error;
    state.editingLoan = null;
    state.page = 'loans';
    await fetchLoans();
    showToast('Loan saved.');
  } catch (error) {
    showToast(`Could not save the loan. ${error.message}`, 'error');
  }
}

async function savePayment(form) {
  const data = new FormData(form);
  const record = {
    loan_id: Number(data.get('loan_id')),
    amount: Number(data.get('amount')),
    payment_date: data.get('payment_date'),
    note: data.get('note').trim() || null,
  };

  if (!record.loan_id || record.amount <= 0 || !record.payment_date) {
    showToast('Choose a loan and enter a valid amount and date.', 'error');
    return;
  }

  try {
    const { error } = await supabaseClient.from('payments').insert(record);
    if (error) throw error;
    await fetchPayments();
    showToast('Payment saved.');
  } catch (error) {
    showToast(`Could not save the payment. ${error.message}`, 'error');
  }
}

async function deleteConfirmed() {
  const item = state.confirmDelete;
  state.confirmDelete = null;
  try {
    const table = item.type === 'loan' ? 'loans' : 'payments';
    const { error } = await supabaseClient.from(table).delete().eq('id', item.id);
    if (error) throw error;
    if (table === 'loans') await fetchLoans();
    else await fetchPayments();
    showToast('Deleted.');
  } catch (error) {
    showToast(`Could not delete. ${error.message}`, 'error');
  }
}

function exportCSV() {
  const headers = ['Borrower', 'Phone', 'Email', 'Amount', 'Rate', 'Tenure', 'Purpose', 'Status', 'Start Date', 'Notes'];
  const rows = state.loans.map((loan) => [
    loan.borrower_name, loan.phone, loan.email, loan.amount, loan.interest_rate,
    loan.tenure_months, loan.purpose, loan.status, loan.start_date, loan.notes,
  ]);
  const csv = [headers, ...rows].map((row) =>
    row.map((value) => `"${String(value ?? '').replaceAll('"', '""')}"`).join(',')
  ).join('\n');
  const link = document.createElement('a');
  link.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv' }));
  link.download = 'loans.csv';
  link.click();
  URL.revokeObjectURL(link.href);
}

function updateEMI() {
  const amount = document.getElementById('emi-amount')?.value;
  const rate = document.getElementById('emi-rate')?.value;
  const months = document.getElementById('emi-months')?.value;
  const emi = calculateEMI(amount, rate, months);
  const result = document.getElementById('emi-result');
  if (result) {
    result.innerHTML = emi
      ? `<strong>Monthly EMI: ${currency(emi)}</strong><br>Total payment: ${currency(emi * Number(months))}`
      : 'Enter values to calculate EMI.';
  }
}

app.addEventListener('submit', async (event) => {
  event.preventDefault();
  if (event.target.id === 'auth-form') await handleAuthSubmit(event.target);
  if (event.target.id === 'otp-form') await verifyCode(event.target);
  if (event.target.id === 'loan-form') await saveLoan(event.target);
  if (event.target.id === 'payment-form') await savePayment(event.target);
});

app.addEventListener('click', async (event) => {
  const target = event.target;
  if (target.dataset.page) {
    state.page = target.dataset.page;
    state.editingLoan = null;
    if (state.page === 'payments') await fetchPayments();
    render();
  }
  if (target.id === 'switch-mode') {
    state.authMode = state.authMode === 'signin' ? 'signup' : 'signin';
    state.authError = '';
    state.authSuccess = '';
    render();
  }
  if (target.id === 'send-code') await sendCode();
  if (target.id === 'resend') await sendCode();
  if (target.id === 'change-email') {
    state.authStep = 'form';
    state.authError = '';
    state.authSuccess = '';
    render();
  }
  if (target.id === 'sign-out') {
    await supabaseClient.auth.signOut();
    state.user = null;
    render();
  }
  if (target.id === 'toggle-theme') {
    state.dark = !state.dark;
    localStorage.setItem('loan-manager-theme', state.dark ? 'dark' : 'light');
    render();
  }
  if (target.id === 'cancel-loan') {
    state.editingLoan = null;
    state.page = 'loans';
    render();
  }
  if (target.dataset.edit) {
    state.editingLoan = state.loans.find((loan) => String(loan.id) === target.dataset.edit);
    state.page = 'add';
    render();
  }
  if (target.dataset.view) {
    state.selectedLoan = state.loans.find((loan) => String(loan.id) === target.dataset.view);
    render();
  }
  if (target.dataset.delete) {
    state.confirmDelete = { type: 'loan', id: target.dataset.delete };
    render();
  }
  if (target.dataset.paymentDelete) {
    state.confirmDelete = { type: 'payment', id: target.dataset.paymentDelete };
    render();
  }
  if (target.id === 'confirm-delete') await deleteConfirmed();
  if (target.id === 'cancel-delete') {
    state.confirmDelete = null;
    render();
  }
  if (target.id === 'close-details' || target.id === 'details-backdrop') {
    state.selectedLoan = null;
    render();
  }
  if (target.id === 'export-csv') exportCSV();
  if (target.id === 'prev-page') {
    state.tablePage -= 1;
    render();
  }
  if (target.id === 'next-page') {
    state.tablePage += 1;
    render();
  }
});

app.addEventListener('change', async (event) => {
  if (event.target.id === 'filter') {
    state.filter = event.target.value;
    state.tablePage = 1;
    render();
  }
  if (event.target.id === 'sort') {
    state.sort = event.target.value;
    state.tablePage = 1;
    render();
  }
  if (event.target.dataset.statusId) {
    try {
      const { error } = await supabaseClient
        .from('loans')
        .update({ status: event.target.value })
        .eq('id', event.target.dataset.statusId);
      if (error) throw error;
      await fetchLoans();
      showToast('Status updated.');
    } catch (error) {
      showToast(`Could not update status. ${error.message}`, 'error');
    }
  }
});

app.addEventListener('input', (event) => {
  if (event.target.id === 'search') {
    const value = event.target.value;
    state.search = event.target.value;
    state.tablePage = 1;
    render();
    const search = document.getElementById('search');
    search.focus();
    search.setSelectionRange(value.length, value.length);
  }
  if (['emi-amount', 'emi-rate', 'emi-months'].includes(event.target.id)) updateEMI();
});

init();
