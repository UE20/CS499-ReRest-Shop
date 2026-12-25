// Shown when something could not be loaded, with a button to try again.
export default function LoadError({ message, onRetry }) {
  return (
    <div className="load-error">
      <p className="form-error" role="alert">
        {message}
      </p>
      <button className="btn btn-secondary" onClick={onRetry}>
        Try again
      </button>
    </div>
  );
}
