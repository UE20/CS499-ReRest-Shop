// The round avatar for a signed-in user, with a small menu under it.
// Same idea as the profile menu on the ReRest site.
import { useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Icon from './Icon';

// "Abdo Ey" -> "AE"
function getInitials(name) {
  const words = name.trim().split(' ');
  let initials = '';
  words.forEach((word) => {
    if (word !== '') {
      initials += word[0];
    }
  });
  return initials.slice(0, 2).toUpperCase();
}

export default function AccountMenu({ user, onSignOut }) {
  // true when the menu is open
  const [isOpen, setIsOpen] = useState(false);

  const buttonRef = useRef(null);

  function close() {
    setIsOpen(false);
  }

  // Escape closes the menu and puts the keyboard back on the button.
  function handleKeyDown(event) {
    if (event.key === 'Escape' && isOpen) {
      close();
      buttonRef.current.focus();
    }
  }

  // The Tab key left the menu, so close it.
  function handleBlur(event) {
    if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) {
      close();
    }
  }

  // Close the menu and sign out.
  function handleLogOutClick() {
    close();
    onSignOut();
  }

  return (
    <div className="account" onKeyDown={handleKeyDown} onBlur={handleBlur}>
      <button
        ref={buttonRef}
        className="account-button"
        onClick={() => setIsOpen(!isOpen)}
        aria-expanded={isOpen}
        aria-label={getInitials(user.name) + ', Account menu'}
      >
        <span className="avatar">{getInitials(user.name)}</span>
        <Icon name="chevronDown" size={18} />
      </button>

      {isOpen && (
        <>
          {/* Clicking anywhere outside the menu closes it */}
          <div className="menu-backdrop" onClick={close} />

          <div className="account-menu">
            <div className="account-info">
              <span className="avatar avatar-large">{getInitials(user.name)}</span>
              <div>
                <p className="account-name">{user.name}</p>
                <p className="account-email">{user.email}</p>
              </div>
            </div>

            {/* Menu links */}
            <Link className="menu-item" to="/orders" onClick={close}>
              <Icon name="receipt" size={20} />
              My orders
            </Link>

            {/* Only admins see the admin panel link */}
            {user.role === 'admin' && (
              <Link className="menu-item" to="/admin/products" onClick={close}>
                <Icon name="shield" size={20} />
                <span>
                  Admin panel
                  <span className="menu-item-note">Shown only to admins</span>
                </span>
              </Link>
            )}

            <button className="menu-item menu-item-danger" onClick={handleLogOutClick}>
              <Icon name="logout" size={20} />
              Log out
            </button>
          </div>
        </>
      )}
    </div>
  );
}
