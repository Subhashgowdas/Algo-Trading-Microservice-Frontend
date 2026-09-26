import { useEffect, useState } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import useAuthStore from './store/authStore';
import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import DashboardPage from './pages/DashboardPage';
import ForgotPasswordPage from './pages/ForgotPasswordPage';
import ResetPasswordPage from './pages/ResetPasswordPage';
import ProtectedRoute from './components/ProtectedRoute';
import PublicRoute from './components/PublicRoute';
import { Toaster } from 'react-hot-toast';
import OAuthCallbackPage from './pages/OAuthCallbackPage';

function App() {
  const initSession = useAuthStore((state) => state.initSession);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    // FIX 2: Added initSession to dependency array to satisfy strict React linters
    initSession().finally(() => setIsLoading(false));
  }, [initSession]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="flex flex-col items-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mb-4"></div>
          <p className="text-gray-500 text-lg font-medium">Initializing session…</p>
        </div>
      </div>
    );
  }

  return (
    <BrowserRouter>
      {/* Toast notifications configured globally */}
      <Toaster position="top-center" reverseOrder={false} />
      
      <Routes>
        {/* Public Routes (Logged-in users are redirected away from these) */}
        <Route path="/login" element={<PublicRoute><LoginPage /></PublicRoute>} />
        <Route path="/register" element={<PublicRoute><RegisterPage /></PublicRoute>} />
        
        {/* FIX 1: Prevent logged-in users from accessing password reset pages */}
        <Route path="/forgot-password" element={<PublicRoute><ForgotPasswordPage /></PublicRoute>} />
        <Route path="/reset-password" element={<PublicRoute><ResetPasswordPage /></PublicRoute>} />
        
        {/* Protected Routes (Require Authentication) */}
        <Route path="/dashboard" element={<ProtectedRoute><DashboardPage /></ProtectedRoute>} />
        
        {/* OAuth Callback Route (Needs to be unprotected so popup can load it independently) */}
        <Route path="/:brokerName/callback" element={<OAuthCallbackPage />} />
        
        {/* Catch-all Route: Redirect unknown URLs to login */}
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;