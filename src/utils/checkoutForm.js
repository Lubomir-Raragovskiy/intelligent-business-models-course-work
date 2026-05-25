export const PAYMENT_METHODS = [
  { value: 'card', label: 'Банківська картка' },
  { value: 'cash_on_delivery', label: 'Оплата при отриманні' },
  { value: 'bank_transfer', label: 'Банківський переказ' },
];

const SHIPPING_COST = 49;
const FREE_SHIPPING_FROM = 500;

export function getEmptyCheckoutForm(user) {
  return {
    fullName: '',
    phone: '',
    email: user?.email || '',
    deliveryMode: 'courier',
    settlementUuid: '',
    region: '',
    city: '',
    street: '',
    streetUuid: '',
    building: '',
    apartment: '',
    postalCode: '',
    companyUuid: '',
    companyCode: '',
    companyName: '',
    departmentUuid: '',
    departmentLabel: '',
    departmentAddress: '',
    deliveryNotes: '',
    paymentMethod: 'card',
    cardHolderName: '',
    cardNumber: '',
    cardExpiry: '',
    orderNotes: '',
  };
}

export function checkoutFormFromProfile(user, profileData = {}) {
  const base = getEmptyCheckoutForm(user);
  const shipping = profileData.defaultDelivery || {};

  return {
    ...base,
    fullName: profileData.displayName || shipping.fullName || base.fullName,
    phone: shipping.phone || profileData.phone || base.phone,
    email: user?.email || base.email,
    deliveryMode: shipping.mode || base.deliveryMode,
    settlementUuid: shipping.settlementUuid || base.settlementUuid,
    region: shipping.region || base.region,
    city: shipping.city || base.city,
    street: shipping.street || base.street,
    streetUuid: shipping.streetUuid || base.streetUuid,
    building: shipping.building || base.building,
    apartment: shipping.apartment || base.apartment,
    postalCode: shipping.postalCode || base.postalCode,
    companyUuid: shipping.companyUuid || base.companyUuid,
    companyCode: shipping.companyCode || base.companyCode,
    companyName: shipping.companyName || base.companyName,
    departmentUuid: shipping.departmentUuid || base.departmentUuid,
    departmentLabel: shipping.departmentLabel || base.departmentLabel,
    departmentAddress: shipping.departmentAddress || base.departmentAddress,
    deliveryNotes: shipping.notes || base.deliveryNotes,
  };
}

function detectCardBrand(digits) {
  if (!digits) return '';
  if (digits.startsWith('4')) return 'Visa';
  if (/^5[1-5]/.test(digits)) return 'Mastercard';
  return 'Card';
}

export function calcShipping(subtotal) {
  return subtotal >= FREE_SHIPPING_FROM ? 0 : SHIPPING_COST;
}

export function validateCheckoutForm(form) {
  const errors = {};

  if (!form.fullName?.trim()) errors.fullName = "Вкажіть ПІБ отримувача";
  if (!form.phone?.trim()) errors.phone = 'Вкажіть номер телефону';
  else if (!/^\+?[\d\s()-]{10,}$/.test(form.phone.trim())) {
    errors.phone = 'Некоректний формат телефону';
  }
  const hasDelengineSettlement = Boolean(form.settlementUuid?.trim());

  if (!hasDelengineSettlement && !form.city?.trim()) {
    errors.city = 'Вкажіть або оберіть населений пункт';
  }

  if (form.deliveryMode === 'warehouse') {
    if (hasDelengineSettlement && !form.departmentUuid?.trim()) {
      errors.departmentLabel = 'Оберіть відділення з довідника Delengine';
    }
  } else if (hasDelengineSettlement) {
    if (!form.street?.trim()) errors.street = 'Вкажіть вулицю';
    if (!form.building?.trim()) errors.building = 'Вкажіть будинок';
  } else if (form.city?.trim()) {
    if (!form.street?.trim()) errors.street = 'Вкажіть вулицю';
    if (!form.building?.trim()) errors.building = 'Вкажіть будинок';
  }

  if (form.paymentMethod === 'card') {
    if (!form.cardHolderName?.trim()) errors.cardHolderName = "Вкажіть ім'я на картці";
    const digits = (form.cardNumber || '').replace(/\D/g, '');
    if (digits.length < 16) errors.cardNumber = 'Номер картки має містити 16 цифр';
    if (!/^\d{2}\/\d{2}$/.test((form.cardExpiry || '').trim())) {
      errors.cardExpiry = 'Термін у форматі MM/YY';
    }
  }

  return errors;
}

