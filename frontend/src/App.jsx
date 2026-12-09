import { Navigate, Outlet, RouterProvider, ScrollRestoration, createBrowserRouter, useParams, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { MetaProvider } from './context/MetaContext';
import { Header, Footer, RequireAuth } from './components/Layout';
import { EmptyState } from './components/ui';
import Home from './pages/Home';
import Results from './pages/Results';
import VehicleDetails from './pages/VehicleDetails';
import Checkout from './pages/Checkout';
import BookingDetail from './pages/BookingDetail';
import MyBookings from './pages/MyBookings';
import SignIn from './pages/SignIn';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import Admin from './pages/Admin';
import { Link } from 'react-router-dom';

function Shell() {
  return (
    <>
      <a href="#main" className="skip-link">
        Skip to content
      </a>
      <Header />
      <main id="main" className="main">
        <Outlet />
      </main>
      <Footer />
      <ScrollRestoration />
    </>
  );
}

// Old URLs keep working.
function Redirect({ to }) {
  const params = useParams();
  const { search } = useLocation();
  const path = to.replace(/:(\w+)/g, (_, k) => params[k]);
  return <Navigate to={path + search} replace />;
}

function NotFound() {
  return (
    <div className="wrap page-pad">
      <EmptyState icon="pin" title="Wrong turn" actions={<Link className="btn" to="/">Back to home</Link>}>
        That page doesn’t exist.
      </EmptyState>
    </div>
  );
}

const router = createBrowserRouter([
  {
    element: <Shell />,
    children: [
      { path: '/', element: <Home /> },
      { path: '/search', element: <Results /> },
      { path: '/vehicles/:id', element: <VehicleDetails /> },
      { path: '/checkout/:id', element: <RequireAuth><Checkout /></RequireAuth> },
      { path: '/bookings', element: <RequireAuth><MyBookings /></RequireAuth> },
      { path: '/bookings/:id', element: <RequireAuth><BookingDetail /></RequireAuth> },
      { path: '/signin', element: <SignIn /> },
      { path: '/forgot-password', element: <ForgotPassword /> },
      { path: '/reset-password', element: <ResetPassword /> },
      { path: '/admin', element: <RequireAuth admin><Admin /></RequireAuth> },
      // Legacy routes
      { path: '/browse', element: <Redirect to="/search" /> },
      { path: '/vehicle/:id', element: <Redirect to="/vehicles/:id" /> },
      { path: '/book/:id', element: <Redirect to="/vehicles/:id" /> },
      { path: '/my-bookings', element: <Redirect to="/bookings" /> },
      { path: '/login', element: <Redirect to="/signin" /> },
      { path: '/register', element: <Navigate to="/signin?mode=register" replace /> },
      { path: '/admin/*', element: <Redirect to="/admin" /> },
      { path: '*', element: <NotFound /> },
    ],
  },
]);

export default function App() {
  return (
    <AuthProvider>
      <MetaProvider>
        <RouterProvider router={router} />
      </MetaProvider>
    </AuthProvider>
  );
}
