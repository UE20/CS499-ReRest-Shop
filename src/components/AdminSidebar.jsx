// Left menu on the admin pages. Same look as the ReRest admin panel.
import { Link, NavLink } from 'react-router-dom';
import Icon from './Icon';
import { imageUrl } from '../utils/imageUrl';

// NavLink knows if its page is open. The open section looks selected.
const linkClass = ({ isActive }) => (isActive ? 'admin-link admin-link-active' : 'admin-link');

export default function AdminSidebar() {
  return (
    <aside className="admin-sidebar">
      <Link className="admin-logo" to="/" aria-label="ReRest Shop home">
        <img src={imageUrl('images/logo-navy.svg')} alt="ReRest" />
      </Link>

      <p className="admin-label">ADMIN PANEL</p>

      <nav className="admin-nav" aria-label="Admin">
        <NavLink className={linkClass} to="/admin/products">
          <Icon name="store" size={20} />
          Products
        </NavLink>
        <NavLink className={linkClass} to="/admin/orders">
          <Icon name="receipt" size={20} />
          Orders
        </NavLink>
        <NavLink className={linkClass} to="/admin/discounts">
          <Icon name="tag" size={20} />
          Discount codes
        </NavLink>
      </nav>

      {/* Leave the admin panel */}
      <Link className="admin-back" to="/">
        Back to shop ›
      </Link>
    </aside>
  );
}
