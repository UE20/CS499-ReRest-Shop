// Left menu on the admin pages. Same look as the ReRest admin panel.
import Icon from './Icon';
import { imageUrl } from '../utils/imageUrl';

export default function AdminSidebar({ activeSection, onNavigate }) {
  return (
    <aside className="admin-sidebar">
      <button className="admin-logo" onClick={() => onNavigate('/')} aria-label="ReRest Shop home">
        <img src={imageUrl('images/logo-navy.svg')} alt="ReRest" />
      </button>

      <p className="admin-label">ADMIN PANEL</p>

      {/* The open section gets admin-link-active so it looks selected */}
      <nav className="admin-nav" aria-label="Admin">
        <button
          className={activeSection === 'products' ? 'admin-link admin-link-active' : 'admin-link'}
          onClick={() => onNavigate('/admin/products')}
        >
          <Icon name="store" size={20} />
          Products
        </button>
        <button
          className={activeSection === 'orders' ? 'admin-link admin-link-active' : 'admin-link'}
          onClick={() => onNavigate('/admin/orders')}
        >
          <Icon name="receipt" size={20} />
          Orders
        </button>
        <button
          className={activeSection === 'discounts' ? 'admin-link admin-link-active' : 'admin-link'}
          onClick={() => onNavigate('/admin/discounts')}
        >
          <Icon name="tag" size={20} />
          Discount codes
        </button>
      </nav>

      {/* Leave the admin panel */}
      <button className="admin-back" onClick={() => onNavigate('/')}>
        Back to shop ›
      </button>
    </aside>
  );
}
