import { memo, useState } from 'react';
import { columns } from './questions.js';

const PAGE = 50;
const format = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// The answers are only drawn once the member is opened.
const Record = memo(function Record({ assemblyName, entry: { createdAt, data } }) {
  const [opened, setOpened] = useState(false);
  return (
    <li>
      <details onToggle={(e) => e.currentTarget.open && setOpened(true)}>
        <summary>
          <b>{[data.title, data.firstName, data.middleName, data.lastName].filter(Boolean).join(' ')}</b>
          <span>{[assemblyName, data.gender, data.memberType, data.phone].filter(Boolean).join(' · ')}</span>
          {createdAt && <time dateTime={createdAt}>{format.format(new Date(createdAt))}</time>}
        </summary>
        {opened && <dl>{columns.filter((c) => data[c.id]).map((c) => (
          <div key={c.id}><dt>{c.label.replace(' *', '')}</dt><dd>{data[c.id]}</dd></div>
        ))}</dl>}
      </details>
    </li>
  );
});

// Newest first. Each member opens to show every answer given.
export default memo(function Records({ items, showAssembly }) {
  const [limit, setLimit] = useState(PAGE);
  return (
    <>
      <ul className="records">{items.slice(0, limit).map(({ key, assembly, entry }) => (
        <Record key={key} assemblyName={showAssembly && assembly.name} entry={entry} />
      ))}</ul>
      {items.length > limit && (
        <button type="button" className="quiet show-more" onClick={() => setLimit(limit + PAGE)}>
          Show more ({items.length - limit} left)
        </button>
      )}
    </>
  );
});
