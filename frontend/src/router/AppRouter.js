// quick lil note: route guard / navigation setup lives here so users land in the right place.
// Central React Router table; this file decides which page component appears for each browser URL.
import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import PracticePage from "../pages/learner/PracticePage";
import LoginPage from "../pages/auth/LoginPage";
import SignupPage from "../pages/auth/SignupPage";
import OperatorLoginPage from "../pages/auth/OperatorLoginPage";
import ForgotPasswordPage from "../pages/auth/ForgotPasswordPage";
import ResetPasswordPage from "../pages/auth/ResetPasswordPage";

import LearningStudioPage from "../pages/learner/LearningStudioPage";
import HomePage from "../pages/learner/HomePage";
import SessionsPage from "../pages/learner/SessionsPage";
import SessionReviewPage from "../pages/learner/SessionReviewPage";
import SrsPage from "../pages/learner/SrsPage";
import ProfilePage from "../pages/learner/ProfilePage";
import AiChatbotPage from "../pages/learner/AiChatbotPage";

import DashboardPage from "../pages/operator/DashboardPage";
import LearnersPage from "../pages/operator/LearnersPage";
import LearnerDetailsPage from "../pages/operator/LearnerDetailsPage";
import SessionsManagementPage from "../pages/operator/SessionsManagementPage";
import SessionDetailsPage from "../pages/operator/SessionDetailsPage";
import ScenariosManagementPage from "../pages/operator/ScenariosManagementPage";
import AnalyticsPage from "../pages/operator/AnalyticsPage";

import LearnerRoute from "./LearnerRoute";
import OperatorRoute from "./OperatorRoute";

function AppRouter() {
  return (
    <BrowserRouter>
      <Routes>
        {/* Public auth routes. These are visible before the user has a session token. */}
        <Route path="/" element={<LoginPage />} />
        <Route path="/signup" element={<SignupPage />} />
        <Route path="/operator-login" element={<OperatorLoginPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="/reset-password" element={<ResetPasswordPage />} />

        {/* Learner routes. LearnerRoute checks that a learner session exists first. */}
        <Route
          path="/practice/:sessionId"
          element={
            <LearnerRoute>
              <PracticePage />
            </LearnerRoute>
          }
        />
        <Route path="/studio" element={<Navigate to="/home" replace />} />
        <Route path="/home" element={<LearnerRoute><LearningStudioPage /></LearnerRoute>} />
        <Route
          path="/conversations"
          element={
            <LearnerRoute>
              <HomePage />
            </LearnerRoute>
          }
        />
        <Route
          path="/sessions"
          element={
            <LearnerRoute>
              <SessionsPage />
            </LearnerRoute>
          }
        />
        <Route
          path="/sessions/:id"
          element={
            <LearnerRoute>
              <SessionReviewPage />
            </LearnerRoute>
          }
        />
        <Route
          path="/srs"
          element={
            <LearnerRoute>
              <SrsPage />
            </LearnerRoute>
          }
        />
        <Route
          path="/ai-chat"
          element={
            <LearnerRoute>
              <AiChatbotPage />
            </LearnerRoute>
          }
        />
        <Route
          path="/profile"
          element={
            <LearnerRoute>
              <ProfilePage />
            </LearnerRoute>
          }
        />

        {/* Operator routes. OperatorRoute checks that the logged-in user is an operator/admin. */}
        <Route
          path="/operator/dashboard"
          element={
            <OperatorRoute>
              <DashboardPage />
            </OperatorRoute>
          }
        />
        <Route
          path="/operator/learners"
          element={
            <OperatorRoute>
              <LearnersPage />
            </OperatorRoute>
          }
        />
        <Route
          path="/operator/learners/:id"
          element={
            <OperatorRoute>
              <LearnerDetailsPage />
            </OperatorRoute>
          }
        />
        <Route
          path="/operator/sessions"
          element={
            <OperatorRoute>
              <SessionsManagementPage />
            </OperatorRoute>
          }
        />
        <Route
          path="/operator/sessions/:id"
          element={
            <OperatorRoute>
              <SessionDetailsPage />
            </OperatorRoute>
          }
        />
        <Route
          path="/operator/scenarios"
          element={
            <OperatorRoute>
              <ScenariosManagementPage />
            </OperatorRoute>
          }
        />
        <Route
          path="/operator/analytics"
          element={
            <OperatorRoute>
              <AnalyticsPage />
            </OperatorRoute>
          }
        />

        {/* Unknown URLs go back to login instead of showing a blank page. */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}

export default AppRouter;
