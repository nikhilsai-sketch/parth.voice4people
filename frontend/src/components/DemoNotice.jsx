// Persistent reminder clearly separating this demo from official government submission.

export default function DemoNotice({ title, body }) {
  return (
    <aside className="demo-notice" role="note" aria-label={title}>
      <svg
        className="demo-notice-icon"
        width="22"
        height="22"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="2.2"
        strokeLinecap="round"
        strokeLinejoin="round"
        aria-hidden="true"
      >
        <circle cx="12" cy="12" r="10" />
        <line x1="12" y1="8" x2="12" y2="12" />
        <line x1="12" y1="16" x2="12.01" y2="16" />
      </svg>
      <div>
        <strong className="demo-notice-title">{title}</strong>
        <p>{body}</p>
      </div>
    </aside>
  );
}
