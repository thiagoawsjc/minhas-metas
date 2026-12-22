class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(s);
const esc = (v) => String(v).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const show = (v) => (v instanceof Raw ? v.s : Array.isArray(v) ? v.map(show).join('') : v === null || v === undefined || v === false ? '' : esc(v));
// Todo valor é escapado, exceto trechos criados por html`` ou raw().
export const html = (parts, ...values) => raw(parts.reduce((out, p, i) => out + show(values[i - 1]) + p));
