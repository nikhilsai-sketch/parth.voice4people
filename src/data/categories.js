// Complaint categories available in the registration dropdown.
// Keeping category IDs separate from display labels lets the UI switch
// cleanly between English and Telugu without changing saved data.

export const CATEGORIES = [
  {
    id: 'roads_footpaths',
    label: {
      en: 'Roads & Footpaths',
      te: 'రోడ్లు మరియు ఫుట్‌పాత్‌లు',
    },
  },
  {
    id: 'water_supply',
    label: {
      en: 'Water Supply',
      te: 'నీటి సరఫరా',
    },
  },
  {
    id: 'streetlights',
    label: {
      en: 'Streetlights',
      te: 'వీధి దీపాలు',
    },
  },
  {
    id: 'sanitation_garbage',
    label: {
      en: 'Sanitation & Garbage',
      te: 'పారిశుధ్యం మరియు చెత్త',
    },
  },
  {
    id: 'drainage_sewage',
    label: {
      en: 'Drainage & Sewage',
      te: 'డ్రైనేజీ మరియు మురుగునీరు',
    },
  },
  {
    id: 'electricity',
    label: {
      en: 'Public Electricity Issue',
      te: 'ప్రజా విద్యుత్ సమస్య',
    },
  },
  {
    id: 'public_safety',
    label: {
      en: 'Public Safety & Hazard',
      te: 'ప్రజా భద్రత మరియు ప్రమాదం',
    },
  },
  {
    id: 'other',
    label: {
      en: 'Other Civic Issue',
      te: 'ఇతర పౌర సమస్య',
    },
  },
];

// Helper to get a category label in the current language.
export function getCategoryLabel(categoryId, language = 'en') {
  const found = CATEGORIES.find((item) => item.id === categoryId);
  if (!found) {
    return categoryId;
  }
  return found.label[language] || found.label.en;
}
