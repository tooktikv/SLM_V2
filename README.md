# SLM Platform

From the repository root, install dependencies and start the application:

```sh
npm install
npm run dev
```

Open the local URL printed by Vite. The application remains in `SLMproject/`;
the root commands forward to it. `npm install` also installs its dependencies.

Other commands available from the root are `npm test`, `npm run typecheck`,
`npm run build`, `npm run preview`, and `npm run format`. The existing commands
and VS Code tasks in `SLMproject/` continue to work.

The AVL report uses demo data and is not connected to Pantavanij. Its KPI
counts summarize the filtered table rows (one row per AVL, supplier and category);
repeated supplier/category pairs are counted separately. Expiring AVL counts
include effective approvals expiring today through the next 30 days.
AVL view/export settings are in Administration > Users & Access and reset on
reload. The prototype runs as Admin and has no authentication or server-side
access enforcement; these permissions are not production security controls.

The notification bell shows sourcing task activity and opens the exact record
in My Tasks. Supplier tasks, Sample Requests, access requests, CAP reviews and SRM
reviews share one table, with explicit task types and All / Not done / Done filters.
Search, responsible person, category, type, source status and flag filters apply to
that same inbox and its CSV export. Completion uses each source workflow: access
approval, SRM project acknowledgement, published SRM scores and terminal supplier
task states. Approved/rejected CAP reviews and closed cases remain available as
done review work without changing the CAR status; CAP decisions remain SQM-only.
Access approval is still an in-memory demo and available only in the responsible
person's view. Notification task links still open the exact task detail.
All My Tasks view actions open details in a modal over the same inbox, including
supplier/sample tasks, access requests, CAP overviews and SRM projects/scores.
Closing a modal preserves the current filters. Source-module links remain
explicit navigation actions; CAP review stays in SQM, while existing supplier,
sample, access and SRM actions remain available in their detail modals.
Sample Requests have one linked task each; sample actions still use
the existing sample service (no duplicate Supplier Portal assignment). Due-soon
reminders cover today through three days ahead; closed tasks and drafts do not
receive due reminders. Favorite is personal to the demo signed-in user James Kim,
independent of the team viewing filter, and alerts only on subsequent activity.
Document tasks can be flagged Urgent. Supplier messages can be flagged for
follow-up after choosing an open task of the same supplier in the chat widget.
Task flags, read states and chat follow-ups are in-memory demo data and reset on
reload; no live notification feed, email delivery or authenticated user exists.

Risk questionnaires and scores originate in Supplier Portal, using the customer's
Inherent Risk criteria spreadsheet. A result that remains High is sent to SQM
for automatic CAR creation. All CAR/CAP cases (including audit cases) are created,
answered, reviewed and approved in SQM. SLM displays the SQM stage and retains received
results/history; My Tasks opens SQM for CAP review rather than approving locally.
SLM has no local CAR creation, audit execution, response or approval form.
SQM links use the reserved `sqm.example` demo host. Snapshots and the inbound
result handler are in-memory only and reset on reload; authenticated callbacks,
durable storage, and live SQM/Portal integration are not implemented.

Audit & Assessment contains five tabs: Inherent & Residual Risk, Site Audit,
Quality Audit, ESG Audit, and Other Audits. Supplier Quality Audit is included in
Quality Audit; financial, operational, and cybersecurity records appear in Other
Audits. Audit KPIs and exports follow the selected tab, search, and filters.
Risk Management groups internal SLM records by the supplier master's product
category. The original KPI/chart layout contains category bars, a dimension-by-risk
heatmap, and top-risk suppliers above a single supplier list (no separate category
or risk-register table). Charts and supplier records share search, category, risk
level and dimension filters. Qualification status, document follow-ups, open audit
findings, active CAR/CAP and received elevated residual results provide the
signals; supplier counts are distinct per dimension and no combined score is
invented. Missing document data is not reported as zero or confirmed risk.
Overview modals group supplier details and source evidence into read-only cards,
with counts and links to the corresponding SLM records;
SQM remains responsible for Audit/CAR/CAP actions. The general
mock S360 link is under Dashboard & Report > Risk for additional supplier risk
details, not the Risk Management page. Supplier Profile still shows Portal risk
results. CAR's return-to-residual link opens the assessment tab under Audit.

Audit findings and CAR/CAP share links keyed by audit ID and finding ID. Each
finding has at most one CAR. Audit is a read-only table with mock SQM links for
every audit and links to the related CAR/CAP overview list, filtered by audit ID.
CAR/CAP uses a read-only list and summary modal, not a local workflow or detailed
CAR/CAP form. Source links return to the highlighted audit row/finding reference;
risk-origin CARs reopen the matching supplier/case/dimension response. The risk
tab retains Supplier Portal answers and results, with contextual mock SQM links
for every assessment, including Low risk and cases without a CAR. Missing legacy source audits
are explicitly labelled, never replaced with an unrelated audit. SQM status
updates do not rewrite audit findings/grades or automatically close the audit.
These links and updates remain in-memory demo behavior, not live integrations.
Audit, risk assessment and CAR/CAP tables use a single rightmost View overview
button. The read-only modal shows results, received supplier answers or explicitly
missing data, and mock SQM links. Audit and risk overview modals link to the related
CAR/CAP tracking list or exact case in SLM; no link is fabricated without a case.
References are plain text and SQM stages use a colored status dot.
