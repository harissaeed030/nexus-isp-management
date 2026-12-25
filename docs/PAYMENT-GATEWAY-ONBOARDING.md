# NEXUS payment gateway onboarding — Pakistan

**Status:** payment ledger and manual payment recording exist; automated provider checkout/webhooks are not yet enabled.

## Supported operational methods today

| Method | Current capability | Confirmation |
|---|---|---|
| Cash | Staff can record a receipt | Staff-confirmed |
| Bank transfer | Staff can record a bank receipt/reference | Manual bank statement reconciliation |
| JazzCash | Staff can label a receipt as JazzCash/mobile money | Manual verification in the merchant account |
| Easypaisa | Staff can label a receipt as Easypaisa/mobile money | Manual verification in the merchant account |

A method label is not a gateway integration. Do not tell customers that an online payment has been automatically verified until a signed provider callback or authenticated status query has been implemented and tested.

## Provider onboarding requirements

### JazzCash

Official merchant documentation:
- [JazzCash merchant payment gateway documentation](https://payments.jazzcash.com.pk/SandboxDocumentation/features.html)
- [JazzCash payment gateway integration guide](https://payments.jazzcash.com.pk/SandboxDocumentation/Content/documentation/Payment%20Gateway%20Integration%20Guide%20for%20Merchants-v4.2.pdf)

Required from the merchant onboarding team:
- Active merchant account and written approval for the required payment instruments.
- Sandbox Merchant ID, password and integrity salt / hash key.
- Current sandbox and production endpoint URLs and enabled transaction modes.
- Approved callback/return URL requirements, IPN or status-query specification, and signature verification examples.
- Refund and settlement/reconciliation procedures.

Do not copy sample credentials from public examples into production. Store real credentials only in Cloudflare Worker secrets. The exact current provider contract must be verified against the merchant-specific documentation supplied at onboarding.

### Easypaisa

Official merchant portal:
- [Easypaisa Merchant Portal](https://merchantportal.easypaisa.com.pk/)

Required from Easypaisa:
- Approved merchant account and product/API enablement.
- Current merchant integration specification for online payments.
- Sandbox credentials, signature/callback verification rules, status-query endpoint and refund/reconciliation contract.
- Production callback allowlist and settlement details.

No Easypaisa API request or callback format is guessed in this repository. Implement its adapter only after the merchant supplies the current official specification.

### Bank transfer

Bank transfer is an offline/manual method unless the operator has a bank-approved API or host-to-host arrangement. Required operator configuration:
- Beneficiary/account title, bank name, account/IBAN and customer-facing instructions.
- Statement export format and reconciliation owner/cadence.
- A staff approval workflow that records the bank reference and audit actor.
- A policy for unmatched, duplicate, reversed and partial transfers.

Never mark a customer-submitted transfer screenshot as settled without verifying the credit in the bank account/statement.

## Payment safety contract

- Amounts are positive whole PKR rupees in the existing hosted payment ledger.
- Payment writes are tenant-scoped and must match the invoice/customer/amount/currency.
- Provider references and idempotency keys must prevent duplicate posting.
- Callback signatures must be verified using the provider's exact documented canonicalization rules.
- A callback is not trusted solely because it reaches the public endpoint. Validate signature, merchant/account, currency, amount, invoice reference, provider transaction reference and final success status.
- Persist the provider event/reference for audit and process duplicate callbacks idempotently.
- Never mark an invoice paid on a browser redirect alone; require a verified server-side callback or authenticated provider status query.
- Refunds must follow provider approval and retain the existing append-only financial audit trail.
- Do not place merchant secrets in Git, frontend JavaScript, logs, support tickets or chat.

## Implemented in this branch

- Additive D1 migration adds a nullable payment idempotency digest and tenant-scoped unique index. Existing payments remain unchanged.
- Hosted payment recording accepts the standard Idempotency-Key header (or a legacy body key), stores only a SHA-256 digest and returns the original payment for a repeated request.
- Internal idempotency digests are removed from payment API responses.
- Automated unit tests cover key validation, hashing and response redaction.

## Release blockers

Automated JazzCash/Easypaisa checkout, signed callbacks, provider status verification and provider refunds remain disabled until the provider-specific onboarding material and sandbox credentials are supplied and the integration is tested in staging. Production payment certification also requires a real merchant-approved end-to-end test and settlement reconciliation.
