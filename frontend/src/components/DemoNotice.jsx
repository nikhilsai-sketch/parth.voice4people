// Persistent reminder clearly separating this demo from official government submission.

export default function DemoNotice({ title, badge, body, footnote }) {
  return (
    <aside className="demo-notice demo-notice--card" role="note" aria-label={title}>
      <div className="demo-notice-head">
        <div className="demo-notice-title-wrap">
          <svg
            className="demo-notice-icon"
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.1"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <circle cx="12" cy="12" r="10" />
            <line x1="12" y1="16" x2="12" y2="12" />
            <line x1="12" y1="8" x2="12.01" y2="8" />
          </svg>
          <strong className="demo-notice-title">{title}</strong>
        </div>
        {badge && <span className="demo-notice-badge">{badge}</span>}
      </div>

      <div className="demo-notice-body">
        <p>{body}</p>
        {footnote && <p>{footnote}</p>}
      </div>
    </aside>
  );
}
