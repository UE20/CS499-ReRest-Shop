// Shown if someone who is not an admin tries to open an admin page.
// Guests get a Sign in button, because the admin may just need to sign in first.
export default function AccessDeniedPage({ user, userLoading, onNavigate, onLoginClick }) {
  // Right after a refresh we do not know yet who is signed in.
  if (userLoading) {
    return <p className="container section muted">Loading...</p>;
  }

  return (
    <section className="container section">
      <div className="empty-state">
        <h1 className="page-title">Admin access required</h1>
        {user ? (
          <p className="muted">Your account cannot open this page.</p>
        ) : (
          <p className="muted">Please sign in with an admin account.</p>
        )}
        {user ? (
          <button className="btn btn-primary" onClick={() => onNavigate('/')}>
            Back to shop
          </button>
        ) : (
          <button className="btn btn-primary" onClick={onLoginClick}>
            Sign in
          </button>
        )}
      </div>
    </section>
  );
}
