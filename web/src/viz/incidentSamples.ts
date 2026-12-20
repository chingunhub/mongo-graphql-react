export const incidents = [
  { request: 'r17', event: 'e9', job: 'j9', before: 'outage' },
  { request: 'r21', event: 'e12', job: 'j12', before: 'disconnect' },
  { request: 'r28', event: 'e16', job: 'j16', before: 'stale' },
] as const;

type Incident = (typeof incidents)[number];
type Span = { component: string; start: number; duration: number; summary: string; detail: string; fault?: boolean };
export type Action = 'dispatch' | 'refresh';

/** A deterministic trace fixture, in milliseconds. The second delivery of
 * the same event may acknowledge an existing receipt but never adds one. */
export function inspect(incident: Incident, actions: Action[]) {
  const { request, event, job, before } = incident;
  let pending = before !== 'stale';
  let receipt = before !== 'outage';
  let visible = false;
  const spans: Span[] = [
    {
      component: 'Intake',
      start: 0,
      duration: 38,
      summary: '201 Created',
      detail: request + ' stored the ticket with pending event ' + event + ' in one write.',
    },
    {
      component: 'Queue',
      start: 40,
      duration: before === 'outage' ? 100 : 22,
      summary: before === 'outage' ? 'Unavailable' : job + ' accepted',
      fault: before === 'outage',
      detail:
        before === 'outage'
          ? 'No job was accepted. The ticket still carries the pending event.'
          : job + ' carries ' + event + ' and the original request ID ' + request + '.',
    },
  ];
  if (receipt)
    spans.push({
      component: 'Worker',
      start: 66,
      duration: 54,
      summary: 'Receipt saved',
      detail: 'Attempt 1 wrote one activity with unique event ID ' + event + '.',
    });
  if (receipt)
    spans.push({
      component: 'Ack',
      start: 122,
      duration: 20,
      summary: pending ? 'Connection lost' : 'Delivered',
      fault: pending,
      detail: pending
        ? 'The worker disconnected after writing. The dispatcher never marked the ticket delivered.'
        : 'The dispatcher marked the pending event delivered after receiving confirmation.',
    });
  spans.push({
    component: 'Inbox',
    start: 151,
    duration: 29,
    summary: 'Cached · 0',
    detail:
      'The customer still sees an earlier snapshot. Read the receipt count before deciding whether to deliver again.',
  });
  let finding = 'The queue is back online. The inbox still shows zero. Which operation should you try first?';
  for (const action of actions) {
    const start = spans.at(-1)!.start + spans.at(-1)!.duration + 10;
    if (action === 'dispatch') {
      if (!pending) {
        finding = 'No work is pending. Dispatching again changes nothing. Check what the browser has read.';
        spans.push({ component: 'Dispatch', start, duration: 24, summary: 'Nothing due', detail: finding });
      } else {
        finding = receipt
          ? 'The worker recognized ' +
            event +
            ' and acknowledged the existing receipt. The count stayed at one. Read the inbox again.'
          : 'The first successful delivery stored one receipt and cleared the pending flag. Now check the inbox.';
        spans.push({
          component: 'Dispatch',
          start,
          duration: 56,
          summary: receipt ? 'Already applied' : 'Applied once',
          detail: finding,
        });
        pending = false;
        receipt = true;
      }
    } else {
      visible = receipt;
      finding = !visible
        ? 'A fresh read confirms zero receipts. The saved event still needs delivery.'
        : pending
          ? 'The inbox is current, but the ticket still says pending. Reuse the original event ID to finish delivery.'
          : 'One activity is visible, one receipt exists, and nothing is pending. The system agrees again.';
      spans.push({
        component: 'Inbox',
        start,
        duration: 32,
        summary: visible ? 'Fresh · 1' : 'Fresh · 0',
        detail: finding,
      });
    }
  }
  const complete = visible && !pending && receipt;
  return { spans, pending, receipt, visible, complete, finding };
}

export type Tenant = 'North' | 'South';
export type Area = 'East' | 'West';
export const listeners: { name: string; tenant: Tenant; area?: Area }[] = [
  { name: 'Ari', tenant: 'North', area: 'East' },
  { name: 'Kai', tenant: 'North' },
  { name: 'Ren', tenant: 'South', area: 'East' },
  { name: 'Lea', tenant: 'South', area: 'West' },
];

export function audience(tenant: Tenant, area: Area, scope: 'region' | 'both') {
  return listeners.map((listener) => {
    const same = listener.tenant === tenant;
    const accepts = !listener.area || listener.area === area;
    const delivered = accepts && (scope === 'region' || same);
    return {
      ...listener,
      delivered,
      leaked: delivered && !same,
      why: delivered
        ? !same
          ? 'Wrong tenant'
          : 'Delivered'
        : !same && scope === 'both'
          ? 'Tenant blocked'
          : 'Region skipped',
    };
  });
}
