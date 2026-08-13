const BASE_URL = import.meta.env.VITE_API_BASE_URL || '';
let verifiedDirectoryPromise;
let investmentDatasetPromise;
let collectorDatasetPromise;

function getVerifiedDirectory() {
  if (!verifiedDirectoryPromise) {
    verifiedDirectoryPromise = fetch('/data/mla-directory.json', { cache: 'no-store' })
      .then((res) => (res.ok ? res.json() : []))
      .then((records) => new Map(records.map((record) => [String(record.id), record])))
      .catch(() => new Map());
  }
  return verifiedDirectoryPromise;
}

function getInvestmentDataset() {
  if (!investmentDatasetPromise) {
    investmentDatasetPromise = fetch('/data/investment-data.json', { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error('Packaged investment data is unavailable');
        return res.json();
      });
  }
  return investmentDatasetPromise;
}

function getCollectorDataset() {
  if (!collectorDatasetPromise) {
    collectorDatasetPromise = fetch('/data/collector-data.json', { cache: 'no-store' })
      .then((res) => {
        if (!res.ok) throw new Error('Packaged collector data is unavailable');
        return res.json();
      });
  }
  return collectorDatasetPromise;
}

async function getLocalDirectoryRows() {
  const directory = await getVerifiedDirectory();
  return [...directory.values()].sort((left, right) => Number(left.id) - Number(right.id));
}

async function getLocalDistricts() {
  const rows = await getLocalDirectoryRows();
  return [...new Set(rows.map((row) => row.district))]
    .sort((left, right) => left.localeCompare(right))
    .map((name, index) => ({ id: index + 1, name }));
}

async function getLocalMlas({ district, party, q } = {}) {
  const rows = await getLocalDirectoryRows();
  const wanted = (q || '').trim().toLocaleLowerCase();
  return rows.filter((row) => {
    if (district && row.district !== district) return false;
    if (party && row.party !== party) return false;
    if (!wanted) return true;
    return [row.name, row.mla_name, row.official_member_name, row.party, row.party_display_name, row.district]
      .filter(Boolean)
      .join(' ')
      .toLocaleLowerCase()
      .includes(wanted);
  });
}

async function getLocalMla(id) {
  const directory = await getVerifiedDirectory();
  const row = directory.get(String(id));
  if (!row) throw new Error('Constituency not found');
  return row;
}

function countBy(values) {
  return values.reduce((counts, value) => {
    counts[value] = (counts[value] || 0) + 1;
    return counts;
  }, {});
}

async function getLocalDashboard() {
  const rows = await getLocalDirectoryRows();
  const seatedRows = rows.filter((row) => row.official_member_name || row.mla_name);
  return {
    total_seats: rows.length,
    seated: seatedRows.length,
    vacant: rows.length - seatedRows.length,
    party_counts: countBy(seatedRows.map((row) => row.party || 'Independent')),
    reservation_counts: countBy(rows.map((row) => row.reservation || 'General')),
    district_counts: countBy(rows.map((row) => row.district)),
  };
}

async function getLocalInvestmentMeta() {
  const data = await getInvestmentDataset();
  return {
    districts: data.districts,
    sectors: [...new Set(data.projects.map((project) => project.sector))].sort(),
    statuses: [...new Set(data.projects.map((project) => project.status))].sort(),
    career_types: [...new Set(data.specializations.map((item) => item.career_type))].sort(),
    categories: [...new Set(data.specializations.map((item) => item.category))].sort(),
    specializations: data.specializations,
  };
}

async function getLocalInvestmentSummary() {
  const { projects } = await getInvestmentDataset();
  const districtCounts = countBy(projects.flatMap((project) => project.districts));
  return {
    total_projects: projects.length,
    districts_covered: Object.keys(districtCounts).length,
    total_announced_investment_crore: Number(
      projects.reduce((total, project) => total + (project.investment_crore || 0), 0).toFixed(2),
    ),
    total_projected_jobs: projects.reduce((total, project) => total + (project.projected_jobs || 0), 0),
    projects_by_sector: countBy(projects.map((project) => project.sector)),
    projects_by_status: countBy(projects.map((project) => project.status)),
    projects_by_district: districtCounts,
    data_note: (
      'Totals include only values explicitly published by a cited source. '
      + 'Career paths are sector-based guidance and are not live vacancy counts.'
    ),
  };
}

