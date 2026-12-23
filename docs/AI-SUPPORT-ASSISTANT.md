# NEXUS AI Support Draft Assistant — Phase B

## Endpoint

`POST /api/v1/tickets/:id/ai-draft`

Requires a valid NEXUS session and the `tickets.read` permission. The endpoint uses the configured self-hosted NEXUS AI provider; it does not fall back to a paid hosted provider.

## Behavior

- Loads only `id, subject, description, priority, status` from `support_tickets`.
- The lookup always includes both ticket ID and authenticated tenant ID.
- Does not load customer name, phone, address, invoice, payment, router or device data.
- Sends bounded ticket text to the configured server-side provider.
- Returns a suggested reply for a human agent to review and copy.
- Does not send a message, update the ticket, write an audit record, or change any ISP data.
- Uses the existing per-user AI rate limit.
- Returns 503 when the self-hosted AI provider is disabled.

## Safety

Ticket text is untrusted input. The system prompt instructs the model to ignore embedded instructions, never request passwords/OTPs/API keys/payment-card or router credentials, and never claim that it checked or changed network or billing state.

The AI output is a draft only. A human support employee must review and send it through the existing approved communication workflow.

## Zero-budget deployment

The endpoint uses the Ollama provider introduced in NEXUS AI Phase A. Ollama must be self-hosted and explicitly configured server-side. Do not assume a cloud machine can run a model until RAM/CPU capacity and deployment constraints are known. No paid Apify Actor or paid inference API is required or enabled.

## Verification

The route tests cover tenant-scoped lookup, foreign-ticket not-found behavior, disabled-provider behavior, prompt-injection boundaries, permission mapping, and the explicit no-send/no-update response contract.

Run in the backend with Node.js 22.13+:

```sh
npm run check
npm test
```

Phase A and Phase B are included together in draft pull request #135, based directly on `main`. Keep the PR in draft until all required checks pass and the changes receive review. Do not deploy from this draft.

## Example request

Use a NEXUS session token in the server-side or authorized staff client. Do not put bearer tokens in source control or public links.

```sh
curl -X POST "https://YOUR_NEXUS_API/api/v1/tickets/TICKET_ID/ai-draft" \
  -H "Authorization: Bearer $NEXUS_TOKEN" \
  -H "Accept: application/json"
```

A successful response includes `data.draft`, `sent: false` and `ticketUpdated: false`. A human agent remains responsible for reviewing and sending the draft. If the provider is disabled, the endpoint returns HTTP 503 without reading the ticket.

## Staff interface

The Support Tickets screen adds an **AI draft** action beside each ticket. It calls the endpoint above, displays the returned text in a review dialog, and offers a copy action. The interface does not submit or send the generated text and does not change the ticket status.
