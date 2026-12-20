import { ReactNode } from 'react';
import { Icon } from './Icon';
import { ThemeToggle } from './ThemeToggle';

interface Props {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer: ReactNode;
}

const POINTS = [
  { icon: 'bold', text: 'Headings, lists, quotes and links' },
  { icon: 'tag', text: 'Tags and pins to keep things findable' },
  { icon: 'download', text: 'Take everything out as PDF, Word, Markdown or CSV' },
] as const;

export function AuthLayout({ title, subtitle, children, footer }: Props) {
  return (
    <div className="auth-page">
      <div className="auth-corner">
        <ThemeToggle />
      </div>

      <aside className="auth-aside" aria-hidden="true">
        <div className="auth-brand">
          <span className="logo" />
          <span>Notes</span>
        </div>
        <p className="auth-pitch">A quiet place to write things down and find them again.</p>
        <ul className="auth-points">
          {POINTS.map((point) => (
            <li key={point.text}>
              <span className="auth-point-icon">
                <Icon name={point.icon} size={16} />
              </span>
              {point.text}
            </li>
          ))}
        </ul>
      </aside>

      <div className="auth-main">
        <div className="auth-brand auth-brand-mobile">
          <span className="logo" aria-hidden="true" />
          <span>Notes</span>
        </div>
        <div className="card auth-card">
          <h1>{title}</h1>
          <p className="muted">{subtitle}</p>
          {children}
        </div>
        <p className="auth-footer">{footer}</p>
      </div>
    </div>
  );
}
