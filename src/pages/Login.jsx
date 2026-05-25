import React, { useContext, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { AuthContext } from '../context/AuthContext';
import { getFirebaseConfigStatus } from '../utils/firebaseSetup';

const configStatus = getFirebaseConfigStatus();

const Login = () => {
  const { login } = useContext(AuthContext);
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from || '/';
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');

    if (!configStatus.ok) {
      setError(configStatus.message);
      return;
    }

    setLoading(true);

    try {
      await login(email, password);
      navigate(redirectTo);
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
          <h2 className="text-center mb-4">Вхід</h2>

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
                autoComplete="current-password"
                minLength={6}
                disabled={!configStatus.ok}
              />
            </div>
            <button
              type="submit"
              className="btn btn-primary w-100"
              disabled={loading || !configStatus.ok}
            >
              {loading ? 'Вхід...' : 'Увійти'}
            </button>
          </form>

          <p className="text-center mt-3 mb-0 text-muted">
            Немає акаунту? <Link to="/register">Зареєструватися</Link>
          </p>
        </div>
      </div>
    </div>
  );
};

function getAuthErrorMessage(err) {
  const code = err?.code;

  switch (code) {
    case 'auth/invalid-email':
      return 'Невірний формат email.';
    case 'auth/user-not-found':
    case 'auth/wrong-password':
    case 'auth/invalid-credential':
      return 'Невірний email або пароль.';
    case 'auth/api-key-not-valid.-please-pass-a-valid-api-key.':
    case 'auth/invalid-api-key':
      return 'Невірний Firebase API Key. Перевірте VITE_FIREBASE_API_KEY у .env.';
    case 'auth/operation-not-allowed':
      return 'Увімкніть Email/Password у Firebase Console → Authentication → Sign-in method.';
    case 'auth/too-many-requests':
      return 'Забагато спроб. Спробуйте пізніше.';
    default:
      return err?.message || 'Не вдалося увійти. Перевірте .env та Firebase Authentication.';
  }
}

export default Login;
