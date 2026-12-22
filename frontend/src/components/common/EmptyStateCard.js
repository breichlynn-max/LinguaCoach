// quick lil note: reusable web ui piece, kept small so pages stay less messy.
// Reusable empty-state component shown when a page has no records to display.
function EmptyStateCard({ text }) {
  return (
    <div className="section-card">
      <p style={{ margin: 0 }}>{text}</p>
    </div>
  );
}

export default EmptyStateCard;