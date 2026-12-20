// Match words in any order, including asset tags typed without punctuation.
function normalize(value: string) {
  return value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[-_]/g, '');
}

export function searchTerms(query: string) {
  const terms = normalize(query).split(/\s+/).filter(Boolean);
  return (...fields: (string | undefined | null)[]) => {
    const text = normalize(fields.join(' '));
    return terms.every((term) => text.includes(term));
  };
}
