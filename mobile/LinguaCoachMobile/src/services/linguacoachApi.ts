// quick lil note: mobile api helper lives here, the bridge from expo to asp.net.
// Typed API client for the Expo mobile app; each function calls one ASP.NET backend endpoint.
import { create, isAxiosError } from 'axios';

import { API_BASE_URL } from '@/config/api';

// These numeric types match the C# enum values sent by the backend.
// If you add a new language or CEFR level in C#, update these unions too.
export type LanguageValue = 1 | 2 | 3 | 4 | 5;
export type CefrValue = 1 | 2 | 3 | 4 | 5 | 6;
export type SrsRating = 'Again' | 'Good' | 'Easy';

// The interfaces below describe the JSON shape returned by each endpoint.
// TypeScript uses them to warn you when a screen reads a field that does not exist.
export interface AuthResponse {
  sessionToken: string;
  expiresAtUtc: string;
  userId: string;
  message: string;
}

export interface ForgotPasswordResponse {
  message: string;
  resetTokenForDemo?: string | null;
  emailSent?: boolean | null;
  emailErrorForDemo?: string | null;
}

export interface ResetPasswordResponse {
  message: string;
}

export interface LearnerProfile {
  id: string;
  fullName: string;
  username: string;
  email: string;
  role: number;
  preferredInterfaceLanguage: LanguageValue;
  targetLearningLanguage: LanguageValue;
  cefrSelfAssessment: CefrValue;
  analyticsConsent: boolean;
  audioRetentionConsent: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface ScenarioListItem {
  id: string;
  title: string;
  language: LanguageValue;
  cefrLevel: CefrValue;
  goals: string;
  hints: string;
  vocabulary: string;
  instructions: string;
}

export interface PracticeReplyResponse {
  aiReply: string;
  isLanguageWarning: boolean;
  correctionNote?: string | null;
  correctedLearnerText?: string | null;
  correctionType: string;
  scoreDelta: number;
  reviewCardCreated: boolean;
  reviewCardAdded: boolean;
  reply?: string;
}

export interface ChatbotResponse {
  reply: string;
  model?: string;
  createdAtUtc?: string;
  isSimulated?: boolean;
  modeMessage?: string;
}

export interface SrsQueueItem {
  cardId: string;
  correctionId: string;
  frontText: string;
  backText: string;
  intervalDays: number;
  easeFactor: number;
  nextReviewAtUtc: string;
  reviewCount: number;
}

export interface PracticeHistoryItem {
  sessionId: string;
  scenarioId: string;
  scenarioTitle: string;
  startedAt: string;
  endedAt?: string | null;
  overallScore?: number | null;
  isCompleted: boolean;
}

export interface StartPracticeResponse {
  sessionId: string;
  scenarioId: string;
  message: string;
  startedAt: string;
}

export interface PracticeDetailsResponse {
  sessionId: string;
  userId: string;
  scenarioId: string;
  scenarioTitle: string;
  language: LanguageValue;
  cefrLevel: CefrValue;
  startedAt: string;
  endedAt?: string | null;
  overallScore?: number | null;
  isCompleted: boolean;
}

export interface TranscriptItem {
  utteranceId: string;
  speaker: string;
  text: string;
  sequenceNumber: number;
  createdAt: string;
  isTemporary?: boolean;
  isThinking?: boolean;
}

export interface SubmitTurnResponse {
  utteranceId: string;
  sessionId: string;
  sequenceNumber: number;
  message: string;
  createdAt: string;
}

export interface CompletePracticeResponse {
  sessionId: string;
  endedAt: string;
  overallScore?: number | null;
  isCompleted: boolean;
  message: string;
}

export interface SessionCorrectionItem {
  correctionId: string;
  utteranceId?: string | null;
  sourceText: string;
  correctedText: string;
  explanation: string;
  correctionType: string;
  isApproved: boolean;
  approvalNote?: string | null;
  createdAt: string;
  approvedAt?: string | null;
}

export interface GenerateLearnerScenarioResponse {
  scenarioId: string;
  message: string;
  title: string;
  learnerRole: string;
  aiRole: string;
  goal: string;
  instructions: string;
  createdAt: string;
}

export interface AnswerSrsResponse {
  cardId: string;
  rating: SrsRating;
  intervalDays: number;
  easeFactor: number;
  nextReviewAtUtc: string;
  reviewCount: number;
  message: string;
}

// one axios setup for the whole app so every request uses the same backend + json vibe.
// if the laptop ip changes, api_base_url is the only thing that needs to move.
const api = create({
  baseURL: API_BASE_URL,
  timeout: 30000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// tiny helper so debug logs show the full real url, not just the endpoint.
function buildApiUrl(endpoint: string) {
  return `${API_BASE_URL}${endpoint}`;
}

// Authentication endpoints.
export async function login(identifier: string, password: string): Promise<AuthResponse> {
  const response = await api.post('/auth/login', { identifier, password });
  return response.data;
}

export async function signup(payload: {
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
}): Promise<AuthResponse> {
  const response = await api.post('/auth/signup', payload);
  return response.data;
}

export async function forgotPassword(email: string): Promise<ForgotPasswordResponse> {
  const response = await api.post('/auth/forgot-password', { email });
  return response.data;
}

export async function resetPassword(payload: {
  email: string;
  resetToken: string;
  newPassword: string;
  confirmNewPassword: string;
}): Promise<ResetPasswordResponse> {
  const response = await api.post('/auth/reset-password', payload);
  return response.data;
}

export async function logout(sessionToken: string): Promise<{ message: string }> {
  const response = await api.post('/auth/logout', { sessionToken });
  return response.data;
}

// Learner profile and scenario endpoints.
export async function getProfile(sessionToken: string): Promise<LearnerProfile> {
  const response = await api.post('/learners/profile', { sessionToken });
  return response.data;
}

export async function listScenarios(sessionToken: string): Promise<ScenarioListItem[]> {
  const response = await api.post('/scenarios/list', { sessionToken });
  return response.data;
}

export async function generateLearnerScenario(
  sessionToken: string,
  payload: {
    targetLanguage: string;
    level: string;
    topic: string;
    goal?: string;
  },
): Promise<GenerateLearnerScenarioResponse> {
  const endpoint = '/ai/generate-learner-scenario';

  // this shape matches the asp.net dto exactly, so no weird contract mismatch.
  const requestBody = {
    sessionToken,
    targetLanguage: payload.targetLanguage,
    level: payload.level,
    topic: payload.topic,
    goal: payload.goal ?? '',
  };

  if (__DEV__) {
    // demo safety log: if this fails, we can see the exact url + body right away.
    console.log('Generate AI Scenario request', {
      url: buildApiUrl(endpoint),
      body: requestBody,
    });
  }

  try {
    // backend still reads sessiontoken from the body, but the header makes auth extra clear.
    const response = await api.post(endpoint, requestBody, {
      headers: {
        'Content-Type': 'application/json',
        'X-Session-Token': sessionToken,
      },
    });
    return response.data;
  } catch (error) {
    if (__DEV__) {
      // keep the scary tech details in the console, not on the learner's screen.
      if (isAxiosError(error)) {
        console.log('Generate AI Scenario failed', {
          url: buildApiUrl(endpoint),
          status: error.response?.status,
          responseBody: error.response?.data ?? error.message,
        });
      } else {
        console.log('Generate AI Scenario failed', {
          url: buildApiUrl(endpoint),
          responseBody: error,
        });
      }
    }

    throw error;
  }
}

// Practice-session endpoints. These create sessions, load transcripts, submit turns,
// complete a session, and retrieve corrections for review.
export async function practiceReply(
  sessionToken: string,
  scenarioId: string,
  learnerMessage: string,
  practiceSessionId?: string,
  learnerUtteranceId?: string,
): Promise<PracticeReplyResponse> {
  const response = await api.post('/ai/practice-reply', {
    sessionToken,
    scenarioId,
    learnerMessage,
    practiceSessionId,
    learnerUtteranceId,
  });
  return response.data;
}

// General Lina Coach chatbot endpoint. This is separate from tracked practice sessions.
export async function chatbot(
  sessionToken: string,
  message: string,
  conversationHistory: { role: string; content: string }[] = [],
  mode: "help" | "conversation" = "help",
): Promise<ChatbotResponse> {
  const response = await api.post('/ai/chatbot', {
    sessionToken,
    message,
    conversationHistory,
    mode,
  }, {timeout: 95000});
  return response.data;
}

export async function startPractice(
  sessionToken: string,
  scenarioId: string,
  forceNewAttempt = false,
): Promise<StartPracticeResponse> {
  const response = await api.post('/practice/start', {
    sessionToken,
    scenarioId,
    forceNewAttempt,
  });
  return response.data;
}

export async function getPracticeHistory(sessionToken: string): Promise<PracticeHistoryItem[]> {
  const response = await api.post('/practice/history', { sessionToken });
  return response.data;
}

export async function getPracticeDetails(
  sessionToken: string,
  sessionId: string,
): Promise<PracticeDetailsResponse> {
  const response = await api.post('/practice/details', {
    sessionToken,
    sessionId,
  });
  return response.data;
}

export async function getTranscript(
  sessionToken: string,
  sessionId: string,
): Promise<TranscriptItem[]> {
  const response = await api.post('/practice/transcript', {
    sessionToken,
    sessionId,
  });
  return response.data;
}

export async function submitTurn(
  sessionToken: string,
  sessionId: string,
  speaker: 'learner' | 'coach',
  text: string,
): Promise<SubmitTurnResponse> {
  const response = await api.post('/practice/submit-turn', {
    sessionToken,
    sessionId,
    speaker,
    text,
  });
  return response.data;
}

export async function completePractice(
  sessionToken: string,
  sessionId: string,
): Promise<CompletePracticeResponse> {
  const response = await api.post('/practice/complete', {
    sessionToken,
    sessionId,
  });
  return response.data;
}

export async function getSessionCorrections(
  sessionToken: string,
  sessionId: string,
): Promise<SessionCorrectionItem[]> {
  const response = await api.post('/practice/corrections', {
    sessionToken,
    sessionId,
  });
  return response.data;
}

// Spaced repetition endpoints. The queue gives due cards; answerSrs schedules the next review.
export async function getSrsQueue(sessionToken: string): Promise<SrsQueueItem[]> {
  const response = await api.post('/srs/queue', { sessionToken });
  return response.data;
}

export async function answerSrs(
  sessionToken: string,
  cardId: string,
  rating: SrsRating,
): Promise<AnswerSrsResponse> {
  const response = await api.post('/srs/answer', {
    sessionToken,
    cardId,
    rating,
  });
  return response.data;
}

// Profile update endpoint. The session token tells the backend which learner to update.
export async function updateProfile(
  sessionToken: string,
  payload: {
    fullName: string;
    preferredInterfaceLanguage: LanguageValue;
    targetLearningLanguage: LanguageValue;
    cefrSelfAssessment: CefrValue;
    analyticsConsent: boolean;
    audioRetentionConsent: boolean;
  },
): Promise<LearnerProfile> {
  const response = await api.post('/learners/update-profile', {
    sessionToken,
    ...payload,
  });
  return response.data;
}

export default api;
