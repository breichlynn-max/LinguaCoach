// quick lil note: reusable web ui piece, kept small so pages stay less messy.
// Reusable section heading component for consistent page titles and subtitles.
function SectionHeader({ title, subtitle }) {
  return (
    <div className="section-heading">
      <div>
        <h2>{title}</h2>
        {subtitle && (
          <p>{subtitle}</p>
        )}
      </div>
    </div>
  );
}

export default SectionHeader;
