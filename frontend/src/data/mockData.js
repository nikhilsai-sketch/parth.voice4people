/**
 * Bilingual UI text and realistic sample civic complaints.
 * Note: These are SIMULATED demo samples so the frontend works cleanly
 * before your teammate connects Sarvam AI Speech-to-Text and the backend API.
 */

export const CATEGORIES = [
  {
    id: "roads_footpaths",
    label: { en: "Damaged Roads", te: "దెబ్బతిన్న రోడ్లు" },
    shortDesc: { en: "Potholes & cracks", te: "గుంతలు & పగుళ్లు" },
    department: { en: "Roads & Buildings Dept.", te: "రోడ్లు & భవనాల శాఖ" },
    priority: { en: "High", te: "అత్యవసరం" },
    sampleTranscript: {
      en: "There is a large pothole near the main bus stop on MG Road. Two-wheelers are slipping every evening, especially during rain.",
      te: "ఎంజీ రోడ్డులోని ప్రధాన బస్ స్టాప్ దగ్గర పెద్ద గుంత ఏర్పడింది. సాయంత్రం సమయంలో, ముఖ్యంగా వర్షం పడినప్పుడు బైక్‌లు జారిపోతున్నాయి.",
    },
    sampleAiResponse: {
      en: "Thank you for reporting this road hazard. Your complaint has been categorized under Damaged Roads and prepared for the Roads & Buildings Department with High priority due to commuter safety risk.",
      te: "ఈ రోడ్డు సమస్యను తెలియజేసినందుకు ధన్యవాదాలు. మీ ఫిర్యాదును 'దెబ్బతిన్న రోడ్లు' విభాగంలో నమోదు చేసి, ప్రయాణికుల భద్రత దృష్ట్యా రోడ్లు & భవనాల శాఖకు అత్యవసర ప్రాధాన్యతతో సిద్ధం చేసాము.",
    },
    sampleLocation: { en: "Main Bus Stop, MG Road", te: "ప్రధాన బస్ స్టాప్, ఎంజీ రోడ్డు" },
    sampleWard: "Ward 14",
  },
  {
    id: "sanitation_garbage",
    label: { en: "Garbage Collection", te: "చెత్త సేకరణ" },
    shortDesc: { en: "Overflowing bins", te: "నిండిపోయిన చెత్త డబ్బాలు" },
    department: { en: "Sanitation Wing", te: "పారిశుధ్య విభాగం" },
    priority: { en: "Medium", te: "మధ్యస్థం" },
    sampleTranscript: {
      en: "Garbage has not been collected in Sri Nagar Colony for three days. The bin near the park corner is overflowing and causing a foul smell.",
      te: "శ్రీ నగర్ కాలనీలో మూడు రోజులుగా చెత్త సేకరించలేదు. పార్క్ మూలలోని చెత్త డబ్బా నిండిపోయి దుర్వాసన వస్తోంది.",
    },
    sampleAiResponse: {
      en: "We have noted the missed garbage collection at Sri Nagar Colony. This draft complaint is routed to the Sanitation Wing for scheduled pickup and bin clearance.",
      te: "శ్రీ నగర్ కాలనీలో చెత్త సేకరణ జరగలేదనే సమస్యను గుర్తించాము. ఈ ఫిర్యాదును చెత్త తొలగింపు కోసం పారిశుధ్య విభాగానికి కేటాయించాము.",
    },
    sampleLocation: { en: "Park Corner, Sri Nagar Colony", te: "పార్క్ మూల, శ్రీ నగర్ కాలనీ" },
    sampleWard: "Ward 22",
  },
  {
    id: "water_supply",
    label: { en: "Water Shortage", te: "నీటి కొరత" },
    shortDesc: { en: "Low pressure / supply", te: "సరఫరా అంతరాయం" },
    department: { en: "Water Supply Board", te: "నీటి సరఫరా బోర్డు" },
    priority: { en: "High", te: "అత్యవసరం" },
    sampleTranscript: {
      en: "Our street in Gandhi Nagar has had no drinking water supply since yesterday morning. Residents need an urgent update or water tanker.",
      te: "గాంధీ నగర్‌లోని మా వీధిలో నిన్న ఉదయం నుండి త్రాగునీటి సరఫరా లేదు. వెంటనే మరమ్మతులు లేదా వాటర్ ట్యాంకర్ ఏర్పాటు చేయగలరు.",
    },
    sampleAiResponse: {
      en: "Understood. Water supply interruptions are treated as High priority. Your complaint summary is ready for the Water Supply Board, including a request for tanker assistance.",
      te: "అర్థమైంది. త్రాగునీటి సమస్యలకు అత్యవసర ప్రాధాన్యత ఇస్తాము. వాటర్ ట్యాంకర్ విజ్ఞప్తితో సహా మీ ఫిర్యాదు నీటి సరఫరా బోర్డుకు సిద్ధంగా ఉంది.",
    },
    sampleLocation: { en: "4th Lane, Gandhi Nagar", te: "4వ లైన్, గాంధీ నగర్" },
    sampleWard: "Ward 09",
  },
  {
    id: "drainage_sewage",
    label: { en: "Drainage", te: "డ్రైనేజీ సమస్య" },
    shortDesc: { en: "Blocked or overflowing", te: "మూసుకుపోయిన కాలువలు" },
    department: { en: "Drainage & Sewerage Dept.", te: "డ్రైనేజీ & మురుగునీటి శాఖ" },
    priority: { en: "High", te: "అత్యవసరం" },
    sampleTranscript: {
      en: "The open drain outside the primary school gate is completely blocked and dirty water is overflowing onto the footpath.",
      te: "ప్రాథమిక పాఠశాల గేటు బయట ఉన్న డ్రైనేజీ పూర్తిగా మూసుకుపోయి మురుగునీరు ఫుట్‌పాత్‌పైకి పారుతోంది.",
    },
    sampleAiResponse: {
      en: "Thank you for flagging this sanitation hazard near a school. Your complaint has been prioritized as High and mapped to the Drainage & Sewerage Department.",
      te: "పాఠశాల సమీపంలోని ఈ మురుగునీటి సమస్యను తెలియజేసినందుకు ధన్యవాదాలు. దీనిని అత్యవసర ప్రాధాన్యతతో డ్రైనేజీ & మురుగునీటి శాఖకు కేటాయించాము.",
    },
    sampleLocation: { en: "Near Primary School Gate", te: "ప్రాథమిక పాఠశాల గేటు దగ్గర" },
    sampleWard: "Ward 18",
  },
  {
    id: "streetlights",
    label: { en: "Streetlights", te: "వీధి దీపాలు" },
    shortDesc: { en: "Lights not working", te: "వెలగని లైట్లు" },
    department: { en: "Electrical Maintenance Dept.", te: "విద్యుత్ నిర్వహణ శాఖ" },
    priority: { en: "Medium", te: "మధ్యస్థం" },
    sampleTranscript: {
      en: "Four streetlights along the hospital lane have been off for a week, making it very dark and unsafe to walk after 7 PM.",
      te: "ఆసుపత్రి వీధిలో నాలుగు వీధి దీపాలు వారం రోజులుగా వెలగడం లేదు. రాత్రి 7 గంటల తర్వాత నడవడానికి చాలా చీకటిగా, ప్రమాదకరంగా ఉంది.",
    },
    sampleAiResponse: {
      en: "Your streetlight outage report is ready for the Electrical Maintenance Department. Please verify the exact ward or pole landmark below before submitting.",
      te: "మీ వీధి దీపాల ఫిర్యాదు విద్యుత్ నిర్వహణ శాఖకు సిద్ధంగా ఉంది. సమర్పించే ముందు దయచేసి క్రింద ఉన్న ప్రాంతం లేదా వార్డు వివరాలను సరిచూసుకోండి.",
    },
    sampleLocation: { en: "Hospital Lane Junction", te: "ఆసుపత్రి వీధి జంక్షన్" },
    sampleWard: "Ward 06",
  },
];

