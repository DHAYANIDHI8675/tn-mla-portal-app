export const PARTY_DISPLAY_NAMES = {
  TVK: 'Tamilaga Vettri Kazhagam',
  DMK: 'Dravida Munnetra Kazhagam',
  AIADMK: 'All India Anna Dravida Munnetra Kazhagam',
  INC: 'Indian National Congress',
  PMK: 'Pattali Makkal Katchi',
  VCK: 'Viduthalai Chiruthaigal Katchi',
  CPI: 'Communist Party of India',
  IUML: 'Indian Union Muslim League',
  'CPI(M)': 'Communist Party of India (Marxist)',
  DMDK: 'Desiya Murpokku Dravida Kazhagam',
  BJP: 'Bharatiya Janata Party',
  AMMK: 'Amma Makkal Munnetra Kazhagam',
};

export function memberDisplayName(member) {
  return member?.official_member_name || member?.mla_name || '';
}

export function partyDisplayName(member) {
  return member?.party_display_name || PARTY_DISPLAY_NAMES[member?.party] || member?.party || '';
}

export function partyClassName(member) {
  const partyCode = typeof member === 'string' ? member : member?.party;
  const slug = String(partyCode || 'independent')
    .toLocaleLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '');
  return `party-${slug || 'independent'}`;
}
