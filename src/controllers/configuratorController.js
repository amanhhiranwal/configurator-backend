import { HttpError } from '../middleware/error.js';
import * as catalogModel from '../models/catalogModel.js';
import { calculateQuote } from '../services/pricingService.js';
import { wizardDataView } from '../views/configurationView.js';

export async function bootstrap(_req, res) {
  res.json(wizardDataView(await catalogModel.loadWizardData()));
}

// Priced quote for the wizard state (nothing is saved). Drives the live pricing panel.
export async function estimate(req, res) {
  const state = req.body?.state;
  if (!state || typeof state !== 'object') throw new HttpError(400, 'state is required');
  res.json(calculateQuote(state, await catalogModel.loadPricingCatalog()));
}
