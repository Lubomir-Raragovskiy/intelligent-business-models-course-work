import React, { useContext, useRef, useState } from 'react';
import { addDoc, collection, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { BookContext } from '../context/BookContext';
import { db } from '../firebaseConfig';
import { getSupabaseStorageHelpText, isSupabaseStorageUrl } from '../utils/supabase';

const Updates = () => {
  const { books } = useContext(BookContext);
  const fileInputRef = useRef(null);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleExport = () => {
    const payload = {
      exportedAt: new Date().toISOString(),
      storage: 'supabase',
      books: books.map(({ id, title, author, price, genre, description, coverUrl }) => ({
        id,
        title,
        author,
        price,
        genre,
        description,
        coverUrl,
        storageProvider: 'supabase',
      })),
    };

    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `bookstore-backup-${new Date().toISOString().slice(0, 10)}.json`;
    link.click();
    URL.revokeObjectURL(url);

    setMessage('Резервну копію завантажено. Збережіть JSON у Supabase Storage або локально.');
    setError('');
  };

  const handleImport = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setMessage('');
    setError('');

    try {
      const text = await file.text();
      const data = JSON.parse(text);
      const items = Array.isArray(data) ? data : data.books;

      if (!Array.isArray(items) || items.length === 0) {
        throw new Error('Файл не містить книг для імпорту.');
      }

      const batch = writeBatch(db);
      let batchCount = 0;

      for (const item of items) {
        if (!item.title || !item.author || item.price === undefined) continue;

        const bookRef = doc(collection(db, 'books'));
        batch.set(bookRef, {
          title: String(item.title).trim(),
          author: String(item.author).trim(),
          price: Number(item.price),
          genre: item.genre?.trim() || '',
          description: item.description?.trim() || '',
          coverUrl: item.coverUrl?.trim() || '',
          storageProvider: 'supabase',
          createdAt: serverTimestamp(),
        });
        batchCount += 1;

        if (batchCount >= 400) break;
      }

      if (batchCount === 0) {
        throw new Error('У файлі немає валідних записів книг.');
      }

      await batch.commit();
      setMessage(`Імпортовано ${batchCount} книг у каталог Firebase.`);
    } catch (err) {
      setError(err.message || 'Не вдалося імпортувати резервну копію.');
    } finally {
      setLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleSyncFromStorageUrl = async () => {
    const url = window.prompt('Вставте публічне посилання Supabase Storage на JSON-файл каталогу:');
    if (!url) return;

    if (!isSupabaseStorageUrl(url)) {
      setError('Посилання має бути з Supabase Storage (*.supabase.co/storage/...).');
      return;
    }

    setLoading(true);
    setError('');
    setMessage('');

    try {
      const response = await fetch(url);
      if (!response.ok) throw new Error('Не вдалося завантажити файл за посиланням Supabase.');

      const data = await response.json();
      const items = Array.isArray(data) ? data : data.books;

      if (!Array.isArray(items)) {
        throw new Error('JSON не містить масив books.');
      }

      let imported = 0;
      for (const item of items.slice(0, 100)) {
        if (!item.title || !item.author || item.price === undefined) continue;

        await addDoc(collection(db, 'books'), {
          title: String(item.title).trim(),
          author: String(item.author).trim(),
          price: Number(item.price),
          genre: item.genre?.trim() || '',
          description: item.description?.trim() || '',
          coverUrl: item.coverUrl?.trim() || '',
          storageProvider: 'supabase',
          createdAt: serverTimestamp(),
        });
        imported += 1;
      }

      setMessage(`Оновлено каталог: додано ${imported} книг.`);
    } catch (err) {
      setError(err.message || 'Синхронізація не вдалася.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mt-4 mb-5" style={{ maxWidth: '800px' }}>
      <h2 className="mb-2">Оновлення каталогу</h2>
      <p className="text-muted mb-4">{getSupabaseStorageHelpText()}</p>

      <div className="alert alert-info">
        Резервні копії каталогу можна зберігати у хмарному сховищі разом з обкладинками книг.
      </div>

      {message && <div className="alert alert-success">{message}</div>}
      {error && <div className="alert alert-danger">{error}</div>}

      <div className="card shadow-sm border-0 mb-3">
        <div className="card-body">
          <h5 className="card-title">Експорт каталогу</h5>
          <p className="card-text text-muted">
            Завантажте JSON і збережіть у папку резервних копій у хмарному сховищі.
          </p>
          <button type="button" className="btn btn-primary" onClick={handleExport} disabled={books.length === 0}>
            Завантажити резервну копію ({books.length} книг)
          </button>
        </div>
      </div>

      <div className="card shadow-sm border-0 mb-3">
        <div className="card-body">
          <h5 className="card-title">Імпорт з файлу</h5>
          <p className="card-text text-muted">Оберіть JSON-файл резервної копії каталогу.</p>
          <input
            ref={fileInputRef}
            type="file"
            accept="application/json,.json"
            className="form-control"
            onChange={handleImport}
            disabled={loading}
          />
        </div>
      </div>

      <div className="card shadow-sm border-0">
        <div className="card-body">
          <h5 className="card-title">Синхронізація за URL</h5>
          <p className="card-text text-muted">
            Вставте публічне посилання Supabase Storage на JSON-файл каталогу.
          </p>
          <button
            type="button"
            className="btn btn-outline-primary"
            onClick={handleSyncFromStorageUrl}
            disabled={loading}
          >
            {loading ? 'Синхронізація...' : 'Оновити з посилання Supabase'}
          </button>
        </div>
      </div>
    </div>
  );
};

export default Updates;
