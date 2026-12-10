// Import React hook for the form fields.
import { useState } from 'react';

// Import the shared Supabase client.
import supabase from '../supabaseClient';

// The sign in / sign up page. It receives one function from App:
// onSignedIn = called after the user is signed in (so App loads the loans).
export default function Auth({ onSignedIn }) {
  // Toggle between the Sign In and Sign Up views.
  const [mode, setMode] = useState('signin');

  // Email and password typed by the user.
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  // Error message shown in red, success message shown in green.
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Becomes true while the request is being sent (disables the button).
  const [busy, setBusy] = useState(false);

  // Called when the form is submitted.
  async function handleSubmit(event) {
    // Stop the browser from reloading the page.
    event.preventDefault();

    // Basic validation: both fields must be filled.
    if (!email.trim() || !password) {
      setError('Please enter an email and a password.');
      return;
    }
    // Sign up passwords must be at least 6 characters (Supabase rule).
    if (mode === 'signup' && password.length < 6) {
      setError('Password must be at least 6 characters long.');
      return;
    }

    setBusy(true);
    setError('');
    setSuccess('');
    try {
      if (mode === 'signup') {
        // Create a new account with email and password.
        const { error: dbError } = await supabase.auth.signUp({
          email: email.trim(),
          password: password,
        });

        if (dbError) throw dbError;

        // Email confirmation is off, so the user is signed in right away.
        setSuccess('Account created! Signing you in...');
        onSignedIn();
      } else {
        // Sign in to an existing account.
        const { error: dbError } = await supabase.auth.signInWithPassword({
          email: email.trim(),
          password: password,
        });

        if (dbError) throw dbError;

        // Tell App that the user is signed in.
        onSignedIn();
      }
    } catch (err) {
      // Show a simple error message (wrong password, email already used, etc).
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  // Switch between Sign In and Sign Up and clear the messages.
  function switchMode() {
    setMode(mode === 'signin' ? 'signup' : 'signin');
    setError('');
    setSuccess('');
  }

  return (
    <main className="app">
      <header className="header">
        <h1>Loan Management System</h1>
        <p>Sign in to manage your loans.</p>
      </header>

      <section className="card auth-card">
        <h2>{mode === 'signin' ? 'Sign In' : 'Create Account'}</h2>

        <form onSubmit={handleSubmit}>
          <label>
            Email
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="you@example.com"
            />
          </label>

          <label>
            Password
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Your password"
            />
          </label>

          {/* Red error message when something goes wrong. */}
          {error && <p className="message error">{error}</p>}
          {/* Green message after a successful sign up. */}
          {success && <p className="message success">{success}</p>}

          <button type="submit" disabled={busy}>
            {busy ? 'Please wait...' : mode === 'signin' ? 'Sign In' : 'Create Account'}
          </button>
        </form>

        {/* Link to switch between the two modes. */}
        <p className="auth-switch">
          {mode === 'signin'
            ? "Don't have an account?"
            : 'Already have an account?'}{' '}
          <button className="btn-link" onClick={switchMode}>
            {mode === 'signin' ? 'Create one' : 'Sign in'}
          </button>
        </p>
      </section>
    </main>
  );
}
