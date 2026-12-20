import React, { useState } from 'react';
import { createRoot } from 'react-dom/client';
import { Provider, useAtomValue } from 'jotai';
import { MemoryRouter, useLocation, useNavigate } from 'react-router';
import { TicketBoard } from './TicketBoard';
import { selectedTicketIdsAtom } from './state';

const tickets = [
  { _id: 'T1', subject: 'Printer jams', priority: 'normal' },
  { _id: 'T2', subject: 'Billing error', priority: 'high' },
  { _id: 'T3', subject: 'Update address', priority: 'normal' },
];

function Inspect() {
  const [visit, remount] = useState(0);
  const location = useLocation();
  const navigate = useNavigate();
  const selection = useAtomValue(selectedTicketIdsAtom);
  return <main style={{ font: '15px/1.5 system-ui', padding: 14 }}>
    <section style={{ background: '#eef6f4', color: '#173934', padding: 14, borderRadius: 10, marginBottom: 18 }}>
      <strong>Try selecting a ticket, sorting, then remounting.</strong>
      <div>URL · <code>{location.pathname + location.search}</code></div>
      <div>Jotai · <code>{JSON.stringify(selection)}</code></div>
      <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 6 }}>
        <button onClick={() => navigate('/tickets?priority=high&page=2')}>Open shared link</button>
        <button onClick={() => navigate(-1)}>Back</button>
        <button onClick={() => remount(n => n + 1)}>Remount board</button>
      </div>
    </section>
    <TicketBoard key={visit} tickets={tickets} />
  </main>;
}

createRoot(document.getElementById('root')!).render(
  <Provider><MemoryRouter initialEntries={['/tickets?page=2']}><Inspect /></MemoryRouter></Provider>,
);
