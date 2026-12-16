import { masters } from '../masters/registry.js';

// Master metadata that is safe to send to the browser (no functions); drives the generic Masters UI.
export const masterMetaView = () =>
  Object.entries(masters).map(([key, m]) => ({
    key,
    label: m.label,
    singular: m.singular,
    displayField: m.displayField,
    fields: m.fields.map(({ beforeSave, ...f }) => f),
    links: (m.links || []).map(({ name, label, ref }) => ({ name, label, ref })),
  }));

export const masterRowView = (row) => row;
export const masterListView = (rows) => rows.map(masterRowView);
