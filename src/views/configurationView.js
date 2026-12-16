export const referenceOf = (id) => `CFG-${String(id).padStart(5, '0')}`;

export const configurationSummaryView = (r) => ({ ...r, reference: referenceOf(r.id) });
export const configurationListView = (rows) => rows.map(configurationSummaryView);
export const configurationDetailView = (r) => ({ ...r, reference: referenceOf(r.id) });
export const configurationCreatedView = (id, quote) => ({ id, reference: referenceOf(id), quote });

// Shape consumed by the wizard (settings as a key/value object).
export const wizardDataView = (d) => ({
  ...d,
  settings: Object.fromEntries(d.settings.map((s) => [s.key, s.value])),
});
