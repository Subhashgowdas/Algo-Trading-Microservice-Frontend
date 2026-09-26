import { useEffect, useState, useRef, useCallback } from 'react';
import toast from 'react-hot-toast';
import { getBrokerCredentials, saveBrokerCredentials, getBrokerRedirectUrl } from '../api/brokerApi';
import { AiOutlineEye, AiOutlineEyeInvisible, AiOutlineCopy } from 'react-icons/ai';
import useBrokerAuthStore from '../store/brokerAuthStore';

const SUPPORTED_BROKERS = ['ZERODHA', 'ANGELONE', 'UPSTOX', 'FYERS'];

const BrokerConnectModal = ({ open, onClose, initialBroker = '', initialView = 'select' }) => {
  const [selectedBroker, setSelectedBroker] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [modalView, setModalView] = useState('select'); 
  const [authorizationUrl, setAuthorizationUrl] = useState('');
  const [serverRedirectUrl, setServerRedirectUrl] = useState('');

  const [apiKey, setApiKey] = useState('');
  const [apiSecret, setApiSecret] = useState('');
  const [showSecret, setShowSecret] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState('');

  const { 
    setReauthPopupOpen, 
    setAuthorizingBroker, 
    authFailureReason, 
    clearAuthFailureReason 
  } = useBrokerAuthStore();

  const popupRef = useRef(null);
  const pollIntervalRef = useRef(null);

  useEffect(() => {
    if (authFailureReason) {
      setModalView('needsAuth');
      setError(authFailureReason);
      clearAuthFailureReason();
      
      if (pollIntervalRef.current) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;
      }
    }
  }, [authFailureReason, clearAuthFailureReason]);

  const handleReset = useCallback(() => {
    setSelectedBroker('');
    setError('');
    setFormError('');
    setApiKey('');
    setApiSecret('');
    setAuthorizationUrl('');
    setServerRedirectUrl('');
    setModalView('select');
    
    setLoading(false);
    setSaving(false);
    
    setReauthPopupOpen(false);
    setAuthorizingBroker(null);
    clearAuthFailureReason();

    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
  }, [setReauthPopupOpen, setAuthorizingBroker, clearAuthFailureReason]);

  const handleClose = useCallback(() => {
    handleReset();
    onClose();
  }, [handleReset, onClose]);

  const executeCheckConnection = useCallback(async (brokerNameToCheck) => {
    if (!brokerNameToCheck) return;

    setLoading(true);
    setError('');

    try {
      const response = await getBrokerCredentials(brokerNameToCheck);

      if (response.status === 200) {
        if (response.data.hasAccessToken) {
          toast.success(`${brokerNameToCheck} is already connected!`);
          handleClose();
        } else if(!response.data.authorizationUrl) {
          setModalView('unsupported');
        } else {
          setAuthorizationUrl(response.data.authorizationUrl);
          
          try {
            const configRes = await getBrokerRedirectUrl(brokerNameToCheck);
            setServerRedirectUrl(configRes.data.redirectUrl);
          } catch (e) {
            console.error("Failed to fetch broker config:", e);
            setServerRedirectUrl('');
          }
          
          setModalView('needsAuth');
        }
      }
    } catch (err) {
      if (err.response?.status === 404) {
        setModalView('notFound');
      } else {
        setError(err.response?.data?.message || err.message || 'Failed to check credentials.');
      }
    } finally {
      setLoading(false);
    }
  }, [handleClose]);

  useEffect(() => {
    return () => {
      if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);
      if (popupRef.current && !popupRef.current.closed) {
        popupRef.current.close();
      }
      const store = useBrokerAuthStore.getState();
      store.setReauthPopupOpen(false);
      store.setAuthorizingBroker(null);
    };
  }, []);

  useEffect(() => {
    if (open) {
      if (initialBroker) {
        const brokerUpper = initialBroker.toUpperCase();
        setSelectedBroker(brokerUpper);
        setModalView(initialView);
        if (initialView === 'needsAuth') {
          executeCheckConnection(brokerUpper);
        }
      } else {
        setModalView('select');
      }
    } else {
      handleReset();
    }
  }, [open, initialBroker, initialView, executeCheckConnection, handleReset]);

  const handleOpenForm = async () => {
    setModalView('form');
    setFormError('');
    setServerRedirectUrl('Fetching URL from server...'); 
    
    try {
      const configRes = await getBrokerRedirectUrl(selectedBroker);
      setServerRedirectUrl(configRes.data.redirectUrl);
    } catch (err) {
      setServerRedirectUrl('');
      if (err.response?.status === 404) {
        setFormError(`Server error: Redirect URL generation is not configured for ${selectedBroker}.`);
      } else {
        setFormError(err.response?.data?.message || 'Failed to fetch the required Redirect URL from the server. Please try again.');
      }
    }
  };

  const handleAuthorizeBroker = () => {
    if (!authorizationUrl) {
      setError('Authorization URL is not available for this broker.');
      return;
    }

    const brokerUpper = selectedBroker.toUpperCase();
    setAuthorizingBroker(brokerUpper);
    setReauthPopupOpen(true);

    const width = 500;
    const height = 700;
    const left = window.innerWidth / 2 - width / 2;
    const top = window.innerHeight / 2 - height / 2;

    popupRef.current = window.open(
      authorizationUrl,
      'brokerAuth',
      `width=${width},height=${height},left=${left},top=${top}`
    );

    if (!popupRef.current || popupRef.current.closed || typeof popupRef.current.closed === 'undefined') {
      setReauthPopupOpen(false);
      setAuthorizingBroker(null);
      setError('Popup was blocked by your browser. Please allow popups for this site and try again.');
      return;
    }

    setModalView('authorizing');
    setError('');

    if (pollIntervalRef.current) clearInterval(pollIntervalRef.current);

    pollIntervalRef.current = setInterval(() => {
      if (popupRef.current && popupRef.current.closed) {
        clearInterval(pollIntervalRef.current);
        pollIntervalRef.current = null;

        const { authorizingBroker, brokerAuthStatus } = useBrokerAuthStore.getState();
        const isConnected = brokerAuthStatus[brokerUpper] === 'connected';

        if (authorizingBroker === brokerUpper && !isConnected) {
          setReauthPopupOpen(false);
          setAuthorizingBroker(null);
          setModalView('needsAuth');
          setError('Authorization window was closed manually before completion.');
        }
      }
    }, 500);
  };

  const handleCancelAuthorization = () => {
    if (popupRef.current && !popupRef.current.closed) {
      popupRef.current.close();
    }
    if (pollIntervalRef.current) {
      clearInterval(pollIntervalRef.current);
      pollIntervalRef.current = null;
    }
    setReauthPopupOpen(false);
    setAuthorizingBroker(null);
    setModalView('needsAuth');
    setError('');
  };

  const handleSaveCredentials = async (e) => {
    e.preventDefault();
    setFormError('');

    if (!apiKey.trim() || !apiSecret.trim()) {
      setFormError('API Key and API Secret are required.');
      return;
    }

    const brokerUpper = selectedBroker.toUpperCase();
    setSaving(true);
    
    try {
      await saveBrokerCredentials({
        brokerName: brokerUpper,
        apiKey: apiKey.trim(),
        apiSecret: apiSecret.trim(),
      });

      toast.success('Credentials saved! Checking connection...');
      await executeCheckConnection(brokerUpper);
    } catch (err) {
      setFormError(err.response?.data?.message || err.message || 'Failed to save credentials.');
    } finally {
      setSaving(false);
    }
  };

  const copyToClipboard = (text) => {
    if (!navigator.clipboard) {
      toast.error('Clipboard access not supported by browser');
      return;
    }
    navigator.clipboard.writeText(text).then(
      () => toast.success('Redirect URL copied!'),
      () => toast.error('Failed to copy to clipboard')
    );
  };

  const handleBackToSelect = () => {
    setModalView('select');
    setError('');
    setFormError('');
    setAuthorizationUrl('');
    setServerRedirectUrl(''); 
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-xl p-6 w-[440px] max-h-[90vh] overflow-y-auto">
        
        {modalView === 'select' && (
          <>
            <h2 className="text-xl font-bold text-gray-800 mb-4">Connect Broker</h2>
            {error && <div className="mb-4 p-2 bg-red-50 text-red-700 border border-red-200 rounded text-sm">{error}</div>}
            
            <select
              className="w-full p-2 border rounded mb-5 text-gray-700 bg-white"
              value={selectedBroker}
              onChange={(e) => {
                setSelectedBroker(e.target.value);
                setError('');
              }}
              disabled={loading}
            >
              <option value="">-- Select Broker --</option>
              {SUPPORTED_BROKERS.map((broker) => (
                <option key={broker} value={broker}>{broker}</option>
              ))}
            </select>

            <div className="flex justify-end gap-2">
              <button 
                onClick={handleClose} 
                disabled={loading}
                className="px-4 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                onClick={() => executeCheckConnection(selectedBroker)}
                disabled={loading || !selectedBroker}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:opacity-50 transition-colors"
              >
                {loading ? 'Checking…' : 'Check Connection'}
              </button>
            </div>
          </>
        )}

        {modalView === 'notFound' && (
          <>
            <h2 className="text-xl font-bold text-gray-800 mb-2">Broker Not Configured</h2>
            <p className="text-gray-600 mb-6 text-sm">No credentials found for <b>{selectedBroker}</b>. Would you like to add them now?</p>
            <div className="flex justify-end gap-2">
              <button onClick={handleBackToSelect} className="px-4 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300">
                Back
              </button>
              <button
                onClick={handleOpenForm}
                className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                Add Credentials
              </button>
            </div>
          </>
        )}

        {/* ───────────── 3. Unsupported Broker / Coming Soon View ───────────── */}

        {modalView === 'unsupported' && (
          <div className="text-center py-2">
            <h2 className="text-xl font-bold text-gray-800 mb-4">Integration Pending</h2>
            
            <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-lg text-amber-900 text-sm text-left shadow-sm">
              <p className="font-semibold mb-2 flex items-center gap-2">
                <span className="text-green-600">✔</span> Credentials saved securely.
              </p>
              <p className="text-gray-700 leading-relaxed">
                The trading adapter for <b>{selectedBroker}</b> is currently under development by our engineering team. 
                Your API keys are stored safely, and you will be able to authorize the connection as soon as the integration is released.
              </p>
            </div>
            
            <button
              onClick={handleBackToSelect}
              className="px-6 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300 transition-colors font-medium shadow-sm w-full"
            >
              Back to Broker Selection
            </button>
          </div>
        )}

        {modalView === 'needsAuth' && (
          <>
            <h2 className="text-xl font-bold text-gray-800 mb-2">Authorize {selectedBroker}</h2>
            <p className="text-gray-600 mb-4 text-sm">
              Credentials exist, but an active access token is required for trading.
            </p>

            {serverRedirectUrl && (
              <div className="mb-4 p-3 bg-blue-50 rounded border border-blue-200">
                <p className="text-xs font-semibold text-blue-900 mb-1">Registered Redirect URL</p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={serverRedirectUrl}
                    className="flex-1 p-1.5 border rounded bg-white text-xs font-mono text-gray-700 outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => copyToClipboard(serverRedirectUrl)}
                    className="p-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
                    title="Copy to clipboard"
                  >
                    <AiOutlineCopy size={16} />
                  </button>
                </div>
              </div>
            )}

            {error && <div className="mb-4 p-2 bg-red-50 text-red-700 border border-red-200 rounded text-sm">{error}</div>}

            <div className="flex justify-end gap-2">
              <button onClick={handleBackToSelect} className="px-4 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300">
                Back
              </button>
              <button onClick={handleAuthorizeBroker} className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 font-medium">
                Authorize with {selectedBroker}
              </button>
            </div>
          </>
        )}

        {modalView === 'authorizing' && (
          <div className="text-center py-4">
            <h2 className="text-xl font-bold text-gray-800 mb-2">Authorizing {selectedBroker}</h2>
            <p className="text-gray-600 mb-6 text-sm">Please complete login in the opened window...</p>
            <div className="flex justify-center mb-6">
              <div className="animate-spin rounded-full h-10 w-10 border-b-2 border-blue-600"></div>
            </div>
            <button
              onClick={handleCancelAuthorization}
              className="px-4 py-1.5 bg-gray-200 text-gray-700 text-sm rounded hover:bg-gray-300 transition-colors"
            >
              Cancel Authorization
            </button>
          </div>
        )}

        {modalView === 'form' && (
          <>
            <h2 className="text-xl font-bold text-gray-800 mb-4">Add Credentials: {selectedBroker}</h2>
            {formError && <div className="mb-4 p-2 bg-red-50 text-red-700 border border-red-200 rounded text-sm">{formError}</div>}

            <form onSubmit={handleSaveCredentials}>
              <div className="mb-3">
                <label className="block text-xs font-medium text-gray-700 mb-1">API Key</label>
                <input
                  type="text"
                  placeholder="Enter API Key"
                  value={apiKey}
                  onChange={(e) => setApiKey(e.target.value)}
                  required
                  className="w-full p-2 border rounded text-sm outline-none focus:ring-1 focus:ring-blue-500"
                />
              </div>

              <div className="mb-4">
                <label className="block text-xs font-medium text-gray-700 mb-1">API Secret</label>
                <div className="relative">
                  <input
                    type={showSecret ? 'text' : 'password'}
                    placeholder="Enter API Secret"
                    value={apiSecret}
                    onChange={(e) => setApiSecret(e.target.value)}
                    required
                    className="w-full p-2 border rounded pr-10 text-sm outline-none focus:ring-1 focus:ring-blue-500"
                  />
                  <button
                    type="button"
                    onClick={() => setShowSecret(!showSecret)}
                    className="absolute right-2.5 top-2.5 text-gray-500 hover:text-gray-700"
                    tabIndex={-1}
                  >
                    {showSecret ? <AiOutlineEyeInvisible size={18} /> : <AiOutlineEye size={18} />}
                  </button>
                </div>
              </div>

              <div className="mb-5 p-3 bg-blue-50 rounded border border-blue-200">
                <p className="text-xs font-semibold text-blue-900 mb-1">⚠️ Action Required in Broker Dashboard</p>
                <p className="text-xs text-blue-700 mb-2">
                  Paste this URL as the <b>Redirect / Callback URL</b> in your {selectedBroker} developer portal:
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={serverRedirectUrl}
                    className="flex-1 p-1.5 border rounded bg-white text-xs font-mono text-gray-700 outline-none"
                  />
                  <button
                    type="button"
                    disabled={!serverRedirectUrl || serverRedirectUrl.includes('Fetching')}
                    onClick={() => copyToClipboard(serverRedirectUrl)}
                    className="p-1.5 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors disabled:opacity-50"
                    title="Copy to clipboard"
                  >
                    <AiOutlineCopy size={16} />
                  </button>
                </div>
              </div>

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={handleBackToSelect}
                  className="px-4 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving || !serverRedirectUrl || serverRedirectUrl.includes('Fetching')}
                  className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:opacity-50 font-medium transition-colors"
                >
                  {saving ? 'Saving…' : 'Save & Continue'}
                </button>
              </div>
            </form>
          </>
        )}
      </div>
    </div>
  );
};

export default BrokerConnectModal;