import { useState, useEffect } from 'react';
import useAuthStore from '../store/authStore';
import { useNavigate, Link } from 'react-router-dom';
import toast from 'react-hot-toast';
import { AiOutlineEye, AiOutlineEyeInvisible } from 'react-icons/ai';
import zxcvbn from 'zxcvbn';

const RegisterPage = () => {
  const [email, setEmail] = useState('');
  const [otp, setOtp] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [step, setStep] = useState(1); // 1 = email, 2 = otp + password
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [otpExpiryTimestamp, setOtpExpiryTimestamp] = useState(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
  const [passwordStrength, setPasswordStrength] = useState(0);

  const initiateRegistration = useAuthStore((state) => state.initiateRegistration);
  const completeRegistration = useAuthStore((state) => state.completeRegistration);
  const navigate = useNavigate();

  // OTP expiry countdown
  const [remainingOtpSeconds, setRemainingOtpSeconds] = useState(0);
  useEffect(() => {
    if (!otpExpiryTimestamp) return;
    const update = () => {
      const now = Date.now();
      const diff = Math.max(0, Math.floor((otpExpiryTimestamp - now) / 1000));
      setRemainingOtpSeconds(diff);
    };
    update();
    const timer = setInterval(update, 1000);
    return () => clearInterval(timer);
  }, [otpExpiryTimestamp]);

  // Resend cooldown
  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => setResendCooldown((prev) => prev - 1), 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  // Password strength
  useEffect(() => {
    if (password.length === 0) {
      setPasswordStrength(0);
      return;
    }
    const result = zxcvbn(password);
    setPasswordStrength(result.score); // 0-4
  }, [password]);

  const strengthLabel = ['Very Weak', 'Weak', 'Fair', 'Strong', 'Very Strong'];
  const strengthColor = ['bg-red-500', 'bg-orange-500', 'bg-yellow-500', 'bg-blue-500', 'bg-green-500'];

  const handleInitiate = async (e) => {
    e.preventDefault();
    setError('');
    try {
      const data = await initiateRegistration(email);
      setOtpExpiryTimestamp(data.otpExpiryTimestamp);
      setResendCooldown(data.resendCooldownSeconds);
      setMessage('OTP sent to your email.');
      setStep(2);
    } catch (err) {
      setError(err.response?.data?.message || 'Failed to send OTP');
    }
  };

  const handleComplete = async (e) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match');
      return;
    }
    if (passwordStrength < 2) {
      setError('Password is too weak. Please choose a stronger password.');
      return;
    }
    try {
      await completeRegistration(email, otp, password);
      toast.success('Registration successful!');
      navigate('/login', { replace: true });
    } catch (err) {
      setError(err.response?.data?.message || 'Registration failed');
      setOtp(''); // clear OTP field so user can retry
    }
  };

  const formatTime = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${s.toString().padStart(2, '0')}`;
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100">
      <div className="bg-white p-8 rounded shadow-md w-96">
        <h2 className="text-2xl font-bold mb-6 text-center">
          {step === 1 ? 'Register' : 'Complete Registration'}
        </h2>

        {error && <p className="text-red-500 text-sm mb-4">{error}</p>}
        {message && <p className="text-green-500 text-sm mb-4">{message}</p>}

        {step === 1 ? (
          <form onSubmit={handleInitiate}>
            <input
              type="email"
              placeholder="Email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              className="w-full p-2 border rounded mb-4"
            />
            <button
              type="submit"
              className="w-full bg-blue-600 text-white p-2 rounded hover:bg-blue-700"
            >
              Send OTP
            </button>
          </form>
        ) : (
          <form onSubmit={handleComplete}>
            <p className="text-sm mb-2">Email: {email}</p>
            <input
              type="text"
              placeholder="OTP"
              value={otp}
              onChange={(e) => setOtp(e.target.value)}
              required
              maxLength={6}
              className="w-full p-2 border rounded mb-2"
            />
            {remainingOtpSeconds > 0 && (
              <p className="text-sm text-gray-500 mb-4">
                OTP expires in {formatTime(remainingOtpSeconds)}
              </p>
            )}
            {remainingOtpSeconds <= 0 && otpExpiryTimestamp && (
              <p className="text-sm text-red-500 mb-4">OTP has expired.</p>
            )}

            {/* Password field */}
            <div className="relative mb-2">
              <input
                type={showPassword ? 'text' : 'password'}
                placeholder="Password (min 8 chars)"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full p-2 border rounded pr-10"
              />
              <button
                type="button"
                onClick={() => setShowPassword(!showPassword)}
                className="absolute right-2 top-2 text-gray-500"
                tabIndex={-1}
              >
                {showPassword ? <AiOutlineEyeInvisible /> : <AiOutlineEye />}
              </button>
            </div>
            {password.length > 0 && (
              <div className="mb-2">
                <div className="h-1 w-full bg-gray-200 rounded">
                  <div
                    className={`h-1 rounded ${strengthColor[passwordStrength]}`}
                    style={{ width: `${((passwordStrength + 1) / 5) * 100}%` }}
                  />
                </div>
                <p className="text-xs text-gray-600 mt-1">{strengthLabel[passwordStrength]}</p>
              </div>
            )}

            {/* Confirm password field */}
            <div className="relative mb-4">
              <input
                type={showConfirm ? 'text' : 'password'}
                placeholder="Confirm Password"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                required
                className="w-full p-2 border rounded pr-10"
              />
              <button
                type="button"
                onClick={() => setShowConfirm(!showConfirm)}
                className="absolute right-2 top-2 text-gray-500"
                tabIndex={-1}
              >
                {showConfirm ? <AiOutlineEyeInvisible /> : <AiOutlineEye />}
              </button>
            </div>

            <button
              type="submit"
              className="w-full bg-green-600 text-white p-2 rounded hover:bg-green-700"
            >
              Complete Registration
            </button>

            {resendCooldown > 0 ? (
              <p className="text-sm text-gray-500 mt-2">Resend OTP in {resendCooldown}s</p>
            ) : (
              <button
                type="button"
                onClick={handleInitiate}
                className="text-sm text-blue-600 mt-2 underline"
              >
                Resend OTP
              </button>
            )}
          </form>
        )}

        <p className="text-sm mt-4 text-center">
          Already have an account? <Link to="/login" className="text-blue-600">Login</Link>
        </p>
      </div>
    </div>
  );
};

export default RegisterPage;