// The Summary component shows four cards at the top of the page.
// It receives the full list of loans and calculates the numbers itself.
export default function Summary({ loans }) {
  // Total number of loans.
  const totalLoans = loans.length;

  // Total amount lent: add up amounts of APPROVED loans only.
  const totalAmountLent = loans
    .filter((loan) => loan.status === 'Approved')
    .reduce((sum, loan) => sum + Number(loan.amount), 0);

  // Count of loans still Pending.
  const pendingCount = loans.filter((loan) => loan.status === 'Pending').length;

  // Count of loans Closed.
  const closedCount = loans.filter((loan) => loan.status === 'Closed').length;

  // The four cards, each showing a label and a value.
  return (
    <section className="summary">
      <div className="summary-card">
        <span className="summary-label">Total Loans</span>
        <span className="summary-value">{totalLoans}</span>
      </div>
      <div className="summary-card">
        <span className="summary-label">Total Amount Lent (Approved)</span>
        <span className="summary-value">₹{totalAmountLent.toLocaleString('en-IN')}</span>
      </div>
      <div className="summary-card">
        <span className="summary-label">Pending Loans</span>
        <span className="summary-value">{pendingCount}</span>
      </div>
      <div className="summary-card">
        <span className="summary-label">Closed Loans</span>
        <span className="summary-value">{closedCount}</span>
      </div>
    </section>
  );
}
