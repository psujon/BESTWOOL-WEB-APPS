import React, { useState, useEffect, lazy, Suspense } from 'react';
import { Routes, Route, Navigate, useNavigate, useLocation } from 'react-router-dom';
import Login from './components/Login';
import DashboardLayout from './components/DashboardLayout';
import { UnitProvider } from './context/UnitContext';
import { Toaster } from 'react-hot-toast';
import { clearLookupCache } from './utils/lookupCache';


// Lazy-loaded dashboard subpages (route-level code splitting)
const Overview = lazy(() => import('./pages/Overview'));
const Buyer = lazy(() => import('./pages/OrderManagement/Buyer'));
const Style = lazy(() => import('./pages/OrderManagement/Style'));
const Process = lazy(() => import('./pages/OrderManagement/Process'));
const PieceRate = lazy(() => import('./pages/OrderManagement/PieceRate'));
const BuyerOrderInfo = lazy(() => import('./pages/OrderManagement/BuyerOrderInfo'));
const YarnChallan = lazy(() => import('./pages/OrderManagement/YarnChallan'));
const ProductionEntry = lazy(() => import('./pages/ProductionInfo/ProductionEntry'));
const ProductionShow = lazy(() => import('./pages/ProductionInfo/ProductionShow'));
const UserPage = lazy(() => import('./pages/Settings/User'));
const UserPermission = lazy(() => import('./pages/Settings/UserPermission'));
const ChangePassword = lazy(() => import('./pages/Settings/ChangePassword'));
const DatabaseBackup = lazy(() => import('./pages/DatabaseBackup'));
const Department = lazy(() => import('./pages/Settings/Department'));
const Section = lazy(() => import('./pages/Settings/Section'));
const Block = lazy(() => import('./pages/Settings/Block'));
const Unit = lazy(() => import('./pages/Settings/Unit'));
const Color = lazy(() => import('./pages/OrderManagement/Color'));
const CompanyProfile = lazy(() => import('./pages/Settings/CompanyProfile'));
const EmployeeInfo = lazy(() => import('./pages/OrderManagement/EmployeeInfo'));
const PendingBuyerOrder = lazy(() => import('./pages/PendingApproval/PendingBuyerOrder'));
const PendingRewinding = lazy(() => import('./pages/PendingApproval/PendingRewinding'));
const PendingProduction = lazy(() => import('./pages/PendingApproval/PendingProduction'));
const ReportPage = lazy(() => import('./pages/Reports/ReportPage'));
const SalaryProcess = lazy(() => import('./pages/Salary/SalaryProcess'));

function PageLoader() {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      minHeight: '320px',
      color: '#94a3b8',
      fontSize: '0.9rem',
      fontFamily: 'sans-serif'
    }}>
      পেজ লোড হচ্ছে...
    </div>
  );
}



