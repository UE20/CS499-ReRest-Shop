// If a page crashes, this shows a message instead of an empty white page.
// React only offers this with a class component.
import { Component } from 'react';

export default class ErrorBoundary extends Component {
  state = { hasError: false };

  static getDerivedStateFromError() {
    return { hasError: true };
  }

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }
    return (
      <main>
        <section className="container section">
          <div className="empty-state">
            <h1 className="page-title">Something went wrong</h1>
            <p className="muted">Your bag is saved. Please open the shop again.</p>
            <a className="btn btn-primary" href={import.meta.env.BASE_URL}>
              Open the shop
            </a>
          </div>
        </section>
      </main>
    );
  }
}
