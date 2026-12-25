// Sign in and sign up. The shop has no separate account: this is the same
// ReRest account people use on the restroom finder.
// The server checks the password and answers with a cookie that keeps the person signed in.
import { useState } from 'react';
import { Navigate, useLocation } from 'react-router-dom';
import { logIn, signUp } from '../api';
import { checkLogIn, checkSignUp } from '../../shared/validate';
import { demoUsers } from '../../shared/demo-users';
import { usePageInfo } from '../utils/usePageInfo';

// The demo buttons only show while developing (npm run dev).
// In the built site DEV is false, so the demo accounts are not even in the code.
const shownDemoUsers = import.meta.env.DEV ? demoUsers : [];

// onSignIn tells App who it is. Then this page sends the person back to where they came from.
export default function SignInPage({ user, onSignIn }) {
  usePageInfo('Sign in', { isPrivate: true });
  const location = useLocation();
  const cameFrom = location.state && location.state.from ? location.state.from : '/';

  const [mode, setMode] = useState('signin'); // 'signin' or 'signup'
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [isSending, setIsSending] = useState(false);

  // Switch between the Sign Up and Sign In tabs.
  function switchMode(newMode) {
    setMode(newMode);
    setError('');
  }

  // Fills the form with a demo account so it is quick to test.
  function fillDemoAccount(account) {
    setMode('signin');
    setEmail(account.email);
    setPassword(account.password);
    setError('');
  }

  async function handleSubmit(event) {
    event.preventDefault(); // stop the browser from reloading the page
    setError('');

    // Check the form first. If something is wrong, show it and do not send anything.
    const problem = mode === 'signin' ? checkLogIn(email, password) : checkSignUp(name, email, password);
    if (problem) {
      setError(problem);
      return;
    }

    setIsSending(true);

    try {
      let data;
      if (mode === 'signin') {
        data = await logIn(email.trim(), password);
      } else {
        data = await signUp(name.trim(), email.trim(), password);
      }
      onSignIn(data.user);
    } catch (err) {
      // For example "Email or password is not correct."
      setError(err.message);
      setIsSending(false);
    }
  }

  if (user) {
    return <Navigate to={cameFrom} replace />;
  }

  return (
    <section className="signin-page">
      <h1 className="visually-hidden">{mode === 'signin' ? 'Sign in' : 'Sign up'}</h1>
      {cameFrom === '/bag' && <p className="signin-message">Sign in to check out. Your bag is saved.</p>}

      {/* Tabs above the form */}
      <div className="signin-tabs">
        <button
          className={mode === 'signup' ? 'signin-tab signin-tab-active' : 'signin-tab'}
          aria-pressed={mode === 'signup'}
          onClick={() => switchMode('signup')}
        >
          Sign Up
        </button>
        <button
          className={mode === 'signin' ? 'signin-tab signin-tab-active' : 'signin-tab'}
          aria-pressed={mode === 'signin'}
          onClick={() => switchMode('signin')}
        >
          Sign In
        </button>
      </div>

      <div className="signin-card">
        {/* noValidate: our own checks show the messages, not the browser pop-ups */}
        <form className="form" onSubmit={handleSubmit} noValidate>
          {/* Name is only needed to sign up */}
          {mode === 'signup' && (
            <div className="field">
              <label htmlFor="name">Name</label>
              <input
                id="name"
                type="text"
                autoComplete="name"
                placeholder="Enter your name"
                value={name}
                onChange={(event) => setName(event.target.value)}
                required
              />
            </div>
          )}

          <div className="field">
            <label htmlFor="email">Email</label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              placeholder="Enter your email here"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
            />
          </div>

          <div className="field">
            <label htmlFor="password">Password</label>
            <input
              id="password"
              type="password"
              autoComplete={mode === 'signup' ? 'new-password' : 'current-password'}
              placeholder={mode === 'signup' ? 'At least 8 characters, with a letter and a number' : 'Enter your password'}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
            />
          </div>

          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}

          <button className="btn btn-primary btn-full btn-large" type="submit" disabled={isSending}>
            {isSending && 'Please wait...'}
            {!isSending && (mode === 'signin' ? 'Sign In' : 'Create account')}
          </button>
        </form>

        <p className="signin-note">One ReRest account works for the restroom finder and the shop.</p>
      </div>

      {/* Quick buttons that fill in a demo account */}
      {shownDemoUsers.length > 0 && (
        <div className="demo-box">
          <p className="demo-title">Demo accounts (only on this computer)</p>
          <div className="demo-buttons">
            {shownDemoUsers.map((account) => (
              <button key={account.email} className="btn btn-secondary" onClick={() => fillDemoAccount(account)}>
                {account.role === 'admin' ? 'Admin' : 'Customer'}: {account.email}
              </button>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
