// Navy footer, the same as the ReRest site footer: logo, links and the copyright line.
import { Link } from 'react-router-dom';
import { infoPages } from '../pages/info/texts';
import { imageUrl } from '../utils/imageUrl';

// The year for the copyright line, worked out once when the site loads.
const year = new Date().getFullYear();

export default function Footer() {
  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        <img className="footer-logo" src={imageUrl('images/logo-light.svg')} alt="ReRest" />

        <nav aria-label="Information">
          <ul className="footer-links">
            {infoPages.map((page) => (
              <li key={page.path}>
                <Link to={page.path}>{page.name}</Link>
              </li>
            ))}
          </ul>
        </nav>

        <p className="copyright">© {year} ReRest</p>
      </div>
    </footer>
  );
}
