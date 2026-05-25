import React, { useContext, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { getFirebaseConfigStatus } from '../utils/firebaseSetup';

const configStatus = getFirebaseConfigStatus();

const Register = () => {
  const { register } = useContext(AuthContext);
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!configStatus.ok) {
      setError(configStatus.message);
      return;
    }

    if (password !== confirmPassword) {
      setError('Паролі не збігаються.');
      return;
    }

    if (password.length < 6) {
      setError('Пароль має містити щонайменше 6 символів.');
      return;
    }

    setLoading(true);

    try {
      await register(email, password);
      navigate('/');
    } catch (err) {
      setError(getAuthErrorMessage(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="container mt-5" style={{ maxWidth: '440px' }}>
      <div className="card shadow-sm border-0">
        <div className="card-body p-4">
          <h2 className="text-center mb-4">Реєстрація</h2>

          {!configStatus.ok && (
            <div className="alert alert-warning small">{configStatus.message}</div>
          )}

          {error && <div className="alert alert-danger">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="mb-3">
              <label htmlFor="email" className="form-label">Email</label>
              <input
                id="email"
                type="email"
                className="form-control"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                autoComplete="email"
                disabled={!configStatus.ok}
              />
            </div>
            <div className="mb-3">
              <label htmlFor="password" className="form-label">Пароль</label>
              <input
                id="password"
                type="password"
                className="form-control"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                autoComplete="new-password"
                minLength={6}
                disabled={!configStatus.ok}
              />
            </div>
            <div className="mb-3">
              <label htmlFor="confirmPassword" className="form-label">Підтвердіть пароль</label>
              <input
                id="confirmPassword"
                type="password"
                className="form-control"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                autoComplete="new-password"
                minLength={6}
                disabled={!configStatus.ok}
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary w-100"
              disabled={loading || !configStatus.ok}
            >
              {loading ? 'Реєстрація...' : 'Зареєструватися'}
            </button>
          </form>

          <p className="text-center mt-3 mb-0 text-muted">
            Вже маєте акаунт? <Link to="/login">Увійти</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

function getAuthErrorMessage(err) {
  const code = err?.code;

  switch (code) {
    case 'auth/email-already-in-use':
      return 'Цей email вже зареєстровано.';
    case 'auth/invalid-email':
      return 'Невірний формат email.';
    case 'auth/weak-password':
      return 'Пароль занадто слабкий.';
    case 'auth/invalid-api-key':
      return 'Невірний Firebase API Key. Перевірте VITE_FIREBASE_API_KEY у .env.';
    case 'auth/operation-not-allowed':
      return 'Увімкніть Email/Password у Firebase Console → Authentication.';
    default:
      return err?.message || 'Не вдалося зареєструватися.';
  }
}

export default Register;
