import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import {
  formatTimestamp,
  getOrderItemCount,
  getOrderStatusClass,
  getOrderStatusLabel,
  shortOrderId,
} from '../utils/orderHelpers';
import BookCoverImage from './BookCoverImage';
import {
  formatDeliveryAddress,
  formatPaymentSummary,
  getPaymentMethodLabel,
} from '../utils/checkoutForm';

function OrderDetailsBlock({ order }) {
  const customer = order.customer || {};
  const delivery = order.delivery || {};
  const payment = order.payment || {};
  const subtotal = order.subtotal ?? order.total;
  const shipping = order.shippingCost ?? 0;

  return (
    <div className="order-details-grid">
      <div className="order-details-block">
        <h4 className="order-details-title">Отримувач</h4>
        <dl className="order-details-dl mb-0">
          <dt>ПІБ</dt>
          <dd>{customer.fullName || '—'}</dd>
          <dt>Телефон</dt>
          <dd>{customer.phone || '—'}</dd>
          <dt>Email</dt>
          <dd>{customer.email || order.userEmail || '—'}</dd>
        </dl>
      </div>
      <div className="order-details-block">
        <h4 className="order-details-title">Доставка</h4>
        <dl className="order-details-dl mb-0">
          <dt>Адреса</dt>
          <dd>{formatDeliveryAddress(delivery)}</dd>
          {delivery.notes && (
            <>
              <dt>Коментар</dt>
              <dd>{delivery.notes}</dd>
            </>
          )}
        </dl>
      </div>
      <div className="order-details-block">
        <h4 className="order-details-title">Оплата</h4>
        <dl className="order-details-dl mb-0">
          <dt>Спосіб</dt>
          <dd>{getPaymentMethodLabel(payment.method)}</dd>
          <dt>Деталі</dt>
          <dd>{formatPaymentSummary(payment)}</dd>
        </dl>
      </div>
      <div className="order-details-block">
        <h4 className="order-details-title">Суми</h4>
        <dl className="order-details-dl mb-0">
          <dt>Товари</dt>
          <dd>{Number(subtotal || 0).toFixed(2)} ₴</dd>
          <dt>Доставка</dt>
          <dd>{shipping === 0 ? 'Безкоштовно' : `${Number(shipping).toFixed(2)} ₴`}</dd>
          <dt>Разом</dt>
          <dd className="fw-semibold">{Number(order.total || 0).toFixed(2)} ₴</dd>
        </dl>
      </div>
      {order.orderNotes && (
        <div className="order-details-block order-details-block-wide">
          <h4 className="order-details-title">Примітка до замовлення</h4>
          <p className="mb-0 small">{order.orderNotes}</p>
        </div>
      )}
    </div>
  );
}

function OrderItemsList({ items = [] }) {
  if (!items.length) {
    return <p className="text-muted small mb-0">Немає позицій у замовленні.</p>;
  }

  return (
    <ul className="order-items-list list-unstyled mb-0">
      {items.map((item) => (
        <li key={`${item.id}-${item.title}`} className="order-item-row">
          <BookCoverImage
            book={{ coverUrl: item.coverUrl, storagePath: item.storagePath, title: item.title }}
            className="order-item-cover"
            placeholder="https://via.placeholder.com/48x72?text=Book"
          />
          <div className="order-item-info flex-grow-1">
            <div className="fw-semibold">{item.title}</div>
            <div className="text-muted small">{item.author}</div>
          </div>
          <div className="order-item-qty text-muted small">×{item.quantity || 1}</div>
          <div className="order-item-price fw-semibold">
            {((item.price || 0) * (item.quantity || 1)).toFixed(2)} ₴
          </div>
        </li>
      ))}
    </ul>
  );
}

const OrderHistoryList = ({
  orders,
  loading,
  emptyMessage = 'У вас ще немає замовлень.',
  showCustomer = false,
}) => {
  const [expandedId, setExpandedId] = useState(null);

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Завантаження...</span>
        </div>
      </div>
    );
  }

  if (!orders.length) {
    return (
      <div className="empty-state">
        <div className="empty-state-icon" aria-hidden="true">
          📦
        </div>
        <p className="text-muted mb-3">{emptyMessage}</p>
        <Link to="/" className="btn btn-primary">
          Перейти до каталогу
        </Link>
      </div>
    );
  }

  return (
    <div className="order-history-list">
      {orders.map((order) => {
        const isOpen = expandedId === order.id;
        const itemCount = getOrderItemCount(order.items);

        return (
          <article key={order.id} className={`order-card${isOpen ? ' order-card-open' : ''}`}>
            <button
              type="button"
              className="order-card-header"
              onClick={() => setExpandedId(isOpen ? null : order.id)}
              aria-expanded={isOpen}
            >
              <div className="order-card-main">
                <span className="order-card-id">{shortOrderId(order.id)}</span>
                <span className="order-card-date">{formatTimestamp(order.createdAt)}</span>
                {showCustomer && order.userEmail && (
                  <span className="order-card-email text-muted small">{order.userEmail}</span>
                )}
              </div>
              <div className="order-card-meta">
                <span className={getOrderStatusClass(order.status)}>
                  {getOrderStatusLabel(order.status)}
                </span>
                <span className="order-card-books text-muted small">
                  {itemCount} {itemCount === 1 ? 'книга' : itemCount < 5 ? 'книги' : 'книг'}
                </span>
                <span className="order-card-total">{Number(order.total || 0).toFixed(2)} ₴</span>
                <span className="order-card-chevron" aria-hidden="true">
                  {isOpen ? '▲' : '▼'}
                </span>
              </div>
            </button>
            {isOpen && (
              <div className="order-card-body">
                <OrderDetailsBlock order={order} />
                <h4 className="order-details-title mt-3 mb-2">Книги</h4>
                <OrderItemsList items={order.items} />
              </div>
            )}
          </article>
        );
      })}
    </div>
  );
};

export default OrderHistoryList;
