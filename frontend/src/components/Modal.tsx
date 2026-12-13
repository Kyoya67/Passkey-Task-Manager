import DesignIcon from './DesignIcon';

export function DialogHeader({ title, onClose }) {
  return (
    <header className="dialog-header">
      <h2>{title}</h2>
      <button className="icon-button" type="button" aria-label="閉じる" onClick={onClose}>
        <DesignIcon name="close" />
      </button>
    </header>
  );
}

export default function Modal({ children, onClose, alert = false, label = undefined }) {
  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div
        className="edit-modal"
        role={alert ? 'alertdialog' : 'dialog'}
        aria-modal="true"
        aria-label={label}
      >
        {children}
      </div>
    </div>
  );
}
