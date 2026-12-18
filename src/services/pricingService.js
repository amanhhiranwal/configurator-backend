// Pricing model (derived from the Figma prototype's sample quote):
//  - Students are entered per grade (optionally split into sections).
//  - For every selected module and ticked grade:  kits = ceil(students / students_per_kit)
//    (the user can override kits per grade on the Ratio step).
//  - Every lab (room) that contains a module gets its own full kit set:
//      lab kit cost = kits(module) × kit_unit_price      ("Puppetry Lab 1 Kits", "Puppetry Lab 2 Kits")
//  - On-site faculty training is a flat fee per module and covers `free_faculty_sessions` sessions;
//    each extra session costs the on-site price again, per module.   (assumption)
//  - Off-site training is priced per teacher.
//  - Infrastructure items (outer wall / theme door / internal theme) are priced per room (null price = ₹0).
//  - GST is applied on the subtotal.

const num = (v, d = 0) => (Number.isFinite(Number(v)) && v !== '' && v !== null ? Number(v) : d);
const money = (v) => Math.round(v * 100) / 100;

export function studentsForGrade(g) {
  if (Array.isArray(g.sections) && g.sections.length) {
    return g.sections.reduce((s, sec) => s + Math.max(0, Math.floor(num(sec.students))), 0);
  }
  return Math.max(0, Math.floor(num(g.students)));
}

export function kitsByGrade(state, catalog, mod) {
  const studentsByGrade = new Map(
    (state.grades || []).map((g) => [g.grade_id, studentsForGrade(g)]),
  );
  const ratio = Math.max(1, Math.floor(num(mod.students_per_kit, 1)));
  const result = {};
  for (const gid of mod.grade_ids || []) {
    const students = studentsByGrade.get(gid) || 0;
    const override = mod.kit_overrides?.[gid];
    result[gid] =
      override !== undefined && override !== null && override !== ''
        ? Math.max(0, Math.floor(num(override)))
        : Math.ceil(students / ratio);
  }
  return result;
}

export function calculateQuote(state, catalog) {
  const warnings = [];
  const gstPercent = num(catalog.settings.gst_percent, 0);
  const freeSessions = num(catalog.settings.free_faculty_sessions, 0);

  const totalStudents = (state.grades || []).reduce((s, g) => s + studentsForGrade(g), 0);
  const selected = (state.modules || []).filter(
    (m) => catalog.modules.has(m.module_id) && (m.grade_ids || []).length,
  );

  const assignments = state.labs?.assignments || [];
  const rooms = assignments.length;

  const faculty = state.faculty || {};
  const onSite = faculty.include && faculty.on_site ? catalog.training.on_site : null;
  const offSite = faculty.include && faculty.off_site ? catalog.training.off_site : null;
  const sessions = Math.max(0, Math.floor(num(faculty.sessions, 0)));

  const moduleLines = selected.map((m) => {
    const cat = catalog.modules.get(m.module_id);
    const kitMap = kitsByGrade(state, catalog, m);
    const kitsPerLab = Object.values(kitMap).reduce((s, n) => s + n, 0);
    const unit = cat.kit_unit_price === null ? null : num(cat.kit_unit_price);
    if (unit === null) warnings.push(`Kit price not set for ${cat.name}`);

    const labRooms = assignments
      .map((ids, i) => (ids.includes(m.module_id) ? i + 1 : null))
      .filter(Boolean);
    const lines = labRooms.map((room, idx) => ({
      room,
      label: `${cat.name} Lab ${idx + 1} Kits`,
      kits: kitsPerLab,
      amount: money(kitsPerLab * (unit ?? 0)),
    }));
    if (!labRooms.length) warnings.push(`${cat.name} is not assigned to any lab`);

    let facultyAmount = 0;
    if (onSite) facultyAmount = num(onSite.price) * (1 + Math.max(0, sessions - freeSessions));

    const kitsAmount = lines.reduce((s, l) => s + l.amount, 0);
    return {
      module_id: m.module_id,
      name: cat.name,
      students_per_kit: m.students_per_kit,
      kit_unit_price: unit,
      price_missing: unit === null,
      kits_per_lab: kitsPerLab,
      kits_by_grade: kitMap,
      lines,
      kits_amount: money(kitsAmount),
      faculty_amount: money(facultyAmount),
      amount: money(kitsAmount + facultyAmount),
    };
  });

  const offSiteAmount = offSite
    ? money(num(offSite.price) * Math.max(0, Math.floor(num(faculty.teachers))))
    : 0;

  const infraLines = [];
  if (state.infrastructure?.include) {
    for (let r = 0; r < rooms; r++) {
      for (const [code, item] of Object.entries(catalog.labItems)) {
        if (state.infrastructure.rooms?.[r]?.[code]) {
          infraLines.push({ room: r + 1, code, label: item.name, amount: money(num(item.price)) });
        }
      }
    }
  }
  const infraAmount = money(infraLines.reduce((s, l) => s + l.amount, 0));

  const subtotal = money(
    moduleLines.reduce((s, m) => s + m.amount, 0) + offSiteAmount + infraAmount,
  );
  const gstAmount = money((subtotal * gstPercent) / 100);

  return {
    total_students: totalStudents,
    total_modules: moduleLines.length,
    total_rooms: rooms,
    total_labs: moduleLines.reduce((s, m) => s + m.lines.length, 0),
    modules: moduleLines,
    faculty_offsite: offSite
      ? {
          name: offSite.name,
          teachers: num(faculty.teachers),
          unit_price: num(offSite.price),
          amount: offSiteAmount,
        }
      : null,
    faculty_onsite: onSite
      ? { name: onSite.name, unit_price: num(onSite.price), sessions, free_sessions: freeSessions }
      : null,
    infrastructure: {
      included: !!state.infrastructure?.include,
      lines: infraLines,
      amount: infraAmount,
    },
    subtotal,
    gst_percent: gstPercent,
    gst_amount: gstAmount,
    total: money(subtotal + gstAmount),
    warnings: [...new Set(warnings)],
  };
}
