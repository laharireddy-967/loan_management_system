// Import React hook for the form fields.
import { useState } from 'react';

// Import the shared Supabase client.
import supabase from '../supabaseClient';

// The sign in / sign up page. It receives one function from App:
// onSignedIn = called after the user is signed in (so App loads the loans).
export default function Auth({ onSignedIn }) {
  // Toggle between the Sign In and Sign Up views.
  const [mode, setMode] = useState('signin');

  // Which step we are on: 'form' (email + password) or 'otp' (enter the code).
  const [step, setStep] = useState('form');

  // Form fields: email, password, and the 6-digit code from the email.
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [otp, setOtp] = useState('');

  // Error message shown in red, success message shown in green.
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  // Becomes true while a request is being sent (disables the buttons).
  const [busy, setBusy] = useState(false);

  // Called when the email + password form is submitted.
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
        const { data, error: dbError } = await supabase.auth.signUp({
          email: email.trim(),
          password: password,
        });

        if (dbError) throw dbError;

        // If there is no session yet, Supabase sent a confirmation code
        // to the email address and the user must enter it (OTP step).
        if (!data.session) {
          setStep('otp');
          setSuccess('We sent a 6-digit code to your email. Enter it below to verify your address.');
        } else {
          // Email confirmation is not required, so the user is signed in already.
          setSuccess('Account created! Signing you in...');
          onSignedIn();
        }
      } else {
        // Sign in to an existing account with email and password.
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

  // Called when the user submits the 6-digit code (the OTP step).
  async function handleVerifyOtp(event) {
    event.preventDefault();

    // The code must not be empty.
    if (!otp.trim()) {
      setError('Please enter the code from your email.');
      return;
    }

    setBusy(true);
    setError('');
    try {
      // Check the code with Supabase. If it matches, the email is
      // confirmed and the user is signed in.
      const { error: dbError } = await supabase.auth.verifyOtp({
        email: email.trim(),
        token: otp.trim(),
        type: 'signup', // the code came from the sign up email
      });

      if (dbError) throw dbError;

      // The email is now verified and the session is active.
      onSignedIn();
    } catch (err) {
      // Give friendly messages for the most common code problems.
      const msg = (err.message || '').toLowerCase();
      if (msg.includes('expired')) {
        setError('That code has expired. Use "Resend code" below and try the new one.');
      } else if (msg.includes('invalid') || msg.includes('not found')) {
        setError('That code is not correct. Check the email again and retype it.');
      } else {
        setError('That code did not work. ' + err.message);
      }
    } finally {
      setBusy(false);
    }
  }

  // Send a fresh code to the same email address.
  async function handleResend() {
    setBusy(true);
    setError('');
    setSuccess('');
    try {
      const { error: dbError } = await supabase.auth.resend({
        type: 'signup',
        email: email.trim(),
      });

      if (dbError) throw dbError;

      setSuccess('A new code has been sent to your email.');
    } catch (err) {
      setError('Could not resend the code. ' + err.message);
    } finally {
      setBusy(false);
    }
  }

  // Go back from the code step to the sign up form.
  function backToForm() {
    setStep('form');
    setOtp('');
    setError('');
    setSuccess('');
  }

  // Switch between Sign In and Sign Up and clear the messages.
  function switchMode() {
    setMode(mode === 'signin' ? 'signup' : 'signin');
    setError('');
    setSuccess('');
  }

  // --- Step 2: the user is typing the 6-digit code from their email. ---
  if (step === 'otp') {
    return (
      <main className="app">
        <header className="header">
          <h1>Loan Management System</h1>
          <p>Confirm your email to finish creating your account.</p>
        </header>

        <section className="card auth-card">
          <h2>Enter Verification Code</h2>
          <p className="otp-hint">
            We sent a confirmation email to <strong>{email}</strong>. Check
            your inbox (and spam folder).
            <br />
            <strong>Option 1:</strong> if the email shows a 6-digit code, type
            it below and click Verify Email.
            <br />
            <strong>Option 2:</strong> if the email shows a confirmation link
            instead, just click that link — you will be signed in
            automatically.
          </p>

          <form onSubmit={handleVerifyOtp}>
            <label>
              Verification code
              <input
                type="text"
                value={otp}
                onChange={(e) => setOtp(e.target.value)}
                placeholder="e.g. 482913"
                inputMode="numeric"
                maxLength="6"
              />
            </label>

            {error && <p className="message error">{error}</p>}
            {success && <p className="message success">{success}</p>}

            <button type="submit" disabled={busy}>
              {busy ? 'Checking...' : 'Verify Email'}
            </button>
          </form>

          <p className="auth-switch">
            Did not get the code?{' '}
            <button className="btn-link" onClick={handleResend} disabled={busy}>
              Resend code
            </button>
          </p>
          <p className="auth-switch">
            <button className="btn-link" onClick={backToForm}>
              Back to sign up
            </button>
          </p>
        </section>
      </main>
    );
  }

  // --- Step 1: the normal sign in / sign up form. ---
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

        {mode === 'signup' && (
          <p className="otp-hint">
            After creating your account, we will email you a 6-digit code to
            verify your address.
          </p>
        )}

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
