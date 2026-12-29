/**
 * Simple civic footer.
 */
export default function Footer({ copy }) {
  const lines = String(copy.footerLine || "")
    .split("\n")
    .filter(Boolean);

  return (
    <footer className="site-footer">
      <div className="container footer-inner">
        {lines.map((line, index) => (
          <p
            key={index}
            className={
              index === 0
                ? "footer-brand"
                : index === 1
                  ? "footer-team-label"
                  : "footer-credit-line"
            }
          >
            {index === 0 ? <strong>{line}</strong> : line}
          </p>
        ))}
      </div>
    </footer>
  );
}
