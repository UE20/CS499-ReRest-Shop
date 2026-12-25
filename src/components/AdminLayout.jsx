// Wraps every admin page: the sidebar on the left and the page on the right.
// The admin page itself comes in as "children".
import AdminSidebar from './AdminSidebar';

export default function AdminLayout({ children }) {
  return (
    <div className="admin-layout">
      <AdminSidebar />
      <main id="content" className="admin-content" tabIndex={-1}>{children}</main>
    </div>
  );
}
