// Top bar on every customer page. It has the same look as the ReRest header:
// logo on the left, then the bag and the Login button (or the avatar) on the right.
import { Link } from 'react-router-dom';
import Icon from './Icon';
import AccountMenu from './AccountMenu';
import BagNote from './BagNote';
import SignInLink from './SignInLink';
import { imageUrl } from '../utils/imageUrl';

export default function Header({ user, bagCount, addedCount, onSignOut }) {
  return (
    <header className="site-header">
      <div className="container header-inner">
        {/* Logo goes back to the shop home */}
        <Link className="brand" to="/" aria-label="ReRest Shop home">
          <img className="brand-logo" src={imageUrl('images/logo-navy.svg')} alt="ReRest" />
          <span className="brand-tag">SHOP</span>
        </Link>

        <nav className="header-nav" aria-label="Shop">
          {/* My orders only shows when someone is signed in */}
          {user && (
            <Link className="nav-link hide-on-phone" to="/orders">
              My orders
            </Link>
          )}

          {/* Bag with the number of items. A new key starts the small animation again. */}
          <div className="bag-area">
            <Link className="nav-link" to="/bag" aria-label={'Bag, ' + bagCount + (bagCount === 1 ? ' item' : ' items')}>
              <Icon name="bag" />
              <span>
                <span className="hide-on-phone">Bag </span>
                <span key={addedCount} className={addedCount > 0 ? 'bag-count bag-count-new' : 'bag-count'}>
                  ({bagCount})
                </span>
              </span>
            </Link>
            <BagNote addedCount={addedCount} />
          </div>

          {/* Signed in: avatar menu. Guest: Login button */}
          {user ? (
            <AccountMenu user={user} onSignOut={onSignOut} />
          ) : (
            <SignInLink className="btn btn-primary btn-login">
              <Icon name="login" size={18} />
              Login
            </SignInLink>
          )}
        </nav>
      </div>
    </header>
  );
}
