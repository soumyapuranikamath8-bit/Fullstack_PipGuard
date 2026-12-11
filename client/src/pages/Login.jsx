
import { useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import { useAuth } from '../context/AuthContext';
import {
  Eye,
  EyeOff,
  ShieldCheck,
  ArrowLeft,
  UserPlus,
  LogIn,
} from 'lucide-react';
import './Login.css';

const Login = () => {
  const navigate = useNavigate();
  const { login } = useAuth();

  const [mode, setMode] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [setupToken, setSetupToken] = useState('');
  const [googleUser, setGoogleUser] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const finishLogin = (user) => {
    login(user);
    navigate('/');
  };

  const handleGoogleError = () => {
    setError(
      `Google sign-in failed. Confirm ${window.location.origin} is listed as an Authorized JavaScript origin for this OAuth client.`
    );
  };

  // Returning user login
  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    setLoading(true);

    try {
      const response = await axios.post('/api/auth/login', {
        username,
        password,
      });

      finishLogin(response.data.user);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          (!err.response
            ? 'Cannot reach the PipGuard server at http://localhost:5000. Start the server and try again.'
            : 'Login failed. Please try again.')
      );
    } finally {
      setLoading(false);
    }
  };

  // First-time Google verification
  const handleGoogleSuccess = async (credentialResponse) => {
    setError('');
    setLoading(true);

    try {
      const response = await axios.post('/api/auth/google', {
        credential: credentialResponse.credential,
      });

      if (response.data.setupRequired) {
        setSetupToken(response.data.setupToken);
        setGoogleUser(response.data.user);
        setMode('setup');
      } else {
        finishLogin(response.data.user);
      }
    } catch (err) {
      setError(
        err.response?.data?.message ||
          (!err.response
            ? 'Cannot reach the PipGuard server at http://localhost:5000. Start the server and try again.'
            : 'Google verification failed.')
      );
    } finally {
      setLoading(false);
    }
  };

  // Save username and password
  const handleSetup = async (e) => {
    e.preventDefault();
    setError('');

    if (password.length < 8) {
      setError('Password must contain at least 8 characters.');
      return;
    }

    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }

    setLoading(true);

    try {
      const response = await axios.post('/api/auth/complete-setup', {
        setupToken,
        username,
        password,
      });

      finishLogin(response.data.user);
    } catch (err) {
      setError(
        err.response?.data?.message || 'Account setup failed.'
      );
    } finally {
      setLoading(false);
    }
  };

  const switchMode = (nextMode) => {
    setError('');
    setMode(nextMode);
    setUsername('');
    setPassword('');
    setConfirmPassword('');
  };

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-icon">
          <ShieldCheck size={38} />
        </div>

        <h1>PipGuard</h1>

        <p className="login-subtitle">
          Protect your capital. Trade with confidence.
        </p>

        {mode === 'login' && (
          <>
            <h2>Welcome Back</h2>
            <p className="login-description">
              Sign in to access your trading dashboard.
            </p>

            <form onSubmit={handleLogin}>
              <label htmlFor="username">Username</label>
              <input
                id="username"
                type="text"
                placeholder="Enter your username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                autoComplete="username"
                required
              />

              <label htmlFor="password">Password</label>
              <div className="password-wrapper">
                <input
                  id="password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Enter your password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="current-password"
                  required
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>

              <button
                type="submit"
                className="login-button"
                disabled={loading}
              >
                {loading ? 'Logging in...' : 'Login'}
                <LogIn size={18} />
              </button>
            </form>

            <div className="google-login-divider">
              <span>or continue with Google</span>
            </div>
            <div className="google-register">
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={handleGoogleError}
                useOneTap={false}
              />
            </div>

            {error && <p className="login-error">{error}</p>}

            <div className="login-switch">
              New to PipGuard?
              <button onClick={() => switchMode('register')}>
                Create an account
              </button>
            </div>
          </>
        )}

        {mode === 'register' && (
          <>
            <h2>Create Your Account</h2>
            <p className="login-description">
              Verify your email with Google to continue.
            </p>

            <div className="google-register">
              <GoogleLogin
                onSuccess={handleGoogleSuccess}
                onError={handleGoogleError}
                useOneTap={false}
              />
            </div>

            {error && <p className="login-error">{error}</p>}

            <button
              className="back-button"
              onClick={() => switchMode('login')}
            >
              <ArrowLeft size={17} /> Back to Sign In
            </button>
          </>
        )}

        {mode === 'setup' && (
          <>
            <h2>Complete Your Account</h2>
            <p className="login-description">
              Google email verified. Now choose your login credentials.
            </p>

            <div className="verified-email">
              <ShieldCheck size={18} />
              <span>{googleUser?.email}</span>
            </div>

            <form onSubmit={handleSetup}>
              <label htmlFor="new-username">Choose Username</label>
              <input
                id="new-username"
                type="text"
                placeholder="Choose a unique username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                minLength={3}
                maxLength={20}
                autoComplete="username"
                required
              />

              <label htmlFor="new-password">Create Password</label>
              <div className="password-wrapper">
                <input
                  id="new-password"
                  type={showPassword ? 'text' : 'password'}
                  placeholder="Minimum 8 characters"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete="new-password"
                  required
                />

                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword(!showPassword)}
                >
                  {showPassword ? <EyeOff size={19} /> : <Eye size={19} />}
                </button>
              </div>

              <label htmlFor="confirm-password">Confirm Password</label>
              <input
                id="confirm-password"
                type="password"
                placeholder="Enter password again"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                autoComplete="new-password"
                required
              />

              {error && <p className="login-error">{error}</p>}

              <button
                type="submit"
                className="login-button"
                disabled={loading}
              >
                {loading ? 'Creating account...' : 'Create Account'}
                <UserPlus size={18} />
              </button>
            </form>
          </>
        )}

        <p className="login-footer">
          Secure authentication • PipGuard
        </p>
      </div>
    </div>
  );
};

export default Login;
