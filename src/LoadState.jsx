export default function LoadState({ list, error, load }) {
  if (error) return <p className="msg bad" role="alert">{error} <button type="button" className="link" onClick={load}>Try again</button></p>;
  if (!list) return <p className="msg">Loading assemblies. The first load can take about a minute.</p>;
  return null;
}
