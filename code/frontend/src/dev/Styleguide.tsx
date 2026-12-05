/* Development only. Loaded by a DEV-gated dynamic import in App.tsx, so it is removed from every production build. */
export default function Styleguide() {
  return (
    <div className="stack">
      <h1>Component check (dev only)</h1>
      <div className="row wrap">
        <button className="btn primary" type="button">Primary</button>
        <button className="btn" type="button">Default</button>
        <button className="btn ghost" type="button">Ghost</button>
        <button className="btn danger" type="button">Danger</button>
        <button className="btn" type="button" disabled>Disabled</button>
      </div>
      <div className="card"><h3>Card</h3><span className="chip">Chip</span></div>
      <div className="field"><label htmlFor="sg">Input</label><input id="sg" className="input" /></div>
      <div className="notice error"><div><b>Error</b>Message</div></div>
      <div className="skeleton" aria-hidden="true" />
    </div>
  );
}
