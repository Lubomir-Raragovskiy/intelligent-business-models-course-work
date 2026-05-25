export function getTimestampMs(value) {
  if (!value) return 0;
  if (typeof value.toMillis === 'function') return value.toMillis();
  if (typeof value.seconds === 'number') return value.seconds * 1000;
  if (value instanceof Date) return value.getTime();
  const parsed = new Date(value).getTime();
  return Number.isNaN(parsed) ? 0 : parsed;
}

export function formatTimestamp(value) {
  const ms = getTimestampMs(value);
  if (!ms) return '—';
  return new Date(ms).toLocaleString('uk-UA', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatDate(value) {
  const ms = getTimestampMs(value);
  if (!ms) return '—';
  return new Date(ms).toLocaleDateString('uk-UA');
}

export function getOrderItemCount(items = []) {
  return items.reduce((sum, item) => sum + (item.quantity || 1), 0);
}

export function sortOrdersByDate(orders) {
  return [...orders].sort((a, b) => getTimestampMs(b.createdAt) - getTimestampMs(a.createdAt));
}

export function getOrderStatusLabel(status) {
  switch (status) {
    case 'completed':
      return 'Виконано';
    case 'processing':
      return 'В обробці';
    case 'cancelled':
      return 'Скасовано';
    case 'pending':
      return 'Очікує';
    default:
      return status ? status : 'В обробці';
  }
}

export function getOrderStatusClass(status) {
  switch (status) {
    case 'completed':
      return 'status-badge status-completed';
    case 'processing':
      return 'status-badge status-processing';
    case 'cancelled':
      return 'status-badge status-cancelled';
    case 'pending':
      return 'status-badge status-pending';
    default:
      return 'status-badge status-processing';
  }
}

export function shortOrderId(id) {
  if (!id) return '—';
  return id.length > 8 ? `#${id.slice(0, 8).toUpperCase()}` : `#${id}`;
}