async function getLocalInvestments({ district, sector, status, specialization, careerType, q } = {}) {
  const { projects } = await getInvestmentDataset();
  const wanted = (q || '').trim().toLowerCase();
  return projects.filter((project) => {
    if (district && !project.districts.includes(district)) return false;
    if (sector && project.sector !== sector) return false;
    if (status && project.status !== status) return false;
    if (specialization && !project.career_paths.some((path) => path.specialization.slug === specialization)) return false;
    if (careerType && !project.career_paths.some((path) => path.specialization.career_type === careerType)) return false;
    if (!wanted) return true;
    return [
      project.company_name,
      project.project_name,
      project.sector,
      project.sub_sector,
      project.location_detail,
    ].filter(Boolean).join(' ').toLowerCase().includes(wanted);
  });
}

async function getLocalInvestment(id) {
  const { projects } = await getInvestmentDataset();
  const project = projects.find((item) => String(item.id) === String(id));
  if (!project) throw new Error('Investment project not found');
  return project;
}

async function getLocalCareerSpecializations({ category, careerType } = {}) {
  const { specializations } = await getInvestmentDataset();
  return specializations.filter((item) => (
    (!category || item.category === category)
    && (!careerType || item.career_type === careerType)
  ));
}

async function preferPopulated(remotePromise, localLoader, isPopulated) {
  try {
    const remoteData = await remotePromise;
    if (isPopulated(remoteData)) return remoteData;
  } catch (error) {
    if (error?.status === 404) throw error;
    // A frontend-only launch, an older backend or an unseeded database is valid.
    // The source-linked packaged dataset below keeps these public pages useful.
  }
  return localLoader();
}

function mergeVerifiedContact(c, directory) {
  if (!c) return c;
  const verified = directory.get(String(c.id));
  if (!verified) return c;

  const officialPhone = c.official_phone || c.verified_office_phone || verified.official_phone;
  const officialAddress = c.official_contact_address || c.verified_office_address || verified.official_contact_address;
  const officialEmail = c.official_email || c.verified_office_email || verified.official_email;
  const officialProfile = c.official_profile_url || c.verified_source_url || verified.official_profile_url;
  const isVacant = String(c.seat_status || verified.seat_status || '').toLocaleLowerCase() === 'vacant';
  const officialMemberName = isVacant
    ? null
    : c.official_member_name || c.mla_name || verified.official_member_name;

  return {
    ...verified,
    ...c,
    mla_name: officialMemberName,
    official_member_name: officialMemberName,
    party: isVacant ? null : c.party || verified.party,
    party_display_name: c.party_display_name || c.party || verified.party_display_name,
    photo_url: c.photo_url || verified.photo_url,
    official_phone: officialPhone,
    verified_office_phone: c.verified_office_phone || officialPhone,
    official_email: officialEmail,
    verified_office_email: c.verified_office_email || officialEmail,
    official_contact_address: officialAddress,
    verified_office_address: c.verified_office_address || officialAddress,
    official_profile_url: officialProfile,
    verified_source_url: c.verified_source_url || officialProfile,
    verified_source: c.verified_source || verified.verified_source,
    verified_as_of: c.verified_as_of || verified.verified_as_of,
    seat_status: c.seat_status || verified.seat_status,
    status_note: c.status_note || verified.status_note,
    is_vacant: isVacant,
  };
}

async function withVerifiedContact(promise) {
  const [result, directory] = await Promise.all([promise, getVerifiedDirectory()]);
  return mergeVerifiedContact(result, directory);
}

async function withVerifiedContacts(promise) {
  const [results, directory] = await Promise.all([promise, getVerifiedDirectory()]);
  return results.map((result) => mergeVerifiedContact(result, directory));
}

