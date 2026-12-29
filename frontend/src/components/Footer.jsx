/**
 * Simple civic footer.
 */
export default function Footer({ copy }) {
  const lines = String(copy.footerLine || "")
    .split("\n")
    .filter(Boolean);

  return (
    <footer className="site-footer">
      <div className="container">
        {lines.map((line, index) => (
          <p key={index}>
            {index === 0 ? <strong>{line}</strong> : line}
          </p>
        ))}
      </div>
    </footer>
  );
}
