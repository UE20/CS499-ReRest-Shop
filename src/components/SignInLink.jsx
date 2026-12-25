// A link to the sign-in page that remembers where the customer was, so they come back here.
import { Link, useLocation } from 'react-router-dom';

export default function SignInLink({ className = 'btn btn-primary', children = 'Sign in' }) {
  const location = useLocation();
  return (
    <Link className={className} to="/signin" state={{ from: location.pathname }}>
      {children}
    </Link>
  );
}
