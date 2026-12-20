import { ChangeEvent, useState } from 'react';
import { Icon } from './Icon';

interface Props {
  id: string;
  value: string;
  onChange: (e: ChangeEvent<HTMLInputElement>) => void;
  autoComplete: string;
  invalid?: boolean;
}

/** Password field with a show/hide button, so people can check what they typed. */
export function PasswordInput({ id, value, onChange, autoComplete, invalid = false }: Props) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="input-wrap">
      <input
        id={id}
        type={visible ? 'text' : 'password'}
        className="input"
        autoComplete={autoComplete}
        value={value}
        onChange={onChange}
        aria-invalid={invalid}
      />
      <button
        type="button"
        className="icon-btn icon-btn-sm input-addon"
        aria-label={visible ? 'Hide password' : 'Show password'}
        aria-controls={id}
        onClick={() => setVisible((v) => !v)}
      >
        <Icon name={visible ? 'eyeOff' : 'eye'} size={16} />
      </button>
    </div>
  );
}
