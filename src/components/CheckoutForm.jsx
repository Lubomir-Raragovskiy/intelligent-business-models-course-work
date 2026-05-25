import React from 'react';
import DeliveryAddressSection from './DeliveryAddressSection';
import { PAYMENT_METHODS } from '../utils/checkoutForm';

const CheckoutForm = ({ form, errors, onChange, subtotal, shippingCost, total, idToken }) => {
  const showCardFields = form.paymentMethod === 'card';

  const handleChange = (e) => {
    const { name, value } = e.target;
    onChange(name, value);
  };

  const formatCardNumber = (value) => {
    const digits = value.replace(/\D/g, '').slice(0, 16);
    return digits.replace(/(\d{4})(?=\d)/g, '$1 ').trim();
  };

  const formatExpiry = (value) => {
    const digits = value.replace(/\D/g, '').slice(0, 4);
    if (digits.length <= 2) return digits;
    return `${digits.slice(0, 2)}/${digits.slice(2)}`;
  };

  return (
    <div className="checkout-form">
      <h3 className="h5 mb-3">Оформлення замовлення</h3>

      <section className="checkout-section">
        <h4 className="checkout-section-title">Отримувач</h4>
        <div className="mb-2">
          <label className="form-label small mb-0" htmlFor="fullName">
            ПІБ *
          </label>
          <input
            id="fullName"
            name="fullName"
            className={`form-control form-control-sm${errors.fullName ? ' is-invalid' : ''}`}
            value={form.fullName}
            onChange={handleChange}
          />
          {errors.fullName && <div className="invalid-feedback">{errors.fullName}</div>}
        </div>
        <div className="mb-2">
          <label className="form-label small mb-0" htmlFor="phone">
            Телефон *
          </label>
          <input
            id="phone"
            name="phone"
            type="tel"
            className={`form-control form-control-sm${errors.phone ? ' is-invalid' : ''}`}
            value={form.phone}
            onChange={handleChange}
            placeholder="+380..."
          />
          {errors.phone && <div className="invalid-feedback">{errors.phone}</div>}
        </div>
        <div className="mb-0">
          <label className="form-label small mb-0" htmlFor="email">
            Email
          </label>
          <input
            id="email"
            name="email"
            type="email"
            className="form-control form-control-sm"
            value={form.email}
            onChange={handleChange}
            readOnly={Boolean(form.email)}
          />
        </div>
      </section>

      <section className="checkout-section">
        <h4 className="checkout-section-title">Адреса доставки (Delengine)</h4>
        <DeliveryAddressSection
          form={form}
          errors={errors}
          onChange={onChange}
          idToken={idToken}
        />
      </section>

      <section className="checkout-section">
        <h4 className="checkout-section-title">Оплата</h4>
        <div className="mb-2">
          <label className="form-label small mb-0" htmlFor="paymentMethod">
            Спосіб оплати *
          </label>
          <select
            id="paymentMethod"
            name="paymentMethod"
            className="form-select form-select-sm"
            value={form.paymentMethod}
            onChange={handleChange}
          >
            {PAYMENT_METHODS.map((m) => (
              <option key={m.value} value={m.value}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        {showCardFields && (
          <>
            <p className="text-muted small mb-2">
              Демо-режим: у базу зберігаються лише останні 4 цифри картки, не повний номер і не CVV.
            </p>
            <div className="mb-2">
              <label className="form-label small mb-0" htmlFor="cardHolderName">
                Ім&apos;я на картці *
              </label>
              <input
                id="cardHolderName"
                name="cardHolderName"
                className={`form-control form-control-sm${errors.cardHolderName ? ' is-invalid' : ''}`}
                value={form.cardHolderName}
                onChange={handleChange}
              />
              {errors.cardHolderName && (
                <div className="invalid-feedback">{errors.cardHolderName}</div>
              )}
            </div>
            <div className="mb-2">
              <label className="form-label small mb-0" htmlFor="cardNumber">
                Номер картки *
              </label>
              <input
                id="cardNumber"
                name="cardNumber"
                inputMode="numeric"
                autoComplete="cc-number"
                className={`form-control form-control-sm${errors.cardNumber ? ' is-invalid' : ''}`}
                value={form.cardNumber}
                onChange={(e) => onChange('cardNumber', formatCardNumber(e.target.value))}
                placeholder="0000 0000 0000 0000"
              />
              {errors.cardNumber && <div className="invalid-feedback">{errors.cardNumber}</div>}
            </div>
            <div className="mb-0">
              <label className="form-label small mb-0" htmlFor="cardExpiry">
                Термін дії (MM/YY) *
              </label>
              <input
                id="cardExpiry"
                name="cardExpiry"
                inputMode="numeric"
                autoComplete="cc-exp"
                className={`form-control form-control-sm${errors.cardExpiry ? ' is-invalid' : ''}`}
                value={form.cardExpiry}
                onChange={(e) => onChange('cardExpiry', formatExpiry(e.target.value))}
                placeholder="MM/YY"
                maxLength={5}
              />
              {errors.cardExpiry && <div className="invalid-feedback">{errors.cardExpiry}</div>}
            </div>
          </>
        )}
      </section>

      <section className="checkout-section mb-0">
        <label className="form-label small mb-0" htmlFor="orderNotes">
          Примітка до замовлення
        </label>
        <textarea
          id="orderNotes"
          name="orderNotes"
          className="form-control form-control-sm"
          rows={2}
          value={form.orderNotes}
          onChange={handleChange}
        />
      </section>

      <div className="checkout-totals mt-3">
        <div className="d-flex justify-content-between small">
          <span>Товари</span>
          <span>{subtotal.toFixed(2)} ₴</span>
        </div>
        <div className="d-flex justify-content-between small text-muted">
          <span>Доставка</span>
          <span>{shippingCost === 0 ? 'Безкоштовно' : `${shippingCost.toFixed(2)} ₴`}</span>
        </div>
        <div className="d-flex justify-content-between fw-bold mt-2 pt-2 border-top">
          <span>До сплати</span>
          <span className="text-success">{total.toFixed(2)} ₴</span>
        </div>
      </div>
    </div>
  );
};

export default CheckoutForm;
