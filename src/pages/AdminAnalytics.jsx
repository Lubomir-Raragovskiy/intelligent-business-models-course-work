import { Navigate } from 'react-router-dom';

/** Редірект зі старого маршруту на хаб аналітики замовлень */
const AdminAnalytics = () => <Navigate to="/admin/cluster-analysis" replace />;

export default AdminAnalytics;
