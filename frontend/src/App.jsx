import { useEffect, useRef, useState } from "react";
import Header from "./components/Header";
import GuidedAgent from "./components/GuidedAgent";
import DemoNotice from "./components/DemoNotice";
import ComplaintForm from "./components/ComplaintForm";
import ConfirmationView from "./components/ConfirmationView";
import ComplaintsDashboard from "./components/ComplaintsDashboard";
import Footer from "./components/Footer";
import { CATEGORIES, UI_COPY } from "./data/mockData";
import {
  AGENT_COPY,
  buildMissingFieldQueue,
  getPromptForField,
  OPTIONAL_FIELDS,
} from "./data/agentCopy";
import { getCategoryLabel } from "./data/categories";
import {
  formatMessage,
  INITIAL_STATUS,
  TRANSLATIONS,
} from "./data/translations";
import {
  analyzeComplaintText,
  attachReferenceToDrafts,
  checkBackendHealth,
  draftFormalComplaints,
  simulateVoiceComplaint,
  transcribeAudioChunks,
  transcribeAudioFile,
} from "./services/complaintService";
import { speakText, stopSpeaking } from "./services/voiceOutput";
import {
  MAX_DIRECT_DURATION_SEC,
  MAX_RAW_AUDIO_SIZE_BYTES,
  MAX_UPLOAD_FILE_SIZE_BYTES,
  splitAudioIntoChunks,
} from "./utils/audioChunker";
import { createSampleClusterComplaints } from "./utils/complaintClustering";
import { generateReferenceNumber } from "./utils/referenceNumber";
import {
  SILENCE_TIMEOUT_MS,
  startSilenceDetector,
} from "./utils/silenceDetector";
import {
  isLocalStorageAvailable,
  loadClusterStates,
  loadComplaints,
  loadLanguage,
  loadTheme,
  loadUiLanguage,
  loadVoiceGender,
  saveClusterStates,
  saveComplaints,
  saveLanguage,
  saveTheme,
  saveUiLanguage,
  saveVoiceGender,
} from "./utils/storage";

const AUTO_LISTEN_DELAY_MS = 250;

const EMPTY_DRAFT = {
  category: "",
  problem: "",
  location: "",
  landmark: "",
  citizenName: "",
  duration: "",
  priority: "normal",
};

function pickRecorderMimeType() {
  if (typeof window === "undefined" || !window.MediaRecorder?.isTypeSupported) {
    return "";
  }
  const candidates = [
    "audio/webm;codecs=opus",
    "audio/webm",
    "audio/ogg;codecs=opus",
    "audio/mp4",
  ];
  return candidates.find((type) => window.MediaRecorder.isTypeSupported(type)) || "";
}

function extensionForMime(mimeType) {
  const lower = String(mimeType || "").toLowerCase();
  if (lower.includes("ogg")) return ".ogg";
  if (lower.includes("mp4")) return ".m4a";
  if (lower.includes("wav")) return ".wav";
  return ".webm";
}

function matchCategoryFromText(text) {
  const lower = String(text || "").toLowerCase();
  if (/(garbage|trash|waste|bin|dustbin|sanitation|\bchetha\b|\bcheta\b|చెత్త|పారిశుధ్య)/.test(lower)) {
    return "sanitation_garbage";
  }
  if (/(road|pothole|footpath|street damage|\broddu\b|\bguntha\b|\bgunthalu\b|రోడ్డు|రోడ్లు|గుంత|ఫుట్)/.test(lower)) {
    return "roads_footpaths";
  }
  if (/(water|pipe|leak|drinking|tanker|\bneeru\b|\bneellu\b|\bneeti\b|\bthaguneeru\b|నీరు|నీటి|తాగునీ)/.test(lower)) {
    return "water_supply";
  }
  if (/(drain|sewage|gutter|overflow|\bkaluva\b|\bmurugu\b|డ్రైనేజీ|కాలువ|మురుగు)/.test(lower)) {
    return "drainage_sewage";
  }
  if (/(light|lamp|pole|dark|street\s*light|\bdeepam\b|\bdeepalu\b|\bveedhi\s*deep)/i.test(lower) || /(దీప|లైట్|స్తంభం)/.test(lower)) {
    return "streetlights";
  }
  return "";
}

const TENGLISH_WORD_RE =
  /\b(namaskaram|nenu|meeru|mee|naaku|naku|nunchi|numchi|ledu|ledhu|undi|undhi|unna|unnai|kavali|kaavali|ekkada|cheppandi|cheyandi|cheyatledu|cheyyatledu|pani|avatledu|avutundi|jarugutundi|vasthundi|vastundi|roju|rojulu|rojula|ninna|samasya|chetha|cheta|guntha|gunthalu|neeru|neellu|neeti|kaluva|murugu|deepam|deepalu|veedhi|daggara|daggaralo|peru|enti|evari|ippudu|eppudu|malli|vadileyandi|vaddu|namodu|namodhu|avunu|sare|leda|lekapothe|kani|teliyadu|aapandi|chala|chaala|pedda)\b/i;

function isTenglishText(text) {
  const sample = String(text || "");
  if (/[\u0C00-\u0C7F]/.test(sample)) return false;
  return TENGLISH_WORD_RE.test(sample);
}

function resolveDetectedLanguage({
  text = "",
  sttLanguageCode = null,
  aiLanguage = null,
  fallback = "en",
} = {}) {
  const sample = String(text || "");
  if (/[\u0C00-\u0C7F]/.test(sample)) {
    return "te";
  }

  if (isTenglishText(sample)) {
    return "tenglish";
  }

  const aiLang = String(aiLanguage || "").trim().toLowerCase();
  if (/tenglish|telugu-english|english-telugu|mixed|^te-en$/.test(aiLang)) {
    return "tenglish";
  }

  const sttCode = String(sttLanguageCode || "").trim().toLowerCase();
  if (sttCode === "te-in" || sttCode === "te") return "te";
  if (sttCode === "en-in" || sttCode === "en") return "en";

  if (/telugu|^te(-in)?$|తెలుగు/.test(aiLang)) return "te";
  if (/english|^en(-in)?$/.test(aiLang)) return "en";

  if (fallback === "te" || fallback === "tenglish") return fallback;
  return "en";
}

