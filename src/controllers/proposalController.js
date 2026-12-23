import { PERMISSIONS } from '../config/auth.config.js';
import { can } from '../middleware/auth.js';
import { HttpError } from '../middleware/error.js';
import * as configurationModel from '../models/configurationModel.js';
import * as proposalModel from '../models/proposalModel.js';
import { notify } from '../services/notificationService.js';
import { buildProposalPdf } from '../services/proposalPdf.js'
const STATUSES = ['draft', 'sent', 'approved'];
const view = (p) => ({ ...p, reference: `QT-${String(p.id).padStart(4, '0')}` });

export async function list(req, res) {
  const owner = can(req, PERMISSIONS.PROPOSALS_READ_ALL) ? null : req.user.id;
  res.json((await proposalModel.list(owner)).map(view));
}

export async function create(req, res) {
  const config = await configurationModel.findById(Number(req.body?.configuration_id) || 0);
  const allowed =
    config &&
    (can(req, PERMISSIONS.CONFIGURATIONS_READ_ALL) ||
      Number(config.created_by) === Number(req.user.id));
  if (!allowed) throw new HttpError(404, 'Configuration not found');

  const proposal = await proposalModel.create({
    configurationId: config.id,
    amount: config.total,
    createdBy: req.user.id,
  });
  res.status(201).json(view(proposal));
}

export async function update(req, res) {
  const { status } = req.body || {};
  if (!STATUSES.includes(status)) throw new HttpError(400, 'Invalid status');

  const id = Number(req.params.id) || 0;
  const before = await proposalModel.findById(id);
  if (!before) throw new HttpError(404, 'Proposal not found');
  await proposalModel.setStatus(id, status);

  if (
    before.status !== status &&
    before.owner_id &&
    Number(before.owner_id) !== Number(req.user.id)
  ) {
    await notify({
      userId: before.owner_id,
      type: 'proposal_status',
      message: `Proposal for ${before.institution} is now ${status}`,
      link: `/quotes/${before.configuration_id}`,
    });
  }
  res.json(view({ ...before, status }));
}

export async function download(req, res) {
  const p = await proposalModel.findForPdf(Number(req.params.id) || 0);
  const allowed =
    p && (can(req, PERMISSIONS.PROPOSALS_READ_ALL) || Number(p.owner_id) === Number(req.user.id));
  if (!allowed) throw new HttpError(404, 'Proposal not found');

  const { reference } = view(p);
  let file = p.pdf;
  if (!file) {
    file = await buildProposalPdf({
      reference,
      issuedAt: p.created_at,
      config: await configurationModel.findById(p.configuration_id),
      preparedBy: { name: p.prepared_name, email: p.prepared_email },
    });
    await proposalModel.savePdf(p.id, file);
  }
  res.type('application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="${reference}.pdf"`);
  res.send(file);
}