// Rules and choices for labels and recurring tasks, kept in step with the schema's constraints

// Values allowed by chk_cycle_frequency, with how they read in the UI
export const FREQUENCIES = {
  daily: 'Every day',
  weekly: 'Every week',
  biweekly: 'Every 2 weeks',
  monthly: 'Every month',
};

export const LABEL_COLOR_RE = /^#[0-9A-Fa-f]{6}$/; // same as chk_label_color
export const LABEL_NAME_MAX = 50; // Label.name VARCHAR(50)
export const LABEL_COLORS = ['#4CAF50', '#F44336', '#3F51B5', '#009688', '#FF9800', '#795548', '#2196F3', '#9C27B0', '#E91E63', '#607D8B'];

// Validation shared by Add Task and Task settings. Returns an error message or ''.
export function repeatError(repeat, dueDate) {
  if (!repeat) return '';
  if (!FREQUENCIES[repeat.frequency]) return 'Choose how often it repeats';
  if (!repeat.rotation.length) return 'Pick at least one person to take turns';
  if (!dueDate) return 'A repeating task needs a due date';
  return '';
}