export const UI_COPY = {
  en: {
    brandTitle: "PARTH – Voice for People",
    tagline: "Your Voice, Your City",
    demoBadge: "Demo Mode (Simulated Voice)",
    heroDesc:
      "Report civic issues like damaged roads, garbage, water shortages, drainage, and streetlights in Telugu or English using your voice.",
    voiceStatusIdle: "Ready to listen in English",
    voiceStatusRecording: "Listening… Speak your complaint clearly (simulated)",
    voiceStatusProcessing: "Processing your speech and preparing AI response…",
    voiceStatusDone: "Sample speech recognized! Review or edit below.",
    micLabel: "Speak Your Complaint",
    micSub: "Tap the microphone to start a simulated voice recording",
    micSubRecording: "Click Stop Recording when you finish speaking",
    stopBtn: "Stop Recording",
    clearBtn: "Clear / Reset",
    categoriesTitle: "Choose Civic Issue",
    categoriesSubtitle:
      "Select a category to load a matching sample complaint, or start speaking right away.",
    transcriptTitle: "Recognized Speech",
    transcriptSubtitle: "Your voice converted to text (editable)",
    transcriptPlaceholder:
      "Your spoken complaint will appear here after recording stops. You can also type or edit directly…",
    detectedLabel: "Language: English",
    copyBtn: "Copy Text",
    copiedBtn: "Copied!",
    charsSuffix: "characters",
    aiTitle: "AI Assistant Response",
    aiSubtitle: "Smart summary & department routing (simulated)",
    aiSimulatedPill: "Simulated Response",
    aiEmpty:
      "Tap 'Speak Your Complaint' and stop recording to see how PARTH understands your issue and routes it to the right city department.",
    aiProcessing: "Generating helpful response…",
    aiRefLabel: "Reference ID",
    aiDeptLabel: "Department",
    aiPriorityLabel: "Priority",
    detailsTitle: "Complaint Details",
    detailsSubtitle:
      "Confirm a few quick details so the civic department can resolve the issue faster.",
    fieldCategory: "Issue Category",
    fieldLocation: "Location / Landmark",
    fieldLocationPlaceholder: "e.g. Near Main Bus Stop, MG Road",
    fieldWard: "Ward / Area",
    fieldWardPlaceholder: "e.g. Ward 14",
    fieldPriority: "Urgency",
    fieldSummary: "Complaint Summary",
    fieldSummaryPlaceholder: "Automatically filled from recognized speech…",
    fieldPhone: "Mobile Number (Optional)",
    fieldPhonePlaceholder: "For SMS status updates",
    priorityHigh: "High",
    priorityMedium: "Medium",
    priorityLow: "Low",
    submitBtn: "Submit Demo Complaint",
    submitNote:
      "Prototype only: submitting here shows a confirmation preview and does not call any external API yet.",
    submittedTitle: "Demo complaint recorded locally!",
    submittedText:
      "Reference ID {id} is ready for {dept}. When your teammate connects the backend and Sarvam API, this button will submit directly to the server.",
    footerLine:
      "PARTH – Voice for People - Your Voice, Your City\nBuilt by: TEAM PARTH X -\nSALAPU NIKHAL SAI,\nRACHAMALLA SARAT ANJAN RAJ,\nRAMOJU SHANMUKHA SIVASAI CHINMAYA GOKUL,\nREYYI HARESH REDDY",
  },
  te: {
    brandTitle: "PARTH – Voice for People",
    tagline: "Your Voice, Your City · మీ గొంతు, మీ నగరం",
    demoBadge: "డెమో మోడ్ (నమూనా వాయిస్)",
    heroDesc:
      "రోడ్లు, చెత్త సేకరణ, నీటి కొరత, డ్రైనేజీ, వీధి దీపాలు వంటి ప్రజా సమస్యలను తెలుగు లేదా ఇంగ్లీషులో మీ గొంతుతో సులభంగా తెలియజేయండి.",
    voiceStatusIdle: "తెలుగులో వినడానికి సిద్ధంగా ఉంది",
    voiceStatusRecording: "వింటున్నాము… మీ సమస్యను స్పష్టంగా చెప్పండి (డెమో)",
    voiceStatusProcessing: "మీ మాటలను టెక్స్ట్‌గా మార్చి AI సమాధానం సిద్ధం చేస్తున్నాము…",
    voiceStatusDone: "నమూనా టెక్స్ట్ గుర్తించబడింది! క్రింద సరిచూసుకోండి.",
    micLabel: "Speak Your Complaint",
    micSub: "నమూనా వాయిస్ రికార్డింగ్ ప్రారంభించడానికి మైక్రోఫోన్ నొక్కండి",
    micSubRecording: "మాట్లాడటం పూర్తయ్యాక 'రికార్డింగ్ ఆపండి' నొక్కండి",
    stopBtn: "Stop Recording (ఆపండి)",
    clearBtn: "Clear / Reset (రీసెట్)",
    categoriesTitle: "సమస్య రకాన్ని ఎంచుకోండి",
    categoriesSubtitle:
      "సరిపోయే నమూనా ఫిర్యాదును చూడటానికి ఒక విభాగాన్ని ఎంచుకోండి లేదా నేరుగా మైక్ నొక్కండి.",
    transcriptTitle: "గుర్తించిన టెక్స్ట్ (Recognized Speech)",
    transcriptSubtitle: "మీ మాటలు టెక్స్ట్ రూపంలో (సవరించవచ్చు)",
    transcriptPlaceholder:
      "రికార్డింగ్ ఆపిన తర్వాత మీ ఫిర్యాదు టెక్స్ట్ ఇక్కడ కనిపిస్తుంది. మీరు నేరుగా కూడా టైప్ చేయవచ్చు…",
    detectedLabel: "భాష: తెలుగు (Telugu)",
    copyBtn: "కాపీ చేయండి",
    copiedBtn: "కాపీ అయింది!",
    charsSuffix: "అక్షరాలు",
    aiTitle: "AI సహాయక సమాధానం",
    aiSubtitle: "విభాగ కేటాయింపు & తదుపరి సూచనలు (డెమో)",
    aiSimulatedPill: "నమూనా సమాధానం",
    aiEmpty:
      "పార్త్ మీ సమస్యను ఎలా అర్థం చేసుకుని సరైన శాఖకు పంపిస్తుందో చూడటానికి 'Speak Your Complaint' నొక్కి ఆపండి.",
    aiProcessing: "సమాధానం సిద్ధం చేస్తున్నాము…",
    aiRefLabel: "రిఫరెన్స్ ID",
    aiDeptLabel: "శాఖ",
    aiPriorityLabel: "ప్రాధాన్యత",
    detailsTitle: "ఫిర్యాదు వివరాలు (Complaint Details)",
    detailsSubtitle:
      "సమస్య త్వరగా పరిష్కరించబడటానికి మరికొన్ని వివరాలను నిర్ధారించండి.",
    fieldCategory: "సమస్య విభాగం",
    fieldLocation: "ప్రాంతం / గుర్తు",
    fieldLocationPlaceholder: "ఉదా: ప్రధాన బస్ స్టాప్ దగ్గర, ఎంజీ రోడ్డు",
    fieldWard: "వార్డు / ఏరియా",
    fieldWardPlaceholder: "ఉదా: వార్డు 14",
    fieldPriority: "అత్యవసర స్థాయి",
    fieldSummary: "ఫిర్యాదు సారాంశం",
    fieldSummaryPlaceholder: "గుర్తించిన టెక్స్ట్ ఇక్కడ ఆటోమేటిక్‌గా వస్తుంది…",
    fieldPhone: "మొబైల్ నంబర్ (ఐచ్ఛికం)",
    fieldPhonePlaceholder: "SMS అప్‌డేట్‌ల కోసం",
    priorityHigh: "అత్యవసరం (High)",
    priorityMedium: "మధ్యస్థం (Medium)",
    priorityLow: "సాధారణం (Low)",
    submitBtn: "డెమో ఫిర్యాదును సమర్పించండి",
    submitNote:
      "ప్రస్తుతం ఇది డెమో మాత్రమే: బయటి APIలను కాల్ చేయకుండా స్థానిక నిర్ధారణను మాత్రమే చూపిస్తుంది.",
    submittedTitle: "డెమో ఫిర్యాదు నమోదు చేయబడింది!",
    submittedText:
      "రిఫరెన్స్ ID {id} — {dept} కోసం సిద్ధమైంది. మీ టీమ్ సభ్యుడు Sarvam APIని కనెక్ట్ చేసినప్పుడు ఇది నేరుగా సర్వర్‌కు పంపబడుతుంది.",
    footerLine:
      "PARTH – Voice for People - Your Voice, Your City\nBuilt by: TEAM PARTH X -\nSALAPU NIKHAL SAI,\nRACHAMALLA SARAT ANJAN RAJ,\nRAMOJU SHANMUKHA SIVASAI CHINMAYA GOKUL,\nREYYI HARESH REDDY",
  },
};
