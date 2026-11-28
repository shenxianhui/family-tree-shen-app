export function normalizeIdentity(name, year) {
  const normalizedName = String(name || '').replace(/[\s\u3000]+/g, '');
  const normalizedYear = String(year || '')
    .replace(/[０-９]/g, digit => String(digit.charCodeAt(0) - 0xff10))
    .trim();
  return { name: normalizedName, year: normalizedYear };
}

export function identityPassword(name, year) {
  const identity = normalizeIdentity(name, year);
  return JSON.stringify([identity.name, identity.year]);
}
