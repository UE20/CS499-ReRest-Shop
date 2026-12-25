// Shown when the link does not match any page.
import { Link } from 'react-router-dom';
import { usePageInfo } from '../utils/usePageInfo';

export default function NotFoundPage() {
  usePageInfo('Page not found', { isPrivate: true });

  return (
    <section className="container section">
      <div className="empty-state">
        <h1 className="page-title">Page not found</h1>
        <p className="muted">This link does not go to a page in the shop.</p>
        <Link className="btn btn-primary" to="/">
          Back to shop
        </Link>
      </div>
    </section>
  );
}
