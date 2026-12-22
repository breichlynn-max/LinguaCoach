// quick lil note: route guard / navigation setup lives here so users land in the right place.
import { Navigate } from "react-router-dom";
import { useAuth } from "../context/AuthContext";

function LearnerRoute({ children }) {
  const { sessionToken, userRole, isReady } = useAuth();

  // Wait until auth data is loaded from localStorage.
  if (!isReady) {
    return <div>Loading...</div>;
  }

  // If not logged in, go back to learner login.
  if (!sessionToken) {
    return <Navigate to="/" replace />;
  }

  // If logged in but not a learner, block access.
  if (userRole !== "learner") {
    return <Navigate to="/operator-login" replace />;
  }

  return children;
}

export default LearnerRoute;