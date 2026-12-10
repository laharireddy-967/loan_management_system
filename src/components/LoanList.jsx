// Import React hooks.
import { useState, useEffect } from 'react';

// Import the shared Supabase client.
import supabase from '../supabaseClient';

// Import the EMI calculator so the table can show the EMI per loan.
import { calculateEMI } from './LoanForm';

// All status options for the "change status" dropdown.
const STATUSES = ['Pending', 'Approved', 'Rejected', 'Closed'];

// The loan list component. It receives from App:
// loans    = the full list of loans from the database
// onDelete = function to delete a loan by id
// onRefresh= function to reload the list after a change
export default function LoanList({ loans, onDelete, onRefresh }) {
  // Which status filter is selected: 'All' or one of the four statuses.
  const [filter, setFilter] = useState('All');

  // What the user typed in the search box.
  const [search, setSearch] = useState('');

  // The status we are currently updating, used to show a busy state.
  const [updatingId, setUpdatingId] = useState(null);

  // Any error message to show on screen.
  const [error, setError] = useState('');

  // When the filter or search text changes, clear any old error message.
  useEffect(() => {
    setError('');
  }, [filter, search]);

  // Change the status of a loan (the UPDATE operation).
  async function handleStatusChange(loan, newStatus) {
    // Remember which row is updating so we can show feedback.
    setUpdatingId(loan.id);
    try {
      // UPDATE the "status" column of this loan in Supabase.
      const { error: dbError } = await supabase
        .from('loans')
        .update({ status: newStatus })
        .eq('id', loan.id);

      if (dbError) throw dbError;

      // Reload the list so the new status appears.
      onRefresh();
    } catch (err) {
      setError('Could not update status. ' + err.message);
    } finally {
      setUpdatingId(null);
    }
  }

  // Delete a loan (the DELETE operation) after a confirmation popup.
  async function handleDelete(loan) {
    // Ask the user to confirm before deleting.
    const ok = window.confirm(`Delete the loan for ${loan.borrower_name}?`);
    if (!ok) return;

    try {
      // DELETE the row from the "loans" table by its id.
      const { error: dbError } = await supabase
        .from('loans')
        .delete()
        .eq('id', loan.id);

      if (dbError) throw dbError;

      // Reload the list so the deleted row disappears.
      onRefresh();
    } catch (err) {
      setError('Could not delete the loan. ' + err.message);
    }
  }

  // Build the filtered list: first by status, then by search text.
  const visibleLoans = loans
    // Keep only loans matching the selected status (or all of them).
    .filter((loan) => filter === 'All' || loan.status === filter)
    // Keep only loans whose borrower name contains the search text.
    .filter((loan) =>
      loan.borrower_name.toLowerCase().includes(search.toLowerCase())
    );

  return (
    <section className="card">
      <h2>Loans</h2>

      {/* Filter dropdown and search box side by side. */}
      <div className="toolbar">
        <label>
          Filter by status
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
          >
            <option value="All">All</option>
            {/* One option per status. */}
            {STATUSES.map((s) => (
              <option key={s} value={s}>
                {s}
              </option>
            ))}
          </select>
        </label>

        <label>
          Search by name
          <input
            type="text"
            placeholder="Type a borrower name..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
      </div>

      {/* Show any error from update/delete in red. */}
      {error && <p className="message error">{error}</p>}

      <div className="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Name</th>
              <th>Phone</th>
              <th>Amount</th>
              <th>Rate %</th>
              <th>Tenure</th>
              <th>EMI</th>
              <th>Purpose</th>
              <th>Status</th>
              <th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {/* Show a friendly row when there is nothing to display. */}
            {visibleLoans.length === 0 && (
              <tr>
                <td colSpan="9" className="empty-row">
                  No loans found.
                </td>
              </tr>
            )}

            {/* Render one row per loan. */}
            {visibleLoans.map((loan) => (
              <tr key={loan.id}>
                <td>{loan.borrower_name}</td>
                <td>{loan.phone}</td>
                <td>₹{Number(loan.amount).toLocaleString('en-IN')}</td>
                <td>{loan.interest_rate}</td>
                <td>{loan.tenure_months} mo</td>
                <td>
                  ₹{calculateEMI(loan.amount, loan.interest_rate, loan.tenure_months).toFixed(2)}
                </td>
                <td>{loan.purpose}</td>
                <td>
                  {/* Dropdown to change the status (UPDATE). */}
                  <select
                    className={'status status-' + loan.status.toLowerCase()}
                    value={loan.status}
                    disabled={updatingId === loan.id}
                    onChange={(e) => handleStatusChange(loan, e.target.value)}
                  >
                    {STATUSES.map((s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ))}
                  </select>
                </td>
                <td>
                  {/* Delete button (DELETE). */}
                  <button
                    className="btn-delete"
                    onClick={() => handleDelete(loan)}
                  >
                    Delete
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}
