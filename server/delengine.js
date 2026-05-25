const DELENGINE_BASE = 'https://api.delengine.com/v1.0';

function getToken() {
  return (process.env.DELENGINE_API_TOKEN || '').trim();
}

function isConfigured() {
  return Boolean(getToken());
}

async function delengineRequest(path, query = {}) {
  const token = getToken();
  if (!token) {
    const err = new Error(
      'Delengine API не налаштовано. Додайте DELENGINE_API_TOKEN у .env (ключ з особистого кабінету delengine.com).'
    );
    err.statusCode = 503;
    throw err;
  }

  const url = new URL(`${DELENGINE_BASE}${path}`);
  url.searchParams.set('token', token);
  Object.entries(query).forEach(([key, value]) => {
    if (value !== undefined && value !== null && String(value).trim() !== '') {
      url.searchParams.set(key, String(value).trim());
    }
  });

  let response;
  try {
    response = await fetch(url);
  } catch (err) {
    const netErr = new Error(`Не вдалося звернутися до Delengine: ${err.message}`);
    netErr.statusCode = 502;
    throw netErr;
  }

  let body;
  try {
    body = await response.json();
  } catch {
    const parseErr = new Error('Delengine повернув некоректну відповідь');
    parseErr.statusCode = 502;
    throw parseErr;
  }

  if (!response.ok) {
    const msg =
      body?.error?.message ||
      body?.message ||
      `Delengine HTTP ${response.status}`;
    const err = new Error(msg);
    err.statusCode = response.status === 403 ? 403 : response.status >= 500 ? 502 : 400;
    throw err;
  }

  if (body.status === 'failed') {
    const err = new Error(body.error?.message || 'Помилка Delengine API');
    err.statusCode = 400;
    throw err;
  }

  return body;
}

function mapSettlement(item) {
  const typeShort = item.settlement_type?.short_name_uk || item.settlement_type?.name_uk || '';
  const region = item.region?.name_uk || '';
  const district = item.district?.name_uk || '';
  const label = [typeShort, item.name_uk].filter(Boolean).join(' ').trim();

  return {
    uuid: item.uuid,
    name: item.name_uk,
    label: region ? `${label}, ${region} обл.` : label,
    region,
    district,
    settlementType: item.settlement_type?.name_uk || '',
    katottg: item.katottg || '',
    npCourier: Boolean(item.np_courier),
  };
}

function mapStreet(item) {
  const typeShort = item.street_type?.short_name_uk || item.street_type?.name_uk || 'вул.';
  const name = item.name_uk || '';
  return {
    uuid: item.uuid,
    name,
    label: `${typeShort} ${name}`.trim(),
    streetType: item.street_type?.name_uk || '',
    settlementUuid: item.settlement?.uuid || '',
  };
}

function mapCompany(item) {
  return {
    uuid: item.uuid,
    code: item.code,
    name: item.name_uk,
  };
}

function mapDepartment(item) {
  const company = item.company?.name_uk || '';
  const number = item.number ? `№${item.number}` : '';
  const address = item.address_uk || '';
  const settlement = item.settlement?.name_uk || '';
  const typeName = item.department_type?.name_uk || 'Відділення';

  return {
    uuid: item.uuid,
    number: item.number || '',
    address,
    settlement,
    company,
    companyUuid: item.company?.uuid || '',
    departmentType: typeName,
    label: [company, typeName, number, settlement, address].filter(Boolean).join(' · '),
    schedules: item.schedules || '',
    status: item.status,
  };
}

async function searchSettlements(name, page = '1') {
  const body = await delengineRequest('/settlements', { name, page });
  const items = Array.isArray(body.data) ? body.data.map(mapSettlement) : [];
  return { items, paginate: body.paginate || null, status: body.status };
}

async function searchStreets({ name, settlementUuid, page = '1' }) {
  const body = await delengineRequest('/streets', {
    name,
    settlement_uuid: settlementUuid,
    page,
  });
  const items = Array.isArray(body.data) ? body.data.map(mapStreet) : [];
  return { items, paginate: body.paginate || null, status: body.status };
}

async function listCompanies() {
  const body = await delengineRequest('/companies');
  const items = Array.isArray(body.data) ? body.data.map(mapCompany) : [];
  return { items, status: body.status };
}

async function searchDepartments({ settlementUuid, companyUuid, name, page = '1' }) {
  const query = { settlement_uuid: settlementUuid, page };
  if (companyUuid) query.company_uuid = companyUuid;
  if (name) query.name = name;

  const body = await delengineRequest('/departments', query);
  const items = Array.isArray(body.data) ? body.data.map(mapDepartment) : [];
  return { items, paginate: body.paginate || null, status: body.status };
}

module.exports = {
  isConfigured,
  searchSettlements,
  searchStreets,
  listCompanies,
  searchDepartments,
};