export default function App() {
  const [token, setToken] = useState(localStorage.getItem('bw_token') || '');
  const [user, setUser] = useState(JSON.parse(localStorage.getItem('bw_user') || 'null'));
  const [permissions, setPermissions] = useState(JSON.parse(localStorage.getItem('bw_permissions') || 'null'));
  const [sidebarOpen, setSidebarOpen] = useState(true);
  const [authChecking, setAuthChecking] = useState(true);

  const navigate = useNavigate();
  const location = useLocation();

  // Validate session on app launch
  useEffect(() => {
    if (token) {
      fetch('/api/auth/me', {
        headers: { 'Authorization': `Bearer ${token}` }
      })
        .then(res => {
          if (!res.ok) throw new Error('Session expired');
          return res.json();
        })
        .then(data => {
          const loadedUser = { ...data.user, isMockMode: data.isMockMode };
          setUser(loadedUser);
          setPermissions(data.permissions);
          localStorage.setItem('bw_user', JSON.stringify(loadedUser));
          localStorage.setItem('bw_permissions', JSON.stringify(data.permissions));
          setAuthChecking(false);
        })
        .catch(err => {
          console.warn('Session verification failed, logging out...');
          handleLogout();
          setAuthChecking(false);
        });
    } else {
      setAuthChecking(false);
    }
  }, [token]);

  const handleLoginSuccess = (newToken, newUser, newPermissions) => {
    setToken(newToken);
    setUser(newUser);
    setPermissions(newPermissions);
    localStorage.setItem('bw_token', newToken);
    localStorage.setItem('bw_user', JSON.stringify(newUser));
    localStorage.setItem('bw_permissions', JSON.stringify(newPermissions));
    navigate('/dashboard');
  };

  const handleLogout = () => {
    clearLookupCache();
    setToken('');
    setUser(null);
    setPermissions(null);
    localStorage.removeItem('bw_token');
    localStorage.removeItem('bw_user');
    localStorage.removeItem('bw_permissions');
    navigate('/login');
  };

  if (authChecking) {
    return (
      <div style={{ 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center', 
        minHeight: '100vh',
        background: '#0b0f19',
        color: '#f8fafc',
        fontFamily: 'sans-serif'
      }}>
        লোড হচ্ছে...
      </div>
    );
  }

  return (
    <>
      <Toaster 
        position="top-right"
        toastOptions={{
          duration: 4000,
          style: {
            background: '#131b2e',
            color: '#f8fafc',
            border: '1px solid rgba(255, 255, 255, 0.1)',
            boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.5)',
            fontSize: '0.875rem',
            borderRadius: '0.75rem',
            padding: '12px 16px'
          },
          success: {
            iconTheme: {
              primary: '#10b981',
              secondary: '#131b2e'
            }
          },
          error: {
            iconTheme: {
              primary: '#ef4444',
              secondary: '#131b2e'
            }
          }
        }} 
      />
      <Suspense fallback={<PageLoader />}>
      <Routes>

      {/* Root Route Redirect */}
      <Route 
        path="/" 
        element={<Navigate to={token ? "/dashboard" : "/login"} replace />} 
      />

      {/* Login Screen Route */}
      <Route 
        path="/login" 
        element={!token ? <Login onLoginSuccess={handleLoginSuccess} /> : <Navigate to="/dashboard" replace />} 
      />

      {/* Dashboard Routes Wrap */}
      <Route 
        path="/dashboard" 
        element={
          token ? (
            <UnitProvider token={token} user={user}>
              <DashboardLayout 
                permissions={permissions} 
                user={user} 
                onLogout={handleLogout} 
                sidebarOpen={sidebarOpen} 
                setSidebarOpen={setSidebarOpen} 
              />
            </UnitProvider>
          ) : (
            <Navigate to="/login" replace />
          )
        }
      >
        {/* Child nested views of Dashboard */}
        <Route index element={<Overview token={token} />} />
        <Route path="buyer" element={<Buyer token={token} />} />
        <Route path="style" element={<Style token={token} />} />
        <Route path="process" element={<Process token={token} />} />
        <Route path="color" element={<Color token={token} />} />
        <Route path="piece-rate" element={<PieceRate token={token} />} />
        <Route path="buyer-order-info" element={<BuyerOrderInfo token={token} />} />
        <Route path="yarn-challan" element={<YarnChallan token={token} />} />
        <Route path="employee-info" element={<EmployeeInfo token={token} user={user} />} />
        <Route path="pending-buyer-order" element={<PendingBuyerOrder token={token} />} />
        <Route path="pending-rewinding" element={<PendingRewinding token={token} />} />
        <Route path="pending-production" element={<PendingProduction token={token} />} />
        <Route path="salary" element={<SalaryProcess token={token} />} />
        <Route path="reports" element={<ReportPage token={token} />} />
        <Route path="production-entry" element={<ProductionEntry token={token} />} />
        <Route path="production-show" element={<ProductionShow token={token} />} />
        <Route path="user" element={<UserPage token={token} />} />
        <Route path="user-permission" element={<UserPermission token={token} />} />
        <Route path="change-password" element={<ChangePassword token={token} user={user} />} />
        <Route path="department" element={<Department token={token} />} />
        <Route path="section" element={<Section token={token} />} />
        <Route path="block" element={<Block token={token} />} />
        <Route path="unit" element={<Unit token={token} />} />
        <Route path="company-profile" element={<CompanyProfile token={token} />} />
        <Route path="database-backup" element={<DatabaseBackup token={token} />} />
      </Route>

      {/* Catch-all route to redirect back to home */}
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
    </>
  );
}
