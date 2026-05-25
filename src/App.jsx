import React from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { BookProvider } from './context/BookContext';
import { CartProvider } from './context/CartContext';

import Header from './components/Header';
import Footer from './components/Footer';
import ProtectedRoute from './components/ProtectedRoute';

import Catalog from './pages/Catalog';
import BookDetails from './pages/BookDetails';
import Cart from './pages/Cart';
import Checkout from './pages/Checkout';
import Login from './pages/Login';
import Register from './pages/Register';
import UploadBook from './pages/UploadBook';
import Updates from './pages/Updates';
import User from './pages/User';
import OrderHistory from './pages/OrderHistory';
import AdminDashboard from './pages/AdminDashboard';
import AdminBooks from './pages/AdminBooks';
import EditBook from './pages/EditBook';
import AdminUsers from './pages/AdminUsers';
import AdminUserCreate from './pages/AdminUserCreate';
import AdminUserEdit from './pages/AdminUserEdit';
import AdminAnalytics from './pages/AdminAnalytics';
import AdminClusterAnalysis from './pages/AdminClusterAnalysis';
import AdminApriori from './pages/AdminApriori';
import AdminPurchaseFunnel from './pages/AdminPurchaseFunnel';
import AdminGoogleAnalytics from './pages/AdminGoogleAnalytics';
import AdminGoogleTrends from './pages/AdminGoogleTrends';
import AnalyticsRouteTracker from './components/AnalyticsRouteTracker';

function App() {
  return (
    <AuthProvider>
      <BookProvider>
        <CartProvider>
          <Router>
            <AnalyticsRouteTracker />
            <div className="d-flex flex-column min-vh-100">
              <Header />
              <main className="flex-grow-1">
                <Routes>
                  <Route path="/" element={<Catalog />} />
                  <Route path="/book/:id" element={<BookDetails />} />
                  <Route path="/cart" element={<Cart />} />
                  <Route
                    path="/checkout"
                    element={
                      <ProtectedRoute>
                        <Checkout />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/login" element={<Login />} />
                  <Route path="/register" element={<Register />} />
                  <Route
                    path="/user"
                    element={
                      <ProtectedRoute>
                        <User />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/orders"
                    element={
                      <ProtectedRoute>
                        <OrderHistory />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin"
                    element={
                      <ProtectedRoute adminOnly>
                        <AdminDashboard />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/books"
                    element={
                      <ProtectedRoute adminOnly>
                        <AdminBooks />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/books/:id/edit"
                    element={
                      <ProtectedRoute adminOnly>
                        <EditBook />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/users"
                    element={
                      <ProtectedRoute adminOnly>
                        <AdminUsers />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/users/new"
                    element={
                      <ProtectedRoute adminOnly>
                        <AdminUserCreate />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/users/:uid/edit"
                    element={
                      <ProtectedRoute adminOnly>
                        <AdminUserEdit />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/analytics"
                    element={
                      <ProtectedRoute adminOnly>
                        <AdminAnalytics />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/order-analytics"
                    element={<Navigate to="/admin/cluster-analysis" replace />}
                  />
                  <Route
                    path="/admin/cluster-analysis"
                    element={
                      <ProtectedRoute adminOnly>
                        <AdminClusterAnalysis />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/apriori"
                    element={
                      <ProtectedRoute adminOnly>
                        <AdminApriori />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/google-analytics"
                    element={
                      <ProtectedRoute adminOnly>
                        <AdminGoogleAnalytics />
                      </ProtectedRoute>
                    }
                  />
                  <Route path="/admin/ga-data" element={<Navigate to="/admin/google-analytics" replace />} />
                  <Route
                    path="/admin/google-trends"
                    element={
                      <ProtectedRoute adminOnly>
                        <AdminGoogleTrends />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/admin/purchase-funnel"
                    element={
                      <ProtectedRoute adminOnly>
                        <AdminPurchaseFunnel />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/upload"
                    element={
                      <ProtectedRoute adminOnly>
                        <UploadBook />
                      </ProtectedRoute>
                    }
                  />
                  <Route
                    path="/updates"
                    element={
                      <ProtectedRoute adminOnly>
                        <Updates />
                      </ProtectedRoute>
                    }
                  />
                </Routes>
              </main>
              <Footer />
            </div>
          </Router>
        </CartProvider>
      </BookProvider>
    </AuthProvider>
  );
}

export default App;
