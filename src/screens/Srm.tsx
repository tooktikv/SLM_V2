import { useEffect, useRef, useState } from 'react';
import Header from '../components/Header';
import { BackLink, Badge, Button, Callout, Card, CardBody, CardHeader, HeadRow, Modal, Page, PageContent, Select, Table, TableContainer, Tabs, Td, Tr } from '../components/ui';
import { useNavigation } from '../NavigationContext';
import { useLang } from '../i18n';
import { acknowledgeSrmProject, changeSrmDemo, demoSupplier, importSrmScores, loadSrmDemo, useSrmDemo, type SrmProject, type SrmRound } from '../srm/useSrmDemo';
import { ProjectDetails, SrmScoreModal } from '../srm/Details';

import { scoreHeaders } from '../srm/score-import';

export default function Srm() {
  const { section, setSection, focusSupplierId, navigate } = useNavigation();
  const th = useLang() === 'th';
  const data = useSrmDemo();
  const [period, setPeriod] = useState(focusSupplierId || '2026 Q2');
  const [previewProjectId, setPreviewProjectId] = useState('');
  const upload = useRef<HTMLInputElement>(null);
  const [details, setDetails] = useState(Boolean(focusSupplierId));
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const round = data.records.find(record => record.period === period) ?? data.records[0];
  const project = data.projects.find(item => item.id === focusSupplierId);
  const previewProject = data.projects.find(item => item.id === previewProjectId);
  const tab = section === 'assessment' || section === 'projects' ? section : 'suppliers';

  useEffect(() => { void loadSrmDemo().catch((err: Error) => setError(err.message)); }, []);

  async function perform(action: 'grant' | 'revoke' | 'advance', item?: SrmRound) {
    setBusy(true);
    setError('');
    try { await changeSrmDemo(action, item); }
    catch (err) { setError(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  }

  async function acknowledge(item: SrmProject) {
    setBusy(true);
    setError('');
    try { await acknowledgeSrmProject(item.id); }
    catch (err) { setError(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  }

  function projectAction(item: SrmProject) {
    return <div className="space-y-2">
      {error && <Callout tone="danger">{error}</Callout>}
      {item.acknowledgedAt
        ? <Badge tone="success">{th ? 'รับทราบแล้ว' : 'Acknowledged'}</Badge>
        : <Button variant="primary" disabled={busy} onClick={() => void acknowledge(item)}>{th ? 'รับทราบโครงการ' : 'Acknowledge project'}</Button>}
    </div>;
  }

  async function importFile(file: File) {
    setError('');
    setBusy(true);
    try { await importSrmScores(file); }
    catch (err) { setError(err instanceof Error ? err.message : String(err)); }
    finally { setBusy(false); }
  }

  async function downloadTemplate() {
    setError('');
    try {
      const { default: writeExcelFile } = await import('write-excel-file/browser');
      await writeExcelFile([scoreHeaders, [demoSupplier.taxId, '2026 Q2', 14.22, 16, null, null, null]]).toFile('srm-quick-win-template.xlsx');
    } catch {
      setError('Unable to download the score template.');
    }
  }

  if (tab === 'projects' && project) {
    return (
      <Page>
        <Header breadcrumb={['Relationships', 'SRM', th ? 'โครงการที่ผู้ขายส่ง' : 'Submitted projects']} title={project.name} />
        <PageContent>
          <div className="space-y-4">
            <BackLink onClick={() => navigate('srm', 'projects')}>
              {th ? 'กลับไปยังโครงการที่ผู้ขายส่ง' : 'Back to submitted projects'}
            </BackLink>
            <p className="text-caption text-ink-muted">{demoSupplier.name} · {project.id}</p>
            <ProjectDetails project={project} />
            {projectAction(project)}
          </div>
        </PageContent>
      </Page>
    );
  }

  return (
    <Page>
      <Header breadcrumb={['Relationships']} title="Supplier Relationship Management (SRM)" />
      <PageContent>
        <div className="space-y-4">
          <Tabs label="SRM views" value={tab} onChange={setSection} items={[
            { value: 'suppliers', label: th ? 'ผู้ขายในโครงการ' : 'SRM suppliers' },
            { value: 'assessment', label: th ? 'ผลประเมินรายไตรมาส' : 'Quarterly assessments' },
            { value: 'projects', label: th ? 'โครงการที่ผู้ขายส่ง' : 'Submitted projects' },
          ]} />
          {error && <Callout tone="danger"><span className="whitespace-pre-line">{error}</span></Callout>}
          {tab === 'suppliers' ? <Card>
            <CardHeader title={th ? 'สิทธิ์เข้าร่วม SRM' : 'SRM enrollment'} />
            <TableContainer><Table minWidth={650}>
              <HeadRow columns={['Supplier', 'Tax ID', 'Vendor Code', 'Status', 'Actions']} />
              <tbody><Tr>
                <Td>{demoSupplier.name}</Td><Td>{demoSupplier.taxId}</Td><Td>{demoSupplier.vendor} · 1 {th ? 'สาขา' : 'branch'}</Td>
                <Td><Badge tone={data.granted ? 'success' : 'neutral'}>{data.granted ? (th ? 'เปิดสิทธิ์แล้ว' : 'Granted') : (th ? 'รอเปิดสิทธิ์' : 'Access pending')}</Badge></Td>
                <Td><Button disabled={busy} variant={data.granted ? 'secondary' : 'primary'} onClick={() => void perform(data.granted ? 'revoke' : 'grant')}>
                  {data.granted ? (th ? 'ถอนสิทธิ์ SRM' : 'Revoke SRM access') : (th ? 'เปิดสิทธิ์ SRM' : 'Grant SRM access')}
                </Button></Td>
              </Tr></tbody>
            </Table></TableContainer>
          </Card> : tab === 'projects' ? <Card>
            <CardHeader title={th ? 'โครงการที่ผู้ขายส่ง' : 'Supplier project submissions'} />
            <TableContainer><Table minWidth={680}>
              <HeadRow columns={['Project', 'Supplier', 'Type', 'Owner', 'Actions']} />
              <tbody>{data.projects.map(item => <Tr key={item.id}>
                <Td>{item.name}</Td><Td>{demoSupplier.name}</Td><Td>{item.kind}</Td><Td>{item.owner}</Td>
                <Td><Button onClick={() => setPreviewProjectId(item.id)}>{th ? 'ดูโครงการ' : 'View project'}</Button></Td>
              </Tr>)}</tbody>
            </Table></TableContainer>
            {!data.projects.length && <CardBody>{th ? 'ยังไม่มีโครงการที่ส่งมา' : 'No submitted projects yet.'}</CardBody>}
          </Card> : <Card>
            <CardHeader title={th ? 'คะแนนรายไตรมาส' : 'Quarterly results'} description={th ? 'อัปโหลด .xlsx ที่คำนวณคะแนนแล้ว (ไม่เกิน 2 MB)' : 'Upload a pre-calculated .xlsx workbook (up to 2 MB).'} actions={
              <>
                <Button onClick={() => void downloadTemplate()}>{th ? 'ดาวน์โหลดไฟล์ตัวอย่าง' : 'Download Excel template'}</Button>
                <Button variant="primary" disabled={busy || !data.granted} onClick={() => upload.current?.click()}>{th ? 'อัปโหลด Excel' : 'Upload Excel'}</Button>
                <input ref={upload} type="file" aria-label="SRM Excel workbook" accept=".xlsx" hidden onChange={event => {
                  const file = event.target.files?.[0];
                  event.target.value = '';
                  if (file) void importFile(file);
                }} />
                <Select aria-label={th ? 'ไตรมาส' : 'Quarter'} value={round?.period ?? ''} onChange={event => setPeriod(event.target.value)} disabled={!round}>
                  {!round && <option value="">—</option>}
                  {data.records.map(row => <option key={row.period} value={row.period}>{row.period}</option>)}
                </Select>
              </>
            } />
            {!round && <CardBody>{th ? 'ยังไม่มีคะแนนที่นำเข้า' : 'No imported scores yet.'}</CardBody>}
            <TableContainer><Table minWidth={680}>
              <HeadRow columns={['Supplier', 'Cost / 20', 'Quality / 20', 'Status', 'Actions']} />
              <tbody>{round && <Tr>
                <Td>{demoSupplier.name}</Td><Td>{round.costScore.toFixed(2)}</Td><Td>{round.qualityScore.toFixed(2)}</Td>
                <Td><Badge tone={round.status === 'Published' ? 'success' : 'info'}>{round.status}</Badge></Td>
                <Td><Button onClick={() => setDetails(true)}>{th ? 'ดูคะแนน' : 'View scores'}</Button></Td>
              </Tr>}</tbody>
            </Table></TableContainer>
          </Card>}
        </div>
      </PageContent>
      {details && tab === 'assessment' && round && <SrmScoreModal round={round} granted={data.granted} busy={busy} error={error} onAdvance={() => void perform('advance', round)} onClose={() => setDetails(false)} />}
      {tab === 'projects' && previewProject && (
        <Modal title={previewProject.name} eyebrow={`${demoSupplier.name} · ${previewProject.id}`} onClose={() => setPreviewProjectId('')}>
          <div className="space-y-4 p-5"><ProjectDetails project={previewProject} />{projectAction(previewProject)}</div>
        </Modal>
      )}
    </Page>
  );
}
