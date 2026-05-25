import React, { useContext, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { deleteDoc, doc } from 'firebase/firestore';
import { BookContext } from '../context/BookContext';
import { db } from '../firebaseConfig';
import PageHeader from '../components/PageHeader';
import BookCoverImage from '../components/BookCoverImage';

const AdminBooks = () => {
  const { books, loading, error } = useContext(BookContext);
  const [search, setSearch] = useState('');
  const [deletingId, setDeletingId] = useState(null);
  const [actionError, setActionError] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return books;
    return books.filter(
      (b) =>
        b.title?.toLowerCase().includes(q) ||
        b.author?.toLowerCase().includes(q) ||
        b.genre?.toLowerCase().includes(q)
    );
  }, [books, search]);

  const handleDelete = async (book) => {
    const ok = window.confirm(
      `Видалити книгу «${book.title}»? Дію не можна скасувати. Файл обкладинки в Supabase залишиться (за потреби видаліть вручну).`
    );
    if (!ok) return;

    setActionError('');
    setDeletingId(book.id);
    try {
      await deleteDoc(doc(db, 'books', book.id));
    } catch (err) {
      setActionError(err.message || 'Не вдалося видалити книгу.');
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="container page-container py-4">
      <PageHeader
        title="Книги (CRUD)"
        subtitle="Перегляд, редагування та видалення позицій каталогу"
        breadcrumbs={[
          { label: 'Головна', to: '/' },
          { label: 'Дашборд', to: '/admin' },
          { label: 'Книги' },
        ]}
        action={
          <Link to="/upload" className="btn btn-primary">
            ➕ Додати книгу
          </Link>
        }
      />

      {error && (
        <div className="alert alert-danger">
          <strong>Помилка каталогу:</strong> {error}
        </div>
      )}
      {actionError && <div className="alert alert-danger">{actionError}</div>}

      <div className="content-panel mb-3">
        <label htmlFor="admin-books-search" className="form-label mb-1">
          Пошук
        </label>
        <input
          id="admin-books-search"
          type="search"
          className="form-control"
          placeholder="Назва, автор, жанр…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="form-text">
          Знайдено: {filtered.length} з {books.length}
        </div>
      </div>

      <div className="content-panel p-0 overflow-hidden">
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status">
              <span className="visually-hidden">Завантаження...</span>
            </div>
          </div>
        ) : (
          <div className="table-responsive">
            <table className="table table-hover align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th style={{ width: '72px' }} />
                  <th>Назва</th>
                  <th>Автор</th>
                  <th>Жанр</th>
                  <th className="text-end">Ціна</th>
                  <th className="text-end" style={{ minWidth: '220px' }}>
                    Дії
                  </th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((book) => (
                  <tr key={book.id}>
                    <td>
                      <BookCoverImage
                        book={book}
                        className="rounded"
                        style={{ width: 48, height: 64, objectFit: 'cover' }}
                        placeholder="https://via.placeholder.com/48x64?text=—"
                      />
                    </td>
                    <td className="fw-semibold">{book.title}</td>
                    <td>{book.author}</td>
                    <td className="text-muted small">{book.genre || '—'}</td>
                    <td className="text-end">{Number(book.price ?? 0).toFixed(2)} ₴</td>
                    <td className="text-end">
                      <div className="btn-group btn-group-sm flex-wrap justify-content-end">
                        <Link
                          to={`/book/${book.id}`}
                          className="btn btn-outline-secondary"
                          target="_blank"
                          rel="noreferrer"
                        >
                          Вітрина
                        </Link>
                        <Link
                          to={`/admin/books/${book.id}/edit`}
                          className="btn btn-outline-primary"
                        >
                          Змінити
                        </Link>
                        <button
                          type="button"
                          className="btn btn-outline-danger"
                          disabled={deletingId === book.id}
                          onClick={() => handleDelete(book)}
                        >
                          {deletingId === book.id ? '…' : 'Видалити'}
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && filtered.length === 0 && (
          <div className="text-center text-muted py-5 px-3">
            {books.length === 0 ? 'Каталог порожній. Додайте першу книгу.' : 'Нічого не знайдено за запитом.'}
          </div>
        )}
      </div>
    </div>
  );
};

export default AdminBooks;
