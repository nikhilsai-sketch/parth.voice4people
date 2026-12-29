// Simple, transparent rule-based helper that checks whether a complaint
// description is brief or missing helpful context, and suggests follow-up questions.
// This runs completely in the browser using plain JavaScript (no external AI calls).

const TIME_KEYWORDS = [
  'day',
  'days',
  'week',
  'weeks',
  'month',
  'months',
  'hour',
  'hours',
  'since',
  'yesterday',
  'today',
  'morning',
  'evening',
  'night',
  'monday',
  'tuesday',
  'wednesday',
  'thursday',
  'friday',
  'saturday',
  'sunday',
  'రోజు',
  'రోజులు',
  'వారం',
  'నెల',
  'గంట',
  'నుండి',
  'నిన్న',
  'ఈరోజు',
  'ఉదయం',
  'సాయంత్రం',
  'రాత్రి',
];

const CATEGORY_SPECIFIC_RULES = {
  roads_footpaths: {
    id: 'road_severity',
    keywords: ['traffic', 'block', 'deep', 'large', 'slip', 'accident', 'ట్రాఫిక్', 'పెద్ద', 'ప్రమాద', 'గుంత'],
    reason: {
      en: 'Knowing whether it affects safety or traffic helps describe the road issue.',
      te: 'ఇది రాకపోకలకు లేదా భద్రతకు ఇబ్బంది కలిగిస్తోందో లేదో రాయడం సహాయపడుతుంది.',
    },
    question: {
      en: 'How severe is the damage, and is it blocking vehicles or pedestrians?',
      te: 'నష్టం ఎంత పెద్దదిగా ఉంది, వాహనాలు లేదా నడిచే వారికి అడ్డంకి కలుగుతోందా?',
    },
  },
  water_supply: {
    id: 'water_issue_type',
    keywords: ['leak', 'dirty', 'pressure', 'no water', 'supply', 'లీక్', 'మురికి', 'నీరు రావడం లేదు', 'తక్కువ'],
    reason: {
      en: 'Water issues can mean no supply, low pressure, leakage, or dirty water.',
      te: 'నీటి సమస్య అంటే సరఫరా ఆగిపోవడం, తక్కువ ప్రెషర్, లీకేజీ లేదా మురికి నీరు కావచ్చు.',
    },
    question: {
      en: 'Is there no water supply, low pressure, a pipe leak, or dirty water?',
      te: 'నీరు అసలు రావడం లేదా, తక్కువగా వస్తోందా, పైప్ లీక్ అవుతోందా లేదా మురికి నీరు వస్తోందా?',
    },
  },
  streetlights: {
    id: 'streetlight_count',
    keywords: ['pole', 'one', 'two', 'three', 'all', 'flicker', 'స్తంభం', 'దీపాలు', 'అన్నీ'],
    reason: {
      en: 'Mentioning how many lights or a pole number makes the issue easier to locate.',
      te: 'ఎన్ని దీపాలు పని చేయడం లేదు లేదా స్తంభం నంబర్ రాస్తే గుర్తించడం సులభం అవుతుంది.',
    },
    question: {
      en: 'About how many streetlights are not working? (Include a pole number if visible.)',
      te: 'సుమారుగా ఎన్ని వీధి దీపాలు పని చేయడం లేదు? (కనిపిస్తే స్తంభం నంబర్ కూడా రాయండి.)',
    },
  },
  sanitation_garbage: {
    id: 'garbage_condition',
    keywords: ['overflow', 'smell', 'road', 'bin', 'collection', 'దుర్వాసన', 'రోడ్డు', 'డబ్బా', 'పొంగి'],
    reason: {
      en: 'Details about overflow or odor clarify the urgency of sanitation issues.',
      te: 'చెత్త రోడ్డుపైకి రావడం లేదా దుర్వాసన వంటి వివరాలు సమస్య తీవ్రతను తెలుపుతాయి.',
    },
    question: {
      en: 'Is garbage overflowing onto the street or causing strong smell / pests?',
      te: 'చెత్త రోడ్డుపైకి పొంగిపోతోందా లేదా దుర్వాసన, దోమలు వంటి ఇబ్బంది ఉందా?',
    },
  },
  drainage_sewage: {
    id: 'drainage_overflow',
    keywords: ['overflow', 'block', 'home', 'house', 'street', 'పొంగి', 'ఇల్లు', 'రోడ్డు', 'నిలిచి'],
    reason: {
      en: 'Clarifying whether dirty water is stagnating or entering homes helps explain the impact.',
      te: 'మురుగునీరు రోడ్డుపై నిలిచిపోయిందో లేదా ఇళ్లలోకి వస్తోందో తెలుపడం ఉపయోగకరంగా ఉంటుంది.',
    },
    question: {
      en: 'Is sewage water overflowing onto the road or entering nearby homes?',
      te: 'మురుగునీరు రోడ్డుపై పొంగుతోందా లేదా సమీప ఇళ్లలోకి వస్తోందా?',
    },
  },
  electricity: {
    id: 'electricity_hazard',
    keywords: ['wire', 'spark', 'pole', 'shock', 'outage', 'వైర్', 'తీగ', 'షాక్', 'కరెంట్'],
    reason: {
      en: 'Clarifying loose wires or sparks helps explain the safety risk clearly.',
      te: 'తెగిన తీగలు లేదా స్పార్క్స్ వంటి వివరాలు ప్రమాద తీవ్రతను స్పష్టం చేస్తాయి.',
    },
    question: {
      en: 'Are there any loose wires, sparks, or damaged poles? (For emergencies, contact local emergency services directly.)',
      te: 'తెగిన తీగలు, స్పార్క్స్ లేదా దెబ్బతిన్న స్తంభాలు ఉన్నాయా? (అత్యవసర పరిస్థితుల్లో నేరుగా స్థానిక అత్యవసర సేవలను సంప్రదించండి.)',
    },
  },
  public_safety: {
    id: 'safety_risk',
    keywords: ['danger', 'injury', 'immediate', 'child', 'open', 'ప్రమాద', 'గాయ', 'పిల్లలు', 'తెరిచి'],
    reason: {
      en: 'Explaining who is at risk helps clarify the safety concern.',
      te: 'ఎవరికి ప్రమాదం ఉందో రాయడం ద్వారా సమస్య ప్రాధాన్యత స్పష్టంగా అర్థమవుతుంది.',
    },
    question: {
      en: 'Is there an immediate danger to people walking or driving nearby? (Note: this demo tool cannot send emergency alerts.)',
      te: 'దగ్గరలో నడిచే వారికి లేదా వాహనదారులకు తక్షణ ప్రమాదం ఉందా? (గమనిక: ఈ డెమో యాప్ అత్యవసర సమాచారాన్ని పంపలేదు.)',
    },
  },
};

