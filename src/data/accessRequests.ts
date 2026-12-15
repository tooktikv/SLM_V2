export type AccessRequest = {
  id: string; supplierId: string; contact: string; requestedBy: string; role: string; reason: string;
};
export type AccessApproval = { by: string; at: string };

export const accessRequests: AccessRequest[] = [
  { id: 'AR-0142', supplierId: 'SUP-0124', contact: 'พิมพ์ชนก วัฒนา', requestedBy: 'นลิน · Supplier Company Admin', role: 'Supplier User', reason: 'ประสานงานและส่งเอกสารให้ CPF' },
  { id: 'AR-0143', supplierId: 'SUP-0034', contact: 'Lin Wei', requestedBy: 'Mei Lin · Supplier Company Admin', role: 'Supplier Admin', reason: 'ดูแลสิทธิ์ผู้ใช้ในบริษัท' },
];
