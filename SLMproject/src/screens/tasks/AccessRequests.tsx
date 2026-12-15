import { useState } from 'react';
import { suppliers } from '../../data/suppliers';
import { UserPlusIcon } from '../../components/icons';
import type { AccessApproval, AccessRequest } from '../../data/accessRequests';
import { Badge, Button, Callout, DetailGrid, Modal } from '../../components/ui';

export default function AccessRequests({ request: selected, approval, viewer, teamView, responsibleOf, onApprove, onClose }: {
  request: AccessRequest;
  approval?: AccessApproval;
  viewer: string;
  teamView: boolean;
  responsibleOf: (supplierId: string) => string;
  onApprove: (approval: AccessApproval) => void;
  onClose: () => void;
}) {
  const [error, setError] = useState('');
  const companyName = (supplierId: string) => suppliers.find(company => company.id === supplierId)?.name ?? supplierId;

  function approve() {
    if (teamView || responsibleOf(selected.supplierId) !== viewer) {
      setError('เลือกมุมมองของ Sourcing ผู้รับผิดชอบเพื่ออนุมัติ');
      return;
    }
    onApprove({ by: viewer, at: new Date().toLocaleString('th-TH') });
  }

  return (
        <Modal title="พิจารณาคำขอเพิ่มสิทธิ์" eyebrow={`${selected.id} · Supplier Portal`} badge={<Badge tone={approval ? 'success' : 'warning'} dot>{approval ? 'อนุมัติแล้ว' : 'รออนุมัติ'}</Badge>} closeLabel="ปิดรายละเอียด" onClose={onClose}>
          {error && <Callout tone="danger" title={error} />}
          <section aria-label="ผู้ขอรับสิทธิ์" className="flex items-start gap-4 rounded-card border border-line bg-canvas p-4">
            <span className="grid size-12 shrink-0 place-items-center rounded-card bg-brand-100 text-brand-700"><UserPlusIcon className="size-6" /></span>
            <div className="min-w-0 flex-1">
              <p className="text-caption text-ink-muted">ผู้ขอรับสิทธิ์</p>
              <h3 className="mt-1 text-lg font-semibold text-ink">{selected.contact}</h3>
              <p className="mt-1 text-body text-ink-soft">{companyName(selected.supplierId)}</p>
              <p className="mt-1 text-caption text-ink-muted">{selected.supplierId}</p>
            </div>
          </section>

          <section aria-label="รายละเอียดสิทธิ์ที่ขอ" className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line-subtle pb-3">
              <h3 className="font-semibold text-ink">สิทธิ์ที่ขอเพิ่ม</h3>
              <Badge tone="brand">{selected.role}</Badge>
            </div>
            <DetailGrid items={[
              { label: 'ผู้ส่งคำขอ', value: selected.requestedBy },
              { label: 'Sourcing ผู้รับผิดชอบ', value: responsibleOf(selected.supplierId) },
            ]} />
            <div>
              <p className="mb-2 text-caption font-medium text-ink-muted">เหตุผลในการขอสิทธิ์</p>
              <p className="rounded-control bg-canvas p-3 text-body text-ink">{selected.reason}</p>
            </div>
          </section>

          {approval ? <Callout tone="success" title="อนุมัติแล้ว (จำลอง)">{approval.by} · {approval.at} · บันทึกผลใน SLM สำหรับรีวิว</Callout>
            : teamView && <Callout tone="info" title="เลือกมุมมองของ Sourcing ผู้รับผิดชอบเพื่ออนุมัติ">ปิดหน้าต่างนี้แล้วเลือก {responsibleOf(selected.supplierId)} จากตัวเลือกด้านบน</Callout>}

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-line pt-4">
            <p className="max-w-sm text-caption text-ink-muted">ข้อมูลจำลอง · ยังไม่ส่งผลอนุมัติไปยัง Supplier Portal</p>
            <div className="flex items-center gap-2">
              <Button onClick={onClose}>Close</Button>
              {!approval && !teamView && <Button variant="primary" onClick={approve}>อนุมัติสิทธิ์</Button>}
            </div>
          </div>
        </Modal>
  );
}
