// quick lil note: shared web auth state lives here so pages know who is logged in.
import { createContext, useCallback, useContext, useEffect, useState } from "react";

// This creates the authentication context.
const AuthContext = createContext();

// This custom hook makes it easier to use the auth context.
export function useAuth() {
  return useContext(AuthContext);
}

// This provider wraps the app and stores auth state globally.
export function AuthProvider({ children }) {
  // This stores the current session token.
  const [sessionToken, setSessionToken] = useState("");

  // This stores the current user role.
  const [userRole, setUserRole] = useState("");

  // This stores the current user id.
  const [userId, setUserId] = useState("");

  // This stores profile fields that learner pages need immediately.
  const [currentUser, setCurrentUser] = useState(null);

  // This stores whether auth data finished loading.
  const [isReady, setIsReady] = useState(false);

  // On first app load, restore saved auth data from localStorage.
  useEffect(() => {
    const savedToken = localStorage.getItem("sessionToken");
    const savedRole = localStorage.getItem("userRole");
    const savedUserId = localStorage.getItem("userId");
    const savedCurrentUser = localStorage.getItem("currentUserProfile");

    if (savedToken) {
      setSessionToken(savedToken);
    }

    if (savedRole) {
      setUserRole(savedRole);
    }

    if (savedUserId) {
      setUserId(savedUserId);
    }

    if (savedCurrentUser) {
      try {
        setCurrentUser(JSON.parse(savedCurrentUser));
      } catch {
        localStorage.removeItem("currentUserProfile");
      }
    }

    setIsReady(true);
  }, []);

  // This function saves login data to state and localStorage.
  const login = ({ token, role, userId, user }) => {
    setSessionToken(token);
    setUserRole(role);
    setUserId(userId);
    setCurrentUser(user || null);

    localStorage.setItem("sessionToken", token);
    localStorage.setItem("userRole", role);
    localStorage.setItem("userId", userId);

    if (user) {
      localStorage.setItem("currentUserProfile", JSON.stringify(user));
    } else {
      localStorage.removeItem("currentUserProfile");
    }
  };

  // This updates learner profile data everywhere without a page refresh.
  const updateCurrentUserProfile = useCallback((updatedProfile) => {
    setCurrentUser((previousProfile) => {
      const nextProfile = {
        ...(previousProfile || {}),
        ...(updatedProfile || {}),
      };

      localStorage.setItem("currentUserProfile", JSON.stringify(nextProfile));
      return nextProfile;
    });
  }, []);

  // This function clears auth data.
  const logout = () => {
    setSessionToken("");
    setUserRole("");
    setUserId("");
    setCurrentUser(null);

    localStorage.removeItem("sessionToken");
    localStorage.removeItem("userRole");
    localStorage.removeItem("userId");
    localStorage.removeItem("currentUserProfile");
  };

  return (
    <AuthContext.Provider
      value={{
        sessionToken,
        userRole,
        userId,
        currentUser,
        user: currentUser,
        isReady,
        login,
        logout,
        updateCurrentUserProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
