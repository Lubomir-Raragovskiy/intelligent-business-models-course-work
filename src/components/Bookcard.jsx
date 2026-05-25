import React, { useContext } from 'react';
import { Link } from 'react-router-dom';
import { CartContext } from '../context/CartContext';
import BookCoverImage from './BookCoverImage';

export default function BookCard({ book }) {
  const { addToCart } = useContext(CartContext);

  const handleAddToCart = () => {
    addToCart(book);
  };

  return (
    <div className="card book-card h-100 shadow-sm">
      <BookCoverImage
        book={book}
        className="card-img-top"
        style={{ height: '260px', objectFit: 'cover' }}
      />
      <div className="card-body d-flex flex-column">
        <h5 className="card-title text-dark">{book.title}</h5>
        <h6 className="card-subtitle mb-2 text-muted">{book.author}</h6>
        <p className="text-muted mb-3" style={{ minHeight: '44px' }}>
          {book.genre || 'Жанр не вказано'}
        </p>

        <div className="mt-auto d-flex justify-content-between align-items-center border-top pt-3">
          <span className="fs-5 fw-bold text-primary">{book.price} ₴</span>
          <div className="d-flex gap-2">
            <Link to={`/book/${book.id}`} className="btn btn-outline-secondary btn-sm">
              Деталі
            </Link>
            <button className="btn btn-primary btn-sm" onClick={handleAddToCart}>
              У кошик
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
