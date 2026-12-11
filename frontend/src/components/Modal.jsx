export default function Modal({ children, onClose, alert = false }) {
  return (
    <div className="modal-backdrop" role="presentation">
      <div className="edit-modal panel" role={alert ? 'alertdialog' : undefined} aria-modal="true">
        {children}
      </div>
    </div>
  );
}
