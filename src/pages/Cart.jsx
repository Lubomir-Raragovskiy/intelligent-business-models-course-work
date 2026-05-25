import React, { useContext, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { CartContext } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';
import { trackViewCart } from '../services/googleAnalytics';
import { calcShipping } from '../utils/checkoutForm';
import BookCoverImage from '../components/BookCoverImage';

const Cart = () => {
  const { cartItems, addToCart, decreaseQuantity, removeFromCart, clearCart, cartTotal } =
    useContext(CartContext);
  const { user } = useContext(AuthContext);

  const shippingCost = calcShipping(cartTotal);
  const orderTotal = cartTotal + shippingCost;

  useEffect(() => {
    if (cartItems.length > 0) {
      trackViewCart(cartItems, cartTotal);
    }
  }, [cartItems, cartTotal]);

  if (cartItems.length === 0) {
    return (
      <div className="container mt-5 text-center">
        <h2 className="mb-4">Ваш кошик порожній</h2>
        <p className="text-muted mb-4">Ви ще не додали жодної книги.</p>
        <Link to="/" className="btn btn-primary">
          Перейти до каталогу
        </Link>
      </div>
    );
  }

  return (
    <div className="container mt-4 mb-5 page-container">
      <h2 className="mb-4">Ваш кошик</h2>

      <div className="row g-4">
        <div className="col-lg-8">
          <div className="content-panel">
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="table-light">
                  <tr>
                    <th>Товар</th>
                    <th>Ціна</th>
                    <th className="text-center">Кількість</th>
                    <th>Сума</th>
                    <th></th>
                  </tr>
                </thead>
                <tbody>
                  {cartItems.map((item) => (
                    <tr key={item.id}>
                      <td>
                        <div className="d-flex align-items-center">
                          <BookCoverImage
                            book={item}
                            className="img-thumbnail me-3"
                            style={{ width: '50px', height: '75px', objectFit: 'cover' }}
                            placeholder="https://via.placeholder.com/50x75"
                          />
                          <div>
                            <h6 className="mb-0">{item.title}</h6>
                            <small className="text-muted">{item.author}</small>
                          </div>
                        </div>
                      </td>
                      <td>{item.price} ₴</td>
                      <td>
                        <div className="d-flex justify-content-center align-items-center gap-2">
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            onClick={() => decreaseQuantity(item.id)}
                          >
                            -
                          </button>
                          <span className="fw-bold">{item.quantity}</span>
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-secondary"
                            onClick={() => addToCart(item)}
                          >
                            +
                          </button>
                        </div>
                      </td>
                      <td className="fw-bold">{(item.price * item.quantity).toFixed(2)} ₴</td>
                      <td className="text-end">
                        <button
                          type="button"
                          className="btn btn-sm btn-danger"
                          onClick={() => removeFromCart(item.id)}
                        >
                          Видалити
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <button type="button" className="btn btn-outline-danger mt-3" onClick={clearCart}>
              Очистити кошик
            </button>
          </div>
        </div>

        <div className="col-lg-4">
          <div className="content-panel cart-summary-panel">
            <h3 className="h6 mb-3">Підсумок</h3>
            <div className="checkout-totals mb-3">
              <div className="d-flex justify-content-between small">
                <span>Товари ({cartItems.length})</span>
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

            {user ? (
              <Link to="/checkout" className="btn btn-success btn-lg w-100">
                Оформити замовлення
              </Link>
            ) : (
              <>
                <p className="text-muted small mb-2">
                  Увійдіть, щоб вказати адресу доставки та оплату.
                </p>
                <Link to="/login" state={{ from: '/checkout' }} className="btn btn-primary w-100">
                  Увійти для оформлення
                </Link>
              </>
            )}

            <Link to="/" className="btn btn-link btn-sm w-100 mt-2 text-muted">
              Продовжити покупки
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Cart;
