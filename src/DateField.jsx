import { useEffect, useRef, useState } from 'react';
import { dateProblem, fromTyped, inWords, tidy, toTyped } from './dates.js';
import { today } from './questions.js';

// A date can be typed, or picked with the calendar button beside it.
export default function DateField({ q, data, onChange, label }) {
  const value = data[q.id] ?? '';
  const problem = dateProblem(q, data);
  const picked = /^\d{4}-/.test(value) ? value : '';
  const isWhole = picked || /\/\d{4}$/.test(value);
  // What is in the box while someone types, as long as the answer hasn't changed in some other way.
  const [text, setText] = useState('');
  const shown = fromTyped(text) === value ? text : toTyped(value);
  const [left, setLeft] = useState(false);
  const typed = useRef(null);
  useEffect(() => { typed.current.setCustomValidity(problem); }, [problem]);
  function type(e) {
    const { value: now, selectionStart } = e.target;
    const next = tidy(now, shown, selectionStart === now.length);
    setText(next);
    onChange(fromTyped(next));
  }

  const name = q.label.replace(' *', '');

  return (
    <div className="field date">
      <label htmlFor={q.id}>{label} <small>day/month/year</small></label>
      <div>
        <input id={q.id} ref={typed} type="text" inputMode="numeric" placeholder="DD/MM/YYYY" autoComplete="off"
          required={q.required} value={shown} aria-describedby={`${q.id}-note`}
          onFocus={() => setLeft(false)} onBlur={() => { setLeft(true); setText(toTyped(value)); }} onChange={type} />
        <span className="calendar">
          <input type="date" aria-label={`Pick ${name} on a calendar`} min="1900-01-01" max={q.past ? today() : '2100-01-01'}
            value={picked} onChange={(e) => onChange(e.target.value)}
            onClick={(e) => { try { e.currentTarget.showPicker(); } catch { /* the browser opens its own */ } }} />
          <svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="3" y="5" width="18" height="16" rx="3" /><path d="M3 10h18M8 3v4M16 3v4" /></svg>
        </span>
      </div>
      <p id={`${q.id}-note`} className={problem ? 'wrong' : 'words'} aria-live="polite">
        {problem ? (isWhole || left) && problem : value && inWords(value)}
      </p>
    </div>
  );
}
