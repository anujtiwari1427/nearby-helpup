import React, { useRef } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { Sidebar } from './components/layout/Sidebar';
import { Navbar } from './components/layout/Navbar';
import { FloatingActionButton } from './components/layout/FloatingActionButton';
import { AIChatbot } from './components/common/AIChatbot';

// Pages
import { Landing } from './pages/Landing';
import { Login } from './pages/Login';
import { Home } from './pages/Home';
import { Emergency } from './pages/Emergency';
import { Chat } from './pages/Chat';
import { Profile } from './pages/Profile';
import { ListingDetails } from './pages/ListingDetails';
import { CreateListing } from './pages/CreateListing';
import { AdminDashboard } from './pages/AdminDashboard';
import { Communities } from './pages/Communities';
import { CommunityDetail } from './pages/CommunityDetail';
import { Events } from './pages/Events';

// Route Lock helper
const ProtectedRoute: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-slate-50 dark:bg-slate-950">
        <div className="h-10 w-10 border-4 border-indigo-600 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  return <>{children}</>;
};

// Layout Wrapper
const LayoutWrapper: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { user } = useAuth();
  const location = useLocation();
  const menu = useRef<HTMLDialogElement>(null);
  React.useEffect(() => { menu.current?.close(); }, [location.pathname]);

  // Landing & Login pages do not display default dashboard frame
  const isPlainPage = location.pathname === '/' || location.pathname === '/login';

  if (isPlainPage || !user) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-800 dark:text-slate-100 transition-colors duration-300">
      {/* Desktop Sidebar */}
      <Sidebar />

      <dialog ref={menu} aria-label="Main menu" className="m-0 max-h-none h-dvh w-72 max-w-[92vw] bg-white dark:bg-slate-950 text-inherit backdrop:bg-slate-950/50"
        onClick={event => {
          if (event.target === event.currentTarget || (event.target as Element).closest('a')) menu.current?.close();
        }}>
        <button aria-label="Close menu" className="absolute top-5 right-2 size-11 text-2xl" onClick={() => menu.current?.close()}>×</button>
        <Sidebar mobile />
      </dialog>

      {/* Main content body frame */}
      <div className="flex-1 flex flex-col md:pl-64 min-w-0">
        <Navbar onMobileMenuToggle={() => menu.current?.showModal()} />
        <main className="flex-1 flex flex-col overflow-y-auto">
          {children}
        </main>
      </div>

      <FloatingActionButton />
      <AIChatbot />
    </div>
  );
};

export const AppContent: React.FC = () => {
  return (
    <BrowserRouter>
      <LayoutWrapper>
        <Routes>
          <Route path="/" element={<Landing />} />
          <Route path="/login" element={<Login />} />
          
          <Route path="/home" element={
            <ProtectedRoute>
              <Home />
            </ProtectedRoute>
          } />
          
          <Route path="/communities" element={
            <ProtectedRoute>
              <Communities />
            </ProtectedRoute>
          } />

          <Route path="/communities/:id" element={
            <ProtectedRoute>
              <CommunityDetail />
            </ProtectedRoute>
          } />

          <Route path="/events" element={
            <ProtectedRoute>
              <Events />
            </ProtectedRoute>
          } />
          
          <Route path="/emergency" element={
            <ProtectedRoute>
              <Emergency />
            </ProtectedRoute>
          } />

          <Route path="/chat" element={
            <ProtectedRoute>
              <Chat />
            </ProtectedRoute>
          } />

          <Route path="/profile/:user_id" element={
            <ProtectedRoute>
              <Profile />
            </ProtectedRoute>
          } />

          <Route path="/listing/:id" element={
            <ProtectedRoute>
              <ListingDetails />
            </ProtectedRoute>
          } />

          <Route path="/create-listing" element={
            <ProtectedRoute>
              <CreateListing />
            </ProtectedRoute>
          } />

          <Route path="/admin" element={
            <ProtectedRoute>
              <AdminDashboard />
            </ProtectedRoute>
          } />

          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </LayoutWrapper>
    </BrowserRouter>
  );
};

export default function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <AppContent />
      </AuthProvider>
    </ThemeProvider>
  );
}
