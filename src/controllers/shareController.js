import { randomUUID } from 'node:crypto';
import jwt from 'jsonwebtoken';
import { PERMISSIONS } from '../config/auth.config.js';
import { can } from '../middleware/auth.js';
import { HttpError } from '../middleware/error.js';
import * as catalogModel from '../models/catalogModel.js'
import * as configurationModel from '../models/configurationModel.js';
import { referenceOf } from '../views/configurationView.js';

const DAYS = 30;

const secret = () => `${process.env.JWT_SECRET}:share`;

async function ownRow(req) {
    const row = await configurationModel.findById(Number(req.params.id) || 0);
    if(!row || (!can(req,PERMISSIONS.CONFIGURATIONS_READ_ALL) && row.created_by !== req.user.id))
        throw new HttpError(404, 'Configuration not found');
    return row;
}

export async function create(req,res) {
    const row = await ownRow(req);
    const sid = await configurationModel.ensureShareId(row.id, randomUUID());
    const token = jwt.sign({ cid: row.id, sid }, secret(), { expiresIn: `${DAYS}d`});
    res.status(201).json({ token, days: DAYS });
}

export async function revoke(req, res) {
    const row = await ownRow(req);
    await configurationModel.clearShareId(row.id);
    res.status(204).end();
}

export async function view(req, res) {
    const invalid = new HttpError(404, 'This link has expired or was revoked');
    let claims;
    try{
        claims = jwt.verify(req.params.token, secret());
    } catch {
        throw invalid;
    }
    const row = await configurationModel.findById(claims.cid);    
    if(!row || row.share_id !== claims.sid) throw invalid;

    const { grades } = await catalogModel.loadWizardData();
    const { modules, labs, infrastructure, grades: studentGrades } = row.state;
    const { warning, ...quote } = row.quote;
    
    res.set('Cache-Control', 'no-store').json({
        reference: referenceOf(row.id),
        institution: row.institution,
        created_at: row.created_at,
        quote,
        state: { modules, labs, infrastructure, grades: studentGrades },
        grade_numbers: Object.fromEntries(grades.map((g) => [g.id, g.grade_number])),
    });
}