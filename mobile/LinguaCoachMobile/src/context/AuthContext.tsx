// quick lil note: shared mobile auth state lives here, including the saved session token.
// Mobile authentication context; it stores the logged-in user/session and exposes auth actions to screens.
import AsyncStorage from '@react-native-async-storage/async-storage';
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import {
  CefrValue,
  LanguageValue,
  LearnerProfile,
  getProfile,
  login as loginApi,
  logout as logoutApi,
  signup as signupApi,
} from '@/services/linguacoachApi';

// Every screen that calls useAuth receives this shape.
// Keeping it explicit makes it clear which auth actions the UI is allowed to perform.
interface AuthContextValue {
  sessionToken: string | null;
  user: LearnerProfile | null;
  loading: boolean;
  error: string | null;
  login: (identifier: string, password: string) => Promise<LearnerProfile>;
  signup: (payload: {
    fullName: string;
    username: string;
    email: string;
    password: string;
    passwordConfirmation: string;
    preferredInterfaceLanguage: LanguageValue;
    targetLearningLanguage: LanguageValue;
    cefrSelfAssessment: CefrValue;
    analyticsConsent: boolean;
    audioRetentionConsent: boolean;
  }) => Promise<LearnerProfile>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

// AsyncStorage is the mobile equivalent of browser localStorage.
// The app stores only the session token and reloads the profile from the backend.
const STORAGE_KEY = 'linguacoach-mobile-session';

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const [user, setUser] = useState<LearnerProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // On app startup, restore the saved session token and verify it by loading the profile.
  // If anything is invalid, remove the local token so the user sees the login screen.
  useEffect(() => {
    const restoreSession = async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (!stored) {
          return;
        }

        const parsed = JSON.parse(stored) as { sessionToken: string };
        setSessionToken(parsed.sessionToken);
        const profile = await getProfile(parsed.sessionToken);
        setUser(profile);
      } catch {
        await AsyncStorage.removeItem(STORAGE_KEY);
        setSessionToken(null);
        setUser(null);
      } finally {
        setLoading(false);
      }
    };

    restoreSession();
  }, []);

  // Login saves the backend session token, then fetches the learner profile for the UI.
  const login = useCallback(async (identifier: string, password: string) => {
    setError(null);
    const authResponse = await loginApi(identifier, password);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ sessionToken: authResponse.sessionToken }));
    setSessionToken(authResponse.sessionToken);

    const profile = await getProfile(authResponse.sessionToken);
    setUser(profile);
    return profile;
  }, []);

  // Signup has the same result as login: a valid session token plus a loaded profile.
  const signup = useCallback(async (payload: {
    fullName: string;
    username: string;
    email: string;
    password: string;
    passwordConfirmation: string;
    preferredInterfaceLanguage: LanguageValue;
    targetLearningLanguage: LanguageValue;
    cefrSelfAssessment: CefrValue;
    analyticsConsent: boolean;
    audioRetentionConsent: boolean;
  }) => {
    setError(null);
    const authResponse = await signupApi(payload);
    await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify({ sessionToken: authResponse.sessionToken }));
    setSessionToken(authResponse.sessionToken);

    const profile = await getProfile(authResponse.sessionToken);
    setUser(profile);
    return profile;
  }, []);

  // Logout asks the backend to revoke the token, then always clears local mobile state.
  const logout = useCallback(async () => {
    if (sessionToken) {
      try {
        await logoutApi(sessionToken);
      } catch {
        setError('Unable to revoke session, but local session was cleared.');
      }
    }

    await AsyncStorage.removeItem(STORAGE_KEY);
    setSessionToken(null);
    setUser(null);
  }, [sessionToken]);

  // Screens call this after profile-changing actions so the header/dashboard use fresh data.
  const refreshProfile = useCallback(async () => {
    if (!sessionToken) {
      return;
    }

    const profile = await getProfile(sessionToken);
    setUser(profile);
  }, [sessionToken]);

  // useMemo prevents unnecessary re-renders when the auth values have not changed.
  const value = useMemo(() => ({
    sessionToken,
    user,
    loading,
    error,
    login,
    signup,
    logout,
    refreshProfile,
  }), [error, loading, login, logout, refreshProfile, sessionToken, signup, user]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

// Custom hook used by screens. Throwing here catches bugs where AuthProvider is missing.
export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }

  return context;
}
