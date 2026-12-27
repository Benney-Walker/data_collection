import { columns } from './questions.js';

const savedAt = (iso) => new Date(iso).toLocaleString('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// Newest first. Each member opens to show every answer given.
export default function Records({ items, showAssembly }) {
  return (
    <ul className="records">{items.map(({ key, assembly, entry: { createdAt, data } }) => (
      <li key={key}>
        <details>
          <summary>
            <b>{[data.title, data.firstName, data.middleName, data.lastName].filter(Boolean).join(' ')}</b>
            <span>{[showAssembly && assembly.name, data.gender, data.memberType, data.phone].filter(Boolean).join(' · ')}</span>
            <time dateTime={createdAt}>{savedAt(createdAt)}</time>
          </summary>
          <dl>{columns.filter((c) => data[c.id]).map((c) => (
            <div key={c.id}><dt>{c.label.replace(' *', '')}</dt><dd>{data[c.id]}</dd></div>
          ))}</dl>
        </details>
      </li>
    ))}</ul>
  );
}
