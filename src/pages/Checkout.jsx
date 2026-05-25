import React, { useContext, useEffect, useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { addDoc, collection, doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import CheckoutForm from '../components/CheckoutForm';
import { AuthContext } from '../context/AuthContext';
import { CartContext } from '../context/CartContext';
import { db } from '../firebaseConfig';
import { trackBeginCheckout, trackPurchase } from '../services/googleAnalytics';
import BookCoverImage from '../components/BookCoverImage';
import {
  buildOrderPayload,
  calcShipping,
  checkoutFormFromProfile,
  getDefaultDeliveryForProfile,
  getEmptyCheckoutForm,
  validateCheckoutForm,
} from '../utils/checkoutForm';

const Checkout = () => {
  const { cartItems, clearCart, cartTotal } = useContext(CartContext);
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();

  const [checkoutError, setCheckoutError] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [form, setForm] = useState(() => getEmptyCheckoutForm(user));
  const [idToken, setIdToken] = useState('');

  const shippingCost = calcShipping(cartTotal);
  const orderTotal = cartTotal + shippingCost;

  useEffect(() => {
    if (!user) return;
    user.getIdToken().then(setIdToken).catch(() => setIdToken(''));

    let cancelled = false;

    async function loadDefaults() {
      try {
        const snap = await getDoc(doc(db, 'users', user.uid));
        if (!cancelled) {
          setForm(checkoutFormFromProfile(user, snap.exists() ? snap.data() : {}));
        }
      } catch {
        if (!cancelled) setForm(getEmptyCheckoutForm(user));
      }
    }

    loadDefaults();
    return () => {
      cancelled = true;
    };
  }, [user]);

  const handleFormChange = (name, value) => {
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  const handleCheckout = async () => {
    const errors = validateCheckoutForm(form);
    if (Object.keys(errors).length > 0) {
      setFieldErrors(errors);
      setCheckoutError('Перевірте обовʼязкові поля форми.');
      return;
    }

    setIsSubmitting(true);
    setCheckoutError('');
    setFieldErrors({});
    trackBeginCheckout(cartItems, orderTotal);

    try {
      const payload = buildOrderPayload(form, user, cartItems, cartTotal);
      const orderRef = await addDoc(collection(db, 'orders'), {
        ...payload,
        createdAt: serverTimestamp(),
      });

      await setDoc(
        doc(db, 'users', user.uid),
        {
          defaultDelivery: getDefaultDeliveryForProfile(form),
          phone: form.phone.trim(),
          updatedAt: serverTimestamp(),
        },
        { merge: true }
      );

      trackPurchase(orderRef.id, cartItems, orderTotal);
      clearCart();
      navigate('/orders', { state: { orderSuccess: true } });
    } catch (error) {
      setCheckoutError(error.message || 'Помилка під час оформлення замовлення.');
    } finally {
      setIsSubmitting(false);
    }
  };

  if (cartItems.length === 0) {
    return <Navigate to="/cart" replace />;
  }

  return (
    <div className="container mt-4 mb-5 page-container">
      <nav aria-label="breadcrumb" className="mb-3">
        <ol className="breadcrumb small mb-0">
          <li className="breadcrumb-item">
            <Link to="/cart">Кошик</Link>
          </li>
          <li className="breadcrumb-item active" aria-current="page">
            Оформлення замовлення
          </li>
        </ol>
      </nav>

      <h2 className="mb-4">Оформлення замовлення</h2>

      {checkoutError && <div className="alert alert-danger">{checkoutError}</div>}

      <div className="row g-4">
        <div className="col-lg-7">
          <div className="content-panel checkout-panel">
            <CheckoutForm
              form={form}
              errors={fieldErrors}
              onChange={handleFormChange}
              idToken={idToken}
              subtotal={cartTotal}
              shippingCost={shippingCost}
              total={orderTotal}
            />
            <button
              type="button"
              className="btn btn-success btn-lg w-100 mt-3"
              onClick={handleCheckout}
              disabled={isSubmitting}
            >
              {isSubmitting ? 'Оформлення…' : `Підтвердити замовлення · ${orderTotal.toFixed(2)} ₴`}
            </button>
            <Link to="/cart" className="btn btn-link btn-sm w-100 mt-2 text-muted">
              ← Повернутися до кошика
            </Link>
          </div>
        </div>

        <div className="col-lg-5">
          <div className="content-panel">
            <h3 className="h6 mb-3">Ваше замовлення</h3>
            <ul className="list-unstyled checkout-order-list mb-3">
              {cartItems.map((item) => (
                <li key={item.id} className="checkout-order-item d-flex gap-2 mb-2">
                  <BookCoverImage
                    book={item}
                    className="checkout-order-cover flex-shrink-0"
                    placeholder="https://via.placeholder.com/40x60?text=Book"
                  />
                  <div className="flex-grow-1 min-w-0">
                    <div className="small fw-semibold text-truncate">{item.title}</div>
                    <div className="text-muted small">
                      {item.quantity || 1} × {Number(item.price).toFixed(2)} ₴
                    </div>
                  </div>
                  <div className="small fw-semibold flex-shrink-0">
                    {((item.price || 0) * (item.quantity || 1)).toFixed(2)} ₴
                  </div>
                </li>
              ))}
            </ul>
            <div className="checkout-totals">
              <div className="d-flex justify-content-between small">
                <span>Товари</span>
                <span>{cartTotal.toFixed(2)} ₴</span>
              </div>
              <div className="d-flex justify-content-between small text-muted">
                <span>Доставка</span>
                <span>{shippingCost === 0 ? 'Безкоштовно' : `${shippingCost.toFixed(2)} ₴`}</span>
              </div>
              <div className="d-flex justify-content-between fw-bold mt-2 pt-2 border-top">
                <span>До сплати</span>
                <span className="text-success">{orderTotal.toFixed(2)} ₴</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Checkout;
