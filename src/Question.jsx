import { today } from './questions.js';

const Label = ({ q }) => <>{q.label.replace(' *', '')}{q.required && <span aria-hidden="true"> *</span>}</>;

// Two-way questions are a pair of big buttons. Pressing the chosen one again clears it, unless an answer is required.
function Pair({ q, value, onChange }) {
  return (
    <fieldset className="pair">
      <legend><Label q={q} /></legend>
      <div>{q.options.map((o) => (
        <label key={o}>
          <input type="radio" name={q.id} value={o} checked={value === o} required={q.required}
            onChange={() => onChange(o)} onClick={() => !q.required && value === o && onChange('')} />
          <span>{o}</span>
        </label>
      ))}</div>
    </fieldset>
  );
}

export default function Question({ q, data, onChange }) {
  const value = data[q.id] ?? '';
  if (q.options?.length === 2) return <Pair q={q} value={value} onChange={onChange} />;

  const props = { value, required: q.required, onChange: (e) => onChange(e.target.value) };
  let input;
  if (q.options) {
    input = <select {...props}><option value="">Choose…</option>{[...q.options, ...(value && !q.options.includes(value) ? [value] : [])].map((o) => <option key={o}>{o}</option>)}</select>;
  } else if (q.type === 'date') {
    input = <input type="date" min={(q.notBefore && data[q.notBefore]) || '1900-01-01'} max={q.past ? today() : '2100-01-01'} {...props} />;
  } else {
    input = <input type={q.type ?? 'text'} pattern={q.required ? '.*\\S.*' : undefined} maxLength={200} autoComplete="off" list={q.suggest && `${q.id}-list`} {...props} />;
  }
  return (
    <label className="field"><Label q={q} />
      {input}
      {q.suggest && <datalist id={`${q.id}-list`}>{q.suggest.map((o) => <option key={o} value={o} />)}</datalist>}
    </label>
  );
}
