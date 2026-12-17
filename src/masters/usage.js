const byColumn = (column) => `SELECT COUNT(*)::int AS n FROM configurations WHERE ${column} = $1`;
const ID = `jsonb_build_object('id', $1::int)`; 

export const usage = {
  roles: byColumn('role_id'),
  boards: byColumn('board_id'),
  timelines: byColumn('timeline_id'),

  grades: `SELECT COUNT(*)::int AS n FROM configurations
    WHERE jsonb_path_exists(state, '$.grades[*] ? (@.grade_id == $id)', ${ID})
       OR jsonb_path_exists(state, '$.modules[*].grade_ids[*] ? (@ == $id)', ${ID})`,

  modules: `SELECT COUNT(*)::int AS n FROM configurations
    WHERE jsonb_path_exists(state, '$.modules[*] ? (@.module_id == $id)', ${ID})
       OR jsonb_path_exists(state, '$.labs.assignments[*][*] ? (@ == $id)', ${ID})`,

  kit_ratios: `SELECT COUNT(*)::int AS n FROM configurations c, kit_ratios k
    WHERE k.id = $1
      AND jsonb_path_exists(c.state, '$.modules[*] ? (@.students_per_kit == $v)',
                            jsonb_build_object('v', k.students_per_kit))`,

  training_modes: `SELECT COUNT(*)::int AS n FROM configurations c, training_modes t
    WHERE t.id = $1
      AND c.state->'faculty'->>'include' = 'true'
      AND c.state->'faculty'->>t.code = 'true'`,

  lab_config_items: `SELECT COUNT(*)::int AS n FROM configurations c, lab_config_items l
    WHERE l.id = $1
      AND c.state->'infrastructure'->>'include' = 'true'
      AND EXISTS (SELECT 1 FROM jsonb_each(c.state->'infrastructure'->'rooms') r
                  WHERE r.value->>l.code = 'true')`,
};