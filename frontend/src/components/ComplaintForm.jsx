import { useEffect, useRef, useState } from 'react';
import { CATEGORIES } from '../data/categories';
import { formatMessage } from '../data/translations';
import {
  MAX_DESCRIPTION_LENGTH,
  hasValidationErrors,
  validateComplaintForm,
} from '../utils/validation';
import { getFollowUpQuestions } from '../utils/followUpQuestions';
import GeotagPhotoCapture from './GeotagPhotoCapture';

const EMPTY_FORM = {
  citizenName: '',
  location: '',
  landmark: '',
  category: '',
  description: '',
};

export default function ComplaintForm({ t, language, onRegisterComplaint, initialValues = null }) {
  const [values, setValues] = useState(() =>
    initialValues ? { ...EMPTY_FORM, ...initialValues } : EMPTY_FORM,
  );
  const [photo, setPhoto] = useState(() => initialValues?.photo || null);
  const [errors, setErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [followUpQuestions, setFollowUpQuestions] = useState([]);
  const [followUpAnswers, setFollowUpAnswers] = useState({});
  const [hasCheckedFollowUps, setHasCheckedFollowUps] = useState(false);

  useEffect(() => {
    if (!initialValues) return;
    setValues({ ...EMPTY_FORM, ...initialValues });
    setPhoto(initialValues.photo || null);
    setErrors({});
    setTouched({});
    setFollowUpQuestions([]);
    setFollowUpAnswers({});
    setHasCheckedFollowUps(false);
  }, [initialValues]);

  const formRef = useRef(null);
  const errorSummaryRef = useRef(null);
  const followUpHeadingRef = useRef(null);

  const fieldIdMap = {
    location: 'location-input',
    category: 'category-select',
    description: 'description-textarea',
  };

  function handleFieldChange(field, value) {
    const updatedValues = { ...values, [field]: value };
    setValues(updatedValues);

    // Clear an existing error as soon as the user fixes that field.
    if (errors[field]) {
      const nextErrors = validateComplaintForm(updatedValues);
      setErrors((prev) => ({
        ...prev,
        [field]: nextErrors[field],
      }));
    }

    // If the user edits key details after seeing follow-up questions,
    // clear stale follow-up items and re-check on the next submit.
    if (
      hasCheckedFollowUps &&
      (field === 'description' || field === 'category' || field === 'location' || field === 'landmark')
    ) {
      setHasCheckedFollowUps(false);
      setFollowUpQuestions([]);
      setFollowUpAnswers({});
    }
  }

  // Validate only when the user leaves an edited/visited required field.
  function handleFieldBlur(field) {
    if (!touched[field]) {
      setTouched((prev) => ({ ...prev, [field]: true }));
    }
    const nextErrors = validateComplaintForm(values);
    setErrors((prev) => ({
      ...prev,
      [field]: nextErrors[field],
    }));
  }

  function finalizeRegistration(includeAnswers) {
    const structuredFollowUps = includeAnswers
      ? followUpQuestions
          .map((item) => ({
            id: item.id,
            questionEn: item.question.en,
            questionTe: item.question.te,
            answer: (followUpAnswers[item.id] || '').trim(),
          }))
          .filter((item) => item.answer.length > 0)
      : [];

    onRegisterComplaint({
      citizenName: values.citizenName.trim(),
      location: values.location.trim(),
      landmark: values.landmark.trim(),
      category: values.category,
      description: values.description.trim(),
      followUpAnswers: structuredFollowUps,
      photo: photo || null,
      language,
    });
  }

  function handlePhotoChange(nextPhoto) {
    setPhoto(nextPhoto);
    if (nextPhoto?.geotag?.address && !values.location.trim()) {
      handleFieldChange('location', nextPhoto.geotag.address);
    }
  }

  function handleSubmit(event) {
    event.preventDefault();

    const validationErrors = validateComplaintForm(values);
    setErrors(validationErrors);
    setTouched({ location: true, category: true, description: true });

    if (hasValidationErrors(validationErrors)) {
      // Move focus to the error summary so keyboard and screen-reader users hear errors immediately.
      window.setTimeout(() => {
        errorSummaryRef.current?.focus();
      }, 0);
      return;
    }

    // Step 2: Check whether the complaint is brief or missing helpful details.
    if (!hasCheckedFollowUps) {
      const questions = getFollowUpQuestions(values);
      if (questions.length > 0) {
        setFollowUpQuestions(questions);
        setHasCheckedFollowUps(true);
        window.setTimeout(() => {
          followUpHeadingRef.current?.focus();
        }, 0);
        return;
      }
      finalizeRegistration(false);
      return;
    }

    finalizeRegistration(true);
  }

  function handleReset() {
    setValues(EMPTY_FORM);
    setPhoto(null);
    setErrors({});
    setTouched({});
    setFollowUpQuestions([]);
    setFollowUpAnswers({});
    setHasCheckedFollowUps(false);
    // Reset native :user-invalid pseudo-class states as well.
    formRef.current?.reset();
  }

  // Only include active error keys so screen readers/UI never see empty items.
  const activeErrorEntries = Object.entries(errors).filter(([, key]) => Boolean(key));

  // Build aria-describedby with the hint always present and error ID added only while invalid.
  function getDescribedBy(hintId, errorId, hasError) {
    return hasError ? `${hintId} ${errorId}` : hintId;
  }

  const locationErrorKey = errors.location;
  const categoryErrorKey = errors.category;
  const descriptionErrorKey = errors.description;

  return (
    <section className="container--narrow" aria-labelledby="form-heading">
      <div className="page-header">
        <h1 id="form-heading" className="page-title" tabIndex={-1}>
          {t.formHeading}
        </h1>
        <p className="page-subtitle">{t.formSubtitle}</p>
      </div>

      <div className="surface-card">
        <p className="form-intro-note">{t.formNote}</p>

        {activeErrorEntries.length > 0 && (
          <div
            ref={errorSummaryRef}
            className="error-summary"
            role="alert"
            tabIndex={-1}
            aria-labelledby="error-summary-heading"
          >
            <h2 id="error-summary-heading" className="error-summary-title">
              <span aria-hidden="true">⚠</span>
              <span>{t.errorSummaryTitle}</span>
            </h2>
            <ul className="error-summary-list">
              {activeErrorEntries.map(([field, errorKey]) => (
                <li key={field}>
                  <a className="error-summary-link" href={`#${fieldIdMap[field]}`}>
                    {t.errors[errorKey]}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        )}

        <form ref={formRef} onSubmit={handleSubmit} noValidate>
          {/* 1. Citizen Name (Optional) */}
          <div className="form-field">
            <label className="field-label" htmlFor="citizen-name-input">
              <span>{t.citizenNameLabel}</span>
              <span className="field-tag field-tag--optional">{t.optionalBadge}</span>
            </label>
            <p id="citizen-name-hint" className="field-hint">
              {t.citizenNameHint}
            </p>
            <input
              id="citizen-name-input"
              name="citizenName"
              type="text"
              className="field-input"
              autoComplete="name"
              enterKeyHint="next"
              maxLength={100}
              placeholder={t.citizenNamePlaceholder}
              value={values.citizenName}
              aria-describedby="citizen-name-hint"
              onChange={(e) => handleFieldChange('citizenName', e.target.value)}
            />
          </div>

          {/* 2. Location (Required) */}
          <div className="form-field">
            <label className="field-label" htmlFor="location-input">
              <span>{t.locationLabel}</span>
              <span className="field-tag field-tag--required">{t.requiredBadge}</span>
            </label>
            <p id="location-hint" className="field-hint">
              {t.locationHint}
            </p>
            <input
              id="location-input"
              name="location"
              type="text"
              required
              autoComplete="street-address"
              enterKeyHint="next"
              maxLength={200}
              placeholder={t.locationPlaceholder}
              className={`field-input${locationErrorKey ? ' field-invalid' : ''}`}
              value={values.location}
              aria-invalid={locationErrorKey ? 'true' : 'false'}
              aria-describedby={getDescribedBy(
                'location-hint',
                'location-error',
                Boolean(locationErrorKey),
              )}
              onChange={(e) => handleFieldChange('location', e.target.value)}
              onBlur={() => handleFieldBlur('location')}
            />
            {locationErrorKey && (
              <p id="location-error" className="field-error">
                <span className="field-error-icon" role="img" aria-label={t.errorPrefix}>
                  ⚠
                </span>
                <span>{t.errors[locationErrorKey]}</span>
              </p>
            )}
          </div>

          {/* 3. Landmark (Optional) */}
          <div className="form-field">
            <label className="field-label" htmlFor="landmark-input">
              <span>{t.landmarkLabel}</span>
              <span className="field-tag field-tag--optional">{t.optionalBadge}</span>
            </label>
            <p id="landmark-hint" className="field-hint">
              {t.landmarkHint}
            </p>
            <input
              id="landmark-input"
              name="landmark"
              type="text"
              enterKeyHint="next"
              maxLength={150}
              placeholder={t.landmarkPlaceholder}
              className="field-input"
              value={values.landmark}
              aria-describedby="landmark-hint"
              onChange={(e) => handleFieldChange('landmark', e.target.value)}
            />
          </div>

          {/* 4. Complaint Category (Required) */}
          <div className="form-field">
            <label className="field-label" htmlFor="category-select">
              <span>{t.categoryLabel}</span>
              <span className="field-tag field-tag--required">{t.requiredBadge}</span>
            </label>
            <p id="category-hint" className="field-hint">
              {t.categoryHint}
            </p>
            <select
              id="category-select"
              name="category"
              required
              className={`field-select${categoryErrorKey ? ' field-invalid' : ''}`}
              value={values.category}
              aria-invalid={categoryErrorKey ? 'true' : 'false'}
              aria-describedby={getDescribedBy(
                'category-hint',
                'category-error',
                Boolean(categoryErrorKey),
              )}
              onChange={(e) => {
                handleFieldChange('category', e.target.value);
                setTouched((prev) => ({ ...prev, category: true }));
              }}
              onBlur={() => handleFieldBlur('category')}
            >
              <option value="" disabled>
                {t.categoryPlaceholder}
              </option>
              {CATEGORIES.map((category) => (
                <option key={category.id} value={category.id}>
                  {category.label[language] || category.label.en}
                </option>
              ))}
            </select>
            {categoryErrorKey && (
              <p id="category-error" className="field-error">
                <span className="field-error-icon" role="img" aria-label={t.errorPrefix}>
                  ⚠
                </span>
                <span>{t.errors[categoryErrorKey]}</span>
              </p>
            )}
          </div>

          {/* 5. Complaint Description (Required) */}
          <div className="form-field">
            <label className="field-label" htmlFor="description-textarea">
              <span>{t.descriptionLabel}</span>
              <span className="field-tag field-tag--required">{t.requiredBadge}</span>
            </label>
            <p id="description-hint" className="field-hint">
              {t.descriptionHint}
            </p>
            <textarea
              id="description-textarea"
              name="description"
              required
              maxLength={MAX_DESCRIPTION_LENGTH}
              placeholder={t.descriptionPlaceholder}
              className={`field-textarea${descriptionErrorKey ? ' field-invalid' : ''}`}
              value={values.description}
              aria-invalid={descriptionErrorKey ? 'true' : 'false'}
              aria-describedby={getDescribedBy(
                'description-hint',
                'description-error',
                Boolean(descriptionErrorKey),
              )}
              onChange={(e) => handleFieldChange('description', e.target.value)}
              onBlur={() => handleFieldBlur('description')}
            />
            <div className="field-meta-row">
              <span>
                {formatMessage(t.characterCountLabel, {
                  count: values.description.length,
                  max: MAX_DESCRIPTION_LENGTH,
                })}
              </span>
            </div>
            {descriptionErrorKey && (
              <p id="description-error" className="field-error">
                <span className="field-error-icon" role="img" aria-label={t.errorPrefix}>
                  ⚠
                </span>
                <span>{t.errors[descriptionErrorKey]}</span>
              </p>
            )}
          </div>

          {/* 6. Live Geotagged Photo Evidence (Optional) */}
          <GeotagPhotoCapture
            language={language}
            photo={photo}
            currentLocationValue={values.location}
            onPhotoChange={handlePhotoChange}
            onUseDetectedAddress={(address) => handleFieldChange('location', address)}
          />

          {/* Follow-up Questions Panel (shown only when complaint details are brief or unclear) */}
          {hasCheckedFollowUps && followUpQuestions.length > 0 && (
            <section className="followup-panel" aria-labelledby="followup-heading">
              <h2
                id="followup-heading"
                ref={followUpHeadingRef}
                className="followup-heading"
                tabIndex={-1}
              >
                <span aria-hidden="true">💬</span>
                <span>{t.followUpHeading}</span>
              </h2>
              <p className="followup-intro">{t.followUpIntro}</p>

              <div className="followup-list">
                {followUpQuestions.map((item) => {
                  const inputId = `followup-${item.id}`;
                  const reasonId = `followup-reason-${item.id}`;
                  return (
                    <div key={item.id} className="followup-item">
                      <label htmlFor={inputId}>
                        {item.question[language] || item.question.en}
                      </label>
                      <span id={reasonId} className="followup-reason">
                        {item.reason[language] || item.reason.en}
                      </span>
                      <input
                        id={inputId}
                        type="text"
                        className="field-input"
                        maxLength={300}
                        placeholder={t.followUpAnswerPlaceholder}
                        aria-describedby={reasonId}
                        value={followUpAnswers[item.id] || ''}
                        onChange={(e) =>
                          setFollowUpAnswers((prev) => ({
                            ...prev,
                            [item.id]: e.target.value,
                          }))
                        }
                      />
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Action Buttons */}
          <div className="button-row">
            <button id="submit-complaint-btn" type="submit" className="btn btn--primary">
              {hasCheckedFollowUps && followUpQuestions.length > 0
                ? t.followUpPrimaryBtn
                : t.submitBtn}
            </button>

            {hasCheckedFollowUps && followUpQuestions.length > 0 ? (
              <button
                id="skip-followup-btn"
                type="button"
                className="btn btn--secondary"
                onClick={() => finalizeRegistration(false)}
              >
                {t.followUpSkipBtn}
              </button>
            ) : (
              <button
                id="reset-form-btn"
                type="button"
                className="btn btn--secondary"
                onClick={handleReset}
              >
                {t.resetBtn}
              </button>
            )}
          </div>
        </form>
      </div>
    </section>
  );
}
