// quick lil note: route guard / navigation setup lives here so users land in the right place.
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function OperatorRoute({ children }) {
  const { sessionToken, userRole, isReady } = useAuth();

  // Wait until auth data is loaded from localStorage.
  if (!isReady) {
    return <div>Loading...</div>;
  }

  // If not logged in, go to operator login.
  if (!sessionToken) {
    return <Navigate to="/operator-login" replace />;
  }

  // If logged in but not an operator/admin, block access.
  if (userRole !== "operator") {
    return <Navigate to="/" replace />;
  }

  return children;
}

export default OperatorRoute;