---
title: "Relaydesk: dispatch and diagnose pending work"
kind: "forge"
workspace: "relaydesk"
db: true
summary: "Deliver pending opening events with recovery and tenant-scoped operational counts."
focus: ["services/operations.ts"]
---

Tickets have carried a pending event since Module 16, and nothing has been reading them. This step closes the loop. A dispatcher turns debts into delivered events, and a report shows the state of the system. Run it again after an outage, and it just finishes the work.

```viz-pipeline
{
  title: 'Follow a ticket through one dispatch',
  color: 'forge',
  input: { label: 'Pending ticket', docs: [
    { _id: 't1', tenant: 'north', event: { id: 't1', ticketId: 't1', tenant: 'north', type: 'ticket.opened', requestId: 'r1', delivered: false } },
  ], note: 'One pending ticket from North, with its ID shortened to t1. The dispatcher reads only pending tickets in this tenant, in _id order.' },
  stages: [
    { label: 'Envelope', code: 'version 1 + five stored strings',
      docs: [{ version: 1, id: 't1', tenant: 'north', ticketId: 't1', type: 'ticket.opened', requestId: 'r1' }],
      note: 'The event crosses a boundary here. The storage flag **delivered** stays on the ticket.' },
    { label: 'Verify', code: 'openingEvent · tenant · ticketId',
      docs: [{ validShape: true, sameTenant: true, sameTicket: true }],
      note: 'A valid event can still belong to a different ticket. Verify these identities before delivery.' },
    { label: 'Deliver', code: 'await deliver(event)',
      docs: [{ activities: 1, pending: 1, delivered: false }],
      note: 'The worker has committed the effect. Stop here and the event will be retried. Which record prevents a second activity?' },
    { label: 'Acknowledge', code: 'matchedCount === 1',
      docs: [{ activities: 1, pending: 0, delivered: true }],
      note: 'Only the matching ticket, tenant and event ID may be acknowledged. If nothing matched, count a failure.' },
  ],
}
```

## Your task

Both functions live in `services/operations.ts`.

### 1. `dispatchPending(ctx, deliver)`

Require `tickets:triage`. Then, for each of this tenant's undelivered tickets, in `_id` order:

1. Build an event with `version: 1` and the five stored strings: `id`, `tenant`, `ticketId`, `type` and `requestId`.
2. Parse it with `openingEvent`.
3. Verify that `event.tenant` equals `ctx.tenant`, and that `event.ticketId` equals the ticket's `_id` as a string.
4. `await deliver(event)`.
5. Set `event.delivered` to true, with a filter on `_id`, tenant and `event.id`. Require `matchedCount === 1`.

Any failure in those steps counts as one `failed`, and leaves that ticket pending. Keep going with the next ticket. Count `delivered` only after a successful acknowledgement. Return `{ delivered, failed }`.

| Run | Result |
| --- | --- |
| Three pending, all fine | `{ delivered: 3, failed: 0 }` |
| Three pending, the second's delivery fails | `{ delivered: 2, failed: 1 }`, and it's still pending |
| Run again after that | `{ delivered: 1, failed: 0 }` |
| Nothing pending | `{ delivered: 0, failed: 0 }` |

Repeated dispatch must not create duplicate activity receipts. That was Module 19's job, and these two now work together.

### 2. `operationReport(ctx)`

Require `tickets:read`. Return `{ tickets, pending, activities }`, each one a real count scoped to `ctx.tenant`.

## Hints

### Where's the try?
The lesson's `sendAll` had the answer. What about the permission check, does it belong inside or outside that?

### Don't acknowledge in `finally`
It's tempting to put the acknowledgement somewhere it always runs. What would that do to an event whose delivery failed?

### The envelope
Spreading the stored event gets you `delivered` too. What does a strict schema do with that?

### What does the report need?
Three counts that don't depend on each other. How do you run them together? Should pending be calculated, or counted?
