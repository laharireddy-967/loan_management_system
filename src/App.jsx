// Import React hooks: loans list state, user session state, loading flag, error message.
import { useState, useEffect } from 'react';

// Import the shared Supabase client.
import supabase from './supabaseClient';

// Import the page parts.
import Auth from './components/Auth';
import LoanForm from './components/LoanForm';
import LoanList from './components/LoanList';
import Summary from './components/Summary';

// Import the stylesheet for the whole app.
import './App.css';

// The main App component: checks who is signed in, loads their loans, lays out the page.
export default function App() {
  // The signed-in user (null = nobody is signed in yet).
  const [user, setUser] = useState(null);

  // True while we check if a session already exists.
  const [checkingSession, setCheckingSession] = useState(true);

  // The list of loans fetched from Supabase (empty array at first).
  const [loans, setLoans] = useState([]);

  // True while the loans are being loaded from the database.
  const [loading, setLoading] = useState(true);

  // Error message to show if loading fails.
  const [error, setError] = useState('');

  // Function to fetch all loans for the signed-in user (the READ operation).
  async function fetchLoans() {
    try {
      // SELECT all rows from the "loans" table, newest first.
      // The database only returns rows owned by the signed-in user.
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

  // Function to sign the user out.
  async function handleSignOut() {
    await supabase.auth.signOut();
    setUser(null);
  }

  // Runs ONCE when the page first opens (empty dependency array).
  useEffect(() => {
    // Ask Supabase: is there already a signed-in session?
    supabase.auth.getSession().then(({ data }) => {
      setUser(data.session ? data.session.user : null);
      setCheckingSession(false);
    });

    // Listen for sign in / sign out events from anywhere in the app.
    const { data: listener } = supabase.auth.onAuthStateChange(
      (_event, session) => {
        setUser(session ? session.user : null);
      }
    );

    // Stop listening when the page closes.
    return () => listener.subscription.unsubscribe();
  }, []);

  // Load the loans whenever a user signs in.
  useEffect(() => {
    if (user) {
      fetchLoans();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  // While checking the session, show a simple loading note.
  if (checkingSession) {
    return (
      <main className="app">
        <p className="message">Loading...</p>
      </main>
    );
  }

  // If nobody is signed in, show the sign in / sign up page.
  if (!user) {
    return <Auth onSignedIn={() => setUser(supabase.auth.getUser())} />;
  }

  // The main page layout: header, summary cards, form, then the table.
  return (
    <main className="app">
      <header className="header header-row">
        <div>
          <h1>Loan Management System</h1>
          <p>Add, view, update and delete loans.</p>
        </div>

        {/* Show the signed-in email and a sign out button. */}
        <div className="user-box">
          <span className="user-email">{user.email}</span>
          <button className="btn-signout" onClick={handleSignOut}>
            Sign Out
          </button>
        </div>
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