const EXACT_WORD_ASCII_KEYWORDS = new Set([
  'all',
  'one',
  'two',
  'three',
  'bin',
  'pole',
  'day',
  'days',
  'week',
  'weeks',
  'month',
  'months',
  'hour',
  'hours',
  'road',
  'home',
  'house',
  'open',
  'wire',
  'shock',
  'child',
]);

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function matchesKeyword(text, keyword) {
  const lowerText = text.toLowerCase();
  const lowerWord = keyword.toLowerCase();
  const isAscii = /^[\x00-\x7F]+$/.test(lowerWord);

  if (!isAscii) {
    // JS \b only handles ASCII word characters, so keep substring matching for Telugu.
    return lowerText.includes(lowerWord);
  }

  const escaped = escapeRegex(lowerWord);
  const pattern = EXACT_WORD_ASCII_KEYWORDS.has(lowerWord)
    ? `\\b${escaped}\\b`
    : `\\b${escaped}`;
  return new RegExp(pattern, 'i').test(text);
}

function includesAnyKeyword(text, keywords) {
  return keywords.some((word) => matchesKeyword(text, word));
}

function countWords(text) {
  return text.trim().split(/\s+/).filter(Boolean).length;
}

export function getFollowUpQuestions(values = {}) {
  const questions = [];
  const description = String(values.description || '').trim();
  const location = String(values.location || '').trim();
  const landmark = String(values.landmark || '').trim();

  // Rule 1: Description is too brief to explain the issue clearly.
  if (description.length < 35 || countWords(description) < 6) {
    questions.push({
      id: 'more_detail',
      reason: {
        en: 'Your description is quite short, so extra detail can make it clearer.',
        te: 'మీ వివరణ చాలా చిన్నదిగా ఉంది; మరిన్ని వివరాలు జత చేస్తే స్పష్టంగా ఉంటుంది.',
      },
      question: {
        en: 'What exactly is happening, and how is it affecting people nearby?',
        te: 'ఖచ్చితంగా ఏం జరుగుతోంది మరియు దాని వల్ల అక్కడి ప్రజలకు ఎలాంటి ఇబ్బంది కలుగుతోంది?',
      },
    });
  }

  // Rule 2: Ask how long the issue has existed if no time word is mentioned.
  if (!includesAnyKeyword(description, TIME_KEYWORDS)) {
    questions.push({
      id: 'duration',
      reason: {
        en: 'No timeframe was mentioned in your description.',
        te: 'ఈ సమస్య ఎప్పటి నుండి ఉందో మీ వివరణలో పేర్కొనలేదు.',
      },
      question: {
        en: 'How long has this problem been happening, or when did you first notice it?',
        te: 'ఈ సమస్య ఎప్పటి నుండి ఉంది, లేదా మీరు మొదట ఎప్పుడు గమనించారు?',
      },
    });
  }

  // Rule 3: Ask for a nearby landmark if landmark is empty and location is short.
  if (!landmark && (location.length < 14 || countWords(location) < 2)) {
    questions.push({
      id: 'landmark_hint',
      reason: {
        en: 'The location name looks short and no landmark was added.',
        te: 'ప్రదేశం పేరు చిన్నదిగా ఉంది మరియు సమీప గుర్తు (ల్యాండ్‌మార్క్) ఇవ్వలేదు.',
      },
      question: {
        en: 'Is there a nearby landmark (school, temple, bus stop, or shop) to identify the spot?',
        te: 'ఆ స్థలాన్ని సులభంగా గుర్తించడానికి సమీపంలో ఏదైనా పాఠశాల, దేవాలయం, బస్ స్టాప్ లేదా దుకాణం ఉందా?',
      },
    });
  }

  // Rule 4: Add one relevant category-specific question if we still have room (max 3).
  const categoryRule = CATEGORY_SPECIFIC_RULES[values.category];
  if (
    questions.length < 3 &&
    categoryRule &&
    !includesAnyKeyword(description, categoryRule.keywords)
  ) {
    questions.push({
      id: categoryRule.id,
      reason: categoryRule.reason,
      question: categoryRule.question,
    });
  }

  return questions.slice(0, 3);
}
