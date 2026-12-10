// Import React hooks: loans list state, loading flag, error message.
import { useState, useEffect } from 'react';

// Import the shared Supabase client.
import supabase from './supabaseClient';

// Import the three parts of the page.
import LoanForm from './components/LoanForm';
import LoanList from './components/LoanList';
import Summary from './components/Summary';
// Import the stylesheet for the whole app.
import './App.css';

// The main App component: loads loans, passes them to the child components.
export default function App() {
  // The list of loans fetched from Supabase (empty array at first).
  const [loans, setLoans] = useState([]);

  // True while the loans are being loaded from the database.
  const [loading, setLoading] = useState(true);

  // Error message to show if loading fails.
  const [error, setError] = useState('');

  // Function to fetch all loans from Supabase (the READ operation).
  async function fetchLoans() {
    try {
      // SELECT all rows from the "loans" table, newest first.
      const { data, error: dbError } = await supabase
        .from('loans')
        .select('*')
        .order('created_at', { ascending: false });

      // Supabase returns errors in an object instead of throwing.
      if (dbError) throw dbError;

      // Save the fetched rows into state so the page re-renders.
      setLoans(data || []);
      setError('');
    } catch (err) {
      // Show a simple error message if the fetch failed.
      setError('Could not load loans. ' + err.message);
    } finally {
      // Loading is finished either way.
      setLoading(false);
    }
  }

  // Runs ONCE when the page first opens (empty dependency array).
  useEffect(() => {
    fetchLoans();
  }, []);

  // The page layout: header, summary cards, form, then the table.
  return (
    <main className="app">
      <header className="header">
        <h1>Loan Management System</h1>
        <p>Add, view, update and delete loans.</p>
      </header>

      {/* Show a loading note while fetching. */}
      {loading && <p className="message">Loading loans...</p>}
      {/* Show an error if loading failed. */}
      {error && <p className="message error">{error}</p>}

      {/* Summary cards at the top. */}
      <Summary loans={loans} />

      {/* Add Loan form. fetchLoans is passed so the list refreshes after saving. */}
      <LoanForm onSaved={fetchLoans} />

      {/* Loan table. fetchLoans is passed so the table refreshes after update/delete. */}
      <LoanList loans={loans} onDelete={fetchLoans} onRefresh={fetchLoans} />
    </main>
  );
}
