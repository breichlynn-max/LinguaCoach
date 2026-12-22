// quick lil note: reusable web ui piece, kept small so pages stay less messy.
// Reusable success/error/info banner component for short page feedback messages.
function MessageBanner({ type = "success", text }) {
  if (!text) {
    return null;
  }

  return <div className={`message-banner ${type}`} role={type === "error" ? "alert" : "status"}>{typeof text === "string" ? text : text?.detail || text?.message || text?.title || "Something went wrong. Please try again."}</div>;
}

export default MessageBanner;