import { useState } from 'react';
import type { Supplier } from '../../data/suppliers';
import { complianceCompanies, complianceGroups, daysLabel, documentCategories, documentCategoryOf, itemStatusLabel, statusTone, type ComplianceItem } from '../../data/compliance';
import { documentDescription, documentIssuer } from '../../data/documentInfo';
import { Badge, Button, Card, CardHeader, DetailGrid, EmptyState, Eyebrow, HeadRow, Modal, Table, TableContainer, Td, Tr } from '../../components/ui';

// Verified, or still valid but close to expiry; missing, expired and pending items are followed up in the Documents module.
const isApproved = (item: ComplianceItem) => item.status === 'Verified' || item.status === 'Expiring';
const categoryOf = (item: ComplianceItem) => (item.group === 'Documents' ? documentCategoryOf(item) : complianceGroups.find(entry => entry.group === item.group)?.title ?? item.group);
const validityLabel = (item: ComplianceItem) => (item.group === 'Documents' ? 'Valid until' : 'Next review');
const expiryOf = (item: ComplianceItem) => (item.expiry === '—' ? 'No expiry' : item.expiry);

function DocumentTable({ items, onView }: { items: ComplianceItem[]; onView: (item: ComplianceItem) => void }) {
  return (
    <TableContainer>
      <Table minWidth={760}>
        <HeadRow columns={['Document / Compliance name', 'Type', 'Expiry', 'Status', '']} />
        <tbody>
          {items.map(item => (
            <Tr key={`${item.group}-${item.name}`} onClick={() => onView(item)}>
              <Td className="font-medium text-ink">{item.name}</Td>
              <Td className="text-ink-muted">{item.type}</Td>
              <Td className="whitespace-nowrap">{expiryOf(item)}</Td>
              <Td><Badge tone={statusTone[item.status]} dot small>{itemStatusLabel(item)}</Badge></Td>
              <Td><Button size="xs" variant="link" onClick={event => { event.stopPropagation(); onView(item); }}>View</Button></Td>
            </Tr>
          ))}
        </tbody>
      </Table>
    </TableContainer>
  );
}

function DocumentModal({ item, lastSync, onClose }: { item: ComplianceItem; lastSync?: string; onClose: () => void }) {
  const issuer = documentIssuer(item);
  return (
    <Modal title={item.name} eyebrow={categoryOf(item)} onClose={onClose}>
      <div className="space-y-5">
        <div>
          <Eyebrow className="mb-1">What this document is</Eyebrow>
          <p className="text-body text-ink-soft">{documentDescription(item)}</p>
        </div>
        <DetailGrid items={[
          { label: 'Document type', value: item.type },
          { label: 'Status', value: <Badge tone={statusTone[item.status]} dot small>{itemStatusLabel(item)}</Badge> },
          ...(issuer ? [{ label: 'Issued by', value: issuer }] : []),
          { label: 'Verification source', value: item.source },
          { label: validityLabel(item), value: expiryOf(item) },
          ...(item.daysLeft !== null ? [{ label: 'Time remaining', value: daysLabel(item.daysLeft) }] : []),
          { label: 'Owner', value: item.owner },
          ...(lastSync ? [{ label: 'Last verified', value: lastSync }] : []),
        ]} />
        <p className="border-t border-line-subtle pt-4 text-caption text-ink-muted">{`The file is held by ${item.source}. SLM opens it through an authorised link once the source integration provides one; no file is stored in this demo.`}</p>
        <div className="flex justify-end"><Button variant="primary" onClick={onClose}>Close</Button></div>
      </div>
    </Modal>
  );
}

// Read-only list of what a supplier holds: documents verified by the connected sources and compliance that passed.
export default function DocumentsTab({ supplier }: { supplier: Supplier }) {
  const company = complianceCompanies.find(item => item.id === supplier.id);
  const [viewing, setViewing] = useState<ComplianceItem | null>(null);
  const approved = (company?.items ?? []).filter(isApproved);
  // Insurance is not part of this view.
  const documents = approved.filter(item => item.group === 'Documents' && documentCategoryOf(item) !== 'Insurance');
  const passed = approved.filter(item => item.group !== 'Documents');
  const rows = [
    ...documentCategories.flatMap(category => documents.filter(item => documentCategoryOf(item) === category)),
    ...complianceGroups.flatMap(entry => passed.filter(item => item.group === entry.group)),
  ];

  if (!rows.length) {
    return (
      <Card>
        <EmptyState title="No verified documents yet" description="Documents and compliance results appear here once the connected sources have verified them." />
      </Card>
    );
  }

  return (
    <>
      <Card className="overflow-hidden">
        <CardHeader
          title="Verified documents and compliance"
          description="What this supplier holds, as verified by the connected sources. Select a row to see what the document is."
          actions={company && <span className="text-caption text-ink-muted">{`Last synced ${company.lastSync}`}</span>}
        />
        <DocumentTable items={rows} onView={setViewing} />
      </Card>
      {viewing && <DocumentModal item={viewing} lastSync={company?.lastSync} onClose={() => setViewing(null)} />}
    </>
  );
}