export function buildOrderPayload(form, user, cartItems, cartTotal) {
  const subtotal = Number(cartTotal) || 0;
  const shippingCost = calcShipping(subtotal);
  const cardDigits = (form.cardNumber || '').replace(/\D/g, '');

  const payment = {
    method: form.paymentMethod,
  };

  if (form.paymentMethod === 'card') {
    payment.cardHolderName = form.cardHolderName.trim();
    payment.cardLast4 = cardDigits.slice(-4);
    payment.cardExpiry = form.cardExpiry.trim();
    payment.cardBrand = detectCardBrand(cardDigits);
  }

  return {
    userId: user.uid,
    userEmail: user.email,
    customer: {
      fullName: form.fullName.trim(),
      phone: form.phone.trim(),
      email: (form.email || user.email || '').trim(),
    },
    delivery: {
      mode: form.deliveryMode === 'warehouse' ? 'warehouse' : 'courier',
      country: 'Україна',
      settlementUuid: form.settlementUuid.trim(),
      region: form.region.trim(),
      city: form.city.trim(),
      street: form.street.trim(),
      streetUuid: form.streetUuid.trim(),
      building: form.building.trim(),
      apartment: form.apartment.trim(),
      postalCode: form.postalCode.trim(),
      companyUuid: form.companyUuid.trim(),
      companyCode: form.companyCode.trim(),
      companyName: form.companyName.trim(),
      departmentUuid: form.departmentUuid.trim(),
      departmentLabel: form.departmentLabel.trim(),
      departmentAddress: form.departmentAddress.trim(),
      notes: form.deliveryNotes.trim(),
      source: 'delengine',
    },
    payment,
    items: cartItems.map((item) => ({
      id: item.id,
      title: item.title,
      author: item.author,
      price: Number(item.price) || 0,
      quantity: item.quantity || 1,
      coverUrl: item.coverUrl || '',
      storagePath: item.storagePath || '',
      genre: item.genre || '',
    })),
    subtotal,
    shippingCost,
    total: subtotal + shippingCost,
    status: 'processing',
    orderNotes: form.orderNotes.trim(),
  };
}

export function formatDeliveryAddress(delivery = {}) {
  if (!delivery.city && !delivery.departmentLabel) return '—';

  if (delivery.mode === 'warehouse' || delivery.departmentLabel) {
    const parts = [
      delivery.country || 'Україна',
      delivery.city,
      delivery.companyName,
      delivery.departmentLabel || delivery.departmentAddress,
      delivery.postalCode ? `індекс ${delivery.postalCode}` : '',
    ].filter(Boolean);
    return parts.join(', ');
  }

  const parts = [
    delivery.country || 'Україна',
    delivery.city,
    delivery.street,
    delivery.building ? `буд. ${delivery.building}` : '',
    delivery.apartment ? `кв. ${delivery.apartment}` : '',
    delivery.postalCode ? `індекс ${delivery.postalCode}` : '',
  ].filter(Boolean);
  return parts.join(', ');
}

export function getPaymentMethodLabel(method) {
  return PAYMENT_METHODS.find((m) => m.value === method)?.label || method || '—';
}

export function formatPaymentSummary(payment = {}) {
  if (!payment.method) return '—';
  if (payment.method === 'card') {
    const brand = payment.cardBrand ? `${payment.cardBrand} ` : '';
    const last4 = payment.cardLast4 ? `•••• ${payment.cardLast4}` : '';
    const holder = payment.cardHolderName ? ` (${payment.cardHolderName})` : '';
    const expiry = payment.cardExpiry ? `, до ${payment.cardExpiry}` : '';
    return `${brand}${last4}${holder}${expiry}`.trim() || getPaymentMethodLabel('card');
  }
  return getPaymentMethodLabel(payment.method);
}

export function getDefaultDeliveryForProfile(form) {
  return {
    fullName: form.fullName.trim(),
    phone: form.phone.trim(),
    mode: form.deliveryMode === 'warehouse' ? 'warehouse' : 'courier',
    settlementUuid: form.settlementUuid.trim(),
    region: form.region.trim(),
    city: form.city.trim(),
    street: form.street.trim(),
    streetUuid: form.streetUuid.trim(),
    building: form.building.trim(),
    apartment: form.apartment.trim(),
    postalCode: form.postalCode.trim(),
    companyUuid: form.companyUuid.trim(),
    companyCode: form.companyCode.trim(),
    companyName: form.companyName.trim(),
    departmentUuid: form.departmentUuid.trim(),
    departmentLabel: form.departmentLabel.trim(),
    departmentAddress: form.departmentAddress.trim(),
    notes: form.deliveryNotes.trim(),
  };
}
