// Central dictionary for all English (en) and Telugu (te) text in the app.
// Updating a label here updates it everywhere in the UI.

export const INITIAL_STATUS = 'Demo Registered – Not Officially Submitted';

export const TRANSLATIONS = {
  en: {
    appName: 'PARTH – Voice for People',
    appSubtitle: 'Complaint Details & Registration (Demo)',
    skipToContent: 'Skip to main content',
    navLabel: 'Primary',
    navRegister: 'Register Complaint',
    navDashboard: 'My Demo Complaints',
    languageGroupLabel: 'Choose language',

    pageTitles: {
      form: 'Register Complaint | PARTH – Voice for People (Demo)',
      confirmation: 'Demo Registration Saved | PARTH – Voice for People (Demo)',
      dashboard: 'My Demo Complaints | PARTH – Voice for People (Demo)',
    },

    demoBannerTitle: 'PARTH Demo Mode',
    demoBannerBadge: 'Demonstration',
    demoBannerBody:
      'You can register and review a sample civic complaint using PARTH.',
    demoBannerFootnote:
      'Your complaint is saved locally on this device for demonstration purposes. It is not officially submitted to any government department.',

    // Form View
    formHeading: 'Register Your Complaint',
    formSubtitle:
      'Fill in the details below to practice organizing a civic complaint. Fields marked Required must be completed.',
    formNote:
      'Your details stay only on this device inside browser LocalStorage. Please do not enter sensitive personal IDs or private passwords.',

    requiredBadge: 'Required',
    optionalBadge: 'Optional',

    citizenNameLabel: 'Citizen Name',
    citizenNameHint: 'Leave blank if you prefer not to share your name.',
    citizenNamePlaceholder: 'For example: Lakshmi Devi',

    locationLabel: 'Location',
    locationHint: 'Enter the area, street, colony, village, or ward name.',
    locationPlaceholder: 'For example: Main Road, Gandhi Nagar, Ward 12',

    landmarkLabel: 'Landmark',
    landmarkHint: 'A nearby school, temple, bus stop, or shop makes the spot easier to find.',
    landmarkPlaceholder: 'For example: Near Government Primary School',

    categoryLabel: 'Complaint Category',
    categoryHint: 'Choose the type of civic problem closest to your complaint.',
    categoryPlaceholder: 'Select a complaint category',

    descriptionLabel: 'Complaint Description',
    descriptionHint: 'Explain clearly what the problem is and how it affects people.',
    descriptionPlaceholder:
      'Describe the issue in your own words (for example: large pothole near the junction causing two-wheelers to slip since Monday).',
    characterCountLabel: '{count} / {max} characters',

    // Validation Errors
    errorSummaryTitle: 'Please fix the following before continuing:',
    errorPrefix: 'Error',
    errors: {
      locationRequired: 'Please enter the location where the problem is happening.',
      locationTooShort: 'Please enter a slightly clearer location (at least 3 characters).',
      categoryRequired: 'Please choose a complaint category from the list.',
      descriptionRequired: 'Please describe the complaint.',
      descriptionTooShort: 'Please write at least 10 characters so the problem is understandable.',
      descriptionTooLong: 'Please keep the description within 1000 characters.',
    },

    // Follow-up Questions
    followUpHeading: 'A few quick questions to make this clearer',
    followUpIntro:
      'Some helpful details seem missing from your complaint description. You can answer any of the questions below (optional) or skip and register as is.',
    followUpAnswerPlaceholder: 'Type your answer here (optional)',
    followUpPrimaryBtn: 'Save Details & Register Demo Complaint',
    followUpSkipBtn: 'Skip & Register As Is',

    submitBtn: 'Register Demo Complaint',
    resetBtn: 'Clear Form',
    submittingAnnouncement: 'Demo complaint saved with reference number {ref}.',

    // Confirmation View
    confirmHeading: 'Demo Complaint Registered',
    confirmSubtitle:
      'Your complaint details have been organized and saved locally in this browser for demo viewing only.',
    refLabel: 'Demo Reference Number',
    statusLabel: 'Status',
    statusDisplay: INITIAL_STATUS,
    registeredDateLabel: 'Registration Date',
    citizenNameField: 'Citizen Name',
    locationField: 'Location',
    landmarkField: 'Landmark',
    categoryField: 'Category',
    descriptionField: 'Complaint Description',
    followUpDetailsField: 'Additional Details Added',
    confirmNoticeTitle: 'Not an Official Filing',
    confirmNoticeBody:
      'This reference number is generated only for this demo. It has NOT been forwarded to any government office, department, or officer, and it cannot be used for official tracking.',
    registerAnotherBtn: 'Register Another Complaint',
    viewDashboardBtn: 'View My Demo Complaints',

    // Dashboard View
    dashboardHeading: 'My Demo Complaints',
    dashboardSubtitle:
      'These demo complaints are stored temporarily in this browser’s LocalStorage. Clearing your browser data will remove them.',
    dashboardCountZero: '0 demo complaints saved in this browser',
    dashboardCountOne: '1 demo complaint saved in this browser',
    dashboardCountMany: '{count} demo complaints saved in this browser',
    newComplaintBtn: 'Register New Demo Complaint',
    emptyTitle: 'No demo complaints saved yet',
    emptyBody:
      'Register your first demo complaint to see how details, reference numbers, and status appear here.',
    cardRegisteredPrefix: 'Registered on',
    cardShowExtraDetails: 'View added follow-up details ({count})',
    storageWarning:
      'Note: Your browser could not access LocalStorage. Complaints will only stay visible until you close or refresh this page.',

    // Footer
    footerText:
      'PARTH – Voice for People · Complaint Details & Registration Demo Module · LocalStorage only (no government submission).',
  },

  te: {
    appName: 'PARTH – ప్రజల గొంతుక',
    appSubtitle: 'ఫిర్యాదు వివరాలు మరియు నమోదు (డెమో)',
    skipToContent: 'ప్రధాన విషయానికి వెళ్లండి',
    navLabel: 'ప్రధాన మెనూ',
    navRegister: 'ఫిర్యాదు నమోదు',
    navDashboard: 'నా డెమో ఫిర్యాదులు',
    languageGroupLabel: 'భాషను ఎంచుకోండి',

    pageTitles: {
      form: 'ఫిర్యాదు నమోదు | PARTH – ప్రజల గొంతుక (డెమో)',
      confirmation: 'డెమో నమోదు పూర్తయింది | PARTH – ప్రజల గొంతుక (డెమో)',
      dashboard: 'నా డెమో ఫిర్యాదులు | PARTH – ప్రజల గొంతుక (డెమో)',
    },

    demoBannerTitle: 'PARTH డెమో మోడ్',
    demoBannerBadge: 'ప్రదర్శన',
    demoBannerBody:
      'PARTH ద్వారా మీరు ఒక నమూనా పౌర ఫిర్యాదును నమోదు చేసి సమీక్షించవచ్చు.',
    demoBannerFootnote:
      'మీ ఫిర్యాదు ప్రదర్శన కోసం మాత్రమే ఈ పరికరంలో స్థానికంగా నిల్వ చేయబడుతుంది. ఇది ఏ ప్రభుత్వ శాఖకూ అధికారికంగా సమర్పించబడలేదు.',

    // Form View
    formHeading: 'మీ ఫిర్యాదును నమోదు చేయండి',
    formSubtitle:
      'పౌర ఫిర్యాదు వివరాలను నమోదు చేయడానికి క్రింది ఫారాన్ని పూరించండి. తప్పనిసరి అని గుర్తించిన గదులను తప్పకుండా నింపాలి.',
    formNote:
      'మీ వివరాలు ఈ పరికరంలోని బ్రౌజర్ LocalStorage లో మాత్రమే ఉంటాయి. దయచేసి సున్నితమైన వ్యక్తిగత గుర్తింపు సంఖ్యలు లేదా పాస్‌వర్డ్‌లను నమోదు చేయవద్దు.',

    requiredBadge: 'తప్పనిసరి',
    optionalBadge: 'ఐచ్ఛికం',

    citizenNameLabel: 'పౌరుని పేరు',
    citizenNameHint: 'మీ పేరు తెలియజేయడం ఇష్టం లేకపోతే ఖాళీగా వదిలేయండి.',
    citizenNamePlaceholder: 'ఉదాహరణకు: లక్ష్మీ దేవి',

    locationLabel: 'ప్రాంతం / ప్రదేశం',
    locationHint: 'వీధి, కాలనీ, గ్రామం లేదా వార్డు పేరును నమోదు చేయండి.',
    locationPlaceholder: 'ఉదాహరణకు: మెయిన్ రోడ్, గాంధీ నగర్, వార్డు 12',

    landmarkLabel: 'సమీప గుర్తు (ల్యాండ్‌మార్క్)',
    landmarkHint: 'సమీపంలోని పాఠశాల, దేవాలయం, బస్ స్టాప్ లేదా దుకాణం పేరు గుర్తించడంలో సహాయపడుతుంది.',
    landmarkPlaceholder: 'ఉదాహరణకు: ప్రభుత్వ ప్రాథమిక పాఠశాల దగ్గర',

    categoryLabel: 'ఫిర్యాదు వర్గం',
    categoryHint: 'మీ సమస్యకు దగ్గరగా ఉన్న వర్గాన్ని ఎంచుకోండి.',
    categoryPlaceholder: 'ఫిర్యాదు వర్గాన్ని ఎంచుకోండి',

    descriptionLabel: 'ఫిర్యాదు వివరాలు',
    descriptionHint: 'సమస్య ఏమిటో మరియు దాని వల్ల ప్రజలకు ఎలాంటి ఇబ్బంది కలుగుతోందో స్పష్టంగా రాయండి.',
    descriptionPlaceholder:
      'సమస్యను మీ మాటలలో వివరించండి (ఉదాహరణకు: సోమవారం నుండి కూడలి వద్ద పెద్ద గుంత వల్ల ద్విచక్ర వాహనాలు జారిపోతున్నాయి).',
    characterCountLabel: '{count} / {max} అక్షరాలు',

    // Validation Errors
    errorSummaryTitle: 'కొనసాగే ముందు దయచేసి క్రింది వివరాలను సరిచేయండి:',
    errorPrefix: 'లోపం',
    errors: {
      locationRequired: 'దయచేసి సమస్య ఉన్న ప్రాంతం / ప్రదేశాన్ని నమోదు చేయండి.',
      locationTooShort: 'దయచేసి ప్రాంతం పేరును మరింత స్పష్టంగా రాయండి (కనీసం 3 అక్షరాలు).',
      categoryRequired: 'దయచేసి జాబితా నుండి ఫిర్యాదు వర్గాన్ని ఎంచుకోండి.',
      descriptionRequired: 'దయచేసి ఫిర్యాదు వివరాలను రాయండి.',
      descriptionTooShort: 'సమస్య అర్థం కావడానికి దయచేసి కనీసం 10 అక్షరాలు రాయండి.',
      descriptionTooLong: 'దయచేసి ఫిర్యాదు వివరాలను 1000 అక్షరాలలోపు ఉంచండి.',
    },

    // Follow-up Questions
    followUpHeading: 'ఫిర్యాదును మరింత స్పష్టంగా చేయడానికి కొన్ని చిన్న ప్రశ్నలు',
    followUpIntro:
      'మీ ఫిర్యాదులో కొన్ని ఉపయోగకరమైన వివరాలు లేనట్లు కనిపిస్తున్నాయి. క్రింది ప్రశ్నలకు సమాధానాలు ఇవ్వవచ్చు (ఐచ్ఛికం), లేదా వదిలివేసి ఇప్పుడే నమోదు చేయవచ్చు.',
    followUpAnswerPlaceholder: 'మీ సమాధానం ఇక్కడ రాయండి (ఐచ్ఛికం)',
    followUpPrimaryBtn: 'వివరాలు జోడించి డెమో ఫిర్యాదు నమోదు చేయండి',
    followUpSkipBtn: 'వదిలివేసి ఇప్పుడే నమోదు చేయండి',

    submitBtn: 'డెమో ఫిర్యాదు నమోదు చేయండి',
    resetBtn: 'ఫారం ఖాళీ చేయండి',
    submittingAnnouncement: 'రిఫరెన్స్ నంబర్ {ref} తో డెమో ఫిర్యాదు సేవ్ చేయబడింది.',

    // Confirmation View
    confirmHeading: 'డెమో ఫిర్యాదు నమోదైంది',
    confirmSubtitle:
      'డెమో చూడటానికి మాత్రమే మీ ఫిర్యాదు వివరాలు ఈ బ్రౌజర్‌లో స్థానికంగా నిల్వ చేయబడ్డాయి.',
    refLabel: 'డెమో రిఫరెన్స్ నంబర్',
    statusLabel: 'స్థితి',
    statusDisplay: 'డెమో నమోదైంది – అధికారికంగా సమర్పించబడలేదు',
    registeredDateLabel: 'నమోదు తేదీ',
    citizenNameField: 'పౌరుని పేరు',
    locationField: 'ప్రాంతం / ప్రదేశం',
    landmarkField: 'సమీప గుర్తు',
    categoryField: 'వర్గం',
    descriptionField: 'ఫిర్యాదు వివరాలు',
    followUpDetailsField: 'జోడించిన అదనపు వివరాలు',
    confirmNoticeTitle: 'ఇది అధికారిక ఫిర్యాదు కాదు',
    confirmNoticeBody:
      'ఈ రిఫరెన్స్ నంబర్ కేవలం ఈ డెమో కోసం మాత్రమే రూపొందించబడింది. ఇది ఏ ప్రభుత్వ కార్యాలయానికి, శాఖకు లేదా అధికారికి పంపబడలేదు మరియు అధికారిక ట్రాకింగ్ కోసం ఉపయోగించలేరు.',
    registerAnotherBtn: 'మరో ఫిర్యాదు నమోదు చేయండి',
    viewDashboardBtn: 'నా డెమో ఫిర్యాదులు చూడండి',

    // Dashboard View
    dashboardHeading: 'నా డెమో ఫిర్యాదులు',
    dashboardSubtitle:
      'ఈ డెమో ఫిర్యాదులు మీ బ్రౌజర్ LocalStorage లో తాత్కాలికంగా నిల్వ చేయబడ్డాయి. బ్రౌజర్ డేటాను తొలగిస్తే ఇవి పోతాయి.',
    dashboardCountZero: 'ఈ బ్రౌజర్‌లో 0 డెమో ఫిర్యాదులు సేవ్ చేయబడ్డాయి',
    dashboardCountOne: 'ఈ బ్రౌజర్‌లో 1 డెమో ఫిర్యాదు సేవ్ చేయబడింది',
    dashboardCountMany: 'ఈ బ్రౌజర్‌లో {count} డెమో ఫిర్యాదులు సేవ్ చేయబడ్డాయి',
    newComplaintBtn: 'కొత్త డెమో ఫిర్యాదు నమోదు చేయండి',
    emptyTitle: 'ఇంకా ఏ డెమో ఫిర్యాదు సేవ్ చేయబడలేదు',
    emptyBody:
      'మీ మొదటి డెమో ఫిర్యాదును నమోదు చేసి, వివరాలు, రిఫరెన్స్ నంబర్ మరియు స్థితి ఇక్కడ ఎలా కనిపిస్తాయో చూడండి.',
    cardRegisteredPrefix: 'నమోదు తేదీ',
    cardShowExtraDetails: 'జోడించిన అదనపు వివరాలు చూడండి ({count})',
    storageWarning:
      'గమనిక: మీ బ్రౌజర్ LocalStorage ను యాక్సెస్ చేయలేకపోయింది. ఈ పేజీని రీఫ్రెష్ చేస్తే లేదా మూసివేస్తే ఫిర్యాదులు పోతాయి.',

    // Footer
    footerText:
      'PARTH – ప్రజల గొంతుక · ఫిర్యాదు వివరాలు మరియు నమోదు డెమో మాడ్యూల్ · LocalStorage మాత్రమే (ప్రభుత్వ సమర్పణ కాదు).',
  },
};

// Simple template helper: replaces {key} with values from params.
export function formatMessage(template, params = {}) {
  return Object.entries(params).reduce(
    (result, [key, value]) => result.replaceAll(`{${key}}`, String(value)),
    template,
  );
}
