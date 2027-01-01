/* Who may go to a place below ground, by the word that stands for it in a city's underground.json. */
const ACCESS = { open: 'Open to visitors', booking: 'Visits by booking', rare: 'Special openings only', unsure: 'Not sure it can be visited', closed: 'Closed to the public' };
export const access = p => ACCESS[p.access];
