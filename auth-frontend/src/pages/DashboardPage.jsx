import { useEffect, useState, useRef } from 'react';
import useAuthStore from '../store/authStore';
import { useNavigate } from 'react-router-dom';
import BrokerConnectModal from '../components/BrokerConnectModal';
import useBrokerAuthStore from '../store/brokerAuthStore';
import brokerApi from '../api/brokerApi';
import toast from 'react-hot-toast';

const DashboardPage = () => {
  const { user, fetchUser, logout, logoutAll } = useAuthStore();
  const navigate = useNavigate();

  const [showBrokerModal, setShowBrokerModal] = useState(false);
  const [expiredBroker, setExpiredBroker] = useState(null);

  const isExchanging = useRef(false);

  useEffect(() => {
    if (!user) {
      fetchUser().catch(() => {
        logout();
        navigate('/login');
      });
    }
  }, [user, fetchUser, logout, navigate]);

  useEffect(() => {
    const handleMessage = async (event) => {
      if (event.origin !== window.location.origin) return;

      if (event.data?.type === 'OAUTH_TOKEN_RECEIVED') {
        if (isExchanging.current) return;

        const requestToken = event.data.token;
        if (!requestToken || requestToken.trim() === '') {
          toast.error('Received empty token from broker.');
          return;
        }

        const store = useBrokerAuthStore.getState();
        const broker = event.data.broker || store.authorizingBroker;

        if (!broker) {
          toast.error('Broker context lost. Please try again.');
          return;
        }

        isExchanging.current = true;
        const toastId = toast.loading(`Connecting to ${broker}...`);

        try {
          await brokerApi.post('/api/broker/credentials/oauth/exchange/callback', {
            brokerName: broker,
            requestToken: requestToken,
          });

          toast.success(`${broker} authorized successfully!`, { id: toastId });
          store.setBrokerConnected(broker);
          store.setAuthorizingBroker(null);
          store.setReauthPopupOpen(false);
          setShowBrokerModal(false);
          setExpiredBroker(null);
        } catch (err) {
          const errMsg = err.response?.data?.message || 'Failed to exchange authorization token.';
          toast.error(errMsg, { id: toastId });
          store.setAuthorizingBroker(null);
          store.setReauthPopupOpen(false);
          store.setAuthFailureReason(errMsg);
        } finally {
          isExchanging.current = false;
        }
      }

      if (event.data?.type === 'BROKER_AUTH_FAILED') {
        const store = useBrokerAuthStore.getState();
        store.setAuthorizingBroker(null);
        store.setReauthPopupOpen(false);
        store.setAuthFailureReason('Authorization failed or was rejected. Please try again.');
        toast.error('Authorization failed or was rejected. Please try again.');
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, []);

  useEffect(() => {
    const handleSessionExpired = (event) => {
      const brokerName = event.detail?.brokerName;
      if (!brokerName) return;

      const { isReauthPopupOpen, brokerAuthStatus, setBrokerNeedsAuth } = useBrokerAuthStore.getState();

      if (!isReauthPopupOpen && brokerAuthStatus[brokerName] !== 'needsAuth') {
        toast.error(`Session expired for ${brokerName}. Please re-authorize.`);
        setBrokerNeedsAuth(brokerName);
        setExpiredBroker(brokerName);
        setShowBrokerModal(true);
      }
    };

    window.addEventListener('broker:session-expired', handleSessionExpired);
    return () => window.removeEventListener('broker:session-expired', handleSessionExpired);
  }, []);

  const handleLogout = async () => {
    await logout();
    navigate('/login');
  };

  const handleLogoutAll = async () => {
    await logoutAll();
    navigate('/login');
  };

  if (!user) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-gray-100">
        <div className="flex flex-col items-center">
          <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600 mb-4"></div>
          <p className="text-gray-500 text-lg font-medium">Loading user data…</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col items-center justify-center bg-gray-100">
      <h1 className="text-3xl font-bold mb-4">Welcome, {user.email}</h1>
      <p className="text-gray-600 mb-8">Your role: {user.role}</p>

      <button
        onClick={() => {
          setExpiredBroker(null);
          setShowBrokerModal(true);
        }}
        className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700 mb-4 transition-colors font-medium shadow-sm"
      >
        Connect Broker
      </button>

      <div className="flex gap-4">
        <button
          onClick={handleLogout}
          className="bg-red-500 text-white px-6 py-2 rounded hover:bg-red-600 transition-colors shadow-sm"
        >
          Logout
        </button>
        <button
          onClick={handleLogoutAll}
          className="bg-red-700 text-white px-6 py-2 rounded hover:bg-red-800 transition-colors shadow-sm"
        >
          Logout All Devices
        </button>
      </div>

      <BrokerConnectModal
        open={showBrokerModal}
        onClose={() => {
          setShowBrokerModal(false);
          setExpiredBroker(null);
        }}
        initialBroker={expiredBroker || ''}
        initialView={expiredBroker ? 'needsAuth' : 'select'}
      />
    </div>
  );
};

export default DashboardPage;