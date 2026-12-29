/**
 * Simple civic footer.
 */
export default function Footer({ copy }) {
  return (
    <footer className="site-footer">
      <div className="container">
        <p>{copy.footerLine}</p>
      </div>
    </footer>
  );
}
