import React, { useContext, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { AuthContext } from '../context/AuthContext';
import { db } from '../firebaseConfig';
import { uploadCoverToSupabase } from '../services/supabaseUpload';
import { getSupabaseStorageHelpText } from '../utils/supabase';

const UploadBook = () => {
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
  const [uploadProgress, setUploadProgress] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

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

    if (!coverFile) {
      setError('Оберіть файл обкладинки для завантаження в Supabase Storage.');
      return;
    }

    setLoading(true);

    try {
      setUploadProgress('Завантаження обкладинки в Supabase Storage...');
      const idToken = await user.getIdToken();
      const { coverUrl, storagePath } = await uploadCoverToSupabase(coverFile, idToken);

      setUploadProgress('Збереження книги в каталозі (Firebase)...');

      await addDoc(collection(db, 'books'), {
        title: form.title.trim(),
        author: form.author.trim(),
        price: Number(form.price),
        genre: form.genre.trim(),
        description: form.description.trim(),
        coverUrl,
        storagePath,
        storageProvider: 'supabase',
        uploadedBy: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      navigate('/');
    } catch (err) {
      setError(err.message || 'Не вдалося додати книгу.');
    } finally {
      setLoading(false);
      setUploadProgress('');
    }
  };

  return (
    <div className="container mt-4 mb-5" style={{ maxWidth: '720px' }}>
      <h2 className="mb-2">Додати книгу</h2>
      <p className="text-muted mb-2">{getSupabaseStorageHelpText()}</p>
      <p className="small mb-4">
        <Link to="/admin/books">Список усіх книг (адмін)</Link>
      </p>
      {error && <div className="alert alert-danger">{error}</div>}
      {uploadProgress && <div className="alert alert-info">{uploadProgress}</div>}

      <form onSubmit={handleSubmit} className="card shadow-sm border-0">
        <div className="card-body p-4">
          <div className="row g-3">
            <div className="col-md-6">
              <label htmlFor="title" className="form-label">Назва *</label>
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
              <label htmlFor="author" className="form-label">Автор *</label>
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
              <label htmlFor="price" className="form-label">Ціна (₴) *</label>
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
              <label htmlFor="genre" className="form-label">Жанр</label>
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
              <label htmlFor="description" className="form-label">Опис</label>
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
                Обкладинка * (Supabase Storage)
              </label>
              <input
                id="cover"
                type="file"
                className="form-control"
                accept="image/*"
                onChange={handleFileChange}
                required
              />
              <div className="form-text">
                Обкладинка та опис книги зберігаються в каталозі магазину.
              </div>
              {previewUrl && (
                <img
                  src={previewUrl}
                  alt="Попередній перегляд"
                  className="img-thumbnail mt-3"
                  style={{ maxHeight: '220px' }}
                />
              )}
            </div>
          </div>

          <div className="d-flex gap-2 mt-4">
            <button type="submit" className="btn btn-primary" disabled={loading}>
              {loading ? 'Збереження...' : 'Опублікувати'}
            </button>
            <button
              type="button"
              className="btn btn-outline-secondary"
              onClick={() => navigate('/')}
              disabled={loading}
            >
              Скасувати
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};

export default UploadBook;