async function request(path, params) {
  const url = new URL(BASE_URL + path, window.location.origin);
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, value);
      }
    });
  }

  const res = await fetch(url.toString().replace(window.location.origin, ''));
  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    const err = new Error(body.detail || `Request to ${path} failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return res.json();
}

async function adminRequest(path, { method = 'GET', body, token, params } = {}) {
  const url = new URL(BASE_URL + path, window.location.origin);
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (value !== undefined && value !== null && value !== '') {
        url.searchParams.set(key, value);
      }
    });
  }

  const headers = { Accept: 'application/json' };
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = `Bearer ${token}`;

  const res = await fetch(url.toString().replace(window.location.origin, ''), {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const payload = await res.json().catch(() => ({}));
  if (!res.ok) {
    const error = new Error(payload.detail || `Admin request failed (${res.status})`);
    error.status = res.status;
    throw error;
  }
  return payload;
}

export const api = {
  getDistricts: () => preferPopulated(
    request('/api/districts'),
    getLocalDistricts,
    (data) => Array.isArray(data) && data.length > 0,
  ),
  getConstituenciesInDistrict: (districtName) => preferPopulated(
    withVerifiedContacts(request(`/api/districts/${encodeURIComponent(districtName)}/constituencies`)),
    () => getLocalMlas({ district: districtName }),
    (data) => Array.isArray(data) && data.length > 0,
  ),

  getMlas: (filters = {}) => preferPopulated(
    withVerifiedContacts(request('/api/mlas', {
      district: filters.district,
      party: filters.party,
      q: filters.q,
    })),
    () => getLocalMlas(filters),
    (data) => Array.isArray(data) && data.length > 0,
  ),
  getMla: (id) => preferPopulated(
    withVerifiedContact(request(`/api/mlas/${id}`)),
    () => getLocalMla(id),
    (data) => Boolean(data?.id),
  ),

  searchWard: ({ wardNumber, localBody, district }) =>
    request('/api/wards/search', { ward_number: wardNumber, local_body: localBody, district }),

  getDashboard: () => preferPopulated(
    request('/api/dashboard'),
    getLocalDashboard,
    (data) => Number(data?.total_seats) > 0,
  ),
  getCollectors: (q) => preferPopulated(
    request('/api/collectors', { q }),
    async () => {
      const rows = await getCollectorDataset();
      const wanted = (q || '').trim().toLocaleLowerCase();
      if (!wanted) return rows;
      return rows.filter((row) => `${row.district} ${row.collector_name}`.toLocaleLowerCase().includes(wanted));
    },
    (data) => Array.isArray(data) && data.length > 0,
  ),

  getInvestmentMeta: () => preferPopulated(
    request('/api/investments/meta'),
    getLocalInvestmentMeta,
    (data) => Array.isArray(data?.specializations) && data.specializations.length > 0,
  ),
  getInvestmentSummary: () => preferPopulated(
    request('/api/investments/summary'),
    getLocalInvestmentSummary,
    (data) => Number(data?.total_projects) > 0,
  ),
  getInvestments: (filters = {}) => preferPopulated(
    request('/api/investments', {
      district: filters.district,
      sector: filters.sector,
      status: filters.status,
      specialization: filters.specialization,
      career_type: filters.careerType,
      q: filters.q,
    }),
    () => getLocalInvestments(filters),
    (data) => Array.isArray(data) && data.length > 0,
  ),
  getInvestment: (id) => preferPopulated(
    request(`/api/investments/${id}`),
    () => getLocalInvestment(id),
    (data) => Boolean(data?.id),
  ),
  getCareerSpecializations: (filters = {}) => preferPopulated(
    request('/api/careers/specializations', {
      category: filters.category,
      career_type: filters.careerType,
    }),
    () => getLocalCareerSpecializations(filters),
    (data) => Array.isArray(data) && data.length > 0,
  ),

  adminLogin: (email, password) => adminRequest('/api/admin/login', {
    method: 'POST',
    body: { email, password },
  }),
  getAdminRecoveryHint: () => adminRequest('/api/admin/recovery-hint'),
  recoverAdminPassword: (data) => adminRequest('/api/admin/recover', { method: 'POST', body: data }),
  getAdminMe: (token) => adminRequest('/api/admin/me', { token }),
  getAdminSettings: (token) => adminRequest('/api/admin/settings', { token }),
  updateAdminProfile: (token, data) => adminRequest('/api/admin/settings/profile', {
    method: 'PUT', token, body: data,
  }),
  updateAdminPassword: (token, data) => adminRequest('/api/admin/settings/password', {
    method: 'PUT', token, body: data,
  }),
  getAdminOverview: (token) => adminRequest('/api/admin/overview', { token }),
  getAdminMlas: (token, q = '') => adminRequest('/api/admin/mlas', { token, params: { q } }),
  getAdminMla: (token, id) => adminRequest(`/api/admin/mlas/${id}`, { token }),
  createAdminMla: (token, data) => adminRequest('/api/admin/mlas', {
    method: 'POST', token, body: data,
  }),
  updateAdminMla: (token, id, data) => adminRequest(`/api/admin/mlas/${id}`, {
    method: 'PUT',
    token,
    body: data,
  }),
  updateAdminImportantPeople: (token, id, people) => adminRequest(
    `/api/admin/mlas/${id}/important-people`,
    { method: 'PUT', token, body: { people } },
  ),
  removeAdminMla: (token, id, data) => adminRequest(`/api/admin/mlas/${id}`, {
    method: 'DELETE', token, body: data,
  }),
  getAdminRemoved: (token) => adminRequest('/api/admin/removed', { token }),
  restoreAdminMla: (token, id) => adminRequest(`/api/admin/mlas/${id}/restore`, {
    method: 'POST', token,
  }),
  getAdminSources: (token) => adminRequest('/api/admin/sources', { token }),
  getAdminSource: (token, key, offset = 0) => adminRequest(`/api/admin/sources/${key}`, {
    token,
    params: { offset, limit: 20 },
  }),
  getAdminUpdates: (token, limit = 50) => adminRequest('/api/admin/updates', {
    token,
    params: { limit },
  }),
};
