import { useEffect } from 'react';
import { CloseIcon } from './Icons';

export default function Modal({
  title,
  onClose,
  children,
  footer,
  size = 'md',
}) {
  useEffect(() => {
    function handleKeyDown(e) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  return (
    <div
      className="modal-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={title}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className={`modal-panel ${size === 'sm' ? 'sm' : size === 'lg' ? 'lg' : ''}`}>
        <div className="modal-header">
          <h2>{title}</h2>
          <button
            type="button"
            className="btn-ghost"
            onClick={onClose}
            aria-label="Close modal"
          >
            <CloseIcon size={18} />
          </button>
        </div>
        <div className="modal-body">{children}</div>
        {footer}
      </div>
    </div>
  );
}
