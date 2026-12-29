/**
 * Bilingual (English & Telugu) prompts and labels for the Guided Voice Agent.
 * Kept separate from component code so copy is easy to read and edit.
 */

export const AGENT_COPY = {
  en: {
    steps: {
      complaint: "Complaint",
      details: "Details",
      review: "Review",
    },
    welcomeMessage:
      "Hello! I am PARTH, your civic complaint assistant. Just speak or type your complaint in English or Telugu — I will automatically detect your language and reply in the same language.\n\nనమస్కారం! మీ సమస్యను తెలుగులో లేదా ఇంగ్లీష్‌లో మాట్లాడండి లేదా టైప్ చేయండి — నేను మీ భాషను ఆటోమేటిక్‌గా గుర్తించి అదే భాషలో సమాధానం ఇస్తాను.",
    askComplaint:
      "Please tell me your civic complaint — for example, a problem with roads, garbage, water, drainage, or streetlights.",
    askCategory:
      "I understood your complaint, but I need to confirm the category. Please tap the closest issue type below:",
    askProblemRetry:
      "Could you explain the problem in a little more detail (at least 10 characters)?",
    askLocation:
      "Where is this problem happening? Please share the street, area, village, or city.",
    askLocationRetry:
      "I still need a valid location (at least 3 characters). Please tell me the street, area, village, or city.",
    askLandmark:
      "Is there a nearby landmark (like a school, temple, bus stop, or shop)? You can skip if you are not sure.",
    askName:
      "What is your name? This is optional — you can say/type your name or tap Skip to stay anonymous.",
    askDuration:
      "How long has this problem been happening? (For example: since yesterday, 3 days, 1 week.) You can also skip.",
    summaryIntro:
      "Thank you! I have collected all the details needed for your demo complaint. Please review the summary below:",
    inputPlaceholder: {
      complaint: "Speak or type your complaint in English or Telugu…",
      location: "Enter street, area, village, or city…",
      landmark: "Enter a nearby landmark (optional)…",
      citizenName: "Enter your name (optional)…",
      duration: "e.g. 3 days, since Monday (optional)…",
      problem: "Describe the problem in a few words…",
      default: "Type your reply or tap the mic…",
    },
    listeningLabel: "Listening… Tap Stop when finished",
    processingLabel: "Detecting language & processing…",
    uploadBtn: "Upload Audio",
    sendBtn: "Send",
    stopBtn: "Stop",
    skipBtn: "Skip",
    skipNameBtn: "Skip (Anonymous)",
    micLabel: "Speak",
    restartBtn: "Start Over",
    registerBtn: "Register Demo Complaint",
    editFormBtn: "Edit Full Form",
    liveAiBadge: "Live Sarvam AI",
    demoBadge: "Demo Mode",
    autoDetectBadge: "Auto-Detect Language",
    detectedLangBadge: "Detected: English",
    youLabel: "You",
    agentLabel: "PARTH Assistant",
    skippedText: "Skipped",
    anonymousText: "Anonymous",
    voiceOnLabel: "Voice On",
    voiceOffLabel: "Muted",
    autoListenOnLabel: "Auto-Listen On",
    autoListenOffLabel: "Auto-Listen Off",
    hearWelcomeBtn: "Hear Welcome & Start",
    speakingLabel: "Speaking…",
    stopSpeakingBtn: "Stop Audio",
    replayLabel: "Play aloud",
    voiceRegisterHint: "Say 'Register' to save this complaint, or tap a button below.",
    summaryLabels: {
      language: "Language",
      category: "Category",
      problem: "Problem",
      location: "Location",
      landmark: "Landmark",
      duration: "Duration",
      citizenName: "Citizen Name",
      priority: "Priority",
    },
  },
  te: {
    steps: {
      complaint: "ఫిర్యాదు",
      details: "వివరాలు",
      review: "సమీక్ష",
    },
    welcomeMessage:
      "నమస్కారం! నేను PARTH పౌర ఫిర్యాదు సహాయకుడిని. మీ సమస్యను తెలుగులో లేదా ఇంగ్లీష్‌లో మాట్లాడండి లేదా టైప్ చేయండి — నేను మీ భాషను ఆటోమేటిక్‌గా గుర్తించి అదే భాషలో సమాధానం ఇస్తాను.\n\nHello! Speak or type your complaint in English or Telugu — I will auto-detect your language.",
    askComplaint:
      "దయచేసి మీ ప్రజా సమస్యను తెలియజేయండి — రోడ్లు, చెత్త సేకరణ, నీటి కొరత, డ్రైనేజీ లేదా వీధి దీపాలు.",
    askCategory:
      "మీ ఫిర్యాదు అర్థమైంది, కానీ దయచేసి సమస్య వర్గాన్ని ఎంచుకోండి:",
    askProblemRetry:
      "దయచేసి సమస్యను కొంచెం స్పష్టంగా వివరించండి (కనీసం 10 అక్షరాలు).",
    askLocation:
      "ఈ సమస్య ఎక్కడ జరుగుతోంది? దయచేసి వీధి, ప్రాంతం, గ్రామం లేదా నగరం పేరును తెలియజేయండి.",
    askLocationRetry:
      "దయచేసి సరైన ప్రదేశం పేరును తెలియజేయండి (కనీసం 3 అక్షరాలు) — వీధి, ప్రాంతం, గ్రామం లేదా నగరం.",
    askLandmark:
      "ఆ స్థలం దగ్గర ఏదైనా గుర్తు (పాఠశాల, దేవాలయం, బస్ స్టాప్ లేదా దుకాణం) ఉందా? తెలియకపోతే Skip నొక్కవచ్చు.",
    askName:
      "మీ పేరు ఏమిటి? ఇది ఐచ్ఛికం — మీ పేరు చెప్పవచ్చు/టైప్ చేయవచ్చు లేదా అజ్ఞాతంగా ఉండటానికి Skip నొక్కవచ్చు.",
    askDuration:
      "ఈ సమస్య ఎప్పటి నుండి ఉంది? (ఉదా: నిన్నటి నుండి, 3 రోజులు, 1 వారం.) కావాలంటే Skip నొక్కవచ్చు.",
    summaryIntro:
      "ధన్యవాదాలు! మీ డెమో ఫిర్యాదుకు అవసరమైన అన్ని వివరాలు సేకరించాము. దయచేసి క్రింది వివరాలను సరిచూసుకోండి:",
    inputPlaceholder: {
      complaint: "తెలుగు లేదా ఇంగ్లీష్‌లో మాట్లాడండి లేదా టైప్ చేయండి…",
      location: "వీధి, ప్రాంతం, గ్రామం లేదా నగరం నమోదు చేయండి…",
      landmark: "సమీప గుర్తును నమోదు చేయండి (ఐచ్ఛికం)…",
      citizenName: "మీ పేరు నమోదు చేయండి (ఐచ్ఛికం)…",
      duration: "ఉదా: 3 రోజులు, నిన్నటి నుండి (ఐచ్ఛికం)…",
      problem: "సమస్యను కొన్ని పదాలలో వివరించండి…",
      default: "సమాధానం టైప్ చేయండి లేదా మైక్ నొక్కండి…",
    },
    listeningLabel: "వింటున్నాము… పూర్తయ్యాక Stop నొక్కండి",
    processingLabel: "భాషను గుర్తించి పరిశీలిస్తున్నాము…",
    uploadBtn: "ఆడియో అప్‌లోడ్",
    sendBtn: "పంపండి",
    stopBtn: "ఆపండి",
    skipBtn: "Skip (వదిలేయండి)",
    skipNameBtn: "Skip (అజ్ఞాతం)",
    micLabel: "మాట్లాడండి",
    restartBtn: "మళ్లీ ప్రారంభించండి",
    registerBtn: "డెమో ఫిర్యాదు నమోదు చేయండి",
    editFormBtn: "పూర్తి ఫారం సవరించండి",
    liveAiBadge: "Live Sarvam AI",
    demoBadge: "డెమో మోడ్",
    autoDetectBadge: "ఆటో-డిటెక్ట్ భాష",
    detectedLangBadge: "గుర్తించిన భాష: తెలుగు",
    youLabel: "మీరు",
    agentLabel: "PARTH సహాయకం",
    skippedText: "వదిలివేయబడింది",
    anonymousText: "అజ్ఞాతం (Anonymous)",
    voiceOnLabel: "వాయిస్ ఆన్",
    voiceOffLabel: "మ్యూట్",
    autoListenOnLabel: "ఆటో-లిజన్ ఆన్",
    autoListenOffLabel: "ఆటో-లిజన్ ఆఫ్",
    hearWelcomeBtn: "స్వాగతం విని ప్రారంభించండి",
    speakingLabel: "మాట్లాడుతున్నాను…",
    stopSpeakingBtn: "ఆడియో ఆపండి",
    replayLabel: "మళ్లీ వినండి",
    voiceRegisterHint: "ఈ ఫిర్యాదును సేవ్ చేయడానికి 'నమోదు' అని చెప్పండి లేదా క్రింది బటన్ నొక్కండి.",
    summaryLabels: {
      language: "భాష",
      category: "వర్గం",
      problem: "సమస్య",
      location: "ప్రాంతం",
      landmark: "సమీప గుర్తు",
      duration: "వ్యవధి",
      citizenName: "పౌరుని పేరు",
      priority: "ప్రాధాన్యత",
    },
  },
};

/**
 * Determine which fields still need to be asked after analyzing the initial complaint.
 * Required fields keep asking until valid; optional fields offer a Skip button.
 */
export function buildMissingFieldQueue(draft) {
  const queue = [];

  if (!draft.category) {
    queue.push("category");
  }
  if (!draft.problem || draft.problem.trim().length < 10) {
    queue.push("problem");
  }
  if (!draft.location || draft.location.trim().length < 3) {
    queue.push("location");
  }
  if (!draft.landmark) {
    queue.push("landmark");
  }
  if (!draft.citizenName) {
    queue.push("citizenName");
  }
  if (!draft.duration) {
    queue.push("duration");
  }

  return queue;
}

export function getPromptForField(field, language) {
  const copy = AGENT_COPY[language] || AGENT_COPY.en;
  switch (field) {
    case "category":
      return copy.askCategory;
    case "problem":
      return copy.askProblemRetry;
    case "location":
      return copy.askLocation;
    case "landmark":
      return copy.askLandmark;
    case "citizenName":
      return copy.askName;
    case "duration":
      return copy.askDuration;
    default:
      return copy.askComplaint;
  }
}

export const OPTIONAL_FIELDS = new Set(["landmark", "citizenName", "duration"]);
