import { TABS } from "../utils/tabs.js";
import "./TabNav.css";

export default function TabNav({ active, onChange, isAdmin }) {
  // `admin: true` tabs only appear once signed in — see useAuth.js for why
  // that's a UI convenience rather than a security boundary.
  const visible = TABS.filter((t) => !t.admin || isAdmin);
  return (
    <nav className="tabnav">
      <div className="tabs" role="tablist">
        {visible.map((t) => (
          <button
            key={t.id}
            role="tab"
            aria-selected={active === t.id}
            onClick={() => onChange(t.id)}
          >
            <i className="dot" />
            {t.label}
          </button>
        ))}
      </div>
    </nav>
  );
}
