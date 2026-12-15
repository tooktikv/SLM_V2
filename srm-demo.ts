import type { IncomingMessage } from 'node:http';
import type { Plugin } from 'vite';
import { readSheet } from 'read-excel-file/node';
import { validateScores, type ImportedScores } from './src/srm/score-import';

const supplierId = 'SUP-20481';
const taxId = 'TAX-001';
const owner = 'James Kim';
type Round = ImportedScores & { status: string; updatedAt: string; source: string };
type Attachment = { name: string; content?: string };
type Project = {
  id: string; name: string; kind: string; projectType: string; objective: string;
  benefit: string; indicator: string; startDate: string; endDate: string; files: Attachment[];
  owner: string; submittedAt: string; acknowledgedAt?: string;
};
const maxFile = 5 * 1024 * 1024;
async function body(req: IncomingMessage, limit: number) {
  const chunks: Buffer[] = [];
  let size = 0;
  for await (const chunk of req) {
    size += chunk.length;
    if (size <= limit) chunks.push(chunk);
  }
  if (size > limit) throw new Error('The upload exceeds the demo file limit.');
  return Buffer.concat(chunks);
}
function parseProject(value: Record<string, unknown>): Omit<Project, 'submittedAt' | 'owner' | 'acknowledgedAt'> {
  const text = (key: string, length: number) => {
    const data = value[key];
    if (typeof data !== 'string' || data.length > length) throw new Error(`Invalid project field: ${key}`);
    return data.trim();
  };
  const id = text('id', 80);
  const name = text('name', 255);
  const kind = text('kind', 40);
  const projectType = text('projectType', 160);
  const startDate = text('startDate', 10);
  const endDate = text('endDate', 10);
  if (!/^[\w-]+$/.test(id) || !name || !['Innovation', 'Sustainability'].includes(kind) || !projectType ||
      !/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(endDate) || startDate > endDate) {
    throw new Error('Invalid project details.');
  }
  if (!Array.isArray(value.files) || value.files.length < 1 || value.files.length > 3) throw new Error('Attach 1–3 PDFs.');
  const files: Attachment[] = value.files.map(file => {
    if (typeof file?.name !== 'string' || file.name.length > 255 || !/\.pdf$/i.test(file.name)) throw new Error('Only PDF attachments are supported.');
    if (file.content !== undefined) {
      if (typeof file.content !== 'string' || file.content.length > Math.ceil(maxFile / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(file.content)) throw new Error('Invalid PDF attachment.');
      const pdf = Buffer.from(file.content, 'base64');
      if (pdf.length > maxFile || pdf.subarray(0, 5).toString() !== '%PDF-') throw new Error('Invalid PDF attachment.');
    }
    return { name: file.name, content: file.content };
  });
  return { id, name, kind, projectType, startDate, endDate, files, objective: text('objective', 5000), benefit: text('benefit', 30), indicator: text('indicator', 10) };
}

export function srmDemo(): Plugin {
  let granted = false;
  const records: Round[] = [];
  const projects = new Map<string, Project>();
  const next: Record<string, string> = { Draft: 'Under review', 'Under review': 'Confirmed', Confirmed: 'Published' };
  const state = () => ({
    granted, records,
    projects: Array.from(projects.values(), project => ({ ...project, files: project.files.map(({ name, content }) => ({ name, downloadable: Boolean(content) })) })),
  });
  return {
    name: 'cpf-srm-demo',
    apply: 'serve',
    configureServer(server) {
      server.middlewares.use('/__cpf-srm-demo', async (req, res) => {
        const origin = req.headers.origin;
        const host = req.headers.host ?? '';
        if (!/^(localhost|127\.0\.0\.1|\[::1\]):\d+$/.test(host)) { res.writeHead(403).end(); return; }
        const portalOrigin = origin === 'http://localhost:3001';
        const sameOrigin = !origin || origin === `http://${host}`;
        if (!sameOrigin && !portalOrigin) { res.writeHead(403).end(); return; }
        if (portalOrigin) res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Cache-Control', 'no-store');
        res.setHeader('Content-Type', 'application/json');
        const send = (status: number, data: unknown) => res.writeHead(status).end(JSON.stringify(data));
        const query = new URL(req.url ?? '/', 'http://localhost').searchParams;
        const action = query.get('action');
        try {
          if (query.has('supplier')) {
            if (query.get('supplier') !== supplierId) return send(404, { error: 'Unknown demo supplier' });
            if (req.method === 'GET') {
              return send(200, {
                granted, projectStatuses: granted ? Object.fromEntries(Array.from(projects.values(), project => [project.id, project.acknowledgedAt ?? null])) : {},
                scores: granted ? records.filter(r => r.status === 'Published').map(
                  ({ status: _status, source: _source, updatedAt: _updated, ...score }) => score,
                ) : [],
              });
            }
            if (req.method !== 'POST' || action !== 'submit-project' || !portalOrigin || !granted) return send(403, { error: 'SRM project submission is unavailable.' });
            const project = parseProject(JSON.parse((await body(req, 22 * 1024 * 1024)).toString()));
            if (!granted) return send(409, { error: 'SRM access was withdrawn.' });
            const existing = projects.get(project.id);
            if (!existing && projects.size >= 30) return send(409, { error: 'The project demo has reached its capacity.' });
            if (!existing) projects.set(project.id, { ...project, owner, submittedAt: new Date().toISOString() });
            else if (JSON.stringify(project) !== JSON.stringify({ ...existing, owner: undefined, submittedAt: undefined, acknowledgedAt: undefined })) return send(409, { error: 'This project has already been sent to Sourcing.' });
            return send(200, { id: project.id });
          }
          if (!sameOrigin) return send(403, { error: 'Open the SLM demo to manage results' });
          if (req.method === 'GET' && query.has('attachment')) {
            const project = projects.get(query.get('attachment') ?? '');
            const index = query.get('file');
            const file = index && /^\d+$/.test(index) ? project?.files[Number(index)] : undefined;
            if (!file?.content) return send(404, { error: 'Attachment is unavailable.' });
            res.setHeader('Content-Type', 'application/pdf');
            res.setHeader('X-Content-Type-Options', 'nosniff');
            res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(file.name).replace(/'/g, '%27')}`);
            return res.end(Buffer.from(file.content, 'base64'));
          }
          if (req.method === 'POST') {
            if (action === 'grant' || action === 'revoke') granted = action === 'grant';
            else if (action === 'acknowledge-project') {
              const project = projects.get(query.get('project') ?? '');
              if (!project) return send(404, { error: 'Project not found.' });
              project.acknowledgedAt ??= new Date().toISOString();
            }
            else if (action === 'import') {
              const source = query.get('name') ?? '';
              if (!granted || !/\.xlsx$/i.test(source) || source.length > 255) return send(400, { error: 'Grant SRM access and select an .xlsx file.' });
              const workbook = await readSheet(await body(req, 2 * 1024 * 1024));
              const { entries, errors } = validateScores(workbook, taxId);
              if (!granted) return send(409, { error: 'SRM access was withdrawn.' });
              for (const entry of entries) {
                if (records.some(round => round.period === entry.period && round.status !== 'Draft')) errors.push(`${entry.period} is already in review, confirmed or published.`);
              }
              if (errors.length) return send(422, { error: errors.join('\n') });
              for (const entry of entries) {
                const index = records.findIndex(round => round.period === entry.period);
                const record = { ...entry, source, status: 'Draft', updatedAt: new Date().toISOString() };
                if (index >= 0) records[index] = record;
                else records.push(record);
              }
            } else if (action === 'advance') {
              const round = records.find(row => row.period === query.get('period'));
              if (!granted || !round || round.status !== query.get('expected') || !next[round.status]) {
                return send(409, { error: 'The assessment or supplier access changed. Refresh and try again.' });
              }
              round.status = next[round.status];
              round.updatedAt = new Date().toISOString();
            } else return send(400, { error: 'Unknown SRM action' });
          } else if (req.method !== 'GET') return send(405, { error: 'Method not allowed' });
          return send(200, state());
        } catch (error) {
          return send(400, { error: action === 'import' ? 'Unable to read the .xlsx workbook. Check its format and file size (max 2 MB).' : error instanceof Error ? error.message : 'SRM request failed.' });
        }
      });
    },
  };
}
