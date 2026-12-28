import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App.jsx'
import './index.css'
import { createCachedFetch } from './utils/lookupCache'

// Global fetch interceptor: attach active Unit ID + shared TTL lookup cache
const originalFetch = window.fetch.bind(window);
const cachedFetch = createCachedFetch(originalFetch);

window.fetch = function (input, init = {}) {
  const currentUnit = localStorage.getItem('bw_selected_unit');
  if (currentUnit) {
    init = { ...(init || {}) };
    if (init.headers instanceof Headers) {
      const nextHeaders = new Headers(init.headers);
      if (!nextHeaders.has('x-unit-id')) {
        nextHeaders.set('x-unit-id', currentUnit);
      }
      init.headers = nextHeaders;
    } else if (Array.isArray(init.headers)) {
      const hasUnit = init.headers.some(([k]) => String(k).toLowerCase() === 'x-unit-id');
      init.headers = hasUnit ? init.headers : [...init.headers, ['x-unit-id', currentUnit]];
    } else {
      init.headers = { ...(init.headers || {}) };
      if (!init.headers['x-unit-id'] && !init.headers['X-Unit-Id']) {
        init.headers['x-unit-id'] = currentUnit;
      }
    }
  }
  return cachedFetch(input, init);
};

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <App />
    </BrowserRouter>
  </React.StrictMode>,
)
