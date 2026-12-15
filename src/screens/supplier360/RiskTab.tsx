import type { Supplier } from '../../data/suppliers';
import { financialGradeOf, financialIndicators, portfolioStrengths, riskCategories, riskLevelOf, strengthsOf, type RiskLevel } from '../../data/riskProfile';
import { supplierPortalRiskResults } from '../../data/portalRisk';
import { useNavigation } from '../../NavigationContext';
import { useT } from '../../i18n';
import { Badge, Button, Card, CardBody, CardHeader, DetailGrid, EmptyState, Grid, HeadRow, ProgressBar, RadarChart, Table, TableContainer, Td, Tr, cx, type Tone } from '../../components/ui';

const levelTone: Record<RiskLevel, Tone> = { 'Low Risk': 'success', 'Medium Risk': 'warning', 'High Risk': 'danger', Critical: 'danger' };
const outlookTone = { Positive: 'success', Stable: 'neutral', Negative: 'danger' } as const;

const average = (values: number[]) => Math.round(values.reduce((total, value) => total + value, 0) / values.length);
const portalTone = (level: string): Tone => level === 'High' ? 'danger' : level === 'Medium' ? 'warning' : 'success';

export default function RiskTab({ supplier, riskValue }: { supplier: Supplier; riskValue: number }) {
  const { navigate } = useNavigation();
  const t = useT();
  const strengths = strengthsOf(supplier);
  const portfolio = portfolioStrengths();
  const overall = average(strengths);
  const strongest = strengths.indexOf(Math.max(...strengths));
  const weakest = strengths.indexOf(Math.min(...strengths));
  const financialStrength = strengths[0];
  const financialLevel = riskLevelOf(financialStrength);
  const indicators = financialIndicators[supplier.id];
  const portalResults = supplierPortalRiskResults(supplier.id);

  return (
    <div className="space-y-5">
      <section aria-label="S360" className="space-y-5">
      <div className="text-body font-semibold text-ink">S360</div>
      <Grid cols="split3">
        <Card className="xl:col-span-2">
          <CardHeader title="Supplier strength" description="Strength score per risk category. A higher score means a stronger supplier." actions={<a href={`https://s360.example/suppliers/${encodeURIComponent(supplier.id)}`} target="_blank" rel="noopener noreferrer" title={t('Mock link, opens in a new tab')} className="text-caption font-medium text-brand-700 hover:underline">{t('View on S360 (demo)')}</a>} />
          <CardBody className="grid grid-cols-1 items-center gap-6 md:grid-cols-2">
            <div>
              <RadarChart ariaLabel="Supplier strength by category" axes={[...riskCategories]} series={[{ label: 'Portfolio average', values: portfolio, reference: true }, { label: supplier.name, values: strengths }]} />
              <div className="mt-2 flex flex-wrap items-center justify-center gap-4 text-caption text-ink-muted">
                <span className="flex items-center gap-1.5"><span aria-hidden="true" className="h-2 w-4 rounded-sm bg-brand-600" />{supplier.name}</span>
                <span className="flex items-center gap-1.5"><span aria-hidden="true" className="w-4 border-t-2 border-dashed border-ink-muted" />Portfolio average</span>
              </div>
            </div>
            <div className="space-y-5">
              <div>
                <div className="text-micro font-semibold uppercase tracking-wide text-ink-muted">Strength score</div>
                <div className="mt-1 text-3xl font-semibold tracking-tight text-ink">{overall}<span className="text-base font-normal text-ink-muted">/100</span></div>
                <div className="mt-2 flex flex-wrap items-center gap-2"><Badge tone={levelTone[riskLevelOf(overall)]}>{supplier.risk}</Badge><span className="text-caption text-ink-muted">{`Risk score ${riskValue}/100`}</span></div>
              </div>
              <DetailGrid columns={1} items={[
                { label: 'Strongest category', value: `${riskCategories[strongest]} · ${strengths[strongest]}` },
                { label: 'Weakest category', value: `${riskCategories[weakest]} · ${strengths[weakest]}` },
              ]} />
            </div>
          </CardBody>
        </Card>
        <Card>
          <CardHeader title="Financial risk rating" description={indicators ? `Last reviewed ${indicators.reviewed}` : undefined} />
          <CardBody className="space-y-5">
            <div className="flex items-center gap-4">
              <div className={cx('flex h-16 w-16 shrink-0 items-center justify-center rounded-control text-2xl font-semibold', financialStrength >= 65 ? 'bg-success-50 text-success-700' : financialStrength >= 45 ? 'bg-warning-50 text-warning-700' : 'bg-danger-50 text-danger-700')}>{financialGradeOf(financialStrength)}</div>
              <div>
                <Badge tone={levelTone[financialLevel]}>{financialLevel}</Badge>
                <div className="mt-1 text-caption text-ink-muted">{`Financial strength ${financialStrength}/100`}</div>
                {indicators && <div className="mt-1"><Badge small tone={outlookTone[indicators.outlook]}>{`Outlook ${indicators.outlook}`}</Badge></div>}
              </div>
            </div>
            {indicators ? (
              <DetailGrid columns={1} items={[
                { label: 'Debt-to-equity', value: indicators.debtToEquity }, { label: 'Current ratio', value: indicators.currentRatio },
                { label: 'Revenue trend', value: indicators.revenueTrend }, { label: 'Payment behaviour', value: indicators.payment },
              ]} />
            ) : <div className="text-caption text-ink-muted">No financial data received yet.</div>}
          </CardBody>
        </Card>
      </Grid>

      <Card className="overflow-hidden">
        <CardHeader title="Strength by category" description="Each risk category is scored separately and compared with the portfolio average" actions={<Button variant="link" onClick={() => navigate('risk', 'assessment')}>Run assessment</Button>} />
        <TableContainer>
          <Table minWidth={720}>
            <HeadRow columns={['Category', 'Strength score', 'Risk level', 'Vs portfolio']} />
            <tbody>
              {riskCategories.map((category, index) => {
                const level = riskLevelOf(strengths[index]);
                const delta = strengths[index] - portfolio[index];
                return (
                  <Tr key={category}>
                    <Td className="font-medium text-ink">{category}</Td>
                    <Td>
                      <div className="flex items-center gap-3">
                        <ProgressBar value={strengths[index]} tone={levelTone[level]} label={`${category} strength`} className="w-40" />
                        <span className="w-8 text-body font-medium tabular-nums text-ink">{strengths[index]}</span>
                      </div>
                    </Td>
                    <Td><Badge small tone={levelTone[level]}>{level}</Badge></Td>
                    <Td className={cx('tabular-nums', delta < 0 ? 'text-danger-700' : delta > 0 ? 'text-success-700' : 'text-ink-muted')}>{delta > 0 ? `+${delta}` : delta}</Td>
                  </Tr>
                );
              })}
            </tbody>
          </Table>
        </TableContainer>
      </Card>
      </section>

      <Card className="overflow-hidden">
        <CardHeader title="Inherent & Residual Risk" description="Results from Supplier Portal · Demo data, not connected" />
        {portalResults.length ? <TableContainer>
          <Table minWidth={650}>
            <HeadRow columns={['Risk dimension', 'Case reference', 'Inherent risk', 'Residual risk']} />
            <tbody>{portalResults.map(row => (
              <Tr key={`${row.caseId}-${row.dimension}`}>
                <Td className="font-medium text-ink">{row.dimension}</Td>
                <Td className="font-mono text-caption text-ink-muted">{row.caseId}</Td>
                <Td><span className="font-semibold tabular-nums">{row.inherent.score}</span> · <Badge small tone={portalTone(row.inherent.level)}>{row.inherent.level}</Badge></Td>
                <Td>{row.residual
                  ? <><span className="font-semibold tabular-nums">{row.residual.score}</span> · <Badge small tone={portalTone(row.residual.level)}>{row.residual.level}</Badge></>
                  : <span className="text-caption text-ink-muted">No residual result received</span>}</Td>
              </Tr>
            ))}</tbody>
          </Table>
        </TableContainer> : <EmptyState title="No risk results received from Supplier Portal" />}
      </Card>

    </div>
  );
}
