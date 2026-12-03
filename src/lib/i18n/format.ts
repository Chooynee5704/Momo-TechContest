export type PluralForms = { one: string; other: string };
type Values = Record<string, string | number>;

/** Replaces `{name}` placeholders. Unknown placeholders are left as written. */
export function fmt(template: string, values: Values) {
  return template.replace(/\{(\w+)\}/g, (match, key: string) => (Object.hasOwn(values, key) ? String(values[key]) : match));
}

/** Picks the form for `count` and fills `{count}` plus any extra values. */
export function plural(forms: PluralForms, count: number, values: Values = {}) {
  return fmt(count === 1 ? forms.one : forms.other, { count, ...values });
}
