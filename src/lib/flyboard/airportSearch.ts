type SearchableAirport = { ident: string; name: string; state: string | null };

const contiguousStates = new Set("AL AR AZ CA CO CT DC DE FL GA IA ID IL IN KS KY LA MA MD ME MI MN MO MS MT NC ND NE NH NJ NM NV NY OH OK OR PA RI SC SD TN TX UT VA VT WA WI WV WY".split(" "));

/** Search FAA identifiers and continental-US K aliases without changing stored field IDs. */
export function searchAirports<T extends SearchableAirport>(airports: readonly T[], search: string, limit = 6): T[] {
  const query = search.trim().toUpperCase();
  if (!query) return [];
  const score = (airport: T) => {
    const ident = airport.ident.toUpperCase();
    const kAlias = /^[A-Z]{3}$/.test(ident) && contiguousStates.has(airport.state ?? "") ? `K${ident}` : null;
    if (ident === query || kAlias === query) return 0;
    if (ident.startsWith(query)) return 1;
    if (ident.includes(query) || airport.name.toUpperCase().includes(query)) return 2;
    return 3;
  };
  return airports.map((airport) => ({ airport, score: score(airport) }))
    .filter((match) => match.score < 3)
    .sort((a, b) => a.score - b.score)
    .slice(0, limit)
    .map((match) => match.airport);
}