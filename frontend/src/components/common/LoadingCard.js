// quick lil note: reusable web ui piece, kept small so pages stay less messy.
// Reusable loading component shown while a page waits for API data.
function LoadingCard({ text = "Loading..." }) {
  return (
    <div className="section-card">
      <p style={{ margin: 0 }}>{text}</p>
    </div>
  );
}

export default LoadingCard;