import { useState } from 'react';
import {
  BookOpen,
  Building2,
  Check,
  ChevronRight,
  FileText,
  LockKeyhole,
  Network,
  Server,
  UserRound,
  X,
} from 'lucide-react';
import { VizFrame } from './Stepper';
import { Finding, Switches } from './ExperimentParts';
import {
  bookReference,
  identify,
  portalTickets,
  type Account,
  type CatalogueState,
  type Library,
  type Portal,
} from './experimentModels';

export function CatalogueLab() {
  const [library, change] = useState<Library>('north');
  const [title, selectTitle] = useState(true);
  const [key, include] = useState(true);
  const [service, setService] = useState<CatalogueState>('online');
  const { result, status, rep, calls } = bookReference(library, title, key, service);
  const note = {
    skipped: 'The client asked only for dueDate. Loans already knows the answer. Turn Catalogue off and try again.',
    incomplete: 'The router cannot build the compound key. In this example it stops before contacting Catalogue.',
    unavailable:
      'The reference was complete. The service did not answer, so this router returns the loan with a null book and an error.',
    forbidden:
      'Catalogue checks its own North context. A South representation cannot change which library the caller belongs to.',
    missing: 'The lookup ran, but there is no matching book. This example returns null without a transport error.',
    found: 'Catalogue found a North book. Remove title and watch the second call disappear.',
  };
  const error = !['missing', 'skipped', 'found'].includes(status);
  return (
    <VizFrame title="Borrowed book · follow the handoff">
      <div className="experiment handoff">
        <p className="xp-task">
          Your request belongs to North. Try changing the library in the representation, then take Catalogue offline.
        </p>
        <div className="xp-options">
          <label>
            <input type="checkbox" checked={title} onChange={(e) => selectTitle(e.target.checked)} /> Request title
          </label>
          <label>
            <input type="checkbox" checked={key} disabled={!title} onChange={(e) => include(e.target.checked)} />{' '}
            Include library
          </label>
          <label>
            Book key
            <select disabled={!title || !key} value={library} onChange={(e) => change(e.target.value as Library)}>
              <option value="north">North</option>
              <option value="south">South</option>
            </select>
          </label>
        </div>
        <div className="xp-grid-routing">
          <div className="xp-station">
            <FileText />
            <b>Loans</b>
            <small>dueDate</small>
          </div>
          <div className="xp-road">
            <i />
            <ChevronRight />
          </div>
          <div className="xp-station mid">
            <Network />
            <b>Router</b>
            <small>
              {calls} {calls === 1 ? 'call' : 'calls'}
            </small>
          </div>
          <div className={'xp-road ' + (calls === 1 ? 'off' : '')}>
            <i />
            <ChevronRight />
          </div>
          <div className={'xp-station ' + (calls === 1 ? 'skip' : error ? 'stop' : '')}>
            <BookOpen />
            <b>Catalogue</b>
            <small>{calls === 1 ? 'skipped' : '_entities'}</small>
          </div>
        </div>
        <div className="xp-options">
          <span className="xp-kicker">Catalogue</span>
          <Switches
            label="Catalogue service"
            value={service}
            onChange={setService}
            options={[
              ['online', 'Healthy'],
              ['missing', 'Book gone'],
              ['offline', 'Offline'],
            ]}
          />
        </div>
        <div className="xp-watch">
          <div>
            <b>Representation</b>
            <code>{rep ? JSON.stringify(rep) : '—'}</code>
          </div>
          <div>
            <b>Client · book is nullable</b>
            <code>{JSON.stringify(result)}</code>
            {error && <small className="removed">errors[0] · {status}</small>}
          </div>
        </div>
        <Finding tone={error ? 'bad' : status === 'found' ? 'good' : 'hint'}>{note[status]}</Finding>
      </div>
    </VizFrame>
  );
}

export function PortalLab() {
  const [portal, setSite] = useState<Portal>('help');
  const [account, choose] = useState<Account>('mara');
  const result = identify(portal, account);
  const note = {
    anonymous: 'No portal was identified. A user session on its own cannot open a portal.',
    guest:
      'Help and Partners both need public login pages. The site is known, but this operation needs a customer too.',
    expired: 'The account session expired. The site still loads, and the plugin asks the customer to sign in.',
    mismatch: 'That account belongs to a different portal. A valid session there cannot identify a customer here.',
    member:
      account === 'mara'
        ? 'Mara has a linked customer record. Both her Help tickets use cp:c-17.'
        : 'This account has no linked customer. Its own account ID forms the owner key.',
  };
  return (
    <VizFrame title="Change seats at the help desk">
      <div className="experiment portal-lab">
        <p className="xp-task">
          You have Mara’s session. Open Partners in the same browser. What can the customer still see?
        </p>
        <div className="identity-switch">
          <b>
            <Building2 /> Site
          </b>
          <Switches
            label="Client portal"
            value={portal}
            onChange={setSite}
            options={[
              ['help', 'Help'],
              ['partners', 'Partners'],
              ['none', 'No app token'],
            ]}
          />
          <b>
            <UserRound /> Session
          </b>
          <Switches
            label="Customer"
            value={account}
            onChange={choose}
            options={[
              ['mara', 'Mara'],
              ['nina', 'Nina'],
              ['otto', 'Otto'],
              ['guest', 'Guest'],
              ['expired', 'Expired'],
            ]}
          />
        </div>
        <div className="identity-card">
          <div>
            <small>clientPortal</small>
            <b>{result.portal ?? '—'}</b>
          </div>
          <ChevronRight />
          <div>
            <small>cpUser</small>
            <b>{result.user ? 'u-' + result.user : '—'}</b>
          </div>
          <ChevronRight />
          <div>
            <small>owner key</small>
            <b>{result.owner ? 'cp:' + result.owner : '—'}</b>
          </div>
        </div>
        <div className="portal-records">
          <span className="xp-kicker">
            <Server /> Stored tickets · {result.tickets.length} visible to this customer
          </span>
          {portalTickets.map((t) => {
            const yes = result.tickets.includes(t);
            return (
              <div key={t.id} className={yes ? 'visible' : ''}>
                {yes ? <Check /> : <LockKeyhole />}
                <span>{t.id}</span>
                <b>{t.label}</b>
                <small>
                  {t.portal} · cp:{t.owner}
                </small>
              </div>
            );
          })}
        </div>
        <Finding tone={result.user ? 'good' : 'hint'}>
          {!result.user && <X />} {note[result.reason]}
        </Finding>
      </div>
    </VizFrame>
  );
}
