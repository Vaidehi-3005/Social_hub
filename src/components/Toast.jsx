export default function Toast({ toast }) {
  if (!toast) return null;
  return (
    <div className="toast-container" aria-live="polite">
      <div className={`toast ${toast.type || 'info'}`}>{toast.message}</div>
    </div>
  );
}
