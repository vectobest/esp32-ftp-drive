import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DeviceProvider } from './context/DeviceContext';
import { FileProvider } from './context/FileContext';
import { FileActionsProvider } from './context/FileActionsContext';
import { UploadProvider } from './hooks/useUpload';
import { ToastProvider } from './components/common/Toast';
import AppLayout from './components/layout/AppLayout';
import UploadProgress from './components/files/UploadProgress';
import Loader from './components/common/Loader';
import Login from './pages/Login';
import Landing from './pages/Landing';
import MyDrive from './pages/MyDrive';
import Recent from './pages/Recent';
import Uploads from './pages/Uploads';
import Starred from './pages/Starred';
import Trash from './pages/Trash';
import Search from './pages/Search';
import Settings from './pages/Settings';
import Dashboard from './pages/Dashboard';

function Protected() {
  const { user, loading } = useAuth();
  if (loading) return <Loader label="Signing in…" className="h-full" />;
  if (!user) return <Navigate to="/login" replace />;
  return (
    <FileActionsProvider>
      <AppLayout />
      <UploadProgress />
    </FileActionsProvider>
  );
}

/*
  Provider order: Auth -> Device (needs user to poll) -> File (needs device to refresh
  storage) -> Upload (needs file listing). BrowserRouter wraps them so providers can use
  router hooks.
*/
export default function App() {
  return (
    <BrowserRouter>
      <ToastProvider>
        <AuthProvider>
          <DeviceProvider>
            <FileProvider>
              <UploadProvider>
                <Routes>
                  <Route path="/" element={<Landing />} />
                  <Route path="/login" element={<Login />} />
                  <Route element={<Protected />}>
                    <Route path="/drive" element={<MyDrive />} />
                    <Route path="/recent" element={<Recent />} />
                    <Route path="/uploads" element={<Uploads />} />
                    <Route path="/starred" element={<Starred />} />
                    <Route path="/trash" element={<Trash />} />
                    <Route path="/search" element={<Search />} />
                    <Route path="/device" element={<Dashboard />} />
                    <Route path="/settings" element={<Settings />} />
                  </Route>
                  <Route path="*" element={<Navigate to="/drive" replace />} />
                </Routes>
              </UploadProvider>
            </FileProvider>
          </DeviceProvider>
        </AuthProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
