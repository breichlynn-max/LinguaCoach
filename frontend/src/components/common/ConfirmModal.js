// quick lil note: reusable web ui piece, kept small so pages stay less messy.
// Reusable confirmation modal used before destructive or important operator actions.
function ConfirmModal({
  isOpen,
  title,
  text,
  confirmText = "Confirm",
  cancelText = "Cancel",
  onConfirm,
  onCancel,
}) {
  if (!isOpen) {
    return null;
  }

  return (
    <div className="confirm-overlay">
      <div className="confirm-card">
        <h3 className="confirm-title">{title}</h3>
        <p className="confirm-text">{text}</p>

        <div className="confirm-actions">
          <button className="btn-secondary" onClick={onCancel}>
            {cancelText}
          </button>

          <button className="btn-primary" onClick={onConfirm}>
            {confirmText}
          </button>
        </div>
      </div>
    </div>
  );
}

export default ConfirmModal;