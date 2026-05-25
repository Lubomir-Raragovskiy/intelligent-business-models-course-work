import React, { useContext, useEffect, useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { doc, getDoc, serverTimestamp, updateDoc } from 'firebase/firestore';
import { AuthContext } from '../context/AuthContext';
import { db } from '../firebaseConfig';
import { uploadCoverToSupabase } from '../services/supabaseUpload';
import { getSupabaseStorageHelpText } from '../utils/supabase';
import PageHeader from '../components/PageHeader';

const EditBook = () => {
  const { id } = useParams();
  const { user } = useContext(AuthContext);
  const navigate = useNavigate();
  const [form, setForm] = useState({
    title: '',
    author: '',
    price: '',
    genre: '',
    description: '',
  });
  const [coverFile, setCoverFile] = useState(null);
  const [previewUrl, setPreviewUrl] = useState('');
  const [existingCoverUrl, setExistingCoverUrl] = useState('');
  const [loadError, setLoadError] = useState('');
  const [loadingBook, setLoadingBook] = useState(true);
  const [uploadProgress, setUploadProgress] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      if (!id) return;
      setLoadingBook(true);
      setLoadError('');
      try {
        const snap = await getDoc(doc(db, 'books', id));
        if (cancelled) return;
        if (!snap.exists()) {
          setLoadError('Книгу не знайдено.');
          return;
        }
        const data = snap.data();
        setForm({
          title: data.title || '',
          author: data.author || '',
          price: data.price !== undefined && data.price !== null ? String(data.price) : '',
          genre: data.genre || '',
          description: data.description || '',
        });
        const url = data.coverUrl || '';
        setExistingCoverUrl(url);
        setPreviewUrl(url);
      } catch (err) {
        if (!cancelled) setLoadError(err.message || 'Не вдалося завантажити книгу.');
      } finally {
        if (!cancelled) setLoadingBook(false);
      }
    }

    load();
    return () => {
      cancelled = true;
    };
  }, [id]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (!file.type.startsWith('image/')) {
      setError('Оберіть файл зображення (JPG, PNG, WebP тощо).');
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError('Максимальний розмір обкладинки — 5 МБ.');
      return;
    }

    setError('');
    setCoverFile(file);
    setPreviewUrl(URL.createObjectURL(file));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setUploadProgress('');

    if (!id || !user) return;

    setSaving(true);
    try {
      const payload = {
        title: form.title.trim(),
        author: form.author.trim(),
        price: Number(form.price),
        genre: form.genre.trim(),
        description: form.description.trim(),
        updatedAt: serverTimestamp(),
      };

      if (Number.isNaN(payload.price) || payload.price < 0) {
        setError('Вкажіть коректну ціну.');
        setSaving(false);
        return;
      }

      if (coverFile) {
        setUploadProgress('Завантаження нової обкладинки…');
        const idToken = await user.getIdToken();
        const { coverUrl, storagePath } = await uploadCoverToSupabase(coverFile, idToken);
        payload.coverUrl = coverUrl;
        payload.storagePath = storagePath;
        payload.storageProvider = 'supabase';
      }

      setUploadProgress('Збереження змін…');
      await updateDoc(doc(db, 'books', id), payload);

      navigate('/admin/books');
    } catch (err) {
      setError(err.message || 'Не вдалося оновити книгу.');
    } finally {
      setSaving(false);
      setUploadProgress('');
    }
  };

  if (loadingBook) {
    return (
      <div className="container page-container py-5 text-center">
        <div className="spinner-border text-primary" role="status">
          <span className="visually-hidden">Завантаження...</span>
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="container page-container py-4">
        <div className="alert alert-warning">{loadError}</div>
        <Link to="/admin/books" className="btn btn-outline-primary">
          До списку книг
        </Link>
      </div>
    );
  }

  return (
    <div className="container page-container py-4" style={{ maxWidth: '720px' }}>
      <PageHeader
        title="Редагувати книгу"
        subtitle="Оновіть дані або замініть обкладинку (необов’язково)"
        breadcrumbs={[
          { label: 'Головна', to: '/' },
          { label: 'Дашборд', to: '/admin' },
          { label: 'Книги', to: '/admin/books' },
          { label: form.title || 'Редагування' },
        ]}
      />

      <p className="text-muted small mb-3">{getSupabaseStorageHelpText()}</p>
      {error && <div className="alert alert-danger">{error}</div>}
      {uploadProgress && <div className="alert alert-info">{uploadProgress}</div>}

      <form onSubmit={handleSubmit} className="content-panel">
        <div className="row g-3">
          <div className="col-md-6">
            <label htmlFor="title" className="form-label">
              Назва *
            </label>
            <input
              id="title"
              name="title"
              className="form-control"
              value={form.title}
              onChange={handleChange}
              required
            />
          </div>
          <div className="col-md-6">
            <label htmlFor="author" className="form-label">
              Автор *
            </label>
            <input
              id="author"
              name="author"
              className="form-control"
              value={form.author}
              onChange={handleChange}
              required
            />
          </div>
          <div className="col-md-4">
            <label htmlFor="price" className="form-label">
              Ціна (₴) *
            </label>
            <input
              id="price"
              name="price"
              type="number"
              min="0"
              step="0.01"
              className="form-control"
              value={form.price}
              onChange={handleChange}
              required
            />
          </div>
          <div className="col-md-8">
            <label htmlFor="genre" className="form-label">
              Жанр
            </label>
            <input
              id="genre"
              name="genre"
              className="form-control"
              value={form.genre}
              onChange={handleChange}
              placeholder="Фантастика, Детектив..."
            />
          </div>
          <div className="col-12">
            <label htmlFor="description" className="form-label">
              Опис
            </label>
            <textarea
              id="description"
              name="description"
              className="form-control"
              rows={4}
              value={form.description}
              onChange={handleChange}
            />
          </div>
          <div className="col-12">
            <label htmlFor="cover" className="form-label">
              Нова обкладинка (необов’язково)
            </label>
            <input
              id="cover"
              type="file"
              className="form-control"
              accept="image/*"
              onChange={handleFileChange}
            />
            <div className="form-text">
              Якщо не обирати файл, залишиться поточна обкладинка.
            </div>
            {previewUrl && (
              <img
                src={previewUrl}
                alt="Обкладинка"
                className="img-thumbnail mt-3"
                style={{ maxHeight: '220px' }}
              />
            )}
            {!coverFile && existingCoverUrl && (
              <p className="text-muted small mt-2 mb-0">
                Поточна URL: <span className="text-break">{existingCoverUrl}</span>
              </p>
            )}
          </div>
        </div>

        <div className="d-flex flex-wrap gap-2 mt-4">
          <button type="submit" className="btn btn-primary" disabled={saving}>
            {saving ? 'Збереження…' : 'Зберегти зміни'}
          </button>
          <Link to="/admin/books" className="btn btn-outline-secondary">
            Скасувати
          </Link>
          <Link to={`/book/${id}`} className="btn btn-link ms-auto">
            Перегляд на вітрині
          </Link>
        </div>
      </form>
    </div>
  );
};

export default EditBook;
