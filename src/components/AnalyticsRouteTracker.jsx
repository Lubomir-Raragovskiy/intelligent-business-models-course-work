import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { initGoogleAnalytics, trackPageView } from '../services/googleAnalytics';

const PAGE_TITLES = {
  '/': 'Каталог',
  '/cart': 'Кошик',
  '/checkout': 'Оформлення замовлення',
  '/login': 'Вхід',
  '/register': 'Реєстрація',
  '/orders': 'Замовлення',
  '/user': 'Профіль',
  '/admin': 'Дашборд',
  '/admin/analytics': 'Аналітика',
  '/admin/cluster-analysis': 'Кластеризація',
  '/admin/apriori': 'Разом купують',
  '/admin/google-analytics': 'Google Analytics',
  '/admin/google-trends': 'Google Trends',
  '/admin/purchase-funnel': 'Воронка покупок',
};

function resolveTitle(pathname) {
  if (PAGE_TITLES[pathname]) return PAGE_TITLES[pathname];
  if (pathname.startsWith('/book/')) return 'Книга';
  if (pathname.startsWith('/admin/')) return 'Адмін';
  return 'BookStore';
}

const AnalyticsRouteTracker = () => {
  const location = useLocation();

  useEffect(() => {
    initGoogleAnalytics();
  }, []);

  useEffect(() => {
    const path = location.pathname + location.search;
    trackPageView(path, resolveTitle(location.pathname));
  }, [location]);

  return null;
};

export default AnalyticsRouteTracker;
