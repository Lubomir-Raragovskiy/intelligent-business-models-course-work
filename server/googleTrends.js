const DEFAULT_GEO = process.env.GOOGLE_TRENDS_GEO || 'UA';
const MAX_KEYWORDS = 5; // У Google Trends ліміт порівняння - 5 слів одночасно

function getGoogleTrendsModule() {
  try {
    return require('google-trends-api');
  } catch {
    throw new Error('Встановіть пакет google-trends-api на сервері');
  }
}

function isHtmlResponse(raw) {
  const text = typeof raw === 'string' ? raw.trim() : String(raw || '');
  return (
    text.startsWith('<') ||
    /<html|<head|302 Moved|google\.com\/sorry/i.test(text)
  );
}

function extractTrendsFailure(err) {
  const body = String(err?.requestBody || err?.message || '');

  if (/400/i.test(body) || /400/i.test(err?.message || '') || /malformed|illegal/i.test(body)) {
    return {
      message: 'Замало пошукових даних у Google Trends для цієї фрази.',
      blocked: false,
    };
  }

  if (/302 Moved|\/sorry\/|unusual traffic|captcha/i.test(body)) {
    return {
      message: 'Google тимчасово обмежив запити (captcha / rate limit). Зачекайте 1–2 хв.',
      blocked: true,
    };
  }

  if (isHtmlResponse(body) || /Unexpected token/i.test(err?.message || '')) {
    return {
      message: 'Google Trends повернув сторінку замість даних. Спробуйте пізніше.',
      blocked: true,
    };
  }

  return {
    message: err?.message || 'Помилка Google Trends',
    blocked: false,
  };
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

// Оновлено: обробляє масив слів та парсить масиви значень від Google
function parseInterestTimeline(raw, keywordList) {
  if (isHtmlResponse(raw)) {
    throw Object.assign(
      new Error(
        'Google Trends повернув HTML замість JSON. Спрацював ліміт запитів або для цієї фрази немає даних.'
      ),
      { blocked: true }
    );
  }

  let parsed;
  try {
    parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
  } catch {
    throw Object.assign(
      new Error('Не вдалося розібрати відповідь Google Trends'),
      { blocked: true }
    );
  }

  const timeline = parsed?.default?.timelineData || [];
  
  // При передачі масиву слів Google повертає масив значень
  return keywordList.map((keyword, index) => ({
    keyword,
    points: timeline.map((point) => ({
      date: point.formattedTime || String(point.time || ''),
      value: Number(point.value?.[index] ?? point.formattedValue?.[index] ?? 0),
    }))
  }));
}

async function requestInterestOverTime(googleTrends, keywords, geo, startTime) {
  try {
    return await googleTrends.interestOverTime({
      keyword: keywords, // Тепер ми передаємо масив слів
      startTime,
      geo,
      hl: 'uk',
    });
  } catch (err) {
    const { message, blocked } = extractTrendsFailure(err);
    throw Object.assign(new Error(message), { blocked });
  }
}

// Оновлено: робить ОДИН груповий запит для всіх слів
async function fetchGroupedKeywords(googleTrends, keywordList, geo, startTime, attempt = 1) {
  try {
    const raw = await requestInterestOverTime(googleTrends, keywordList, geo, startTime);

    if (isHtmlResponse(raw) && attempt < 3) {
      await delay(4000 * attempt);
      return fetchGroupedKeywords(googleTrends, keywordList, geo, startTime, attempt + 1);
    }

    return parseInterestTimeline(raw, keywordList);
  } catch (err) {
    if (err.blocked && attempt < 3) {
      await delay(5000 * attempt);
      return fetchGroupedKeywords(googleTrends, keywordList, geo, startTime, attempt + 1);
    }
    throw err;
  }
}

async function fetchInterestOverTime(keywords, geo = DEFAULT_GEO, months = 3) {
  const googleTrends = getGoogleTrendsModule();
  
  const parsedKeywords = Array.isArray(keywords) 
    ? keywords 
    : String(keywords).split(',');

  const keywordList = parsedKeywords
    .map((k) => String(k).trim())
    .filter(Boolean)
    .slice(0, MAX_KEYWORDS);

  if (keywordList.length === 0) {
    throw new Error('Вкажіть хоча б одне ключове слово');
  }

  const startTime = new Date();
  startTime.setMonth(startTime.getMonth() - months);

  let series = [];
  try {
    series = await fetchGroupedKeywords(googleTrends, keywordList, geo, startTime);
  } catch (err) {
    series = keywordList.map(keyword => ({
      keyword,
      points: [],
      error: err.message || 'Помилка завантаження',
    }));
  }

  return {
    geo,
    keywords: keywordList,
    rateLimitHint: null,
    series,
  };
}

module.exports = {
  fetchInterestOverTime,
};