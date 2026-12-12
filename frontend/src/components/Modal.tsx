export default function Modal({ children, onClose, alert = false }) {
  return (
    <div
      className="modal-backdrop"
      role="presentation"
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="edit-modal panel" role={alert ? 'alertdialog' : 'dialog'} aria-modal="true">
        {children}
      </div>
    </div>
  );
}
