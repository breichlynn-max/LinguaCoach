// quick lil note: expo screen code lives here, so this is where mobile user flow happens.
// Main Expo screen for LinguaCoach mobile/web; it contains auth, learning dashboard, practice, review, chat, and profile UI.
import { StatusBar } from 'expo-status-bar';
import { useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Switch,
  TextInput,
  View,
  useWindowDimensions,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { SymbolView } from 'expo-symbols';
import type {
  KeyboardTypeOptions,
  ScrollViewInstance,
  StyleProp,
  TextInputProps,
  TextStyle,
  ViewStyle,
} from 'react-native';

import { useAuth } from '@/context/AuthContext';
import Journey from '@/studio/Journey';
import {
  answerSrs,
  chatbot,
  completePractice,
  forgotPassword,
  generateLearnerScenario,
  getPracticeDetails,
  getPracticeHistory,
  getSessionCorrections,
  getSrsQueue,
  getTranscript,
  listScenarios,
  practiceReply,
  resetPassword,
  startPractice,
  submitTurn,
  updateProfile,
} from '@/services/linguacoachApi';
import type {
  CefrValue,
  LanguageValue,
  PracticeDetailsResponse,
  PracticeHistoryItem,
  ScenarioListItem,
  SessionCorrectionItem,
  SrsQueueItem,
  TranscriptItem,
} from '@/services/linguacoachApi';
import {
  CEFR_OPTIONS,
  LANGUAGE_OPTIONS,
  getCefrLabel,
  getLanguageLabel,
  splitList,
} from '@/utils/labels';
import {
  InterfaceLanguageContext,
  LocalizedText as Text,
  translateInterfaceString,
} from '@/utils/interfaceText';

// Local screen-only types. They name the allowed auth modes, app tabs,
// toast variants, and browser speech objects used by this one large screen.
type AuthMode = 'login' | 'signup' | 'forgot' | 'reset';
type AppTab = 'learn' | 'conversations' | 'practice' | 'sessions' | 'review' | 'lina' | 'profile';
type NavTab = Exclude<AppTab, 'practice'>;
type Toast = { type: 'success' | 'error' | 'info'; text: string };
type ChatMessage = { role: 'user' | 'assistant'; content: string; isThinking?: boolean };
type SpeechRecognitionLike = {
  lang: string;
  interimResults: boolean;
  continuous: boolean;
  onresult: ((event: { results: { [index: number]: { [index: number]: { transcript?: string } } } }) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
};
type SpeechUtteranceLike = {
  lang: string;
  rate: number;
  pitch: number;
};
type BrowserSpeechApi = typeof globalThis & {
  SpeechRecognition?: new () => SpeechRecognitionLike;
  webkitSpeechRecognition?: new () => SpeechRecognitionLike;
  SpeechSynthesisUtterance?: new (text: string) => SpeechUtteranceLike;
  speechSynthesis?: {
    cancel: () => void;
    speak: (utterance: SpeechUtteranceLike) => void;
  };
};
type ProfileForm = {
  fullName: string;
  preferredInterfaceLanguage: LanguageValue;
  targetLearningLanguage: LanguageValue;
  cefrSelfAssessment: CefrValue;
  analyticsConsent: boolean;
  audioRetentionConsent: boolean;
};

type LessonItem = ScenarioListItem & {
  order?: number;
  scenarioKey?: string;
  isUnlockedToday?: boolean;
  isCompletedToday?: boolean;
  latestCompletedTodaySession?: PracticeHistoryItem | null;
  previousTitle?: string;
};

// mobile rules + friendly copy for the demo flow, all in one chill place.
const DEFAULT_PATH_TITLES = ['restaurant', 'hotel', 'pharmacy'];
const MAX_ACTIVE_CUSTOM_SCENARIOS = 7;
const EXISTING_SCENARIO_MESSAGE =
  'This practice scenario already exists. You can start it from Available Lessons.';
const SCENARIO_GENERATION_FALLBACK_FAILED_MESSAGE =
  'Lina could not generate this right now. Use a starter lesson and try again later.';
const SCENARIO_GENERATION_VALIDATION_MESSAGE =
  'Please enter a topic and goal before generating.';
const SCENARIO_GENERATION_LOGIN_MESSAGE =
  'Please log in again before generating a scenario.';
const INITIAL_CHAT_MESSAGES: ChatMessage[] = [
  {
    role: 'assistant',
    content:
      'Hi, I am Lina Coach. Ask me for phrases, grammar help, or a short conversation practice.',
  },
];

const EMPTY_PROFILE_FORM: ProfileForm = {
  fullName: '',
  preferredInterfaceLanguage: 1,
  targetLearningLanguage: 2,
  cefrSelfAssessment: 1,
  analyticsConsent: true,
  audioRetentionConsent: true,
};

// Small interface-text dictionary for the highest-traffic labels.
// The backend stores language choices as enum numbers, so this table is keyed by those values.
const DEFAULT_INTERFACE_TEXT = {
  home: 'Home',
  sessions: 'Sessions',
  practice: 'Practice',
  practiceHub: 'Review',
  lina: 'Lina',
  linaCoach: 'Lina Coach',
  profile: 'Profile',
  welcomeBack: 'Welcome back',
  startPractice: 'Start practice',
  continuePractice: 'Continue practice',
  createPractice: 'Create your own practice',
  targetLanguage: 'Target language',
  level: 'Level',
  topic: 'Topic',
  goal: 'Goal',
  backToHome: 'Back to Home',
  activeSessions: 'Active sessions',
  noActiveSessions: 'No active sessions right now.',
  todayLessons: 'Available lessons',
  generateScenario: 'Generate scenario',
  interfaceNote: 'Interface language preference saved. Full interface translation is planned.',
};

type InterfaceTextKey = keyof typeof DEFAULT_INTERFACE_TEXT;

const INTERFACE_TEXT: Record<number, Record<InterfaceTextKey, string>> = {
  1: DEFAULT_INTERFACE_TEXT,
  2: {
    ...DEFAULT_INTERFACE_TEXT,
    home: 'Accueil',
    sessions: 'Sessions',
    practice: 'Pratique',
    practiceHub: 'Révision',
    profile: 'Profil',
    welcomeBack: 'Bon retour',
    startPractice: 'Commencer',
    continuePractice: 'Continuer',
    createPractice: 'Créer votre pratique',
    targetLanguage: 'Langue cible',
    level: 'Niveau',
    topic: 'Sujet',
    goal: 'Objectif',
    backToHome: "Retour à l'accueil",
    activeSessions: 'Sessions actives',
    noActiveSessions: 'Aucune session active pour le moment.',
    todayLessons: "Leçons d'aujourd'hui",
    generateScenario: 'Générer un scénario',
    interfaceNote: "Préférence de langue enregistrée. La traduction complète de l'interface est prévue.",
  },
  3: {
    ...DEFAULT_INTERFACE_TEXT,
    home: 'الرئيسية',
    sessions: 'الجلسات',
    practice: 'التدريب',
    practiceHub: 'مراجعة',
    lina: 'لينا',
    linaCoach: 'لينا كوتش',
    profile: 'الملف الشخصي',
    welcomeBack: 'أهلا بعودتك',
    startPractice: 'ابدأ التدريب',
    continuePractice: 'تابع التدريب',
    createPractice: 'أنشئ تدريبك',
    targetLanguage: 'لغة التعلم',
    level: 'المستوى',
    topic: 'الموضوع',
    goal: 'الهدف',
    backToHome: 'العودة للرئيسية',
    activeSessions: 'الجلسات النشطة',
    noActiveSessions: 'لا توجد جلسات نشطة الآن.',
    todayLessons: 'دروس اليوم',
    generateScenario: 'إنشاء سيناريو',
    interfaceNote: 'تم حفظ تفضيل لغة الواجهة. الترجمة الكاملة للواجهة مخططة.',
  },
};

// Bottom navigation setup. Each tab key decides which render function runs later.
const navItems: { key: NavTab; labelKey: InterfaceTextKey }[] = [
  { key: 'learn', labelKey: 'home' },
  { key: 'conversations', labelKey: 'practice' },
  { key: 'sessions', labelKey: 'sessions' },
  { key: 'review', labelKey: 'practiceHub' },
  { key: 'lina', labelKey: 'lina' },
  { key: 'profile', labelKey: 'profile' },
];

const NAV_ICON_NAMES: Record<
  NavTab,
  { ios: 'house.fill' | 'bubble.left.fill' | 'clock.fill' | 'book.fill' | 'sparkles' | 'person.fill'; android: 'home' | 'chat' | 'history' | 'reviews' | 'forum' | 'account_circle'; web: 'home' | 'chat' | 'history' | 'reviews' | 'forum' | 'account_circle' }
> = {
  learn: { ios: 'house.fill', android: 'home', web: 'home' },
  conversations: { ios: 'bubble.left.fill', android: 'chat', web: 'chat' },
  sessions: { ios: 'clock.fill', android: 'history', web: 'history' },
  review: { ios: 'book.fill', android: 'reviews', web: 'reviews' },
  lina: { ios: 'sparkles', android: 'forum', web: 'forum' },
  profile: { ios: 'person.fill', android: 'account_circle', web: 'account_circle' },
};

// Helper functions below keep repeated data-shaping code out of the JSX sections.
function getInterfaceText(language: number | undefined, key: InterfaceTextKey) {
  return INTERFACE_TEXT[language || 1]?.[key] || DEFAULT_INTERFACE_TEXT[key];
}

function getScenarioKey(item?: Partial<ScenarioListItem & PracticeHistoryItem> | null) {
  return (
    item?.scenarioId ||
    item?.id ||
    item?.scenarioTitle?.trim().toLowerCase() ||
    item?.title?.trim().toLowerCase() ||
    ''
  );
}

function getScenarioTitleKey(item?: Partial<ScenarioListItem & PracticeHistoryItem> | null) {
  return (item?.scenarioTitle || item?.title || '').trim().toLowerCase();
}

function isDefaultPathScenario(scenario?: Partial<ScenarioListItem> | null) {
  const title = scenario?.title?.trim().toLowerCase() || '';
  return DEFAULT_PATH_TITLES.some((defaultTitle) => title.includes(defaultTitle));
}

function getDefaultPathOrder(scenario?: Partial<ScenarioListItem> | null) {
  const title = scenario?.title?.trim().toLowerCase() || '';
  const index = DEFAULT_PATH_TITLES.findIndex((defaultTitle) => title.includes(defaultTitle));
  return index === -1 ? Number.MAX_SAFE_INTEGER : index;
}

function getStartOfToday() {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return today;
}

function getStartOfCurrentWeek() {
  const start = new Date();
  const day = start.getDay();
  const diffToMonday = day === 0 ? -6 : 1 - day;

  start.setDate(start.getDate() + diffToMonday);
  start.setHours(0, 0, 0, 0);

  return start;
}

function formatDate(value?: string | null) {
  if (!value) {
    return 'Unknown date';
  }

  return new Date(value).toLocaleDateString();
}

function formatDateTime(value?: string | null) {
  if (!value) {
    return 'Unknown date';
  }

  return new Date(value).toLocaleString();
}

function getScoreLabel(score?: number | null) {
  if (score === null || score === undefined) {
    return '--';
  }

  return `${Math.round(score)}%`;
}

function getSpeechLanguageCode(language?: LanguageValue | number | null) {
  switch (language) {
    case 2:
      return 'fr-FR';
    case 3:
      return 'ar-SA';
    case 4:
      return 'es-ES';
    case 5:
      return 'de-DE';
    default:
      return 'en-US';
  }
}

function getErrorText(error: unknown, fallback: string) {
  const maybeError = error as {
    response?: { data?: unknown };
    message?: string;
  };
  const data = maybeError.response?.data;

  if (!maybeError.response || maybeError.message === 'Network Error') {
    return 'Cannot reach LinguaCoach API. Make sure the backend is running and the API URL uses your laptop IP.';
  }

  if (typeof data === 'string') {
    return data;
  }

  if (data && typeof data === 'object' && 'message' in data) {
    const message = (data as { message?: unknown }).message;
    return typeof message === 'string' ? message : fallback;
  }

  return maybeError.message || fallback;
}

function getGenerateScenarioErrorText(error: unknown) {
  const message = getErrorText(error, SCENARIO_GENERATION_FALLBACK_FAILED_MESSAGE);

  // duplicates are not really errors, so we show the learner where to go next.
  if (message === EXISTING_SCENARIO_MESSAGE) {
    return EXISTING_SCENARIO_MESSAGE;
  }

  // phone cannot reach laptop/backend, so tell the actual fix instead of vague drama.
  if (message.startsWith('Cannot reach LinguaCoach API')) {
    return message;
  }

  // expired or missing token means the learner needs a fresh login.
  if (
    message.toLowerCase().includes('session') ||
    message.toLowerCase().includes('unauthorized')
  ) {
    return SCENARIO_GENERATION_LOGIN_MESSAGE;
  }

  // bad or missing form values get one simple message, no backend jargon.
  if (
    message.toLowerCase().includes('required') ||
    message.toLowerCase().includes('unsupported')
  ) {
    return SCENARIO_GENERATION_VALIDATION_MESSAGE;
  }

  // this one is a real product rule, so we keep the exact useful message.
  if (message.includes('7 active custom scenarios')) {
    return message;
  }

  // anything else means lina/ollama had a rough moment, so keep it soft.
  return SCENARIO_GENERATION_FALLBACK_FAILED_MESSAGE;
}

function getLatestSessionsByScenario(sessionItems: PracticeHistoryItem[]) {
  const latestByScenario = new Map<string, PracticeHistoryItem>();

  sessionItems.forEach((session) => {
    const scenarioKey = getScenarioKey(session) || session.sessionId;
    const existingSession = latestByScenario.get(scenarioKey);
    const sessionStartedAt = new Date(session.startedAt || 0).getTime();
    const existingStartedAt = new Date(existingSession?.startedAt || 0).getTime();

    if (!existingSession || sessionStartedAt > existingStartedAt) {
      latestByScenario.set(scenarioKey, session);
    }
  });

  return Array.from(latestByScenario.values()).sort(
    (a, b) => new Date(b.startedAt || 0).getTime() - new Date(a.startedAt || 0).getTime(),
  );
}

// Shared mini-components for this screen. They keep buttons, fields, chips,
// and switches visually consistent without creating separate files for tiny pieces.
function ActionButton({
  label,
  onPress,
  disabled = false,
  variant = 'primary',
  style,
  textStyle,
}: {
  label: string;
  onPress: () => void;
  disabled?: boolean;
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  style?: StyleProp<ViewStyle>;
  textStyle?: StyleProp<TextStyle>;
}) {
  const interfaceLanguage = useContext(InterfaceLanguageContext);
  const variantStyle =
    variant === 'secondary'
      ? styles.buttonSecondary
      : variant === 'ghost'
        ? styles.buttonGhost
        : variant === 'danger'
          ? styles.buttonDanger
          : styles.buttonPrimary;
  const labelStyle =
    variant === 'secondary' || variant === 'ghost'
      ? styles.buttonTextDark
      : styles.buttonTextLight;

  return (
    <Pressable
      accessibilityRole="button"
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => [
        styles.button,
        variantStyle,
        disabled ? styles.buttonDisabled : null,
        pressed && !disabled ? styles.buttonPressed : null,
        style,
      ]}>
      <Text style={[styles.buttonText, labelStyle, textStyle]}>
        {translateInterfaceString(label, interfaceLanguage)}
      </Text>
    </Pressable>
  );
}

function Field({
  label,
  value,
  onChangeText,
  placeholder,
  secureTextEntry,
  multiline,
  keyboardType,
  autoCapitalize = 'sentences',
}: {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  placeholder?: string;
  secureTextEntry?: boolean;
  multiline?: boolean;
  keyboardType?: KeyboardTypeOptions;
  autoCapitalize?: TextInputProps['autoCapitalize'];
}) {
  const interfaceLanguage = useContext(InterfaceLanguageContext);
  return (
    <View style={styles.fieldGroup}>
      <Text style={styles.fieldLabel}>{translateInterfaceString(label, interfaceLanguage)}</Text>
      <TextInput
        autoCapitalize={autoCapitalize}
        keyboardType={keyboardType}
        multiline={multiline}
        onChangeText={onChangeText}
        placeholder={placeholder ? translateInterfaceString(placeholder, interfaceLanguage) : undefined}
        placeholderTextColor="#6B5A7A"
        secureTextEntry={secureTextEntry}
        style={[styles.input, multiline ? styles.textArea : null]}
        textAlignVertical={multiline ? 'top' : 'center'}
        value={value}
      />
    </View>
  );
}

function OptionChips<T extends number | string>({
  label,
  options,
  value,
  onChange,
}: {
  label?: string;
  options: readonly { label: string; value: T }[];
  value: T;
  onChange: (value: T) => void;
}) {
  const interfaceLanguage = useContext(InterfaceLanguageContext);
  return (
    <View style={styles.fieldGroup}>
      {label ? (
        <Text style={styles.fieldLabel}>{translateInterfaceString(label, interfaceLanguage)}</Text>
      ) : null}
      <View style={styles.chipRow}>
        {options.map((option) => {
          const selected = option.value === value;

          return (
            <Pressable
              accessibilityRole="button"
              key={`${option.value}`}
              onPress={() => onChange(option.value)}
              style={({ pressed }) => [
                styles.choiceChip,
                selected ? styles.choiceChipActive : null,
                pressed ? styles.buttonPressed : null,
              ]}>
              <Text style={[styles.choiceChipText, selected ? styles.choiceChipTextActive : null]}>
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function SwitchRow({
  label,
  value,
  onValueChange,
}: {
  label: string;
  value: boolean;
  onValueChange: (value: boolean) => void;
}) {
  const interfaceLanguage = useContext(InterfaceLanguageContext);
  return (
    <View style={styles.switchRow}>
      <Text style={styles.switchLabel}>{translateInterfaceString(label, interfaceLanguage)}</Text>
      <Switch
        onValueChange={onValueChange}
        thumbColor={value ? '#FFFFFF' : '#FFFFFF'}
        trackColor={{ false: '#E7DDFB', true: '#5140C5' }}
        value={value}
      />
    </View>
  );
}

// HomeScreen owns the whole mobile demo flow: auth before login, then
// learner dashboard, practice, session review, SRS, Lina chat, and profile tabs.
export default function HomeScreen() {
  const {
    sessionToken,
    user,
    loading: authLoading,
    login,
    signup,
    logout,
    refreshProfile,
  } = useAuth();
  const insets = useSafeAreaInsets();
  const { width: windowWidth } = useWindowDimensions();
  const navFontSize = windowWidth < 360 ? 9 : windowWidth < 430 ? 10 : 11;

  // Authentication form state.
  const speechRecognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const journeyScrollRef = useRef<ScrollViewInstance>(null);
  const [authMode, setAuthMode] = useState<AuthMode>('login');
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [preferredLanguage, setPreferredLanguage] = useState<LanguageValue>(1);
  const [targetLanguage, setTargetLanguage] = useState<LanguageValue>(2);
  const [cefrLevel, setCefrLevel] = useState<CefrValue>(1);
  const [analyticsConsent, setAnalyticsConsent] = useState(true);
  const [audioRetentionConsent, setAudioRetentionConsent] = useState(true);
  const [authSubmitting, setAuthSubmitting] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [demoResetToken, setDemoResetToken] = useState('');

  // Dashboard, tab selection, and custom scenario state.
  const [selectedTab, setSelectedTab] = useState<AppTab>('learn');
  const [sessionFilter, setSessionFilter] = useState<'active' | 'completed' | 'all'>('active');
  const [toast, setToast] = useState<Toast | null>(null);
  const [dashboardLoading, setDashboardLoading] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const [scenarios, setScenarios] = useState<ScenarioListItem[]>([]);
  const [sessions, setSessions] = useState<PracticeHistoryItem[]>([]);
  const [reviewCards, setReviewCards] = useState<SrsQueueItem[]>([]);
  const [startingScenarioId, setStartingScenarioId] = useState('');
  const [customScenario, setCustomScenario] = useState({
    targetLanguage: 2 as LanguageValue,
    level: 2 as CefrValue,
    topic: '',
    goal: '',
  });
  const [generatingScenario, setGeneratingScenario] = useState(false);

  // Live practice state for the currently opened session.
  const [activePracticeSessionId, setActivePracticeSessionId] = useState<string | null>(null);
  const [practiceDetails, setPracticeDetails] = useState<PracticeDetailsResponse | null>(null);
  const [transcript, setTranscript] = useState<TranscriptItem[]>([]);
  const [practiceText, setPracticeText] = useState('');
  const [practiceLoading, setPracticeLoading] = useState(false);
  const [practiceSubmitting, setPracticeSubmitting] = useState(false);
  const [voiceListening, setVoiceListening] = useState(false);
  const [latestCorrection, setLatestCorrection] = useState<{
    originalText: string;
    correctedText?: string | null;
    note?: string | null;
    reviewCardCreated: boolean;
  } | null>(null);

  // Session-review and spaced-repetition state.
  const [reviewSessionId, setReviewSessionId] = useState<string | null>(null);
  const [reviewDetails, setReviewDetails] = useState<PracticeDetailsResponse | null>(null);
  const [reviewCorrections, setReviewCorrections] = useState<SessionCorrectionItem[]>([]);
  const [reviewLoading, setReviewLoading] = useState(false);

  const [selectedCardId, setSelectedCardId] = useState('');
  const [revealedCardId, setRevealedCardId] = useState('');
  const [answeringCardId, setAnsweringCardId] = useState('');

  // Lina chatbot and editable profile state.
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(INITIAL_CHAT_MESSAGES);
  const [chatMode, setChatMode] = useState<"conversation" | "help">("help");
  const [chatText, setChatText] = useState('');
  const [chatSending, setChatSending] = useState(false);
  const [keyboardOpen, setKeyboardOpen] = useState(false);

  const [profileForm, setProfileForm] = useState<ProfileForm>(EMPTY_PROFILE_FORM);
  const [profileSaving, setProfileSaving] = useState(false);

  useEffect(() => {
    const showSubscription = Keyboard.addListener('keyboardDidShow', () => setKeyboardOpen(true));
    const hideSubscription = Keyboard.addListener('keyboardDidHide', () => setKeyboardOpen(false));

    return () => {
      showSubscription.remove();
      hideSubscription.remove();
    };
  }, []);

  useEffect(() => {
    if (selectedTab !== 'lina') {
      return;
    }

    const timer = setTimeout(() => {
      journeyScrollRef.current?.scrollToEnd({ animated: true });
    }, 80);

    return () => clearTimeout(timer);
  }, [chatMessages, keyboardOpen, selectedTab]);

  // Load the three pieces of dashboard data together so the home, sessions,
  // and SRS tabs stay synchronized after login, refresh, or practice completion.
  const loadDashboard = useCallback(
    async (showSpinner = true) => {
      if (!sessionToken) {
        return;
      }

      if (showSpinner) {
        setDashboardLoading(true);
      }

      try {
        const [scenarioData, historyData, queueData] = await Promise.all([
          listScenarios(sessionToken),
          getPracticeHistory(sessionToken),
          getSrsQueue(sessionToken),
        ]);

        setScenarios(Array.isArray(scenarioData) ? scenarioData : []);
        setSessions(Array.isArray(historyData) ? historyData : []);
        setReviewCards(Array.isArray(queueData) ? queueData : []);
        await refreshProfile();
      } catch (error) {
        setToast({
          type: 'error',
          text: getErrorText(error, 'Unable to load learner data. Check the backend connection.'),
        });
      } finally {
        setDashboardLoading(false);
      }
    },
    [refreshProfile, sessionToken],
  );

  // Reload only the transcript after a learner or coach turn changes.
  const reloadTranscript = useCallback(
    async (sessionId: string) => {
      if (!sessionToken) {
        return;
      }

      const transcriptData = await getTranscript(sessionToken, sessionId);
      setTranscript(Array.isArray(transcriptData) ? transcriptData : []);
    },
    [sessionToken],
  );

  // Open a practice session by fetching its details and current transcript.
  const openPracticeSession = useCallback(
    async (sessionId: string) => {
      if (!sessionToken) {
        return;
      }

      setSelectedTab('practice');
      setActivePracticeSessionId(sessionId);
      setPracticeLoading(true);
      setPracticeText('');
      setLatestCorrection(null);
      setToast(null);

      try {
        const [detailsData, transcriptData] = await Promise.all([
          getPracticeDetails(sessionToken, sessionId),
          getTranscript(sessionToken, sessionId),
        ]);

        setPracticeDetails(detailsData);
        setTranscript(Array.isArray(transcriptData) ? transcriptData : []);
      } catch (error) {
        setToast({
          type: 'error',
          text: getErrorText(error, 'Unable to open this practice session.'),
        });
      } finally {
        setPracticeLoading(false);
      }
    },
    [sessionToken],
  );

  // Open a session review by fetching its details and saved correction list.
  const openReviewSession = useCallback(
    async (sessionId: string) => {
      if (!sessionToken) {
        return;
      }

      setSelectedTab('sessions');
      setReviewSessionId(sessionId);
      setReviewLoading(true);
      setToast(null);

      try {
        const [detailsData, correctionData] = await Promise.all([
          getPracticeDetails(sessionToken, sessionId),
          getSessionCorrections(sessionToken, sessionId),
        ]);

        setReviewDetails(detailsData);
        setReviewCorrections(Array.isArray(correctionData) ? correctionData : []);
      } catch (error) {
        setToast({
          type: 'error',
          text: getErrorText(error, 'Unable to load session results.'),
        });
      } finally {
        setReviewLoading(false);
      }
    },
    [sessionToken],
  );

  // When the session token changes, load learner data or clear private state after logout.
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (sessionToken) {
        void loadDashboard();
        return;
      }

      setScenarios([]);
      setSessions([]);
      setReviewCards([]);
      setPracticeDetails(null);
      setTranscript([]);
      setReviewSessionId(null);
      setReviewDetails(null);
      setReviewCorrections([]);
      setSelectedTab('learn');
    }, 0);

    return () => clearTimeout(timeoutId);
  }, [loadDashboard, sessionToken]);

  // Keep the profile form in sync with the latest learner profile.
  useEffect(() => {
    const timeoutId = setTimeout(() => {
      if (!user) {
        setProfileForm(EMPTY_PROFILE_FORM);
        return;
      }

      setProfileForm({
        fullName: user.fullName || '',
        preferredInterfaceLanguage: user.preferredInterfaceLanguage ?? 1,
        targetLearningLanguage: user.targetLearningLanguage ?? 2,
        cefrSelfAssessment: user.cefrSelfAssessment ?? 1,
        analyticsConsent: user.analyticsConsent ?? true,
        audioRetentionConsent: user.audioRetentionConsent ?? true,
      });
    }, 0);

    return () => clearTimeout(timeoutId);
  }, [user]);

  // Derived collections. These are computed from API data instead of stored separately,
  // which prevents duplicate state from drifting out of sync.
  const uniqueScenarios = useMemo(() => {
    const scenarioMap = new Map<string, ScenarioListItem>();

    scenarios.forEach((scenario) => {
      const key = getScenarioTitleKey(scenario) || getScenarioKey(scenario);

      if (key && !scenarioMap.has(key)) {
        scenarioMap.set(key, scenario);
      }
    });

    return Array.from(scenarioMap.values());
  }, [scenarios]);

  const activeSessionByScenarioKey = useMemo(() => {
    const activeSessions = new Map<string, PracticeHistoryItem>();

    sessions.forEach((session) => {
      if (session.isCompleted) {
        return;
      }

      const key = getScenarioKey(session);
      const existingSession = activeSessions.get(key);
      const currentStartedAt = new Date(session.startedAt || 0).getTime();
      const existingStartedAt = new Date(existingSession?.startedAt || 0).getTime();

      if (key && (!existingSession || currentStartedAt > existingStartedAt)) {
        activeSessions.set(key, session);
      }
    });

    return activeSessions;
  }, [sessions]);

  const activeCustomScenarioCount = useMemo(() => {
    let count = 0;

    activeSessionByScenarioKey.forEach((session, scenarioKey) => {
      const matchingScenario =
        uniqueScenarios.find((scenario) => getScenarioKey(scenario) === scenarioKey) || {
          title: session.scenarioTitle,
        };

      if (!isDefaultPathScenario(matchingScenario)) {
        count += 1;
      }
    });

    return count;
  }, [activeSessionByScenarioKey, uniqueScenarios]);

  const dailyPathItems = useMemo(() => {
    const defaultPathItems = uniqueScenarios
      .filter(isDefaultPathScenario)
      .sort((a, b) => getDefaultPathOrder(a) - getDefaultPathOrder(b))
      .slice(0, 3)
      .map((scenario, index) => ({
        ...scenario,
        order: index + 1,
        scenarioKey: getScenarioKey(scenario),
      }));

    const startOfToday = getStartOfToday();
    const completedTodayByScenarioKey = new Map<string, PracticeHistoryItem>();

    sessions.forEach((session) => {
      if (!session.isCompleted) {
        return;
      }

      const completedDate = new Date(session.endedAt || session.startedAt || 0);

      if (completedDate < startOfToday) {
        return;
      }

      const key = getScenarioKey(session);
      const existingSession = completedTodayByScenarioKey.get(key);
      const currentStartedAt = new Date(session.startedAt || 0).getTime();
      const existingStartedAt = new Date(existingSession?.startedAt || 0).getTime();

      if (key && (!existingSession || currentStartedAt > existingStartedAt)) {
        completedTodayByScenarioKey.set(key, session);
      }
    });

    return defaultPathItems.map((item, index) => {
      const previousItems = defaultPathItems.slice(0, index);
      const previousLessonsDoneToday = previousItems.every((previousItem) =>
        completedTodayByScenarioKey.has(previousItem.scenarioKey),
      );
      const latestCompletedTodaySession = completedTodayByScenarioKey.get(item.scenarioKey);
      const canCountCompletionToday =
        Boolean(latestCompletedTodaySession) && (index === 0 || previousLessonsDoneToday);

      return {
        ...item,
        isUnlockedToday: index === 0 || previousLessonsDoneToday,
        isCompletedToday: canCountCompletionToday,
        latestCompletedTodaySession: canCountCompletionToday
          ? latestCompletedTodaySession
          : null,
        previousTitle: defaultPathItems[index - 1]?.title || '',
      };
    });
  }, [sessions, uniqueScenarios]);

  const currentScenario =
    dailyPathItems.find((item) => item.isUnlockedToday && !item.isCompletedToday) ||
    dailyPathItems[0] ||
    null;
  const completedTodayCount = dailyPathItems.filter((item) => item.isCompletedToday).length;
  const progressPercent =
    dailyPathItems.length > 0
      ? Math.round((completedTodayCount / dailyPathItems.length) * 100)
      : 0;
  const weeklyCompletedCount = useMemo(() => {
    const completedThisWeek = new Set<string>();
    const startOfWeek = getStartOfCurrentWeek();

    sessions.forEach((session) => {
      if (!session.isCompleted) {
        return;
      }

      const completedDate = new Date(session.endedAt || session.startedAt || 0);

      if (completedDate >= startOfWeek) {
        completedThisWeek.add(getScenarioKey(session) || session.sessionId);
      }
    });

    return completedThisWeek.size;
  }, [sessions]);
  const activeVisibleSessions = useMemo(
    () => getLatestSessionsByScenario(sessions.filter((session) => !session.isCompleted)),
    [sessions],
  );
  const completedVisibleSessions = useMemo(
    () => getLatestSessionsByScenario(sessions.filter((session) => session.isCompleted)),
    [sessions],
  );
  const averageCompletedScore = useMemo(() => {
    const scores = completedVisibleSessions
      .map((session) => session.overallScore)
      .filter((score): score is number => typeof score === 'number');

    if (scores.length === 0) {
      return '--';
    }

    const total = scores.reduce((sum, score) => sum + score, 0);
    return `${Math.round(total / scores.length)}%`;
  }, [completedVisibleSessions]);
  const activeScenarioTitleKeys = useMemo(
    () => new Set(activeVisibleSessions.map(getScenarioTitleKey).filter(Boolean)),
    [activeVisibleSessions],
  );
  const completedScenarioKeys = useMemo(
    () => new Set(completedVisibleSessions.map(getScenarioKey).filter(Boolean)),
    [completedVisibleSessions],
  );
  const completedScenarioTitleKeys = useMemo(
    () => new Set(completedVisibleSessions.map(getScenarioTitleKey).filter(Boolean)),
    [completedVisibleSessions],
  );
  const availableLessonItems = useMemo(
    () =>
      dailyPathItems.filter((item) => {
        const scenarioKey = item.scenarioKey || getScenarioKey(item);
        const titleKey = getScenarioTitleKey(item);
        const isActive =
          activeSessionByScenarioKey.has(scenarioKey) || activeScenarioTitleKeys.has(titleKey);
        const isCompleted =
          completedScenarioKeys.has(scenarioKey) || completedScenarioTitleKeys.has(titleKey);

        return !isActive && !isCompleted;
      }),
    [
      activeScenarioTitleKeys,
      activeSessionByScenarioKey,
      completedScenarioKeys,
      completedScenarioTitleKeys,
      dailyPathItems,
    ],
  );
  const selectedReviewCard =
    reviewCards.find((card) => card.cardId === selectedCardId) || reviewCards[0] || null;
  const selectedScenarioForPractice = practiceDetails
    ? uniqueScenarios.find((scenario) => scenario.id === practiceDetails.scenarioId)
    : null;
  const learnerName =
    user?.fullName?.trim() || user?.username?.trim() || fullName.trim() || 'there';
  const interfaceLanguage = user?.preferredInterfaceLanguage || preferredLanguage;
  const isArabicInterface = interfaceLanguage === 3;
  const t = (key: InterfaceTextKey) => getInterfaceText(interfaceLanguage, key);
  const canGenerateCustomScenario = activeCustomScenarioCount < MAX_ACTIVE_CUSTOM_SCENARIOS;
  const browserSpeechApi = globalThis as BrowserSpeechApi;
  const SpeechRecognitionConstructor =
    browserSpeechApi.SpeechRecognition || browserSpeechApi.webkitSpeechRecognition;
  const voiceAvailable =
    Platform.OS === 'web' &&
    Boolean(SpeechRecognitionConstructor) &&
    Boolean(browserSpeechApi.speechSynthesis) &&
    Boolean(browserSpeechApi.SpeechSynthesisUtterance);

  // Browser-only polish: set the tab title when the Expo app runs on web.
  useEffect(() => {
    const browserGlobal = globalThis as typeof globalThis & {
      document?: { title: string };
    };

    if (Platform.OS === 'web' && browserGlobal.document) {
      browserGlobal.document.title = 'LinguaCoach';
    }
  }, []);

  // Auth handlers call the API wrapper, let AuthContext save the successful session,
  // and translate failures into short toast messages.
  const submitLogin = async () => {
    if (!identifier.trim() || !password) {
      setToast({ type: 'error', text: 'Enter your email or username and password.' });
      return;
    }

    try {
      setAuthSubmitting(true);
      setToast(null);
      await login(identifier.trim(), password);
      setPassword('');
      setToast({ type: 'success', text: 'Logged in successfully.' });
    } catch (error) {
      setToast({
        type: 'error',
        text: getErrorText(error, 'Login failed. Check your credentials and backend status.'),
      });
    } finally {
      setAuthSubmitting(false);
    }
  };

  const submitSignup = async () => {
    if (!fullName.trim() || !username.trim() || !email.trim() || !password) {
      setToast({ type: 'error', text: 'Complete the required signup fields.' });
      return;
    }

    if (password !== confirmPassword) {
      setToast({ type: 'error', text: 'Passwords do not match.' });
      return;
    }

    try {
      setAuthSubmitting(true);
      setToast(null);
      await signup({
        fullName: fullName.trim(),
        username: username.trim(),
        email: email.trim(),
        password,
        passwordConfirmation: confirmPassword,
        preferredInterfaceLanguage: preferredLanguage,
        targetLearningLanguage: targetLanguage,
        cefrSelfAssessment: cefrLevel,
        analyticsConsent,
        audioRetentionConsent,
      });
      setPassword('');
      setConfirmPassword('');
      setToast({ type: 'success', text: 'Account created successfully.' });
    } catch (error) {
      setToast({
        type: 'error',
        text: getErrorText(error, 'Signup failed. Check your information and try again.'),
      });
    } finally {
      setAuthSubmitting(false);
    }
  };

  const submitForgotPassword = async () => {
    const cleanEmail = resetEmail.trim();

    if (!cleanEmail) {
      setToast({ type: 'error', text: 'Enter your email address.' });
      return;
    }

    try {
      setAuthSubmitting(true);
      setToast(null);
      setDemoResetToken('');
      const response = await forgotPassword(cleanEmail);
      const token = response.resetTokenForDemo || '';

      setDemoResetToken(token);
      setResetToken(token);

      if (response.emailSent === true) {
        setToast({ type: 'success', text: 'Reset email sent. Check your inbox or spam.' });
      } else if (response.emailSent === false && token) {
        setToast({
          type: 'info',
          text: 'Email delivery is unavailable in local development. Use the demo token below to test reset password.',
        });
      } else {
        setToast({
          type: 'success',
          text: 'If this email exists, a reset link was sent.',
        });
      }
    } catch (error) {
      setToast({
        type: 'error',
        text: getErrorText(error, 'Could not request a password reset.'),
      });
    } finally {
      setAuthSubmitting(false);
    }
  };

  const submitResetPassword = async () => {
    if (!resetEmail.trim() || !resetToken.trim() || !newPassword || !confirmNewPassword) {
      setToast({ type: 'error', text: 'Complete all reset password fields.' });
      return;
    }

    if (newPassword !== confirmNewPassword) {
      setToast({ type: 'error', text: 'New passwords do not match.' });
      return;
    }

    try {
      setAuthSubmitting(true);
      setToast(null);
      const response = await resetPassword({
        email: resetEmail.trim(),
        resetToken: resetToken.trim(),
        newPassword,
        confirmNewPassword,
      });

      setPassword('');
      setNewPassword('');
      setConfirmNewPassword('');
      setDemoResetToken('');
      setAuthMode('login');
      setToast({
        type: 'success',
        text: response.message || 'Password updated. You can now log in.',
      });
    } catch (error) {
      setToast({
        type: 'error',
        text: getErrorText(error, 'Could not reset password. Check the token and try again.'),
      });
    } finally {
      setAuthSubmitting(false);
    }
  };

  // Main learner workflow handlers: refresh data, start/generate scenarios,
  // submit practice turns, and complete the active session.
  const handleRefresh = async () => {
    setRefreshing(true);
    await loadDashboard(false);
    setRefreshing(false);
  };

  const handleStartScenario = async (scenarioId: string, forceNewAttempt = false) => {
    if (!sessionToken || !scenarioId) {
      return;
    }

    try {
      setStartingScenarioId(scenarioId);
      setToast(null);
      const response = await startPractice(sessionToken, scenarioId, forceNewAttempt);

      await loadDashboard(false);
      await openPracticeSession(response.sessionId);
    } catch (error) {
      setToast({
        type: 'error',
        text: getErrorText(error, 'Failed to start practice.'),
      });
    } finally {
      setStartingScenarioId('');
    }
  };

  const handleGenerateScenario = async () => {
    // no token, no protected learner endpoint. send them back to login nicely.
    if (!sessionToken) {
      setToast({ type: 'info', text: SCENARIO_GENERATION_LOGIN_MESSAGE });
      return;
    }

    const topic = customScenario.topic.trim();
    const goal = customScenario.goal.trim();
    const targetLanguage = getLanguageLabel(customScenario.targetLanguage);
    const level = getCefrLabel(customScenario.level);

    // keep the request clean before it ever leaves the phone.
    if (!topic || !goal || targetLanguage === 'Language' || level === 'Level') {
      setToast({ type: 'info', text: SCENARIO_GENERATION_VALIDATION_MESSAGE });
      return;
    }

    // demo rule: too many open custom practices can clutter the learner home.
    if (!canGenerateCustomScenario) {
      setToast({
        type: 'error',
        text: 'Complete one active custom scenario before creating another.',
      });
      return;
    }

    try {
      setGeneratingScenario(true);
      setToast(null);
      const response = await generateLearnerScenario(sessionToken, {
        targetLanguage,
        level,
        topic,
        goal,
      });

      // backend found the same/similar scenario already, so just refresh the list.
      if (response.message === EXISTING_SCENARIO_MESSAGE) {
        setToast({ type: 'info', text: EXISTING_SCENARIO_MESSAGE });
        await loadDashboard(false);
        return;
      }

      // happy path: clear the form, refresh lessons, then jump straight into practice.
      setCustomScenario((current) => ({ ...current, topic: '', goal: '' }));
      setToast({ type: 'success', text: 'Scenario ready! You can start practicing now.' });
      await loadDashboard(false);
      await handleStartScenario(response.scenarioId, true);
    } catch (error) {
      const message = getGenerateScenarioErrorText(error);

      setToast({
        type: 'info',
        text: message,
      });
    } finally {
      setGeneratingScenario(false);
    }
  };

  // Submit one learner turn, ask Lina for a reply/correction, save Lina's turn,
  // then reload transcript/history/SRS data so every tab reflects the new state.
  const handleSubmitPracticeTurn = async () => {
    if (!sessionToken || !activePracticeSessionId || !practiceDetails || practiceSubmitting) {
      return;
    }

    const cleanText = practiceText.trim();

    if (!cleanText) {
      setToast({ type: 'error', text: 'Type your response before sending.' });
      return;
    }

    const tempStamp = Date.now();
    const now = new Date().toISOString();
    let learnerTurnSaved = false;

    try {
      setPracticeSubmitting(true);
      setPracticeText('');
      setLatestCorrection(null);
      setToast(null);

      setTranscript((current) => [
        ...current,
        {
          utteranceId: `temp-learner-${tempStamp}`,
          speaker: 'learner',
          text: cleanText,
          sequenceNumber: current.length + 1,
          createdAt: now,
          isTemporary: true,
        },
        {
          utteranceId: `temp-coach-${tempStamp}`,
          speaker: 'coach',
          text: 'Lina is thinking...',
          sequenceNumber: current.length + 2,
          createdAt: now,
          isThinking: true,
        },
      ]);

      const learnerTurn = await submitTurn(
        sessionToken,
        activePracticeSessionId,
        'learner',
        cleanText,
      );
      learnerTurnSaved = true;

      const aiResponse = await practiceReply(
        sessionToken,
        practiceDetails.scenarioId,
        cleanText,
        activePracticeSessionId,
        learnerTurn.utteranceId,
      );
      const coachReply = (aiResponse.aiReply || aiResponse.reply || '').trim();

      if (!coachReply) {
        throw new Error('Lina returned an empty reply.');
      }

      await submitTurn(sessionToken, activePracticeSessionId, 'coach', coachReply);
      await reloadTranscript(activePracticeSessionId);

      const correctedText = aiResponse.correctedLearnerText?.trim();
      const correctionNote = aiResponse.correctionNote?.trim();

      if (!aiResponse.isLanguageWarning && (correctedText || correctionNote)) {
        setLatestCorrection({
          originalText: cleanText,
          correctedText,
          note: correctionNote,
          reviewCardCreated: Boolean(aiResponse.reviewCardCreated || aiResponse.reviewCardAdded),
        });
      }

      await loadDashboard(false);
      setToast({ type: 'success', text: 'Lina replied. Keep the conversation going.' });
    } catch (error) {
      if (learnerTurnSaved) {
        try {
          await reloadTranscript(activePracticeSessionId);
        } catch {
          setTranscript((current) => current.filter((item) => !item.isThinking));
        }
      } else {
        setTranscript((current) => current.filter((item) => !item.isTemporary && !item.isThinking));
      }

      setPracticeText(cleanText);
      setToast({
        type: 'error',
        text: getErrorText(error, 'Failed to submit practice turn.'),
      });
    } finally {
      setPracticeSubmitting(false);
    }
  };

  const handleCompletePractice = async () => {
    if (!sessionToken || !activePracticeSessionId) {
      return;
    }

    try {
      setPracticeSubmitting(true);
      setToast(null);
      await completePractice(sessionToken, activePracticeSessionId);
      await loadDashboard(false);
      await openReviewSession(activePracticeSessionId);
      setActivePracticeSessionId(null);
      setPracticeDetails(null);
      setTranscript([]);
      setToast({ type: 'success', text: 'Practice session completed.' });
    } catch (error) {
      setToast({
        type: 'error',
        text: getErrorText(error, 'Failed to complete practice session.'),
      });
    } finally {
      setPracticeSubmitting(false);
    }
  };

  // Browser speech helpers. Voice input uses SpeechRecognition; playback uses SpeechSynthesis.
  const handleStartVoiceInput = () => {
    if (!voiceAvailable || !SpeechRecognitionConstructor) {
      setToast({
        type: 'info',
        text: 'Voice is available in supported browsers. You can type your answer here.',
      });
      return;
    }

    try {
      const recognition = new SpeechRecognitionConstructor();
      recognition.lang = getSpeechLanguageCode(practiceDetails?.language || user?.targetLearningLanguage);
      recognition.interimResults = false;
      recognition.continuous = false;
      recognition.onresult = (event) => {
        const transcriptText = event.results[0]?.[0]?.transcript?.trim();

        if (transcriptText) {
          setPracticeText((current) => (current ? `${current} ${transcriptText}` : transcriptText));
        }
      };
      recognition.onerror = () => {
        setVoiceListening(false);
        setToast({ type: 'error', text: 'Voice input stopped. You can type your answer here.' });
      };
      recognition.onend = () => setVoiceListening(false);

      speechRecognitionRef.current = recognition;
      setVoiceListening(true);
      recognition.start();
    } catch {
      setVoiceListening(false);
      setToast({
        type: 'info',
        text: 'Voice is available in supported browsers. You can type your answer here.',
      });
    }
  };

  const handleStopVoiceInput = () => {
    speechRecognitionRef.current?.stop();
    speechRecognitionRef.current = null;
    setVoiceListening(false);
  };

  const handlePlayLinaReply = () => {
    if (!voiceAvailable || !browserSpeechApi.speechSynthesis || !browserSpeechApi.SpeechSynthesisUtterance) {
      setToast({
        type: 'info',
        text: 'Voice is available in supported browsers. You can type your answer here.',
      });
      return;
    }

    const latestLinaReply = [...transcript]
      .reverse()
      .find((item) => item.speaker.toLowerCase() !== 'learner' && !item.isThinking)
      ?.text;

    if (!latestLinaReply) {
      setToast({ type: 'info', text: 'Lina has not replied yet.' });
      return;
    }

    browserSpeechApi.speechSynthesis.cancel();
    const utterance = new browserSpeechApi.SpeechSynthesisUtterance(latestLinaReply);
    utterance.lang = getSpeechLanguageCode(practiceDetails?.language || user?.targetLearningLanguage);
    utterance.rate = 0.92;
    utterance.pitch = 1;
    browserSpeechApi.speechSynthesis.speak(utterance);
  };

  // SRS, chatbot, profile, and logout handlers.
  const handleAnswerCard = async (cardId: string, rating: 'Again' | 'Good' | 'Easy') => {
    if (!sessionToken) {
      return;
    }

    try {
      setAnsweringCardId(cardId);
      setToast(null);
      await answerSrs(sessionToken, cardId, rating);
      const queueData = await getSrsQueue(sessionToken);

      setReviewCards(Array.isArray(queueData) ? queueData : []);
      setRevealedCardId('');
      setSelectedCardId('');
      setToast({ type: 'success', text: `Card marked ${rating}.` });
    } catch (error) {
      setToast({
        type: 'error',
        text: getErrorText(error, 'Failed to save review answer.'),
      });
    } finally {
      setAnsweringCardId('');
    }
  };

  const handleSendChatMessage = async () => {
    if (!sessionToken || chatSending) {
      return;
    }

    const cleanText = chatText.trim();

    if (!cleanText) {
      setToast({ type: 'error', text: 'Type a message for Lina first.' });
      return;
    }

    const userMessage: ChatMessage = { role: 'user', content: cleanText };
    const nextMessages = [...chatMessages, userMessage];

    try {
      setChatSending(true);
      setChatText('');
      setToast(null);
      setChatMessages([...nextMessages, { role: 'assistant', content: 'Thinking...', isThinking: true }]);

      const history = chatMessages.slice(-8).map((message) => ({
        role: message.role,
        content: message.content,
      }));
      const response = await chatbot(sessionToken, cleanText, history, chatMode);

      setChatMessages([...nextMessages, { role: 'assistant', content: response.reply }]);
      if (response.isSimulated && response.modeMessage) {
        setToast({ type: 'info', text: response.modeMessage });
      }
    } catch (error) {
      setChatMessages(chatMessages);
      setChatText(cleanText);
      setToast({
        type: 'error',
        text: getErrorText(error, 'Lina Coach is unavailable right now.'),
      });
    } finally {
      setChatSending(false);
    }
  };

  const handleSaveProfile = async () => {
    if (!sessionToken) {
      return;
    }

    if (!profileForm.fullName.trim()) {
      setToast({ type: 'error', text: 'Full name is required.' });
      return;
    }

    try {
      setProfileSaving(true);
      setToast(null);
      await updateProfile(sessionToken, {
        ...profileForm,
        fullName: profileForm.fullName.trim(),
      });
      await refreshProfile();
      setToast({ type: 'success', text: 'Profile saved.' });
    } catch (error) {
      setToast({
        type: 'error',
        text: getErrorText(error, 'Failed to save profile.'),
      });
    } finally {
      setProfileSaving(false);
    }
  };

  const handleLogout = async () => {
    try {
      await logout();
      setToast({ type: 'info', text: 'Signed out.' });
    } catch (error) {
      setToast({
        type: 'error',
        text: getErrorText(error, 'Could not clear the session.'),
      });
    }
  };

  // Render helpers return each repeated UI region or tab view.
  // This keeps the final return statement from becoming impossible to scan.
  const renderToast = () => {
    if (!toast?.text) {
      return null;
    }

    const style =
      toast.type === 'success'
        ? styles.toastSuccess
        : toast.type === 'error'
          ? styles.toastError
          : styles.toastInfo;

    return (
      <View style={[styles.toast, style]}>
        <Text style={styles.toastText}>{toast.text}</Text>
      </View>
    );
  };

  const renderAuthScreen = () => (
    <View style={styles.authPanel}>
      <View style={styles.brandBlock}>
        <View style={styles.logoMark}>
          <Text style={styles.logoText}>LC</Text>
        </View>
        <Text style={styles.heroTitle}>LinguaCoach</Text>
        <Text style={styles.heroSubtitle}>Practice real conversations with Lina Coach.</Text>
      </View>

      {renderToast()}

      <View style={styles.card}>
        <OptionChips
          options={[
            { label: 'Login', value: 'login' },
            { label: 'Sign up', value: 'signup' },
            { label: 'Forgot', value: 'forgot' },
            { label: 'Reset', value: 'reset' },
          ]}
          value={authMode}
          onChange={setAuthMode}
        />

        {authMode === 'forgot' ? (
          <>
            <Field
              autoCapitalize="none"
              keyboardType="email-address"
              label="Email"
              value={resetEmail}
              onChangeText={setResetEmail}
              placeholder="jane@example.com"
            />
            <Text style={styles.mutedText}>
              If email delivery fails, use the demo token below.
            </Text>
            {demoResetToken ? (
              <View style={styles.demoTokenBox}>
                <Text style={styles.cardEyebrow}>Demo reset token</Text>
                <Text selectable style={styles.demoTokenText}>{demoResetToken}</Text>
                <ActionButton
                  label="Use token on Reset"
                  onPress={() => {
                    setResetToken(demoResetToken);
                    setAuthMode('reset');
                  }}
                  variant="secondary"
                />
              </View>
            ) : null}
          </>
        ) : authMode === 'reset' ? (
          <>
            <Field
              autoCapitalize="none"
              keyboardType="email-address"
              label="Email"
              value={resetEmail}
              onChangeText={setResetEmail}
              placeholder="jane@example.com"
            />
            <Field
              autoCapitalize="none"
              label="Reset token"
              value={resetToken}
              onChangeText={setResetToken}
              placeholder="Paste demo token or email token"
            />
            <Field
              label="New password"
              value={newPassword}
              onChangeText={setNewPassword}
              placeholder="Enter new password"
              secureTextEntry
            />
            <Field
              label="Confirm new password"
              value={confirmNewPassword}
              onChangeText={setConfirmNewPassword}
              placeholder="Repeat new password"
              secureTextEntry
            />
          </>
        ) : authMode === 'signup' ? (
          <>
            <Field label="Full name" value={fullName} onChangeText={setFullName} placeholder="Jane Doe" />
            <Field
              autoCapitalize="none"
              label="Username"
              value={username}
              onChangeText={setUsername}
              placeholder="janedoe"
            />
            <Field
              autoCapitalize="none"
              keyboardType="email-address"
              label="Email"
              value={email}
              onChangeText={setEmail}
              placeholder="jane@example.com"
            />
            <OptionChips
              label="Interface language"
              options={LANGUAGE_OPTIONS.slice(0, 3)}
              value={preferredLanguage}
              onChange={setPreferredLanguage}
            />
            <OptionChips
              label="Target language"
              options={LANGUAGE_OPTIONS.slice(0, 3)}
              value={targetLanguage}
              onChange={setTargetLanguage}
            />
            <OptionChips
              label="Level"
              options={CEFR_OPTIONS}
              value={cefrLevel}
              onChange={setCefrLevel}
            />
          </>
        ) : (
          <Field
            autoCapitalize="none"
            label="Email or username"
            value={identifier}
            onChangeText={setIdentifier}
            placeholder="jane@example.com"
          />
        )}

        {authMode === 'login' || authMode === 'signup' ? (
          <Field
            label="Password"
            value={password}
            onChangeText={setPassword}
            placeholder="Enter password"
            secureTextEntry
          />
        ) : null}

        {authMode === 'signup' ? (
          <>
            <Field
              label="Confirm password"
              value={confirmPassword}
              onChangeText={setConfirmPassword}
              placeholder="Repeat password"
              secureTextEntry
            />
            <SwitchRow
              label="Analytics consent"
              value={analyticsConsent}
              onValueChange={setAnalyticsConsent}
            />
            <SwitchRow
              label="Audio retention consent"
              value={audioRetentionConsent}
              onValueChange={setAudioRetentionConsent}
            />
          </>
        ) : null}

        <ActionButton
          disabled={authSubmitting}
          label={
            authSubmitting
              ? 'Working...'
              : authMode === 'login'
                ? 'Login'
                : authMode === 'signup'
                  ? 'Create account'
                  : authMode === 'forgot'
                    ? 'Send reset link'
                    : 'Reset password'
          }
          onPress={
            authMode === 'login'
              ? submitLogin
              : authMode === 'signup'
                ? submitSignup
                : authMode === 'forgot'
                  ? submitForgotPassword
                  : submitResetPassword
          }
        />

        {authMode === 'forgot' || authMode === 'reset' ? (
          <ActionButton label="Back to login" onPress={() => setAuthMode('login')} variant="ghost" />
        ) : null}
      </View>
    </View>
  );

  const renderStatCard = (label: string, value: string, tone: 'primary' | 'light' | 'soft') => (
    <View style={[styles.statCard, styles[`statCard_${tone}`]]}>
      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );

  const renderLessonCard = (item: LessonItem) => {
    const scenarioKey = item.scenarioKey || getScenarioKey(item);
    const activeSession = activeSessionByScenarioKey.get(scenarioKey);
    const isStarting = startingScenarioId === item.id;
    const vocabulary = splitList(item.vocabulary, 4);
    const statusLabel = item.isCompletedToday
      ? 'Completed today'
      : item.isUnlockedToday
        ? 'Unlocked'
        : 'Locked';

    return (
      <View key={scenarioKey || item.id} style={styles.lessonCard}>
        <View style={styles.lessonTopRow}>
          <View style={styles.lessonStep}>
            <Text style={styles.lessonStepText}>{item.order || 1}</Text>
          </View>
          <View style={styles.flexOne}>
            <Text style={styles.cardEyebrow}>{statusLabel}</Text>
            <Text style={styles.cardTitle}>{item.title}</Text>
            <Text style={styles.mutedText}>
              {getLanguageLabel(item.language)} - {getCefrLabel(item.cefrLevel)}
            </Text>
          </View>
        </View>

        {item.goals ? <Text style={styles.bodyText}>{item.goals}</Text> : null}

        {vocabulary.length > 0 ? (
          <View style={styles.tagRow}>
            {vocabulary.map((word) => (
              <Text key={word} style={styles.tag}>
                {word}
              </Text>
            ))}
          </View>
        ) : null}

        {item.isCompletedToday ? (
          <View style={styles.buttonRow}>
            {item.latestCompletedTodaySession ? (
              <ActionButton
                label={`Score ${getScoreLabel(item.latestCompletedTodaySession.overallScore)}`}
                onPress={() => openReviewSession(item.latestCompletedTodaySession?.sessionId || '')}
                variant="secondary"
              />
            ) : null}
            <ActionButton
              disabled={isStarting}
              label={isStarting ? 'Starting...' : 'Practice again'}
              onPress={() => handleStartScenario(item.id, true)}
            />
          </View>
        ) : activeSession ? (
          <ActionButton
            label="Continue practice"
            onPress={() => openPracticeSession(activeSession.sessionId)}
          />
        ) : item.isUnlockedToday ? (
          <ActionButton
            disabled={isStarting}
            label={isStarting ? 'Starting...' : 'Start practice'}
            onPress={() => handleStartScenario(item.id)}
          />
        ) : (
          <View style={styles.lockedNote}>
            <Text style={styles.mutedText}>
              Complete {item.previousTitle || 'the previous lesson'} today to unlock this.
            </Text>
          </View>
        )}
      </View>
    );
  };

  const renderLearnTab = () => (
    <View style={styles.screenStack}>
      <View style={styles.heroBand}>
        <Text style={styles.eyebrow}>Learner studio</Text>
        <Text style={[styles.screenTitle, isArabicInterface ? styles.rtlText : null]}>
          {t('welcomeBack')}, {learnerName}
        </Text>
        <Text style={styles.screenSubtitle}>
          {currentScenario
            ? `Next up: ${currentScenario.title}`
            : 'Choose a scenario and build your conversation habit.'}
        </Text>
        <View style={styles.badgeRow}>
          <Text style={styles.badge}>{getLanguageLabel(user?.targetLearningLanguage)}</Text>
          <Text style={styles.badge}>{getCefrLabel(user?.cefrSelfAssessment)}</Text>
          <Text style={styles.badge}>Lina Practice</Text>
        </View>
      </View>

      <View style={styles.statGrid}>
        {renderStatCard('Completed today', `${completedTodayCount}/${dailyPathItems.length || 0}`, 'primary')}
        {renderStatCard('This week', `${weeklyCompletedCount}`, 'light')}
        {renderStatCard('Review cards', `${reviewCards.length}`, 'soft')}
      </View>

      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.cardEyebrow}>Daily path</Text>
            <Text style={[styles.sectionTitle, isArabicInterface ? styles.rtlText : null]}>
              {t('todayLessons')}
            </Text>
          </View>
          {dashboardLoading ? <ActivityIndicator color="#5140C5" /> : null}
        </View>
        <View style={styles.progressTrack}>
          <View style={[styles.progressFill, { width: `${progressPercent}%` }]} />
        </View>
        <Text style={styles.mutedText}>{progressPercent}% complete today</Text>
      </View>

      {dailyPathItems.length === 0 ? (
        <View style={styles.emptyCard}>
          <Text style={styles.cardTitle}>No basic scenarios yet</Text>
          <Text style={styles.mutedText}>Scenarios from the operator portal will appear here.</Text>
        </View>
      ) : availableLessonItems.length > 0 ? (
        availableLessonItems.map(renderLessonCard)
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.cardTitle}>No available lessons right now</Text>
          <Text style={styles.mutedText}>Active and completed scenarios are shown in their own sections.</Text>
        </View>
      )}

      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.cardEyebrow}>{t('continuePractice')}</Text>
            <Text style={[styles.sectionTitle, isArabicInterface ? styles.rtlText : null]}>
              {t('activeSessions')}
            </Text>
          </View>
        </View>
      </View>
      {activeVisibleSessions.length > 0 ? (
        activeVisibleSessions.map(renderSessionCard)
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.mutedText}>{t('noActiveSessions')}</Text>
        </View>
      )}

      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.cardEyebrow}>Results</Text>
            <Text style={[styles.sectionTitle, isArabicInterface ? styles.rtlText : null]}>
              Completed Sessions
            </Text>
          </View>
        </View>
      </View>
      {completedVisibleSessions.length > 0 ? (
        completedVisibleSessions.map(renderSessionCard)
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.mutedText}>Completed sessions will appear here.</Text>
        </View>
      )}

      <View style={styles.card}>
        <View style={styles.sectionHeader}>
          <View>
            <Text style={styles.cardEyebrow}>{t('createPractice')}</Text>
            <Text style={[styles.sectionTitle, isArabicInterface ? styles.rtlText : null]}>
              {t('generateScenario')}
            </Text>
          </View>
          <Text style={styles.slotPill}>
            {activeCustomScenarioCount}/{MAX_ACTIVE_CUSTOM_SCENARIOS}
          </Text>
        </View>

        <OptionChips
          label={t('targetLanguage')}
          options={LANGUAGE_OPTIONS.slice(0, 3)}
          value={customScenario.targetLanguage}
          onChange={(value) => setCustomScenario((current) => ({ ...current, targetLanguage: value }))}
        />
        <OptionChips
          label={t('level')}
          options={CEFR_OPTIONS}
          value={customScenario.level}
          onChange={(value) => setCustomScenario((current) => ({ ...current, level: value }))}
        />
        <Field
          label={t('topic')}
          value={customScenario.topic}
          onChangeText={(value) => setCustomScenario((current) => ({ ...current, topic: value }))}
          placeholder="At the pharmacy"
        />
        <Field
          label={t('goal')}
          multiline
          value={customScenario.goal}
          onChangeText={(value) => setCustomScenario((current) => ({ ...current, goal: value }))}
          placeholder="Ask for medicine for a headache"
        />
        <ActionButton
          disabled={generatingScenario || !canGenerateCustomScenario}
          label={generatingScenario ? 'Generating...' : 'Generate and start'}
          onPress={handleGenerateScenario}
        />
      </View>
    </View>
  );

  const renderTranscript = () => (
    <View style={styles.chatStream}>
      {transcript.length === 0 && !practiceSubmitting ? (
        <View style={styles.emptyCard}>
          <Text style={styles.cardTitle}>Start practicing with Lina</Text>
          <Text style={styles.mutedText}>Type your first line and Lina will continue the roleplay.</Text>
        </View>
      ) : (
        transcript.map((item, index) => {
          const isLearner = item.speaker.toLowerCase() === 'learner';

          return (
            <View key={item.utteranceId || index}>
              <View style={[styles.messageRow, isLearner ? styles.messageRowLearner : null]}>
                <View style={[styles.messageBubble, isLearner ? styles.learnerBubble : styles.coachBubble]}>
                  <Text style={styles.messageSpeaker}>{isLearner ? learnerName : 'Lina Coach'}</Text>
                  <Text style={styles.messageText}>{item.text}</Text>
                </View>
              </View>

              {isLearner && latestCorrection?.originalText === item.text ? (
                <View style={styles.tipCard}>
                  <Text style={styles.cardEyebrow}>Quick tip</Text>
                  {latestCorrection.correctedText ? (
                    <Text style={styles.bodyText}>Better: {latestCorrection.correctedText}</Text>
                  ) : null}
                  {latestCorrection.note ? (
                    <Text style={styles.mutedText}>Tip: {latestCorrection.note}</Text>
                  ) : null}
                  {latestCorrection.reviewCardCreated ? (
                    <Text style={styles.successText}>Added to review cards</Text>
                  ) : null}
                </View>
              ) : null}
            </View>
          );
        })
      )}
    </View>
  );

  const renderPracticeTab = () => {
    if (!activePracticeSessionId) {
      return (
        <View style={styles.screenStack}>
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{t('continuePractice')}</Text>
            <Text style={styles.mutedText}>Open an active session or start a lesson from Home.</Text>
          </View>
          {activeVisibleSessions.length > 0 ? (
            activeVisibleSessions.map((session) => renderSessionCard(session))
          ) : (
            <View style={styles.emptyCard}>
              <Text style={styles.cardTitle}>No active sessions</Text>
              <Text style={styles.mutedText}>Start one of today&apos;s lessons when you are ready.</Text>
            </View>
          )}
        </View>
      );
    }

    return (
      <View style={styles.screenStack}>
        {practiceLoading ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator color="#5140C5" />
            <Text style={styles.mutedText}>Loading practice session...</Text>
          </View>
        ) : practiceDetails ? (
          <>
            <View style={styles.card}>
              <Text style={styles.cardEyebrow}>Live practice with Lina</Text>
              <Text style={styles.sectionTitle}>{practiceDetails.scenarioTitle}</Text>
              <Text style={styles.mutedText}>
                {getLanguageLabel(practiceDetails.language)} - {getCefrLabel(practiceDetails.cefrLevel)} -{' '}
                {transcript.length} turns
              </Text>

              {selectedScenarioForPractice?.goals ? (
                <Text style={styles.bodyText}>{selectedScenarioForPractice.goals}</Text>
              ) : null}
            </View>

            {renderTranscript()}

            <View style={styles.card}>
              <View style={styles.voiceButtonRow}>
                <ActionButton
                  disabled={voiceListening || practiceSubmitting}
                  label={voiceListening ? 'Listening...' : 'Speak'}
                  onPress={handleStartVoiceInput}
                  variant="secondary"
                  style={styles.voiceButton}
                />
                <ActionButton
                  disabled={!voiceListening}
                  label="Stop Listening"
                  onPress={handleStopVoiceInput}
                  variant="ghost"
                  style={styles.voiceButton}
                />
                <ActionButton
                  label="Play Lina's Reply"
                  onPress={handlePlayLinaReply}
                  variant="ghost"
                  style={styles.voiceButton}
                />
              </View>
              {!voiceAvailable ? (
                <Text style={styles.mutedText}>
                  Voice is available in supported browsers. You can type your answer here.
                </Text>
              ) : null}
              <Field
                label="Your response"
                multiline
                value={practiceText}
                onChangeText={setPracticeText}
                placeholder="Type your next line..."
              />
              <View style={styles.buttonRow}>
                <ActionButton
                  disabled={practiceSubmitting || !practiceText.trim()}
                  label={practiceSubmitting ? 'Lina is thinking...' : 'Ask Lina'}
                  onPress={handleSubmitPracticeTurn}
                />
                <ActionButton
                  disabled={practiceSubmitting}
                  label="Complete"
                  onPress={handleCompletePractice}
                  variant="secondary"
                />
              </View>
            </View>

            <View style={styles.practiceFooterAction}>
              <ActionButton
                label={t('backToHome')}
                onPress={() => setSelectedTab('learn')}
                variant="secondary"
              />
            </View>
          </>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.cardTitle}>Practice unavailable</Text>
            <Text style={styles.mutedText}>Open a session again from Home or Sessions.</Text>
          </View>
        )}
      </View>
    );
  };

  const getScenarioForSession = (session: PracticeHistoryItem) =>
    uniqueScenarios.find(
      (scenario) =>
        scenario.id === session.scenarioId ||
        getScenarioTitleKey(scenario) === getScenarioTitleKey(session),
    );

  const renderSessionCard = (session: PracticeHistoryItem) => {
    const scenario = getScenarioForSession(session);
    const completed = session.isCompleted;

    return (
      <Pressable
        key={session.sessionId}
        onPress={() =>
          completed
            ? openReviewSession(session.sessionId)
            : openPracticeSession(session.sessionId)
        }
        style={({ pressed }) => [styles.sessionCard, pressed ? styles.buttonPressed : null]}>
        <View style={styles.sessionCardTop}>
          <View style={styles.flexOne}>
            <View style={styles.badgeRow}>
              <Text style={[styles.statusBadge, completed ? styles.statusBadgeDone : styles.statusBadgeActive]}>
                {completed ? 'Completed' : 'In Progress'}
              </Text>
              {scenario?.language ? (
                <Text style={styles.badge}>{getLanguageLabel(scenario.language)}</Text>
              ) : null}
              {scenario?.cefrLevel ? <Text style={styles.badge}>{getCefrLabel(scenario.cefrLevel)}</Text> : null}
            </View>
            <Text style={styles.cardTitle}>{session.scenarioTitle}</Text>
            <Text style={styles.mutedText}>
              {completed ? 'Finished' : 'Started'} {formatDate(session.endedAt || session.startedAt)}
            </Text>
          </View>
          {completed ? (
            <View style={styles.scoreBadge}>
              <Text style={styles.scoreLabel}>Score</Text>
              <Text style={styles.scoreValue}>{getScoreLabel(session.overallScore)}</Text>
            </View>
          ) : null}
        </View>
        <ActionButton
          label={completed ? 'View Results' : t('continuePractice')}
          onPress={() =>
            completed
              ? openReviewSession(session.sessionId)
              : openPracticeSession(session.sessionId)
          }
          variant={completed ? 'secondary' : 'primary'}
        />
      </Pressable>
    );
  };

  const renderSessionReview = () => {
    if (!reviewSessionId) {
      return null;
    }

    return (
      <View style={styles.screenStack}>
        <ActionButton
          label="Back to session list"
          onPress={() => {
            setReviewSessionId(null);
            setReviewDetails(null);
            setReviewCorrections([]);
          }}
          variant="ghost"
        />

        {reviewLoading ? (
          <View style={styles.loadingCard}>
            <ActivityIndicator color="#5140C5" />
            <Text style={styles.mutedText}>Loading results...</Text>
          </View>
        ) : reviewDetails ? (
          <>
            <View style={styles.reviewHero}>
              <Text style={styles.cardEyebrow}>Lesson results</Text>
              <Text style={styles.reviewScore}>{getScoreLabel(reviewDetails.overallScore)}</Text>
              <Text style={styles.sectionTitle}>{reviewDetails.scenarioTitle}</Text>
              <Text style={styles.mutedText}>
                {reviewDetails.isCompleted ? 'Completed' : 'In progress'} - Started{' '}
                {formatDateTime(reviewDetails.startedAt)}
              </Text>
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Corrections</Text>
              {reviewCorrections.length === 0 ? (
                <Text style={styles.mutedText}>No corrections saved for this session.</Text>
              ) : (
                reviewCorrections.slice(0, 6).map((correction) => (
                  <View key={correction.correctionId} style={styles.correctionCard}>
                    <Text style={styles.cardEyebrow}>{correction.correctionType || 'Correction'}</Text>
                    <Text style={styles.bodyText}>Original: {correction.sourceText}</Text>
                    <Text style={styles.bodyText}>Better: {correction.correctedText}</Text>
                    <Text style={styles.mutedText}>{correction.explanation}</Text>
                  </View>
                ))
              )}
            </View>

            <ActionButton
              label="Review cards"
              onPress={() => setSelectedTab('review')}
              variant="secondary"
            />
          </>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.cardTitle}>No result selected</Text>
          </View>
        )}
      </View>
    );
  };

  const renderSessionsTab = () => {
    if (reviewSessionId) {
      return renderSessionReview();
    }

    const displayedSessions =
      sessionFilter === 'active'
        ? activeVisibleSessions
        : sessionFilter === 'completed'
          ? completedVisibleSessions
          : getLatestSessionsByScenario(sessions);
    const emptyText =
      sessionFilter === 'active'
        ? 'No active sessions right now.'
        : sessionFilter === 'completed'
          ? 'Completed sessions will appear here.'
          : 'No sessions yet. Start a lesson from Home.';

    return (
      <View style={styles.screenStack}>
        <View style={styles.sessionsHeaderCard}>
          <Text style={styles.sectionTitle}>Sessions</Text>
          <Text style={styles.mutedText}>Review your active and completed practice.</Text>
          <View style={styles.statGrid}>
            {renderStatCard('Active', `${activeVisibleSessions.length}`, 'primary')}
            {renderStatCard('Completed', `${completedVisibleSessions.length}`, 'light')}
            {renderStatCard('Average', averageCompletedScore, 'soft')}
          </View>
        </View>

        <View style={styles.segmentedTabs}>
          {[
            { label: 'Active', value: 'active' as const },
            { label: 'Completed', value: 'completed' as const },
            { label: 'All', value: 'all' as const },
          ].map((item) => {
            const selected = sessionFilter === item.value;

            return (
              <Pressable
                accessibilityRole="button"
                key={item.value}
                onPress={() => setSessionFilter(item.value)}
                style={[styles.segmentedTab, selected ? styles.segmentedTabActive : null]}>
                <Text style={[styles.segmentedTabText, selected ? styles.segmentedTabTextActive : null]}>
                  {item.label}
                </Text>
              </Pressable>
            );
          })}
        </View>

        {displayedSessions.length > 0 ? (
          displayedSessions.map(renderSessionCard)
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.cardTitle}>
              {sessionFilter === 'all' ? 'No sessions yet' : 'Nothing here yet'}
            </Text>
            <Text style={styles.mutedText}>{emptyText}</Text>
          </View>
        )}
      </View>
    );
  };

  const renderReviewTab = () => {
    const selectedCardIndex = selectedReviewCard
      ? reviewCards.findIndex((card) => card.cardId === selectedReviewCard.cardId)
      : -1;
    const reviewProgress =
      reviewCards.length > 0 && selectedCardIndex >= 0
        ? Math.round(((selectedCardIndex + 1) / reviewCards.length) * 100)
        : 0;
    const revealed = Boolean(selectedReviewCard && revealedCardId === selectedReviewCard.cardId);

    return (
      <View style={styles.screenStack}>
        <View style={styles.card}>
          <Text style={styles.cardEyebrow}>Practice hub</Text>
          <Text style={styles.sectionTitle}>
            {reviewCards.length} due card{reviewCards.length === 1 ? '' : 's'}
          </Text>
          <View style={styles.progressTrack}>
            <View style={[styles.progressFillCoral, { width: `${reviewProgress}%` }]} />
          </View>
        </View>

        {!selectedReviewCard ? (
          <View style={styles.emptyCard}>
            <Text style={styles.cardTitle}>All caught up</Text>
            <Text style={styles.mutedText}>No due review cards right now.</Text>
          </View>
        ) : (
          <>
            <View style={styles.practiceCard}>
              <Text style={styles.cardEyebrow}>Prompt</Text>
              <Text style={styles.practiceFront}>{selectedReviewCard.frontText}</Text>

              {!revealed ? (
                <ActionButton
                  label="Reveal answer"
                  onPress={() => setRevealedCardId(selectedReviewCard.cardId)}
                />
              ) : (
                <>
                  <View style={styles.answerBox}>
                    <Text style={styles.cardEyebrow}>Answer</Text>
                    <Text style={styles.bodyText}>{selectedReviewCard.backText}</Text>
                  </View>
                  <View style={styles.ratingRow}>
                    {(['Again', 'Good', 'Easy'] as const).map((rating) => (
                      <ActionButton
                        key={rating}
                        disabled={answeringCardId === selectedReviewCard.cardId}
                        label={rating}
                        onPress={() => handleAnswerCard(selectedReviewCard.cardId, rating)}
                        variant={rating === 'Easy' ? 'primary' : 'secondary'}
                        style={styles.ratingButton}
                      />
                    ))}
                  </View>
                </>
              )}
            </View>

            <View style={styles.card}>
              <Text style={styles.sectionTitle}>Queue</Text>
              {reviewCards.map((card, index) => (
                <Pressable
                  key={card.cardId}
                  onPress={() => {
                    setSelectedCardId(card.cardId);
                    setRevealedCardId('');
                  }}
                  style={[
                    styles.queueCard,
                    selectedReviewCard.cardId === card.cardId ? styles.queueCardActive : null,
                  ]}>
                  <Text style={styles.cardEyebrow}>Card {index + 1}</Text>
                  <Text style={styles.queueText} numberOfLines={2}>
                    {card.frontText}
                  </Text>
                </Pressable>
              ))}
            </View>
          </>
        )}
      </View>
    );
  };

  const renderLinaTab = () => (
    <View style={styles.screenStack}>
      <View style={styles.card}>
        <Text style={styles.cardEyebrow}>Lina Coach</Text>
        <Text style={styles.sectionTitle}>Ask for language help</Text>
        <Text style={styles.mutedText}>{chatMode === "conversation" ? "Conversation mode" : "Language help mode"}</Text>
        <Text style={styles.mutedText}>
          {getLanguageLabel(user?.targetLearningLanguage)} - {getCefrLabel(user?.cefrSelfAssessment)}
        </Text>
      </View>

      <View style={styles.chatStream}>
        {chatMessages.map((message, index) => {
          const isLearner = message.role === 'user';

          return (
            <View
              key={`${message.role}-${index}`}
              style={[styles.messageRow, isLearner ? styles.messageRowLearner : null]}>
              <View style={[styles.messageBubble, isLearner ? styles.learnerBubble : styles.coachBubble]}>
                <Text style={styles.messageSpeaker}>{isLearner ? learnerName : 'Lina Coach'}</Text>
                <Text style={styles.messageText}>{message.content}</Text>
              </View>
            </View>
          );
        })}
      </View>

      <View style={styles.card}>
        <View style={styles.promptRow}>
          {[
            'Practice a conversation',
            'Explain grammar',
            'Give useful phrases',
          ].map((prompt) => (
            <Pressable
              key={prompt}
              onPress={() => {
                const lang = user?.targetLearningLanguage ? getLanguageLabel(user.targetLearningLanguage) : 'my target language';
                const isConversation = prompt === 'Practice a conversation';
                setChatMode(isConversation ? 'conversation' : 'help');
                setChatText(isConversation
                  ? `Start a short conversation with me in ${lang}. Ask one question and wait for my response.`
                  : prompt === 'Explain grammar'
                    ? `Explain a useful ${lang} grammar rule at my level, with two examples.`
                    : `Teach me three useful ${lang} phrases with their meanings.`);
              }}
              style={({ pressed }) => [styles.promptChip, pressed ? styles.buttonPressed : null]}>
              <Text style={styles.promptChipText}>{prompt}</Text>
            </Pressable>
          ))}
        </View>
        <Field
          label="Message"
          multiline
          value={chatText}
          onChangeText={setChatText}
          placeholder="Ask Lina for a phrase, example, or short practice..."
        />
        <ActionButton
          disabled={chatSending || !chatText.trim()}
          label={chatSending ? 'Sending...' : 'Ask Lina'}
          onPress={handleSendChatMessage}
        />
      </View>
    </View>
  );

  const renderProfileTab = () => (
    <View style={styles.screenStack}>
      <View style={styles.profileHero}>
        <View style={styles.profileAvatar}>
          <Text style={styles.profileAvatarText}>
            {(profileForm.fullName || user?.username || 'LC')
              .split(' ')
              .filter(Boolean)
              .slice(0, 2)
              .map((part) => part[0]?.toUpperCase())
              .join('') || 'LC'}
          </Text>
        </View>
        <View style={styles.flexOne}>
          <Text style={styles.sectionTitle}>{profileForm.fullName || user?.username}</Text>
          <Text style={styles.mutedText}>{user?.email}</Text>
          <View style={styles.badgeRow}>
            <Text style={styles.badge}>{getLanguageLabel(profileForm.targetLearningLanguage)}</Text>
            <Text style={styles.badge}>{getCefrLabel(profileForm.cefrSelfAssessment)}</Text>
          </View>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Account</Text>
        <Field
          label="Full name"
          value={profileForm.fullName}
          onChangeText={(value) => setProfileForm((current) => ({ ...current, fullName: value }))}
        />
        <View style={styles.readOnlyRow}>
          <Text style={styles.fieldLabel}>Username</Text>
          <Text style={styles.readOnlyText}>{user?.username}</Text>
        </View>
        <View style={styles.readOnlyRow}>
          <Text style={styles.fieldLabel}>Email</Text>
          <Text style={styles.readOnlyText}>{user?.email}</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Learning setup</Text>
        {profileForm.preferredInterfaceLanguage === 3 ? (
          <View style={styles.infoNote}>
            <Text style={styles.mutedText}>{t('interfaceNote')}</Text>
          </View>
        ) : null}
        <OptionChips
          label="Interface language"
          options={LANGUAGE_OPTIONS.slice(0, 3)}
          value={profileForm.preferredInterfaceLanguage}
          onChange={(value) =>
            setProfileForm((current) => ({ ...current, preferredInterfaceLanguage: value }))
          }
        />
        <OptionChips
          label="Target language"
          options={LANGUAGE_OPTIONS.slice(0, 3)}
          value={profileForm.targetLearningLanguage}
          onChange={(value) =>
            setProfileForm((current) => ({ ...current, targetLearningLanguage: value }))
          }
        />
        <OptionChips
          label="Level"
          options={CEFR_OPTIONS}
          value={profileForm.cefrSelfAssessment}
          onChange={(value) =>
            setProfileForm((current) => ({ ...current, cefrSelfAssessment: value }))
          }
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>Privacy</Text>
        <SwitchRow
          label="Analytics consent"
          value={profileForm.analyticsConsent}
          onValueChange={(value) =>
            setProfileForm((current) => ({ ...current, analyticsConsent: value }))
          }
        />
        <SwitchRow
          label="Audio retention consent"
          value={profileForm.audioRetentionConsent}
          onValueChange={(value) =>
            setProfileForm((current) => ({ ...current, audioRetentionConsent: value }))
          }
        />
      </View>

      <View style={styles.buttonRow}>
        <ActionButton
          disabled={profileSaving}
          label={profileSaving ? 'Saving...' : 'Save profile'}
          onPress={handleSaveProfile}
        />
        <ActionButton label="Logout" onPress={handleLogout} variant="danger" />
      </View>
    </View>
  );

  const renderSelectedTab = () => {
    switch (selectedTab) {
      case 'practice':
        return renderPracticeTab();
      case 'sessions':
        return renderSessionsTab();
      case 'review':
        return renderReviewTab();
      case 'lina':
        return renderLinaTab();
      case 'profile':
        return renderProfileTab();
      case 'conversations':
        return renderLearnTab();
      case 'learn':
      default:
        return <Journey key={user?.id || 'guest'} profile={user?.id || 'guest'} name={learnerName} language={getLanguageLabel(user?.targetLearningLanguage)} interfaceLanguage={interfaceLanguage} onConversations={()=>setSelectedTab('conversations')} onCoach={()=>setSelectedTab('lina')} onScrollTop={()=>journeyScrollRef.current?.scrollTo({y:0,animated:true})} />;
    }
  };

  // While AuthContext checks stored credentials, show a stable loading screen.
  if (authLoading) {
    return (
      <InterfaceLanguageContext.Provider value={interfaceLanguage}>
        <SafeAreaView
          edges={['top', 'left', 'right']}
          style={[styles.safeArea, { direction: isArabicInterface ? 'rtl' : 'ltr' }]}>
          <StatusBar style="dark" />
          <View style={styles.centerScreen}>
            <ActivityIndicator size="large" color="#5140C5" />
            <Text style={styles.mutedText}>Loading LinguaCoach...</Text>
          </View>
        </SafeAreaView>
      </InterfaceLanguageContext.Provider>
    );
  }

  // Final screen shell. The bottom nav is only visible after login,
  // while the auth screen is shown when there is no session token.
  return (
    <InterfaceLanguageContext.Provider value={interfaceLanguage}>
      <SafeAreaView
        edges={['top', 'left', 'right']}
        style={[styles.safeArea, { direction: isArabicInterface ? 'rtl' : 'ltr' }]}>
        <StatusBar style="dark" />
        <KeyboardAvoidingView
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={0}
          style={styles.keyboardAvoiding}>
            <View style={styles.shell} onTouchStart={Keyboard.dismiss}>
              <ScrollView
                ref={journeyScrollRef}
                decelerationRate="normal"
                keyboardDismissMode="on-drag"
                keyboardShouldPersistTaps="handled"
                removeClippedSubviews={Platform.OS === 'android'}
                scrollEventThrottle={16}
                refreshControl={
                  sessionToken ? (
                    <RefreshControl
                      refreshing={refreshing}
                      onRefresh={handleRefresh}
                      tintColor="#5140C5"
                    />
                  ) : undefined
                }
                showsVerticalScrollIndicator={false}
                style={styles.scrollView}
                contentContainerStyle={[
                  styles.contentContainer,
                  sessionToken ? styles.contentWithBottomNav : null,
                ]}>
                {sessionToken ? (
                  <>
                    <View style={styles.topBar}>
                      <View>
                        <Text style={styles.brandLabel}>LinguaCoach</Text>
                        <Text style={styles.topBarTitle}>
                          {selectedTab === 'practice'
                            ? t('practice')
                            : t(navItems.find((item) => item.key === selectedTab)?.labelKey || 'home')}
                        </Text>
                      </View>
                      <View style={styles.topBarBadge}>
                        <Text style={styles.topBarBadgeText}>{reviewCards.length} due</Text>
                      </View>
                    </View>

                    {renderToast()}
                    {renderSelectedTab()}
                  </>
                ) : (
                  renderAuthScreen()
                )}
              </ScrollView>

              {sessionToken && !keyboardOpen ? (
                <View
                  style={[
                    styles.bottomNav,
                    { paddingBottom: Math.max(insets.bottom, 8) },
                  ]}>
                  {navItems.map((item) => {
                    const selected = selectedTab === item.key;
                    const iconColor = selected ? '#27243F' : '#FFFFFF';

                    return (
                      <Pressable
                        accessibilityRole="button"
                        key={item.key}
                        onPress={() => setSelectedTab(item.key)}
                        style={[styles.navItem, selected ? styles.navItemActive : null]}>
                        <SymbolView
                          name={NAV_ICON_NAMES[item.key]}
                          size={20}
                          tintColor={iconColor}
                        />
                        <Text
                          adjustsFontSizeToFit
                          minimumFontScale={0.75}
                          numberOfLines={1}
                          style={[
                            styles.navLabel,
                            { fontSize: navFontSize },
                            selected ? styles.navLabelActive : null,
                          ]}>
                          {t(item.labelKey)}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>
              ) : null}
            </View>
        </KeyboardAvoidingView>
      </SafeAreaView>
    </InterfaceLanguageContext.Provider>
  );
}

// Centralized React Native styles for this screen.
// Style names mirror the JSX areas they belong to so modifications are easier to find.
const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: '#F6F5FA',
  },
  keyboardAvoiding: {
    flex: 1,
  },
  shell: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  contentContainer: {
    padding: 18,
    gap: 16,
  },
  contentWithBottomNav: {
    paddingBottom: 18,
  },
  centerScreen: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 12,
    padding: 24,
  },
  authPanel: {
    gap: 18,
  },
  brandBlock: {
    gap: 10,
    paddingTop: 28,
  },
  logoMark: {
    width: 52,
    height: 52,
    borderRadius: 8,
    backgroundColor: '#27243F',
    alignItems: 'center',
    justifyContent: 'center',
  },
  logoText: {
    color: '#FFFFFF',
    fontWeight: '800',
    fontSize: 18,
  },
  heroTitle: {
    color: '#27243F',
    fontSize: 34,
    lineHeight: 40,
    fontWeight: '800',
  },
  heroSubtitle: {
    color: '#6B5A7A',
    fontSize: 16,
    lineHeight: 23,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  brandLabel: {
    color: '#5140C5',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  topBarTitle: {
    color: '#27243F',
    fontSize: 30,
    lineHeight: 36,
    fontWeight: '800',
  },
  topBarBadge: {
    borderRadius: 8,
    backgroundColor: '#EEE7FF',
    borderWidth: 1,
    borderColor: '#E7DDFB',
    paddingHorizontal: 10,
    paddingVertical: 7,
  },
  topBarBadgeText: {
    color: '#4937B6',
    fontWeight: '800',
  },
  screenStack: {
    gap: 14,
  },
  rtlText: {
    textAlign: 'right',
  },
  heroBand: {
    backgroundColor: '#27243F',
    borderRadius: 8,
    padding: 18,
    gap: 10,
  },
  eyebrow: {
    color: '#8B5CF6',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  screenTitle: {
    color: '#FFFFFF',
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '800',
  },
  screenSubtitle: {
    color: '#EEE7FF',
    fontSize: 15,
    lineHeight: 22,
  },
  card: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E7DDFB',
    padding: 16,
    gap: 13,
  },
  lessonCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E7DDFB',
    padding: 16,
    gap: 12,
  },
  lessonTopRow: {
    flexDirection: 'row',
    gap: 12,
    alignItems: 'flex-start',
  },
  lessonStep: {
    width: 36,
    height: 36,
    borderRadius: 8,
    backgroundColor: '#5140C5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  lessonStepText: {
    color: '#FFFFFF',
    fontWeight: '800',
  },
  flexOne: {
    flex: 1,
  },
  sectionHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  sectionTitle: {
    color: '#27243F',
    fontSize: 22,
    lineHeight: 28,
    fontWeight: '800',
  },
  sectionInlineTitle: {
    color: '#27243F',
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '800',
    marginTop: 4,
  },
  cardTitle: {
    color: '#27243F',
    fontSize: 18,
    lineHeight: 24,
    fontWeight: '800',
  },
  cardEyebrow: {
    color: '#5140C5',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  bodyText: {
    color: '#27243F',
    fontSize: 15,
    lineHeight: 22,
  },
  mutedText: {
    color: '#6B5A7A',
    fontSize: 14,
    lineHeight: 20,
  },
  successText: {
    color: '#22C55E',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '800',
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  badge: {
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#EEE7FF',
    color: '#4937B6',
    paddingHorizontal: 9,
    paddingVertical: 5,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '800',
  },
  statGrid: {
    flexDirection: 'row',
    gap: 10,
  },
  statCard: {
    flex: 1,
    borderRadius: 8,
    padding: 12,
    minHeight: 86,
    justifyContent: 'space-between',
    borderWidth: 1,
  },
  statCard_primary: {
    backgroundColor: '#EEE7FF',
    borderColor: '#E7DDFB',
  },
  statCard_light: {
    backgroundColor: '#F6F5FA',
    borderColor: '#E7DDFB',
  },
  statCard_soft: {
    backgroundColor: '#EEE7FF',
    borderColor: '#E7DDFB',
  },
  statValue: {
    color: '#27243F',
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '900',
  },
  statLabel: {
    color: '#6B5A7A',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
  },
  progressTrack: {
    height: 10,
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#E7DDFB',
  },
  progressFill: {
    height: '100%',
    borderRadius: 8,
    backgroundColor: '#5140C5',
  },
  progressFillCoral: {
    height: '100%',
    borderRadius: 8,
    backgroundColor: '#8B5CF6',
  },
  tagRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  tag: {
    borderRadius: 8,
    overflow: 'hidden',
    backgroundColor: '#F6F5FA',
    color: '#27243F',
    paddingHorizontal: 8,
    paddingVertical: 5,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '700',
  },
  lockedNote: {
    borderRadius: 8,
    backgroundColor: '#F6F5FA',
    padding: 12,
  },
  demoTokenBox: {
    borderRadius: 8,
    backgroundColor: '#F6F5FA',
    borderWidth: 1,
    borderColor: '#E7DDFB',
    padding: 12,
    gap: 8,
  },
  demoTokenText: {
    color: '#27243F',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '800',
  },
  infoNote: {
    borderRadius: 8,
    backgroundColor: '#F6F5FA',
    borderWidth: 1,
    borderColor: '#E7DDFB',
    padding: 12,
  },
  slotPill: {
    color: '#5140C5',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '900',
  },
  fieldGroup: {
    gap: 7,
  },
  fieldLabel: {
    color: '#27243F',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '800',
  },
  input: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E7DDFB',
    backgroundColor: '#FFFFFF',
    color: '#27243F',
    minHeight: 46,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    lineHeight: 21,
  },
  textArea: {
    minHeight: 104,
  },
  chipRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  choiceChip: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E7DDFB',
    backgroundColor: '#FFFFFF',
    paddingHorizontal: 11,
    paddingVertical: 8,
  },
  choiceChipActive: {
    borderColor: '#5140C5',
    backgroundColor: '#EEE7FF',
  },
  choiceChipText: {
    color: '#6B5A7A',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '800',
  },
  choiceChipTextActive: {
    color: '#4937B6',
  },
  switchRow: {
    minHeight: 48,
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E7DDFB',
    paddingHorizontal: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 12,
  },
  switchLabel: {
    color: '#27243F',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
  },
  button: {
    minHeight: 46,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 14,
    paddingVertical: 11,
    borderWidth: 1,
  },
  buttonPrimary: {
    backgroundColor: '#5140C5',
    borderColor: '#5140C5',
  },
  buttonSecondary: {
    backgroundColor: '#EEE7FF',
    borderColor: '#E7DDFB',
  },
  buttonGhost: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E7DDFB',
  },
  buttonDanger: {
    backgroundColor: '#EF4444',
    borderColor: '#EF4444',
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  buttonPressed: {
    opacity: 0.72,
  },
  buttonText: {
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '900',
  },
  buttonTextLight: {
    color: '#FFFFFF',
  },
  buttonTextDark: {
    color: '#27243F',
  },
  buttonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  voiceButtonRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  voiceButton: {
    flexGrow: 1,
  },
  practiceFooterAction: {
    marginTop: 4,
  },
  emptyCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E7DDFB',
    padding: 16,
    gap: 7,
  },
  loadingCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E7DDFB',
    padding: 18,
    gap: 10,
    alignItems: 'center',
  },
  sessionsHeaderCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E7DDFB',
    padding: 16,
    gap: 14,
  },
  segmentedTabs: {
    flexDirection: 'row',
    borderRadius: 8,
    backgroundColor: '#EEE7FF',
    borderWidth: 1,
    borderColor: '#E7DDFB',
    padding: 4,
    gap: 4,
  },
  segmentedTab: {
    flex: 1,
    minHeight: 42,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  segmentedTabActive: {
    backgroundColor: '#5140C5',
  },
  segmentedTabText: {
    color: '#4937B6',
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '900',
  },
  segmentedTabTextActive: {
    color: '#FFFFFF',
  },
  sessionCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E7DDFB',
    padding: 16,
    gap: 12,
  },
  sessionCardTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 12,
  },
  statusBadge: {
    borderRadius: 8,
    overflow: 'hidden',
    paddingHorizontal: 9,
    paddingVertical: 5,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '900',
  },
  statusBadgeActive: {
    backgroundColor: '#FEF3C7',
    color: '#92400E',
  },
  statusBadgeDone: {
    backgroundColor: '#DCFCE7',
    color: '#166534',
  },
  scoreBadge: {
    borderRadius: 8,
    backgroundColor: '#27243F',
    paddingHorizontal: 10,
    paddingVertical: 8,
    minWidth: 72,
    alignItems: 'center',
  },
  scoreLabel: {
    color: '#E7DDFB',
    fontSize: 11,
    lineHeight: 14,
    fontWeight: '800',
    textTransform: 'uppercase',
  },
  scoreValue: {
    color: '#FFFFFF',
    fontSize: 18,
    lineHeight: 22,
    fontWeight: '900',
  },
  linkText: {
    color: '#5140C5',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '900',
  },
  chatStream: {
    gap: 10,
  },
  messageRow: {
    flexDirection: 'row',
  },
  messageRowLearner: {
    justifyContent: 'flex-end',
  },
  messageBubble: {
    maxWidth: '86%',
    borderRadius: 8,
    padding: 12,
    gap: 4,
    borderWidth: 1,
  },
  learnerBubble: {
    backgroundColor: '#EEE7FF',
    borderColor: '#E7DDFB',
  },
  coachBubble: {
    backgroundColor: '#FFFFFF',
    borderColor: '#E7DDFB',
  },
  messageSpeaker: {
    color: '#27243F',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '900',
  },
  messageText: {
    color: '#27243F',
    fontSize: 15,
    lineHeight: 22,
  },
  tipCard: {
    marginTop: 4,
    marginLeft: 18,
    marginRight: 18,
    borderRadius: 8,
    backgroundColor: '#EEE7FF',
    borderWidth: 1,
    borderColor: '#E7DDFB',
    padding: 12,
    gap: 6,
  },
  reviewHero: {
    backgroundColor: '#27243F',
    borderRadius: 8,
    padding: 18,
    gap: 8,
  },
  reviewScore: {
    color: '#8B5CF6',
    fontSize: 48,
    lineHeight: 54,
    fontWeight: '900',
  },
  correctionCard: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E7DDFB',
    backgroundColor: '#FFFFFF',
    padding: 12,
    gap: 6,
  },
  practiceCard: {
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E7DDFB',
    padding: 18,
    gap: 14,
  },
  practiceFront: {
    color: '#27243F',
    fontSize: 24,
    lineHeight: 31,
    fontWeight: '900',
  },
  answerBox: {
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E7DDFB',
    padding: 12,
    gap: 5,
  },
  ratingRow: {
    flexDirection: 'row',
    gap: 8,
  },
  ratingButton: {
    flex: 1,
  },
  queueCard: {
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E7DDFB',
    backgroundColor: '#FFFFFF',
    padding: 12,
    gap: 4,
  },
  queueCardActive: {
    borderColor: '#5140C5',
    backgroundColor: '#EEE7FF',
  },
  queueText: {
    color: '#27243F',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
  },
  promptRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
  },
  promptChip: {
    borderRadius: 8,
    backgroundColor: '#EEE7FF',
    borderWidth: 1,
    borderColor: '#E7DDFB',
    paddingHorizontal: 10,
    paddingVertical: 8,
  },
  promptChipText: {
    color: '#4937B6',
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '900',
  },
  profileHero: {
    flexDirection: 'row',
    gap: 14,
    alignItems: 'center',
    backgroundColor: '#FFFFFF',
    borderRadius: 8,
    borderWidth: 1,
    borderColor: '#E7DDFB',
    padding: 16,
  },
  profileAvatar: {
    width: 64,
    height: 64,
    borderRadius: 8,
    backgroundColor: '#5140C5',
    alignItems: 'center',
    justifyContent: 'center',
  },
  profileAvatarText: {
    color: '#FFFFFF',
    fontSize: 20,
    lineHeight: 24,
    fontWeight: '900',
  },
  readOnlyRow: {
    borderRadius: 8,
    backgroundColor: '#FFFFFF',
    borderWidth: 1,
    borderColor: '#E7DDFB',
    padding: 12,
    gap: 4,
  },
  readOnlyText: {
    color: '#6B5A7A',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
  },
  toast: {
    borderRadius: 8,
    borderWidth: 1,
    padding: 12,
  },
  toastSuccess: {
    backgroundColor: '#FFFFFF',
    borderColor: '#22C55E',
  },
  toastError: {
    backgroundColor: '#FFFFFF',
    borderColor: '#EF4444',
  },
  toastInfo: {
    backgroundColor: '#F6F5FA',
    borderColor: '#E7DDFB',
  },
  toastText: {
    color: '#27243F',
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '700',
  },
  bottomNav: {
    minHeight: 66,
    marginHorizontal: 12,
    marginTop: 8,
    borderRadius: 8,
    backgroundColor: '#27243F',
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 6,
    paddingVertical: 8,
    gap: 4,
  },
  navItem: {
    flex: 1,
    minWidth: 0,
    minHeight: 46,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 2,
  },
  navItemActive: {
    backgroundColor: '#8B5CF6',
  },
  navLabel: {
    color: '#FFFFFF',
    lineHeight: 16,
    fontWeight: '800',
    textAlign: 'center',
    flexShrink: 1,
  },
  navLabelActive: {
    color: '#27243F',
  },
});
