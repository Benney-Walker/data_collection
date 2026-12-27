import { memo, useState } from 'react';
import MoveMember from './MoveMember.jsx';
import { columns } from './questions.js';

const PAGE = 50;
const format = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

// The answers are only drawn once the member is opened.
const Record = memo(function Record({ assembly, showAssembly, assemblies, entry, onMove, describe }) {
  const { createdAt, data } = entry;
  const [opened, setOpened] = useState(false);
  return (
    <li>
      <details onToggle={(e) => e.currentTarget.open && setOpened(true)}>
        <summary>
          <b>{[data.title, data.firstName, data.middleName, data.lastName].filter(Boolean).join(' ')}</b>
          <span>{[showAssembly && assembly.name, ...(describe?.(data) ?? [data.gender, data.memberType, data.phone])].filter(Boolean).join(' · ')}</span>
          {createdAt && <time dateTime={createdAt}>{format.format(new Date(createdAt))}</time>}
        </summary>
        {opened && onMove && <MoveMember key={assembly.id} assembly={assembly} assemblies={assemblies} entry={entry} onMove={onMove} />}
        {opened && <dl>{columns.filter((c) => data[c.id]).map((c) => (
          <div key={c.id}><dt>{c.label.replace(' *', '')}</dt><dd>{data[c.id]}</dd></div>
        ))}</dl>}
      </details>
    </li>
  );
});

// Each member opens to show every answer given. `describe` can choose what else to say beside the name.
export default memo(function Records({ items, showAssembly, assemblies, onMove, describe }) {
  const [limit, setLimit] = useState(PAGE);
  return (
    <>
      <ul className="records">{items.slice(0, limit).map(({ key, assembly, entry }) => (
        <Record key={key} assembly={assembly} showAssembly={showAssembly} assemblies={assemblies} entry={entry} onMove={onMove} describe={describe} />
      ))}</ul>
      {items.length > limit && (
        <button type="button" className="quiet show-more" onClick={() => setLimit(limit + PAGE)}>
          Show more ({items.length - limit} left)
        </button>
      )}
    </>
  );
});
