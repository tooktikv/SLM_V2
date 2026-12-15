import { getSupplyAssurance, uniqueFailedGrs, type FailedGr, type SupplyAssurance } from '../../data/performance';
import { EyeIcon } from '../../components/icons';
import { Badge, Button, Callout, Card, CardBody, CardHeader, EmptyState, Grid, HeadRow, Table, TableContainer, Td, Tr } from '../../components/ui';
import { useT } from '../../i18n';
import { formatDate } from '../qualification/shared';
import type { Supplier } from '../../data/suppliers';

function GrResult({ result }: { result: FailedGr['onTimeResult'] | FailedGr['inFullResult'] | FailedGr['otifResult'] }) {
  const label = result === 'Late' ? 'Late delivery' : result === 'Short' ? 'Incomplete delivery' : result;
  return <Badge small tone={result === 'Pass' ? 'success' : 'danger'}>{label}</Badge>;
}

function FailedGrTable({ data }: { data: SupplyAssurance }) {
  const t = useT();
  const { rows, conflict } = uniqueFailedGrs(data.failedGrs);
  const mismatched = rows.length !== data.failedGrCount;
  return (
    <Card className="overflow-hidden">
      <CardHeader title="Failed GR records" description={<>{data.failedGrCount} {t('of')} {data.totalGrCount} {t('records')}</>} />
      <div>
        {conflict ? <Callout tone="danger" title="Conflicting GR details">{conflict}</Callout>
          : mismatched ? <Callout tone="danger" title="GR details do not match the summary" />
          : rows.length ? (
            <TableContainer>
              <Table minWidth={1100}>
                <HeadRow columns={['GR Number', 'PO Number / Line', 'Delivery due date', 'Received date', 'Required quantity', 'Received quantity', 'OT', 'IF', 'OTIF']} />
                <tbody>{rows.map(row => (
                  <Tr key={row.grNumber}>
                    <Td dense className="font-medium text-ink">{row.grNumber}</Td>
                    <Td dense>{row.poNumber} / {row.poLine}</Td>
                    <Td dense className="whitespace-nowrap">{formatDate(row.dueDate)}</Td>
                    <Td dense className="whitespace-nowrap">{formatDate(row.receivedDate)}</Td>
                    <Td dense>{row.requiredQuantity} {t(row.unit)}</Td>
                    <Td dense>{row.receivedQuantity} {t(row.unit)}</Td>
                    <Td dense><GrResult result={row.onTimeResult} /></Td>
                    <Td dense><GrResult result={row.inFullResult} /></Td>
                    <Td dense><GrResult result={row.otifResult} /></Td>
                  </Tr>
                ))}</tbody>
              </Table>
            </TableContainer>
          ) : <EmptyState title="No failed GR records" />}
      </div>
    </Card>
  );
}

export default function EnsureSupply({ supplier, onViewKpi }: { supplier: Supplier; onViewKpi: () => void }) {
  const t = useT();
  // OT/IF/OTIF and Ensure Supply results will come from EPOne; currently provided by mock data.
  const data = getSupplyAssurance(supplier.id);
  return (
    <>
      <Card>
        <CardHeader title="Ensure Supply (Supply Assurance)" description={data ? `${data.period} · ${t(data.roundStatus)}` : undefined} actions={<Button variant="link" aria-label={t('View KPI score')} title={t('View KPI score')} onClick={onViewKpi}><EyeIcon /></Button>} />
        {data ? (
          <CardBody>
            <div>
              <div className="text-caption font-medium text-ink-muted">{t('Ensure Supply score')}</div>
              <div className="mt-1 text-2xl font-semibold tabular-nums text-ink">{data.score.toFixed(2)} / {data.maxScore} <span className="text-body font-normal text-ink-muted">{t('points')}</span></div>
              <div className="mt-1 text-caption text-ink-muted">{t('Source')}: {data.source} · {t('Demo data')}</div>
            </div>
            <Grid cols={3} className="mt-4">
              {([
                ['On Time', 'On time', data.onTime],
                ['In Full', 'In full', data.inFull],
                ['OTIF', 'Passed both', data.otif],
              ] as const).map(([label, countLabel, metric]) => (
                <div key={label} className="rounded-control border border-line-subtle p-3">
                  <div className="text-body font-semibold text-ink">{label}</div>
                  <div className="mt-1 text-lg font-semibold tabular-nums text-ink"><span className="text-caption font-medium text-ink-muted">{t('Rate')} </span>{metric.rate.toFixed(1)}%</div>
                  <div className="mt-1 text-caption text-ink-muted">{t(countLabel)} {metric.passedCount}/{metric.countedCount} {t('records')}</div>
                  <div className="mt-1 text-caption font-medium text-ink">{metric.score}/{metric.maxScore} {t('points')}</div>
                </div>
              ))}
            </Grid>
          </CardBody>
        ) : <EmptyState title="No Ensure Supply data for this period" />}
      </Card>
      {data && <FailedGrTable data={data} />}
    </>
  );
}
