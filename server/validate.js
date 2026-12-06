// Trimmed string, or '' for anything that isn't a string, so "required" checks reject it
export const text = (value) => (typeof value === 'string' ? value.trim() : '');