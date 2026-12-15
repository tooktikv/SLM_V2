import type { ComplianceItem } from './compliance';

// MOCK: what each kind of document is, until the document sources provide their own descriptions.
const descriptionOfType: Record<string, string> = {
  'Company registration': 'Proof that the company is legally registered, with its registered name, address and directors.',
  'Tax registration': 'Confirms that the company is registered with the tax authority and holds a valid tax ID.',
  Financial: 'Financial record used to assess the financial health of the supplier and its ability to keep supplying.',
  Policy: 'Written policy the supplier has committed to, such as a code of conduct or an ESG policy.',
  'Quality certification': 'Independent certification that the supplier runs a quality management system to the stated standard.',
  'Environmental certification': 'Independent certification of the environmental management system of the supplier.',
  Regulatory: 'Declaration showing that the supplier products meet a regulation that applies to them.',
  'Operating permit': 'Licence from the authority that allows the supplier to operate its site or activity.',
  'ESG data': 'ESG information submitted by the supplier.',
  'Commercial contract': 'Signed agreement that sets the commercial terms between us and the supplier.',
  'Quality contract': 'Agreement on quality requirements, inspection and the handling of defects.',
  'Legal contract': 'Legal agreement between us and the supplier, such as a confidentiality agreement.',
  'On-site audit': 'Audit of the site and quality system of the supplier. The latest result is recorded here.',
  'Annual questionnaire': 'Self-assessment questionnaire that the supplier completes every year.',
  'Periodic check': 'Sanctions and watchlist check that is repeated at regular intervals.',
  'Continuous monitoring': 'Continuous monitoring of news and watchlists for adverse findings.',
};

const issuerOfName: Record<string, string> = {
  'Company Registration Certificate (DBD)': 'Department of Business Development (DBD)',
  'VAT Registration (P.P.20)': 'Revenue Department',
  'Factory License (Dor Ngor 4)': 'Department of Industrial Works',
  'Customs Broker License': 'Customs Department',
  'ISO 9001:2015 (SGS Thailand)': 'SGS (Thailand) Limited',
  'ISO 14001:2015 (SGS Thailand)': 'SGS (Thailand) Limited',
};

export const documentDescription = (item: ComplianceItem) => descriptionOfType[item.type] ?? 'Supplier document verified by the connected sources.';
export const documentIssuer = (item: ComplianceItem) => issuerOfName[item.name];