function isSkipCommand(text) {
  const lower = String(text || "").trim().toLowerCase();
  return /^(\s*(skip|none|no|nope|anonymous|pass|don'?t know|not sure|vadileyandi|vaddu|ledu|ledhu|teliyadu)\s*)$/.test(lower) ||
    /(స్కిప్|వదిలేయ|వదిలి|లేదు|అజ్ఞాత|తెలియదు)/.test(lower);
}

function isRegisterCommand(text) {
  const lower = String(text || "").toLowerCase();
  return /(\bregister\b|\bsubmit\b|\bconfirm\b|\byes\b|\bsave\b|\bdone\b|\bok\b|\bnamodu\b|\bnamodhu\b|\bsare\b|\bavunu\b|నమోదు|సరే|అవును|సేవ్)/.test(lower);
}

function isRestartCommand(text) {
  const lower = String(text || "").toLowerCase();
  return /(\brestart\b|start\s*over|\breset\b|\bcancel\b|\bmalli\b|\braddu\b|మళ్లీ|రద్దు)/.test(lower);
}

function formatRefForSpeech(refNumber) {
  return String(refNumber || "")
    .split("-")
    .map((part) => (/^\d+$/.test(part) ? part.split("").join(" ") : part))
    .join(", ");
}

function buildSummarySpeech(draft, lang) {
  const catLabel = getCategoryLabel(draft.category, lang === "te" ? "te" : "en");
  if (lang === "te") {
    const parts = [
      `మీ ఫిర్యాదు వర్గం: ${catLabel}.`,
      `సమస్య: ${draft.problem}.`,
      `ప్రాంతం: ${draft.location}.`,
    ];
    if (draft.landmark) parts.push(`సమీప గుర్తు: ${draft.landmark}.`);
    if (draft.citizenName) parts.push(`పేరు: ${draft.citizenName}.`);
    if (draft.duration) parts.push(`వ్యవధి: ${draft.duration}.`);
    parts.push("ఈ డెమో ఫిర్యాదును సేవ్ చేయడానికి నమోదు అని చెప్పండి లేదా బటన్ నొక్కండి.");
    return parts.join(" ");
  }

  if (lang === "tenglish") {
    const parts = [
      `Mee complaint category: ${catLabel}.`,
      `Problem: ${draft.problem}.`,
      `Location: ${draft.location}.`,
    ];
    if (draft.landmark) parts.push(`Landmark: ${draft.landmark}.`);
    if (draft.citizenName) parts.push(`Name: ${draft.citizenName}.`);
    if (draft.duration) parts.push(`Duration: ${draft.duration}.`);
    parts.push("Ee demo complaint save cheyadaniki Register leda Namodu ani cheppandi, leda kinda button nokkandi.");
    return parts.join(" ");
  }

  const parts = [
    `Category: ${catLabel}.`,
    `Problem: ${draft.problem}.`,
    `Location: ${draft.location}.`,
  ];
  if (draft.landmark) parts.push(`Landmark: ${draft.landmark}.`);
  if (draft.citizenName) parts.push(`Name: ${draft.citizenName}.`);
  if (draft.duration) parts.push(`Duration: ${draft.duration}.`);
  parts.push("Say Register to save this demo complaint, or tap a button below.");
  return parts.join(" ");
}

function buildConfirmationSpeech(complaint, lang) {
  const spokenRef = formatRefForSpeech(complaint.referenceNumber);
  if (lang === "te") {
    return `మీ డెమో ఫిర్యాదు నమోదు చేయబడింది. మీ రిఫరెన్స్ నంబర్: ${spokenRef}. దయచేసి గమనించండి, ఇది డెమో మాత్రమే — ప్రభుత్వ అధికారులకు పంపబడలేదు.`;
  }
  if (lang === "tenglish") {
    return `Mee demo complaint save ayindi. Mee reference number: ${spokenRef}. Dayachesi gamaninchandi, idi demo matrame — government authorities ki pampaledu.`;
  }
  return `Your demo complaint has been saved. Your reference number is ${spokenRef}. Please note this is a demo only and has not been officially submitted to government authorities.`;
}

function buildWelcomeSpeechItems() {
  return [
    {
      text: "Hello! I am PARTH, your civic complaint assistant. Speak your complaint in English or Telugu, and I will automatically detect your language and reply in the same style.",
      lang: "en",
      msgId: 1,
    },
    {
      text: "నమస్కారం! మీ సమస్యను తెలుగు లేదా ఇంగ్లీష్‌లో మాట్లాడండి. నేను ఆటోమేటిక్‌గా గుర్తించి అదే భాషలో సమాధానం ఇస్తాను.",
      lang: "te",
      msgId: 1,
    },
  ];
}

/**
 * Unified PARTH – Voice for People application.
 * Starts directly with the Auto-Detecting Guided Voice Agent:
 *   1. Listens in English or Telugu using Sarvam Saaras v4 auto-detection (no manual picker)
 *   2. Replies and asks follow-up questions in the exact detected language
 *   3. Collects category, problem, location, landmark, citizen name, and duration
 *   4. Registers directly into My Demo Complaints with a PARTH-YYYY-XXXXXX ID
 */
export default function App() {
  const [language, setLanguage] = useState(() => loadLanguage());
  const [detectedLanguage, setDetectedLanguage] = useState(null); // null | 'en' | 'te'
  const [activeView, setActiveView] = useState("voice"); // 'voice' | 'form' | 'confirmation' | 'dashboard'
  const [isLiveMode, setIsLiveMode] = useState(false);

  // Guided Agent state
  const msgIdRef = useRef(2);
  const [phase, setPhase] = useState("ask_complaint"); // 'ask_complaint' | 'follow_up' | 'complete'
  const [messages, setMessages] = useState(() => [
    { id: 1, role: "agent", text: AGENT_COPY.en.welcomeMessage },
  ]);
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [pendingFields, setPendingFields] = useState([]);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [silenceCountdown, setSilenceCountdown] = useState(null);
  const [voiceError, setVoiceError] = useState("");
  const [voiceEnabled, setVoiceEnabled] = useState(true);
  const [autoListen, setAutoListen] = useState(true);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [speakingMsgId, setSpeakingMsgId] = useState(null);
  const [theme, setTheme] = useState(() => loadTheme());
  const [voiceGender, setVoiceGender] = useState(() => loadVoiceGender());
  const [uiLanguage, setUiLanguage] = useState(() => loadUiLanguage());
  const [complaintDrafts, setComplaintDrafts] = useState(null);
  const [isDraftingComplaints, setIsDraftingComplaints] = useState(false);

  // MediaRecorder & voice loop refs
  const mediaRecorderRef = useRef(null);
  const mediaStreamRef = useRef(null);
  const chunksRef = useRef([]);
  const recordingStartedAtRef = useRef(0);
  const silenceDetectorStopRef = useRef(null);
  const discardRecordingRef = useRef(false);
  const mountedRef = useRef(true);
  const speechRunRef = useRef(0);
  const draftRunRef = useRef(0);
  const pendingAutoListenRef = useRef(null);
  const processLiveAudioRef = useRef(null);
  const startRecordingRef = useRef(null);

  // Registration & Dashboard state (LocalStorage persistence)
  const [formDraft, setFormDraft] = useState(null);
  const [complaints, setComplaints] = useState(() => loadComplaints());
  const [clusterStates, setClusterStates] = useState(() => loadClusterStates());
  const [latestComplaint, setLatestComplaint] = useState(null);
  const [storageAvailable, setStorageAvailable] = useState(() =>
    isLocalStorageAvailable(),
  );
  const [announcement, setAnnouncement] = useState("");

  const uiLang = uiLanguage === "te" ? "te" : "en";
  const voiceCopy = UI_COPY[uiLang];
  const regT = TRANSLATIONS[uiLang];
  const agentCopy = AGENT_COPY[language] || AGENT_COPY.en;
  const currentField = phase === "follow_up" ? pendingFields[0] || null : null;

  // Keep latest values in refs so async callbacks & timers never read stale closures
  const voiceEnabledRef = useRef(voiceEnabled);
  const autoListenRef = useRef(autoListen);
  const voiceGenderRef = useRef(voiceGender);
  const isLiveModeRef = useRef(isLiveMode);
  const activeViewRef = useRef(activeView);
  const phaseRef = useRef(phase);
  const languageRef = useRef(language);
  const uiLangRef = useRef(uiLang);
  const currentFieldRef = useRef(currentField);

  useEffect(() => {
    voiceEnabledRef.current = voiceEnabled;
    autoListenRef.current = autoListen;
    voiceGenderRef.current = voiceGender;
    isLiveModeRef.current = isLiveMode;
    activeViewRef.current = activeView;
    phaseRef.current = phase;
    languageRef.current = language;
    uiLangRef.current = uiLang;
    currentFieldRef.current = currentField;
  });

  // Sync theme attribute on <html> for light / dark mode CSS tokens
  useEffect(() => {
    document.documentElement.dataset.theme = theme;
  }, [theme]);

  // Check whether backend APIs + SARVAM_API_KEY are configured
  useEffect(() => {
    mountedRef.current = true;
    let active = true;
    checkBackendHealth().then((health) => {
      if (active) {
        setIsLiveMode(health.reachable && health.apiKeyConfigured);
      }
    });
    return () => {
      active = false;
      mountedRef.current = false;
      haltVoicePlayback();
      stopStreamTracks();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Keep <html lang> and browser tab <title> synced
  useEffect(() => {
    document.documentElement.lang = uiLang;
    const titles = {
      voice:
        uiLang === "te"
          ? "వాయిస్ సహాయకం | PARTH – ప్రజల గొంతుక"
          : "PARTH – Voice for People | Your Voice, Your City",
      form: regT.pageTitles.form,
      confirmation: regT.pageTitles.confirmation,
      dashboard: regT.pageTitles.dashboard,
    };
    document.title = titles[activeView] || titles.voice;
  }, [uiLang, activeView, regT]);

  // Live recording timer (no duration cap — longer clips auto-split into <= 25s chunks)
  useEffect(() => {
    if (!isRecording) return undefined;

    const timerId = setInterval(() => {
      setSeconds((prev) => prev + 1);
    }, 1000);

    return () => clearInterval(timerId);
  }, [isRecording]);

  function stopSilenceMonitor() {
    if (silenceDetectorStopRef.current) {
      silenceDetectorStopRef.current();
      silenceDetectorStopRef.current = null;
    }
    if (mountedRef.current) {
      setSilenceCountdown(null);
    }
  }

  function stopStreamTracks() {
    stopSilenceMonitor();
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
  }

  function clearPendingAutoListen() {
    if (pendingAutoListenRef.current) {
      clearTimeout(pendingAutoListenRef.current);
      pendingAutoListenRef.current = null;
    }
  }

  function haltVoicePlayback() {
    speechRunRef.current += 1;
    clearPendingAutoListen();
    stopSpeaking();
    if (mountedRef.current) {
      setIsSpeaking(false);
      setSpeakingMsgId(null);
    }
  }

  /**
   * Speak one or more items sequentially via Sarvam Bulbul TTS (or browser fallback).
   * After playback finishes (if not cancelled and auto-listen is ON), waits briefly
   * to prevent speaker-to-mic echo, then starts recording automatically.
   */
  async function speakQueue(
    items,
    { autoListenAfter = false, forceSpeak = false, voiceGenderOverride = null } = {},
  ) {
    if (!Array.isArray(items) || items.length === 0) return;
    if (!forceSpeak && !voiceEnabledRef.current) return;

    haltVoicePlayback();
    const runId = speechRunRef.current;

    if (mountedRef.current) {
      setIsSpeaking(true);
    }

    let lastResult = { completed: false, cancelled: false };
    try {
      for (const item of items) {
        if (!mountedRef.current || speechRunRef.current !== runId) return;
        if (!forceSpeak && !voiceEnabledRef.current) return;

        setSpeakingMsgId(item.msgId ?? null);
        lastResult = await speakText(item.text, item.lang || languageRef.current, {
          useLiveApi: isLiveModeRef.current,
          voiceGender: voiceGenderOverride || voiceGenderRef.current,
        });

        if (!mountedRef.current || speechRunRef.current !== runId) return;
        if (lastResult.cancelled) return;
      }
    } finally {
      if (mountedRef.current && speechRunRef.current === runId) {
        setIsSpeaking(false);
        setSpeakingMsgId(null);
      }
    }

    if (
      autoListenAfter &&
      lastResult.completed &&
      autoListenRef.current &&
      voiceEnabledRef.current &&
      activeViewRef.current === "voice" &&
      mountedRef.current &&
      speechRunRef.current === runId
    ) {
      clearPendingAutoListen();
      pendingAutoListenRef.current = setTimeout(() => {
        pendingAutoListenRef.current = null;
        if (
          mountedRef.current &&
          activeViewRef.current === "voice" &&
          autoListenRef.current
        ) {
          startRecordingRef.current?.();
        }
      }, AUTO_LISTEN_DELAY_MS);
    }
  }

  function handleToggleVoice() {
    setVoiceEnabled((prev) => {
      const next = !prev;
      if (!next) {
        haltVoicePlayback();
      }
      return next;
    });
  }

  function handleToggleAutoListen() {
    setAutoListen((prev) => {
      const next = !prev;
      if (!next) {
        clearPendingAutoListen();
      }
      return next;
    });
  }

  function handleHearWelcome() {
    speakQueue(buildWelcomeSpeechItems(), {
      autoListenAfter: true,
      forceSpeak: true,
    });
  }

  function handleSpeakMessage(msg) {
    if (!msg?.text) return;
    if (msg.id === 1 && messages.length === 1) {
      speakQueue(buildWelcomeSpeechItems(), {
        autoListenAfter: false,
        forceSpeak: true,
      });
      return;
    }
    const hasTelugu = /[\u0C00-\u0C7F]/.test(msg.text);
    const speakLang = hasTelugu ? "te" : languageRef.current;
    speakQueue([{ text: msg.text, lang: speakLang, msgId: msg.id }], {
      autoListenAfter: false,
      forceSpeak: true,
    });
  }

  function handleSpeakConfirmation() {
    if (!latestComplaint) return;
    if (isSpeaking) {
      haltVoicePlayback();
      return;
    }
    const lang = latestComplaint.language || languageRef.current;
    speakQueue(
      [
        {
          text: buildConfirmationSpeech(latestComplaint, lang),
          lang,
          msgId: "confirm",
        },
      ],
      { autoListenAfter: false, forceSpeak: true },
    );
  }

  function applyDetectedLanguage(nextLang) {
    const clean =
      nextLang === "te" || nextLang === "tenglish" ? nextLang : "en";
    languageRef.current = clean;
    setDetectedLanguage(clean);
    setLanguage(clean);
    saveLanguage(clean);
    return clean;
  }

  function appendMessages(newItems) {
    const created = newItems.map((item) => ({
      id: msgIdRef.current++,
      role: item.role,
      text: item.text,
    }));
    setMessages((prev) => [...prev, ...created]);
    return created;
  }

  function handleSpeakDraftVersion(version, text) {
    if (!text) return;
    const lang = version === "te" ? "te" : "en";
    speakQueue(
      [{ text, lang, msgId: lang === "te" ? "draft-te" : "draft-en" }],
      { autoListenAfter: false, forceSpeak: true },
    );
  }

  function advanceQueue(
    remainingQueue,
    activeLang = language,
    activeDraft = draft,
    prefixSpeech = [],
  ) {
    if (remainingQueue.length === 0) {
      setPendingFields([]);
      setPhase("complete");
      const introText = (AGENT_COPY[activeLang] || AGENT_COPY.en).summaryIntro;
      const [introMsg] = appendMessages([{ role: "agent", text: introText }]);
      const summarySpeech = buildSummarySpeech(activeDraft, activeLang);
      speakQueue(
        [
          ...prefixSpeech,
          { text: introText, lang: activeLang, msgId: introMsg.id },
          { text: summarySpeech, lang: activeLang, msgId: introMsg.id },
        ],
        { autoListenAfter: true },
      );

      const runId = ++draftRunRef.current;
      setComplaintDrafts(null);
      setIsDraftingComplaints(true);
      draftFormalComplaints(activeDraft, {
        isLiveMode: isLiveModeRef.current,
      })
        .then((result) => {
          if (!mountedRef.current || draftRunRef.current !== runId) return;
          setComplaintDrafts(result);
        })
        .finally(() => {
          if (mountedRef.current && draftRunRef.current === runId) {
            setIsDraftingComplaints(false);
          }
        });
      return;
    }
    setPendingFields(remainingQueue);
    setPhase("follow_up");
    const promptText = getPromptForField(remainingQueue[0], activeLang);
    const [promptMsg] = appendMessages([{ role: "agent", text: promptText }]);
    speakQueue(
      [
        ...prefixSpeech,
        { text: promptText, lang: activeLang, msgId: promptMsg.id },
      ],
      { autoListenAfter: true },
    );
  }

  function handleNavigate(nextView) {
    haltVoicePlayback();
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
    }
    stopStreamTracks();
    setIsRecording(false);
    setActiveView(nextView);
    window.scrollTo({ top: 0, behavior: "auto" });
  }

  // Step 1: Process initial complaint text (typed, transcribed with auto-detect, or demo)
  async function handleInitialComplaint(
    text,
    demoResult = null,
    sttLanguageCode = null,
  ) {
    const cleanText = String(text || "").trim();
    if (!cleanText) return;

    haltVoicePlayback();
    setVoiceError("");
    appendMessages([{ role: "user", text: cleanText }]);
    setIsProcessing(true);

    // Detect language from script / Sarvam STT before calling AI analyzer
    let activeLang = applyDetectedLanguage(
      resolveDetectedLanguage({
        text: cleanText,
        sttLanguageCode,
        fallback: languageRef.current,
      }),
    );

    try {
      let nextDraft = {
        ...EMPTY_DRAFT,
        problem: cleanText,
        category: matchCategoryFromText(cleanText),
      };
      let aiReply = null;

      if (demoResult) {
        nextDraft = {
          ...EMPTY_DRAFT,
          category: demoResult.categoryId || "",
          problem: demoResult.transcript || cleanText,
          // Leave location/landmark/name/duration empty in Demo Mode to showcase follow-up questions
          location: "",
          landmark: "",
          citizenName: "",
          duration: "",
          priority: demoResult.priority || "normal",
        };
        aiReply = demoResult.aiMessage;
      } else if (isLiveModeRef.current) {
        try {
          const analysis = await analyzeComplaintText(cleanText, activeLang, {
            languageHint: activeLang,
          });
          activeLang = applyDetectedLanguage(
            resolveDetectedLanguage({
              text: cleanText,
              sttLanguageCode,
              aiLanguage: analysis.detectedLanguage,
              fallback: activeLang,
            }),
          );
          nextDraft = {
            ...EMPTY_DRAFT,
            category: analysis.categoryId || matchCategoryFromText(cleanText),
            problem: analysis.problem || cleanText,
            location: analysis.suggestedLocation || "",
            duration: analysis.duration || "",
            priority: analysis.priority || "normal",
          };
          aiReply = analysis.aiMessage;
        } catch (err) {
          setVoiceError(
            `We saved your text, but AI analysis failed: ${err.message}. I will ask a few quick questions instead.`,
          );
        }
      }

      setDraft(nextDraft);
      const queue = buildMissingFieldQueue(nextDraft);
      const prefixSpeech = [];

      if (aiReply) {
        const [aiMsg] = appendMessages([{ role: "agent", text: aiReply }]);
        const replyLang = /[\u0C00-\u0C7F]/.test(aiReply) ? "te" : activeLang;
        prefixSpeech.push({ text: aiReply, lang: replyLang, msgId: aiMsg.id });
      }

      advanceQueue(queue, activeLang, nextDraft, prefixSpeech);
    } finally {
      setIsProcessing(false);
    }
  }

  // Step 2: Process follow-up answers and keep asking in the detected language until valid
  function handleFollowUpAnswer(text, sttLanguageCode = null) {
    const value = String(text || "").trim();
    const field = pendingFields[0];
    if (!field || !value) return;

    haltVoicePlayback();
    setVoiceError("");
    const activeLang = applyDetectedLanguage(
      resolveDetectedLanguage({
        text: value,
        sttLanguageCode,
        fallback: languageRef.current,
      }),
    );
    const copy = AGENT_COPY[activeLang] || AGENT_COPY.en;
    appendMessages([{ role: "user", text: value }]);

    // Validate required fields before advancing!
    if (field === "category") {
      const matched = matchCategoryFromText(value);
      if (!matched) {
        const [retryMsg] = appendMessages([{ role: "agent", text: copy.askCategory }]);
        speakQueue(
          [{ text: copy.askCategory, lang: activeLang, msgId: retryMsg.id }],
          { autoListenAfter: true },
        );
        return;
      }
      const nextDraft = { ...draft, category: matched };
      setDraft(nextDraft);
      advanceQueue(pendingFields.slice(1), activeLang, nextDraft);
      return;
    }

    if (field === "problem" && value.length < 10) {
      const [retryMsg] = appendMessages([
        { role: "agent", text: copy.askProblemRetry },
      ]);
      speakQueue(
        [{ text: copy.askProblemRetry, lang: activeLang, msgId: retryMsg.id }],
        { autoListenAfter: true },
      );
      return;
    }

    if (field === "location" && value.length < 3) {
      const [retryMsg] = appendMessages([
        { role: "agent", text: copy.askLocationRetry },
      ]);
      speakQueue(
        [{ text: copy.askLocationRetry, lang: activeLang, msgId: retryMsg.id }],
        { autoListenAfter: true },
      );
      return;
    }

    const nextDraft = { ...draft, [field]: value };
    setDraft(nextDraft);
    advanceQueue(pendingFields.slice(1), activeLang, nextDraft);
  }

  function handleAgentSubmitText(text) {
    if (phase === "ask_complaint") {
      handleInitialComplaint(text);
    } else if (phase === "follow_up") {
      handleFollowUpAnswer(text);
    }
  }

  function handleAgentSelectCategory(categoryId) {
    haltVoicePlayback();
    const activeLang = languageRef.current;
    const cat = CATEGORIES.find((item) => item.id === categoryId);
    const label = cat ? cat.label[activeLang] || cat.label.en : categoryId;
    appendMessages([{ role: "user", text: label }]);
    const nextDraft = { ...draft, category: categoryId };
    setDraft(nextDraft);
    advanceQueue(pendingFields.slice(1), activeLang, nextDraft);
  }

  function handleAgentSkipField() {
    haltVoicePlayback();
    const field = pendingFields[0];
    if (!field) return;
    const activeLang = languageRef.current;
    const copy = AGENT_COPY[activeLang] || AGENT_COPY.en;
    const label = field === "citizenName" ? copy.anonymousText : copy.skippedText;
    appendMessages([{ role: "user", text: label }]);
    advanceQueue(pendingFields.slice(1), activeLang, draft);
  }

  async function processLiveAudio(audioFile, { elapsedSeconds = 0 } = {}) {
    setVoiceError("");
    setIsProcessing(true);
    const activePhase = phaseRef.current;
    const activeField = currentFieldRef.current;

    try {
      // Always use "unknown" so Sarvam Saaras v4 auto-detects the spoken language.
      // For clips longer than 27s or larger than 4 MB, split into <= 25s 16 kHz mono WAV chunks.
      let stt;
      const needsChunking =
        elapsedSeconds > MAX_DIRECT_DURATION_SEC ||
        audioFile.size > MAX_UPLOAD_FILE_SIZE_BYTES;

      if (needsChunking) {
        const chunks = await splitAudioIntoChunks(audioFile, { forceSplit: true });
        stt = await transcribeAudioChunks(chunks, "unknown");
      } else {
        try {
          stt = await transcribeAudioFile(audioFile, "unknown");
        } catch (err) {
          if (
            err?.code === "AUDIO_TOO_LONG" ||
            err?.code === "FILE_TOO_LARGE" ||
            err?.status === 413
          ) {
            const chunks = await splitAudioIntoChunks(audioFile, { forceSplit: true });
            stt = await transcribeAudioChunks(chunks, "unknown");
          } else {
            throw err;
          }
        }
      }

      if (!stt.transcript) {
        setVoiceError(
          "No clear speech was detected. Please try speaking closer to the microphone or type your reply.",
        );
        return;
      }

      const detectedLang = applyDetectedLanguage(
        resolveDetectedLanguage({
          text: stt.transcript,
          sttLanguageCode: stt.languageCode,
          fallback: languageRef.current,
        }),
      );

      if (activePhase === "ask_complaint") {
        await handleInitialComplaint(stt.transcript, null, stt.languageCode);
        return;
      }

      if (activePhase === "follow_up") {
        if (OPTIONAL_FIELDS.has(activeField) && isSkipCommand(stt.transcript)) {
          handleAgentSkipField();
        } else {
          handleFollowUpAnswer(stt.transcript, stt.languageCode);
        }
        return;
      }

      if (activePhase === "complete") {
        if (isRegisterCommand(stt.transcript)) {
          handleAgentRegisterNow();
        } else if (isRestartCommand(stt.transcript)) {
          handleRestartAgent();
        } else {
          const hint = (AGENT_COPY[detectedLang] || AGENT_COPY.en).voiceRegisterHint;
          const [, retryMsg] = appendMessages([
            { role: "user", text: stt.transcript },
            { role: "agent", text: hint },
          ]);
          speakQueue([{ text: hint, lang: detectedLang, msgId: retryMsg.id }], {
            autoListenAfter: true,
          });
        }
      }
    } catch (sttErr) {
      setVoiceError(sttErr.message || "Could not convert speech to text.");
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleStartRecording() {
    haltVoicePlayback();
    setVoiceError("");
    setSeconds(0);

    if (!isLiveModeRef.current) {
      setIsRecording(true);
      return;
    }

    if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
      setVoiceError(
        "Microphone recording is not supported in this browser. Please type your answer or use 'Upload Audio'.",
      );
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      mediaStreamRef.current = stream;
      chunksRef.current = [];

      const mimeType = pickRecorderMimeType();
      const recorder = mimeType
        ? new MediaRecorder(stream, { mimeType })
        : new MediaRecorder(stream);
      mediaRecorderRef.current = recorder;

      recorder.addEventListener("dataavailable", (event) => {
        if (event.data && event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      });

      recorder.addEventListener("stop", () => {
        const finalMime = recorder.mimeType || mimeType || "audio/webm";
        const blob = new Blob(chunksRef.current, { type: finalMime });
        const elapsedSeconds = recordingStartedAtRef.current
          ? (Date.now() - recordingStartedAtRef.current) / 1000
          : 0;
        const shouldDiscard = discardRecordingRef.current;
        discardRecordingRef.current = false;
        recordingStartedAtRef.current = 0;
        stopStreamTracks();
        mediaRecorderRef.current = null;

        if (shouldDiscard) {
          return;
        }

        if (blob.size === 0) {
          setVoiceError("Recording was empty. Please try again.");
          return;
        }

        const ext = extensionForMime(finalMime);
        const file = new File([blob], `reply-${Date.now()}${ext}`, {
          type: finalMime,
        });
        processLiveAudioRef.current?.(file, { elapsedSeconds });
      });

      discardRecordingRef.current = false;
      setSilenceCountdown(null);
      recordingStartedAtRef.current = Date.now();
      recorder.start();
      setIsRecording(true);

      // Automatically stop recording if the user does not speak for more than 5 seconds
      silenceDetectorStopRef.current = startSilenceDetector(stream, {
        silenceTimeoutMs: SILENCE_TIMEOUT_MS,
        onCountdown: (remainingSec) => {
          if (mountedRef.current) {
            setSilenceCountdown(remainingSec);
          }
        },
        onSilence: ({ hadSpeech }) => {
          silenceDetectorStopRef.current = null;
          if (!mountedRef.current) return;
          setSilenceCountdown(null);
          if (mediaRecorderRef.current?.state !== "recording") return;

          if (!hadSpeech) {
            discardRecordingRef.current = true;
            setIsRecording(false);
            mediaRecorderRef.current.stop();
            setVoiceError(
              uiLangRef.current === "te"
                ? "5 సెకన్లుగా మాటలు వినిపించలేదు. మాట్లాడటానికి సిద్ధమైనప్పుడు మైక్‌పై నొక్కండి."
                : "No speech detected for 5 seconds. Tap the mic when you're ready to speak.",
            );
            return;
          }

          discardRecordingRef.current = false;
          setIsRecording(false);
          mediaRecorderRef.current.stop();
        },
      });
    } catch (err) {
      stopStreamTracks();
      const isDenied =
        err?.name === "NotAllowedError" || err?.name === "PermissionDeniedError";
      if (isDenied) {
        setAutoListen(false);
      }
      setVoiceError(
        isDenied
          ? "Microphone permission was denied. Allow mic access, type your answer, or use 'Upload Audio'."
          : "Could not access microphone. Please type your answer or use 'Upload Audio'.",
      );
    }
  }

  // Keep fresh references for MediaRecorder callbacks & auto-listen timeouts
  processLiveAudioRef.current = processLiveAudio;
  startRecordingRef.current = handleStartRecording;

  async function handleStopRecording() {
    if (!isRecording) return;
    stopSilenceMonitor();
    setIsRecording(false);

    if (isLiveModeRef.current && mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.stop();
      return;
    }

    // Demo Mode fallback when SARVAM_API_KEY isn't configured
    const activePhase = phaseRef.current;
    const activeLang = languageRef.current;
    if (activePhase === "ask_complaint") {
      setIsProcessing(true);
      try {
        const demo = await simulateVoiceComplaint({
          categoryId: "sanitation_garbage",
          language: activeLang,
        });
        await handleInitialComplaint(demo.transcript, demo);
      } finally {
        setIsProcessing(false);
      }
    } else if (activePhase === "follow_up") {
      const demoAnswers = {
        location:
          activeLang === "te"
            ? "దువ్వాడ రైల్వే కాలనీ"
            : "Duvvada Railway Colony",
        landmark:
          activeLang === "te"
            ? "ప్రధాన పార్క్ దగ్గర"
            : "Near Main Park",
        citizenName: activeLang === "te" ? "లక్ష్మీ దేవి" : "Lakshmi Devi",
        duration: activeLang === "te" ? "3 రోజులు" : "3 days",
        category: "sanitation_garbage",
        problem:
          activeLang === "te"
            ? "మూడు రోజులుగా చెత్త సేకరించలేదు"
            : "Garbage not collected for three days",
      };
      const sample = demoAnswers[currentFieldRef.current] || "Duvvada";
      handleFollowUpAnswer(sample);
    } else if (activePhase === "complete") {
      handleAgentRegisterNow();
    }
  }

  function handleAudioFileSelected(file) {
    haltVoicePlayback();
    if (!file) return;
    setVoiceError("");
    if (file.size === 0) {
      setVoiceError("The selected audio file is empty (0 bytes).");
      return;
    }
    if (file.size > MAX_RAW_AUDIO_SIZE_BYTES) {
      setVoiceError("Audio file is too large (max 50 MB). Please choose a smaller file.");
      return;
    }
    processLiveAudioRef.current?.(file);
  }

  function handleRestartAgent() {
    haltVoicePlayback();
    stopSilenceMonitor();
    if (mediaRecorderRef.current?.state === "recording") {
      discardRecordingRef.current = true;
      mediaRecorderRef.current.stop();
    }
    stopStreamTracks();
    mediaRecorderRef.current = null;
    chunksRef.current = [];
    setIsRecording(false);
    setIsProcessing(false);
    setSeconds(0);
    setVoiceError("");
    draftRunRef.current += 1;
    setComplaintDrafts(null);
    setIsDraftingComplaints(false);
    setDraft(EMPTY_DRAFT);
    setPendingFields([]);
    setDetectedLanguage(null);
    setPhase("ask_complaint");
    msgIdRef.current = 2;
    setMessages([{ id: 1, role: "agent", text: AGENT_COPY.en.welcomeMessage }]);
  }

  function handleRegisterComplaint(formData) {
    haltVoicePlayback();
    const referenceNumber = generateReferenceNumber(complaints);
    const stampedDrafts = formData.complaintDrafts
      ? attachReferenceToDrafts(formData.complaintDrafts, referenceNumber)
      : null;

    const newComplaint = {
      referenceNumber,
      citizenName: formData.citizenName,
      location: formData.location,
      landmark: formData.landmark,
      category: formData.category,
      description: formData.description,
      followUpAnswers: formData.followUpAnswers,
      photo: formData.photo || null,
      priority: formData.priority || "normal",
      complaintDrafts: stampedDrafts,
      language: formData.language,
      registeredAt: new Date().toISOString(),
      status: INITIAL_STATUS,
      isDemo: true,
    };

    const updatedComplaints = [newComplaint, ...complaints];
    const saved = saveComplaints(updatedComplaints);

    setStorageAvailable(saved);
    setComplaints(updatedComplaints);
    setLatestComplaint(newComplaint);
    setFormDraft(null);
    setActiveView("confirmation");
    setAnnouncement(
      formatMessage(regT.submittingAnnouncement, { ref: referenceNumber }),
    );
    window.scrollTo({ top: 0, behavior: "auto" });

    // If registered via manual ComplaintForm without pre-drafted letters, sketch them now
    if (!stampedDrafts) {
      const durationAnswer = Array.isArray(formData.followUpAnswers)
        ? formData.followUpAnswers.find((item) => item?.id === "duration")?.answer || ""
        : "";
      draftFormalComplaints(
        {
          category: formData.category,
          problem: formData.description,
          location: formData.location,
          landmark: formData.landmark || "",
          duration: durationAnswer,
          citizenName: formData.citizenName || "",
          priority: "normal",
        },
        { isLiveMode: isLiveModeRef.current, referenceNumber },
      ).then((generated) => {
        if (!mountedRef.current) return;
        const enriched = { ...newComplaint, complaintDrafts: generated };
        setLatestComplaint((prev) =>
          prev?.referenceNumber === referenceNumber ? enriched : prev,
        );
        setComplaints((prev) => {
          const next = prev.map((item) =>
            item.referenceNumber === referenceNumber ? enriched : item,
          );
          saveComplaints(next);
          return next;
        });
      });
    }

    const confirmLang = newComplaint.language || languageRef.current;
    speakQueue(
      [
        {
          text: buildConfirmationSpeech(newComplaint, confirmLang),
          lang: confirmLang,
          msgId: "confirm",
        },
      ],
      { autoListenAfter: false },
    );
  }

  function handleAgentRegisterNow() {
    const extras = [];
    if (draft.duration) {
      extras.push({
        id: "duration",
        questionEn: "How long has this problem been happening?",
        questionTe: "ఈ సమస్య ఎప్పటి నుండి ఉంది?",
        answer: draft.duration,
      });
    }

    handleRegisterComplaint({
      citizenName: draft.citizenName || "",
      location: draft.location,
      landmark: draft.landmark || "",
      category: draft.category,
      description: draft.problem,
      priority: draft.priority || "normal",
      followUpAnswers: extras,
      complaintDrafts,
      language: languageRef.current,
    });
  }

  function handleAgentEditForm() {
    haltVoicePlayback();
    setFormDraft({
      citizenName: draft.citizenName || "",
      location: draft.location || "",
      landmark: draft.landmark || "",
      category: draft.category || "",
      description: draft.problem || "",
    });
    handleNavigate("form");
  }

  function handleThemeChange(nextTheme) {
    const clean = nextTheme === "dark" ? "dark" : "light";
    setTheme(clean);
    saveTheme(clean);
  }

  function handleVoiceGenderChange(nextGender) {
    const clean = nextGender === "male" ? "male" : "female";
    haltVoicePlayback();
    voiceGenderRef.current = clean;
    setVoiceGender(clean);
    saveVoiceGender(clean);
  }

  function handlePreviewVoice(genderToTest) {
    const clean = genderToTest === "male" ? "male" : "female";
    const lang = languageRef.current;
    const sampleText =
      lang === "te"
        ? "నమస్కారం! నేను PARTH సహాయకుడిని. మీ సమస్యను తెలియజేయండి."
        : lang === "tenglish"
          ? "Namaskaram! Nenu PARTH, mee civic complaint assistant. Mee problem cheppandi."
          : "Hello! I am PARTH, your civic complaint assistant. How can I help you today?";
    speakQueue([{ text: sampleText, lang, msgId: null }], {
      autoListenAfter: false,
      forceSpeak: true,
      voiceGenderOverride: clean,
    });
  }

  function handleUiLanguageChange(nextUiLang) {
    const clean = nextUiLang === "te" ? "te" : "en";
    setUiLanguage(clean);
    saveUiLanguage(clean);
  }

  return (
    <div id="top" className="app-shell">
      <Header
        uiLanguage={uiLang}
        onUiLanguageChange={handleUiLanguageChange}
        detectedLanguage={detectedLanguage}
        activeView={activeView}
        onNavigate={handleNavigate}
        complaintCount={complaints.length}
        voiceCopy={voiceCopy}
        regT={regT}
        theme={theme}
        onThemeChange={handleThemeChange}
        voiceGender={voiceGender}
        onVoiceGenderChange={handleVoiceGenderChange}
        onPreviewVoice={handlePreviewVoice}
      />

      {activeView === "voice" && (
        <section className="hero hero--compact">
          <div className="container hero-inner">
            <h1>{voiceCopy.brandTitle}</h1>
            <p className="hero-tagline">{voiceCopy.tagline}</p>
            <p className="hero-desc">{voiceCopy.heroDesc}</p>
          </div>
        </section>
      )}

      <main
        id="main-content"
        className={
          activeView === "voice" ? "main-content" : "main-content main-content--flat"
        }
      >
        {activeView === "voice" && (
          <div className="container--narrow stack">
            <GuidedAgent
              language={language}
              uiLanguage={uiLang}
              detectedLanguage={detectedLanguage}
              phase={phase}
              currentField={currentField}
              messages={messages}
              draft={draft}
              complaintDrafts={complaintDrafts}
              isDraftingComplaints={isDraftingComplaints}
              isLiveMode={isLiveMode}
              isRecording={isRecording}
              isProcessing={isProcessing}
              seconds={seconds}
              silenceCountdown={silenceCountdown}
              errorMessage={voiceError}
              voiceEnabled={voiceEnabled}
              autoListen={autoListen}
              isSpeaking={isSpeaking}
              speakingMsgId={speakingMsgId}
              onToggleVoice={handleToggleVoice}
              onToggleAutoListen={handleToggleAutoListen}
              onStopSpeaking={haltVoicePlayback}
              onSpeakMessage={handleSpeakMessage}
              onSpeakDraftVersion={handleSpeakDraftVersion}
              onHearWelcome={handleHearWelcome}
              onSubmitText={handleAgentSubmitText}
              onSelectCategory={handleAgentSelectCategory}
              onSkipField={handleAgentSkipField}
              onStartRecording={handleStartRecording}
              onStopRecording={handleStopRecording}
              onUploadAudio={handleAudioFileSelected}
              onRegisterNow={handleAgentRegisterNow}
              onEditForm={handleAgentEditForm}
              onRestart={handleRestartAgent}
            />
          </div>
        )}

        {activeView !== "voice" && (
          <div
            className={
              activeView === "dashboard" ? "container" : "container--narrow"
            }
          >
            <DemoNotice
              title={regT.demoBannerTitle}
              badge={regT.demoBannerBadge}
              body={regT.demoBannerBody}
              footnote={regT.demoBannerFootnote}
            />
          </div>
        )}

        {activeView === "form" && (
          <ComplaintForm
            t={regT}
            language={uiLang}
            initialValues={formDraft}
            onRegisterComplaint={handleRegisterComplaint}
          />
        )}

        {activeView === "confirmation" && (
          <ConfirmationView
            t={regT}
            language={uiLang}
            complaint={latestComplaint}
            onRegisterAnother={() => {
              setFormDraft(null);
              handleNavigate("form");
            }}
            onViewDashboard={() => handleNavigate("dashboard")}
            onSpeakConfirmation={handleSpeakConfirmation}
            onSpeakDraftVersion={handleSpeakDraftVersion}
            onStopSpeaking={haltVoicePlayback}
            speakingMsgId={speakingMsgId}
            isSpeaking={isSpeaking}
          />
        )}

        {activeView === "dashboard" && (
          <ComplaintsDashboard
            t={regT}
            language={uiLang}
            complaints={complaints}
            clusterStates={clusterStates}
            onClusterStatusChange={(clusterKey, nextStatus) => {
              setClusterStates((prev) => {
                const updated = { ...prev, [clusterKey]: nextStatus };
                saveClusterStates(updated);
                return updated;
              });
            }}
            onLoadSampleClusters={() => {
              const samples = createSampleClusterComplaints();
              setComplaints((prev) => {
                const existingIds = new Set(prev.map((c) => c.referenceNumber));
                const additions = samples.filter((s) => !existingIds.has(s.referenceNumber));
                if (additions.length === 0) return prev;
                const next = [...additions, ...prev];
                const saved = saveComplaints(next);
                setStorageAvailable(saved);
                return next;
              });
            }}
            storageAvailable={storageAvailable}
            onStartNewComplaint={() => {
              setFormDraft(null);
              handleNavigate("form");
            }}
          />
        )}
      </main>

      <Footer copy={voiceCopy} />

      <div className="visually-hidden" aria-live="polite" aria-atomic="true">
        {announcement}
      </div>
    </div>
  );
}
