import { access, mkdir, readFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const scriptDirectory = path.dirname(fileURLToPath(import.meta.url));
const frontendDirectory = path.resolve(scriptDirectory, '..');
const seedDirectory = path.resolve(frontendDirectory, '../backend/seed');
const sourcePath = path.join(seedDirectory, 'seats.json');
const outputDirectory = path.resolve(frontendDirectory, 'public/data');
const outputPath = path.join(outputDirectory, 'mla-directory.json');
const investmentOutputPath = path.join(outputDirectory, 'investment-data.json');
const collectorOutputPath = path.join(outputDirectory, 'collector-data.json');

// The frontend can be previewed or deployed independently of its sibling
// backend directory. In that case the already-packaged, verified JSON files
// remain the correct fallback instead of making startup fail.
try {
  await access(sourcePath);
} catch {
  console.log('Backend seed directory is unavailable; using packaged public data.');
  process.exit(0);
}

const partyDisplayNames = {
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

const [seats, districts, extraDetails, collectors, specializationSeeds, investmentSeeds] = await Promise.all([
  readFile(sourcePath, 'utf8').then(JSON.parse),
  readFile(path.join(seedDirectory, 'districts.json'), 'utf8').then(JSON.parse),
  readFile(path.join(seedDirectory, 'extra.json'), 'utf8').then(JSON.parse),
  readFile(path.join(seedDirectory, 'collectors.json'), 'utf8').then(JSON.parse),
  readFile(path.join(seedDirectory, 'career_specializations.json'), 'utf8').then(JSON.parse),
  readFile(path.join(seedDirectory, 'investment_projects.json'), 'utf8').then(JSON.parse),
]);
const verifiedDirectory = seats.map((seat) => {
  const extra = extraDetails[String(seat.number)] || {};
  return {
    id: seat.number,
    name: seat.name,
    reservation: seat.reservation || 'General',
    district: seat.district,
    mla_name: seat.official_member_name || seat.mla || null,
    party: seat.party || null,
    party_display_name: partyDisplayNames[seat.party] || seat.party || null,
    photo_url: seat.official_photo_url || extra.photo_url || null,
    official_phone: seat.official_phone || null,
    verified_office_phone: seat.official_phone || null,
    official_email: seat.official_email || null,
    verified_office_email: seat.official_email || null,
    official_contact_address: seat.official_contact_address || null,
    verified_office_address: seat.official_contact_address || null,
    official_profile_url: seat.official_profile_url || null,
    verified_source_url: seat.official_profile_url || null,
    verified_source: seat.verified_source || null,
    verified_as_of: seat.verified_as_of || null,
    official_member_name: seat.official_member_name || seat.mla || null,
    seat_status: seat.seat_status || (seat.mla ? 'Serving' : 'Vacant'),
    status_note: seat.status_note || null,
    is_vacant: !seat.mla,
    dob: seat.official_dob || extra.dob || null,
    education: extra.education || null,
    occupation: extra.occupation || null,
    ministry: extra.ministry || null,
    bio: extra.bio || null,
    election_winner: seat.election_winner || null,
    election_party: seat.election_party || null,
    election_result_url: seat.election_result_url || null,
    sourced: Boolean(extra.sourced),
  };
});

const specializations = specializationSeeds.map((item, index) => ({
  ...item,
  id: index + 1,
  sort_order: index + 1,
}));
const specializationBySlug = new Map(specializations.map((item) => [item.slug, item]));
let careerPathId = 1;
const recruitmentNote = (
  "The roles below are career pathways inferred from this project's sector and scope. "
  + 'They are not confirmed vacancies. Use the official careers link to check current openings and eligibility.'
);

const investmentProjects = investmentSeeds.map((item, index) => ({
  ...item,
  id: index + 1,
  districts: [...(item.districts || [])].sort(),
  recruitment_note: recruitmentNote,
  is_recruitment_open: false,
  featured: Boolean(item.featured),
  career_paths: (item.career_paths || []).map((pathItem) => {
    const specialization = specializationBySlug.get(pathItem.slug);
    if (!specialization) {
      throw new Error(`Unknown career specialization in investment seed: ${pathItem.slug}`);
    }
    return {
      id: careerPathId++,
      demand_level: pathItem.demand_level || 'Relevant',
      relevance_note: pathItem.relevance_note || null,
      specialization,
    };
  }),
})).sort((left, right) => (
  Number(right.featured) - Number(left.featured)
  || right.announcement_date.localeCompare(left.announcement_date)
));

const investmentData = {
  districts: [...districts].sort(),
  specializations,
  projects: investmentProjects,
};

await mkdir(outputDirectory, { recursive: true });
await writeFile(outputPath, `${JSON.stringify(verifiedDirectory)}\n`, 'utf8');
await writeFile(investmentOutputPath, `${JSON.stringify(investmentData)}\n`, 'utf8');
await writeFile(collectorOutputPath, `${JSON.stringify(collectors)}\n`, 'utf8');

console.log(`Synced ${verifiedDirectory.length} verified MLA contact records.`);
console.log(`Synced ${collectors.length} district collector records for offline fallback.`);
console.log(`Synced ${investmentProjects.length} investments and ${specializations.length} career specializations for offline fallback.`);
