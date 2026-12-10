// Import React hooks: useState stores form data, useEffect runs code when data changes.
import { useState, useEffect } from 'react';

// Import the shared Supabase client.
import supabase from '../supabaseClient';

// List of purposes shown in the dropdown.
const PURPOSES = ['Education', 'Home', 'Vehicle', 'Business', 'Personal'];

// Function that calculates the monthly EMI using the standard loan formula.
// Formula: r = annualRate / 12 / 100 (monthly interest rate)
//          EMI = P * r * (1+r)^n / ((1+r)^n - 1)
// P = loan amount, r = monthly rate, n = tenure in months.
// If the rate is 0, the EMI is simply the amount divided by the months.
export function calculateEMI(amount, annualRate, months) {
  // Convert inputs to numbers in case they come as strings.
  const P = Number(amount);
  const n = Number(months);
  const r = Number(annualRate) / 12 / 100;

  // Return 0 when the inputs are not valid numbers yet.
  if (!P || !n || P <= 0 || n <= 0) return 0;

  // If rate is 0 there is no interest, so just split the amount evenly.
  if (r === 0) return P / n;

  // (1+r)^n
  const factor = Math.pow(1 + r, n);

  // The EMI formula.
  return (P * r * factor) / (factor - 1);
}

// The Add Loan form component. It receives one function from App:
// onSaved = called after a loan is added successfully (so the list refreshes).
export default function LoanForm({ onSaved }) {
  // All form field values are stored in one state object.
  const [form, setForm] = useState({
    borrower_name: '',
    phone: '',
    amount: '',
    interest_rate: '',
    tenure_months: '',
    purpose: 'Education',
  });

  // Validation error message shown in red under the form (empty = no error).
  const [error, setError] = useState('');

  // Success message shown in green after saving.
  const [success, setSuccess] = useState('');

  // Becomes true while the form is being saved (disables the button).
  const [saving, setSaving] = useState(false);

  // The live EMI is recalculated every time any form field changes.
  const emi = calculateEMI(form.amount, form.interest_rate, form.tenure_months);

  // Update the state when the user types in any input field.
  function handleChange(event) {
    // event.target.name is the field name, value is what the user typed.
    setForm({ ...form, [event.target.name]: event.target.value });
  }

  // Runs after every render; clears old messages when the user types again.
  useEffect(() => {
    setError('');
    setSuccess('');
  }, [form]);

  // Called when the form is submitted.
  async function handleSubmit(event) {
    // Stop the browser from reloading the page.
    event.preventDefault();

    // --- Simple validation checks ---
    // Name and phone must not be empty.
    if (!form.borrower_name.trim() || !form.phone.trim()) {
      setError('Borrower name and phone are required.');
      return;
    }
    // Amount must be a number of at least 1000.
    if (!form.amount || Number(form.amount) < 1000) {
      setError('Loan amount must be at least 1000.');
      return;
    }
    // Interest rate and tenure must not be negative.
    if (Number(form.interest_rate) < 0) {
      setError('Interest rate cannot be negative.');
      return;
    }
    if (!form.tenure_months || Number(form.tenure_months) <= 0) {
      setError('Tenure must be a positive number of months.');
      return;
    }

    // Start saving: show that the button is busy.
    setSaving(true);
    try {
      // INSERT the new loan into the Supabase "loans" table.
      // Numbers are converted from strings before saving.
      const { error: dbError } = await supabase.from('loans').insert({
        borrower_name: form.borrower_name.trim(),
        phone: form.phone.trim(),
        amount: Number(form.amount),
        interest_rate: Number(form.interest_rate),
        tenure_months: Number(form.tenure_months),
        purpose: form.purpose,
        status: 'Pending', // every new loan starts as Pending
      });

      // Supabase returns an error object instead of throwing, so check it.
      if (dbError) throw dbError;

      // Show a success message and reset the form fields.
      setSuccess('Loan added successfully!');
      setForm({
        borrower_name: '',
        phone: '',
        amount: '',
        interest_rate: '',
        tenure_months: '',
        purpose: 'Education',
      });

      // Tell App to reload the loan list.
      onSaved();
    } catch (err) {
      // If anything went wrong, show a simple error message.
      setError('Could not save the loan. ' + err.message);
    } finally {
      // Always stop the "saving" state, success or failure.
      setSaving(false);
    }
  }

  // The form layout: a grid of labelled inputs plus the live EMI box.
  return (
    <section className="card">
      <h2>Add New Loan</h2>

      <form onSubmit={handleSubmit}>
        <div className="form-grid">
          <label>
            Borrower Name *
            <input
              name="borrower_name"
              value={form.borrower_name}
              onChange={handleChange}
              placeholder="Full name"
            />
          </label>

          <label>
            Phone *
            <input
              name="phone"
              value={form.phone}
              onChange={handleChange}
              placeholder="Phone number"
            />
          </label>

          <label>
            Loan Amount (min 1000) *
            <input
              name="amount"
              type="number"
              min="1000"
              value={form.amount}
              onChange={handleChange}
              placeholder="e.g. 500000"
            />
          </label>

          <label>
            Interest Rate (% per year)
            <input
              name="interest_rate"
              type="number"
              step="0.01"
              value={form.interest_rate}
              onChange={handleChange}
              placeholder="e.g. 8.5"
            />
          </label>

          <label>
            Tenure (months)
            <input
              name="tenure_months"
              type="number"
              value={form.tenure_months}
              onChange={handleChange}
              placeholder="e.g. 60"
            />
          </label>

          <label>
            Purpose
            <select name="purpose" value={form.purpose} onChange={handleChange}>
              {/* Render one option per purpose in the list. */}
              {PURPOSES.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </label>
        </div>

        {/* Live EMI preview, updates as the user types. */}
        <div className="emi-box">
          <span>Estimated Monthly EMI</span>
          <strong>{emi > 0 ? '₹' + emi.toFixed(2) : '—'}</strong>
        </div>

        {/* Show the error message in red if there is one. */}
        {error && <p className="message error">{error}</p>}
        {/* Show the success message in green if there is one. */}
        {success && <p className="message success">{success}</p>}

        <button type="submit" disabled={saving}>
          {saving ? 'Saving...' : 'Add Loan'}
        </button>
      </form>
    </section>
  );
}
