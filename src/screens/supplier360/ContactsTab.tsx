import type { Supplier } from '../../data/suppliers';
import { contactTone, supplierProfiles } from '../../data/contacts';
import { useNavigation } from '../../NavigationContext';
import { Avatar, Badge, Button, Card, CardBody, CardHeader, DetailGrid, EmptyState, HeadRow, Table, TableContainer, Td, Tr } from '../../components/ui';

// Supplier stakeholders from Contacts & Relationship, shown inside the supplier profile.
export default function ContactsTab({ supplier }: { supplier: Supplier }) {
  const { navigate } = useNavigation();
  const profile = supplierProfiles[supplier.id];
  const openRelationship = () => navigate('relationship', undefined, supplier.id);

  if (!profile) {
    return (
      <Card>
        <EmptyState title="No contacts recorded" description="No stakeholders have been added for this supplier yet." action={<Button onClick={openRelationship}>Open Contacts & Relationship</Button>} />
      </Card>
    );
  }

  const { contacts } = profile;

  return (
    <div className="space-y-5">
      <Card className="overflow-hidden">
        <CardHeader title="Contact list" description={`${contacts.length} stakeholders`} actions={<Button variant="link" onClick={openRelationship}>Open Contacts & Relationship</Button>} />
        <TableContainer>
          <Table minWidth={900}>
            <HeadRow columns={['First name', 'Last name', 'Mobile phone', 'Email', 'Position', 'User role']} />
            <tbody>
              {contacts.map(contact => {
                const [firstName, ...rest] = contact.name.split(' ');
                const lastName = rest.join(' ');
                return (
                  <Tr key={contact.email}>
                    <Td>
                      <div className="flex items-center gap-3">
                        <Avatar initials={`${firstName[0]}${lastName[0] ?? ''}`} />
                        <span className="font-medium text-ink">{firstName}</span>
                        {contact.type === 'Primary' && <Badge tone={contactTone.Primary} small>Primary</Badge>}
                      </div>
                    </Td>
                    <Td className="font-medium text-ink">{lastName}</Td>
                    <Td className="whitespace-nowrap"><a href={`tel:${contact.phone.replace(/\s/g, '')}`} className="hover:underline">{contact.phone}</a></Td>
                    <Td><a href={`mailto:${contact.email}`} className="break-all text-brand-700 hover:underline">{contact.email}</a></Td>
                    <Td>{contact.title}</Td>
                    <Td>{contact.userRole}</Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        </TableContainer>
      </Card>

      <Card>
        <CardHeader title="Commercial terms" description="Agreed with the supplier" />
        <CardBody><DetailGrid columns={2} items={[{ label: 'Payment terms', value: profile.paymentTerms }, { label: 'Lead time', value: profile.leadTime }, { label: 'Minimum order quantity', value: profile.moq }]} /></CardBody>
      </Card>
    </div>
  );
}
