# Government source review · 20 December 2026

## Findings before implementation

Opened [e-RaktKosh](https://eraktkosh.mohfw.gov.in/) and followed its public [directory](https://eraktkosh.mohfw.gov.in/eraktkoshPortal/#/publicPages/bloodBankDirectory) and [availability search](https://eraktkosh.mohfw.gov.in/eraktkoshPortal/#/publicPages/bloodAvailabilitySearch). In Chrome, selected Andhra Pradesh and the Guntur and NTR districts using the public search controls, with all groups and Packed Red Blood Cells. The results included Vijayawada. No login or donor records were used.

The network panel showed a master list POST and public GET requests for bloodbanks and blood-availability. The latter used stateCode 28, districtId 548 or 749 and componentId 12. Search results returned HTTP 200 even when the portal's separate hospital refresh and logging calls returned 500. These are observations of the website, not a documented service contract. Never replay login, telemetry or private requests.

[C-DAC](https://cdac.gov.in/index.aspx?id=product_details&productId=e-RaktKosh) describes integration APIs and gives eraktkosh@cdac.in for enquiries. The [portal terms](https://eraktkosh.mohfw.gov.in/BLDAHIMS/bloodbank/termsAndConditions.cnt) describe reference use and recommend independent verification. No public third-party automation agreement, guaranteed schema, quota, timestamp timezone or unrestricted republication licence was established. API Setu research did not establish a specific self-service contract.

The [National Health Portal directory on data.gov.in](https://data.gov.in/catalog/blood-bank-directory-national-health-portal) lists two resources and directory metadata, not verified inventory. The catalogue metadata was readable but the browser returned Access Denied during resource discovery. No restricted export was retrieved or retried around that restriction.

## Decision

Use a limited reference selection of public facility facts from the two searches for this local demonstration. Preserve retrieval dates and unmodified source timestamps separately. Never infer zero units from omitted groups. Do not claim current availability from a snapshot. Refer users to the official search and the facility. Keep recurring pulls off. Obtain written confirmation from C-DAC for automated use, retention and redistribution before enabling sync or publishing the reference data externally. If the approved interface differs, update the adapter and validate it against that contract. Store no government donor data. Keep user location and patient details out of all government requests.


## In-app search update

The primary search now uses a same-origin Node handler in Vite and Vercel. The official link is for optional verification. Rechecking public integration information did not establish blanket permission for unattended access. No live pulls were enabled. Only an explicitly authorized refresh may label a newly fetched response live. Stock timestamps remain separate from the time of retrieval.
