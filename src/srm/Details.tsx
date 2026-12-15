import { Badge, Button, Callout, Card, CardBody, CardHeader, HeadRow, Modal, Table, TableContainer, Td, Tr } from '../components/ui';
import { useLang } from '../i18n';
import { scoreColumns } from './score-import';
import { demoSupplier, type SrmProject, type SrmRound } from './useSrmDemo';

export function ProjectDetails({ project }: { project: SrmProject }) {
  const th = useLang() === 'th';
  return <>
    <Card><CardHeader title={project.kind} description={project.projectType} /><CardBody>
      <p>{project.objective || '—'}</p>
      <p>{project.startDate} → {project.endDate} · {project.benefit} {project.indicator}</p>
      <p>{th ? 'ผู้รับผิดชอบ' : 'Owner'}: {project.owner} · {new Date(project.submittedAt).toLocaleString()}</p>
    </CardBody></Card>
    <Card><CardHeader title={th ? 'เอกสารแนบ' : 'Attachments'} /><CardBody>
      <ul className="space-y-2">{project.files.map((file, index) => <li key={index}>
        {file.downloadable ? <a className="text-brand-600 underline" href={`/__cpf-srm-demo?attachment=${encodeURIComponent(project.id)}&file=${index}`}>{file.name}</a> : <>{file.name} · {th ? 'ไฟล์ตัวอย่าง' : 'Demo file'}</>}
      </li>)}</ul>
    </CardBody></Card>
  </>;
}

export function SrmScoreModal({ round, granted, busy, error, onAdvance, onClose }: {
  round: SrmRound; granted: boolean; busy: boolean; error: string; onAdvance: () => void; onClose: () => void;
}) {
  const th = useLang() === 'th';
  const actionLabel = ({
    Draft: th ? 'ส่งให้ตรวจ' : 'Submit for review',
    'Under review': th ? 'ยืนยันผล' : 'Confirm scores',
    Confirmed: th ? 'เผยแพร่ไป Supplier Portal' : 'Publish to Supplier Portal',
    Published: '',
  })[round.status];

  return <Modal title={demoSupplier.name} eyebrow={`${demoSupplier.taxId} · ${round.period}`} badge={<Badge>{round.status}</Badge>} onClose={onClose}>
    <Card><CardHeader title={th ? 'คะแนนจากไฟล์ CPF' : 'Imported CPF scores'} description={round.source} />
      <TableContainer><Table>
        <HeadRow columns={['Assessment area', 'Score / 20']} />
        <tbody>{scoreColumns.map(([label, key]) => <Tr key={key}><Td>{label}</Td><Td>{round[key]?.toFixed(2) ?? '—'}</Td></Tr>)}</tbody>
      </Table></TableContainer>
    </Card>
    {!granted && <Callout tone="warning">{th ? 'เปิดสิทธิ์ SRM ให้ผู้ขายก่อนส่งผลประเมิน' : 'Grant SRM access before processing the assessment.'}</Callout>}
    {error && <Callout tone="danger"><span className="whitespace-pre-line">{error}</span></Callout>}
    <div className="flex flex-wrap justify-end gap-2 border-t border-line pt-4">
      <Button onClick={onClose}>Close</Button>
      {actionLabel && <Button variant="primary" disabled={busy || !granted} onClick={onAdvance}>{actionLabel}</Button>}
    </div>
  </Modal>;
}
