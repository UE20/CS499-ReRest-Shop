// Navy footer, the same as the ReRest site footer.
import { imageUrl } from '../utils/imageUrl';

// The year for the copyright line, worked out once when the site loads.
const year = new Date().getFullYear();

export default function Footer({ onNavigate }) {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <img className="footer-logo" src={imageUrl('images/logo-light.svg')} alt="ReRest" />

        <ul className="footer-links">
          <li>
            <button className="footer-link-button" onClick={() => onNavigate('/')}>
              ReRest Shop
            </button>
          </li>
        </ul>

        <p className="copyright">© {year} ReRest</p>
      </div>
    </footer>
  );
}
