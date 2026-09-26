import { useState, useEffect } from 'react';
import apiClient from '../api/axiosInstance';
import { useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';

const ForgotPasswordPage = () => {
  const [email, setEmail] = useState('');
  const [token, setToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [step, setStep] = useState(1); // 1 = enter email, 2 = enter token & new password
  const [error, setError] = useState('');
  const [cooldown, setCooldown] = useState(0);
  const navigate = useNavigate();

  useEffect(() => {
    if (cooldown <= 0) return;
    const timer = setInterval(() => setCooldown((prev) => prev - 1), 1000);
    return () => clearInterval(timer);
  }, [cooldown]);

  const handleRequestToken = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const { data } = await apiClient.post('/api/auth/forgot-password', { email });
      toast.success(data.message);  // "Reset OTP has been sent to your email"
      setCooldown(60);
      setStep(2);  // Move to token entry
    } catch (err) {
      const msg = err.response?.data?.message || 'Request failed';
      setError(msg);
      setEmail('');   // Clear email field so user can type a different one
    }
  };

  const handleReset = async (e) => {
    e.preventDefault();
    setError('');
    try {
      await apiClient.post('/api/auth/reset-password', { email, token, newPassword });
      toast.success('Password reset successful. You can login now.');
      navigate('/login');
    } catch (err) {
      setError(err.response?.data?.message || 'Reset failed');
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="bg-white p-8 rounded shadow-md w-96">
        <h2 className="text-2xl font-bold mb-6 text-center">Forgot Password</h2>
        {error && <p className="text-red-500 text-sm mb-4">{error}</p>}

        {step === 1 ? (
          <form onSubmit={handleRequestToken}>
            <input
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full p-2 border rounded mb-4"
            />
            <button
              type="submit"
              className="w-full bg-blue-600 text-white p-2 rounded hover:bg-blue-700"
            >
              Send Reset Token
            </button>
          </form>
        ) : (
          <form onSubmit={handleReset}>
            <p className="text-sm mb-2">Email: {email}</p>
            <input
              type="text"
              placeholder="Enter reset token"
              value={token}
              onChange={(e) => setToken(e.target.value)}
              required
              className="w-full p-2 border rounded mb-4"
            />
            <input
              type="password"
              placeholder="New Password (min 8 chars)"
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              required
              className="w-full p-2 border rounded mb-4"
            />
            <button
              type="submit"
              className="w-full bg-green-600 text-white p-2 rounded hover:bg-green-700 mb-2"
            >
              Reset Password
            </button>
            {cooldown > 0 ? (
              <p className="text-sm text-gray-500">Resend available in {cooldown}s</p>
            ) : (
              <button
                type="button"
                onClick={handleRequestToken}
                className="text-sm text-blue-600 underline"
              >
                Resend Token
              </button>
            )}
          </form>
        )}

        <p className="text-sm mt-4 text-center">
          Don't have an account? <Link to="/register" className="text-blue-600">Register Here</Link>
        </p>
      </div>
    </div>
  );
};

export default ForgotPasswordPage;