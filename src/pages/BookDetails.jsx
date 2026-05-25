import React, { useContext, useEffect, useState } from 'react';
import { useParams, Link, useNavigate } from 'react-router-dom';
import { deleteDoc, doc } from 'firebase/firestore';
import { BookContext } from '../context/BookContext';
import { CartContext } from '../context/CartContext';
import { AuthContext } from '../context/AuthContext';
import { db } from '../firebaseConfig';
import { trackViewItem } from '../services/googleAnalytics';
import BookCoverImage from '../components/BookCoverImage';

const BookDetails = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { books } = useContext(BookContext);
  const { addToCart } = useContext(CartContext);
  const { isAdmin } = useContext(AuthContext);
  const [book, setBook] = useState(null);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    const foundBook = books.find((b) => b.id.toString() === id);
    setBook(foundBook);
    if (foundBook) {
      trackViewItem(foundBook);
    }
  }, [id, books]);

  const handleDelete = async () => {
    if (!isAdmin || !book?.id) return;
    const ok = window.confirm(`Видалити «${book.title}» з каталогу?`);
    if (!ok) return;
    setDeleteError('');
    setDeleting(true);
    try {
      await deleteDoc(doc(db, 'books', book.id));
      navigate('/admin/books');
    } catch (err) {
      setDeleteError(err.message || 'Не вдалося видалити книгу.');
    } finally {
      setDeleting(false);
    }
  };

  if (!book) {
    return <div className="container mt-5">Книгу не знайдено або вона ще завантажується...</div>;
  }

  return (
    <div className="container mt-5" style={{ maxWidth: '960px' }}>
      <div className="row gy-4">
        <div className="col-md-5">
          <BookCoverImage
            book={book}
            className="img-fluid rounded shadow-sm"
            placeholder="https://via.placeholder.com/500x700?text=No+Cover"
          />
        </div>

        <div className="col-md-7">
          <h1>{book.title}</h1>
          <h4 className="text-muted mb-3">{book.author}</h4>
          <p className="mb-3">{book.description || 'Опис цієї книги наразі відсутній.'}</p>
          <div className="mb-3">
            <span className="badge bg-secondary me-2">{book.genre || 'Жанр не вказано'}</span>
            <span className="badge bg-info text-dark">Ціна: {book.price} ₴</span>
          </div>

          {deleteError && <div className="alert alert-danger py-2">{deleteError}</div>}

          <button className="btn btn-success me-3" onClick={() => addToCart(book)}>
            Додати в кошик
          </button>
          <Link to="/" className="btn btn-outline-secondary me-2">
            Назад до каталогу
          </Link>

          {isAdmin && (
            <>
              <Link
                to={`/admin/books/${book.id}/edit`}
                className="btn btn-outline-primary me-2"
              >
                Редагувати
              </Link>
              <button
                type="button"
                className="btn btn-outline-danger"
                disabled={deleting}
                onClick={handleDelete}
              >
                {deleting ? 'Видалення…' : 'Видалити'}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};

export default BookDetails;
