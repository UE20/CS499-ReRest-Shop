// Shown when the link does not match any page.
export default function NotFoundPage({ onNavigate }) {
  return (
    <section className="container section">
      <div className="empty-state">
        <h1 className="page-title">Page not found</h1>
        <p className="muted">This link does not go to a page in the shop.</p>
        <button className="btn btn-primary" onClick={() => onNavigate('/')}>
          Back to shop
        </button>
      </div>
    </section>
  );
}
