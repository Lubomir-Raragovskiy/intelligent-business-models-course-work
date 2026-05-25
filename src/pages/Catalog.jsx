import React, { useContext, useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Bookcard from '../components/Bookcard';
import { AuthContext } from '../context/AuthContext';
import { BookContext } from '../context/BookContext';
import { trackViewItemList } from '../services/googleAnalytics';

const Catalog = () => {
  const { books, loading, error } = useContext(BookContext);
  const { user, isAdmin } = useContext(AuthContext);
  const [search, setSearch] = useState('');
  const [genreFilter, setGenreFilter] = useState('');

  const genres = useMemo(() => {
    const unique = new Set(books.map((b) => b.genre).filter(Boolean));
    return Array.from(unique).sort();
  }, [books]);

  const filteredBooks = useMemo(() => {
    const queryText = search.trim().toLowerCase();
    return books.filter((book) => {
      const matchesSearch =
        !queryText ||
        book.title?.toLowerCase().includes(queryText) ||
        book.author?.toLowerCase().includes(queryText);
      const matchesGenre = !genreFilter || book.genre === genreFilter;
      return matchesSearch && matchesGenre;
    });
  }, [books, search, genreFilter]);

  useEffect(() => {
    if (filteredBooks.length > 0) {
      trackViewItemList(filteredBooks, genreFilter ? `Catalog: ${genreFilter}` : 'Catalog');
    }
  }, [filteredBooks, genreFilter]);

  if (loading) {
    return (
      <div className="container mt-5 text-center">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Завантаження...</span>
        </div>
      </div>
    );
  }

  return (
    <>
      <section className="hero-banner text-white">
        <div className="container py-5">
          <h1 className="display-5 fw-bold mb-2">Книжковий магазин</h1>
          <p className="lead mb-0 opacity-90">
            Оберіть книгу, додайте в кошик та оформіть замовлення онлайн
          </p>
        </div>
      </section>

      <div className="container catalog mt-4 mb-5">
        {error && (
          <div className="alert alert-danger">
            <strong>Не вдалося завантажити каталог:</strong> {error}
            <br />
            <small className="text-muted">
              Перевірте підключення до магазину або спробуйте оновити сторінку пізніше.
            </small>
          </div>
        )}

        {!error && books.length > 0 && (
          <p className="text-muted small mb-3">У базі: {books.length} книг</p>
        )}

        <div className="row g-3 align-items-end mb-4">
          <div className="col-md-6">
            <label htmlFor="search" className="form-label">Пошук</label>
            <input
              id="search"
              type="search"
              className="form-control"
              placeholder="Назва або автор..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
          <div className="col-md-4">
            <label htmlFor="genre" className="form-label">Жанр</label>
            <select
              id="genre"
              className="form-select"
              value={genreFilter}
              onChange={(e) => setGenreFilter(e.target.value)}
            >
              <option value="">Усі жанри</option>
              {genres.map((genre) => (
                <option key={genre} value={genre}>
                  {genre}
                </option>
              ))}
            </select>
          </div>
          <div className="col-md-2 text-md-end">
            <span className="badge bg-secondary fs-6">{filteredBooks.length} книг</span>
          </div>
        </div>

        {filteredBooks.length === 0 ? (
          <div className="text-center py-5">
            <h4 className="text-muted mb-3">
              {books.length === 0 ? 'Каталог порожній' : 'За вашим запитом нічого не знайдено'}
            </h4>
            {books.length === 0 && isAdmin && (
              <Link to="/upload" className="btn btn-primary">
                Додати першу книгу
              </Link>
            )}
            {books.length === 0 && !user && (
              <p className="text-muted">
                <Link to="/login">Увійдіть</Link> як користувач або адміністратор
              </p>
            )}
            {books.length === 0 && user && !isAdmin && (
              <p className="text-muted">Книги додає адміністратор магазину.</p>
            )}
          </div>
        ) : (
          <div className="row g-4">
            {filteredBooks.map((book) => (
              <div key={book.id} className="col-12 col-md-6 col-lg-4 col-xl-3">
                <Bookcard book={book} />
              </div>
            ))}
          </div>
        )}
      </div>
    </>
  );
};

export default Catalog;
