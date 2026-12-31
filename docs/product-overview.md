# Product overview

## The problem

Product information for a garment usually lives in spreadsheets, supplier emails and an ERP.
Nobody can say which version is correct, who approved it, or what the customer was shown last year.
TraceProduct gives each product one passport with an approved public version and a full history.

## People

| Role                 | Does                                                          |
| -------------------- | ------------------------------------------------------------- |
| Administrator        | Everything, including the company's plan                      |
| Product manager      | Maintains products, edits passports, imports and exports      |
| Materials lead       | Maintains materials, suppliers and documents; edits passports |
| Reviewer             | Approves, requests changes, publishes and withdraws           |
| Integration operator | Runs imports, synchronisation and exports                     |
| Consumer             | Reads the public portal, with no account                      |

## Main journey

```mermaid
flowchart LR
  A[Create or import product] --> B[Complete the passport]
  B --> C[Request review]
  C -->|changes needed| B
  C --> D[Approve]
  D --> E[Publish]
  E --> F[Print the QR code]
  F --> G[Customer reads the portal]
  E --> H[Prepare the next version]
  H --> B
```

## Regulatory scope

The textile template is an example. Required fields and percentage rules were chosen for this
product. Completing a passport does not certify compliance with Regulation (EU) 2024/1781 or any
other standard, and the application says so in the editor, the settings and the public portal.

# Case study

## Decisions that shaped the product

- **Publishing takes a snapshot.** The portal reads a frozen copy, so renaming a supplier today
  cannot change what was approved last month. The database refuses to modify a published version.
- **A conflict is shown, not overwritten.** Each save says which revision it started from. If
  somebody saved first, the editor lists only the fields that differ and preselects the ones
  changed on one side.
- **PostgreSQL remembers every job.** Redis only carries messages. Losing Redis delays work but
  does not lose it.
- **Failure can be demonstrated.** The simulated ERP can be slow, unstable or down on demand.

## What was checked

[Test scenarios](test-scenarios.md) lists the evidence for each required situation. The browser
tests also run automatic WCAG 2.2 A and AA rules on every screen at desktop and phone width.
They found problems that manual review had missed: horizontal overflow on phones, links
recognisable only by colour, and a review button that led to the wrong pending field.

Automatic rules cover only part of WCAG. No test with assistive technology users has been done.

## Limits

- The sign-in is for demonstrations only.
- References such as `TP-000124` are consecutive, so public passports can be listed by guessing.
  Drafts and withdrawn passports still answer 404.
- View counts can be inflated by repeated requests until rate limiting exists at the edge.
- Isolation between companies is enforced by queries and foreign keys. PostgreSQL row-level
  security would add a further barrier.
- Load has not been tested, so no capacity figures are claimed.
