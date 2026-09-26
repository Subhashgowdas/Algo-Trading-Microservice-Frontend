import { useEffect, useState, useRef } from 'react';
import { useParams } from 'react-router-dom';
import { AiOutlineCloseCircle, AiOutlineLoading3Quarters } from 'react-icons/ai';

const OAuthCallbackPage = () => {
  const { brokerName } = useParams();
  const [error, setError] = useState('');
  const hasProcessed = useRef(false);

  useEffect(() => {
    if (hasProcessed.current) return;
    hasProcessed.current = true;

    // 1. Extract request token robustly
    let requestToken = null;
    try {
      const url = new URL(window.location.href);
      requestToken = url.searchParams.get('request_token') || url.searchParams.get('code');

      if (!requestToken && url.hash.includes('?')) {
        const hashParams = new URLSearchParams(url.hash.substring(url.hash.indexOf('?')));
        requestToken = hashParams.get('request_token') || hashParams.get('code');
      }
    } catch (e) {
      console.error('URL parsing error:', e);
    }

    // 2. Validate broker name
    if (!brokerName) {
      setError('Broker name missing from URL. Invalid callback configuration.');
      notifyParent('BROKER_AUTH_FAILED', null);
      return;
    }

    // 3. Validate token
    if (!requestToken) {
      setError(`Missing request token from ${brokerName}. Please check your redirect URL configuration.`);
      notifyParent('BROKER_AUTH_FAILED', brokerName.toUpperCase());
      return;
    }

    // 4. Pass token securely to the opener (Dashboard)
    if (window.opener && !window.opener.closed) {
      window.opener.postMessage(
        {
          type: 'OAUTH_TOKEN_RECEIVED',
          token: requestToken,
          broker: brokerName.toUpperCase(),
        },
        window.location.origin
      );

      // PRODUCTION FIX: 300ms delay ensures the postMessage fires before browser kills the window process
      setTimeout(() => window.close(), 300);
    } else {
      setError('Parent window lost. Please close this tab and restart the connection from your dashboard.');
    }
  }, [brokerName]);

  const notifyParent = (type, broker) => {
    if (window.opener && !window.opener.closed) {
      window.opener.postMessage(
        { type, broker },
        window.location.origin
      );
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6 font-sans">
      <div className="bg-white p-8 rounded-lg shadow-md max-w-sm w-full text-center">
        {!error ? (
          <div className="flex flex-col items-center text-blue-600">
            <AiOutlineLoading3Quarters className="animate-spin text-4xl mb-4" />
            <h2 className="text-lg font-bold text-gray-800 mb-2">Verifying {brokerName}...</h2>
            <p className="text-sm text-gray-600">Capturing authorization token. Do not close this window.</p>
          </div>
        ) : (
          <div className="flex flex-col items-center text-red-600">
            <AiOutlineCloseCircle className="text-5xl mb-4" />
            <h2 className="text-lg font-bold text-gray-800 mb-2">Error</h2>
            <p className="text-sm text-gray-600 mb-6">{error}</p>
            <button
              onClick={() => window.close()}
              className="px-6 py-2 bg-gray-200 text-gray-800 rounded hover:bg-gray-300 font-medium transition-colors"
            >
              Close Window
            </button>
          </div>
        )}
      </div>
    </div>
  );
};

export default OAuthCallbackPage;