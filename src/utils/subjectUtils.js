export const SUBJECT_PREFERENCES_KEY = "subject_preferences";
export const DEFAULT_STUDY_MINUTES = 25;
export const MIN_STUDY_MINUTES = 1;
export const MAX_STUDY_MINUTES = 240;
export const MAX_SUBJECT_LENGTH = 60;
export const STUDY_DURATION_PRESETS = Object.freeze([15, 25, 30, 45, 60, 90]);
export const STARTER_TIMER_SUBJECTS = Object.freeze([
  "General",
  "DSA",
  "Math",
  "ML",
]);

const POSITIVE_INTEGER_PATTERN = /^\d+$/;

function isPlainObject(value) {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

/**
 * Collapses repeated whitespace and trims leading/trailing spaces.
 */
export function normalizeSubjectName(name) {
  if (typeof name !== "string") {
    return "";
  }
  return name.trim().replace(/\s+/g, " ");
}

/**
 * Case-insensitive lookup key for subject deduplication and custom timing maps.
 */
export function getSubjectKey(name) {
  return normalizeSubjectName(name).toLowerCase();
}

/**
 * Validates a user-entered subject name while allowing new manual entries
 * such as "C++", "UI/UX", "Node.js", or "Discrete Math 101".
 */
export function validateSubjectName(name) {
  if (typeof name !== "string") {
    return {
      valid: false,
      value: "",
      error: "Please enter a valid subject name.",
    };
  }

  const normalized = normalizeSubjectName(name);
  if (!normalized) {
    return {
      valid: false,
      value: "",
      error: "Please add a subject before scheduling.",
    };
  }

  if (normalized.length > MAX_SUBJECT_LENGTH) {
    return {
      valid: false,
      value: normalized,
      error: `Subject name must be ${MAX_SUBJECT_LENGTH} characters or fewer.`,
    };
  }

  // Require at least one alphanumeric character (Unicode-aware).
  if (!/[\p{L}\p{N}]/u.test(normalized)) {
    return {
      valid: false,
      value: normalized,
      error: "Subject name must include a letter or number.",
    };
  }

  return {
    valid: true,
    value: normalized,
    error: "",
  };
}

/**
 * Strictly validates a study duration in whole minutes (1–240).
 */
export function validateStudyMinutes(value) {
  let numericValue;

  if (typeof value === "number") {
    if (!Number.isFinite(value) || !Number.isInteger(value)) {
      return {
        valid: false,
        value: null,
        error: `Enter a whole number between ${MIN_STUDY_MINUTES} and ${MAX_STUDY_MINUTES} minutes.`,
      };
    }
    numericValue = value;
  } else if (typeof value === "string") {
    const trimmed = value.trim();
    if (!trimmed) {
      return {
        valid: false,
        value: null,
        error: `Enter a duration between ${MIN_STUDY_MINUTES} and ${MAX_STUDY_MINUTES} minutes.`,
      };
    }
    if (!POSITIVE_INTEGER_PATTERN.test(trimmed)) {
      return {
        valid: false,
        value: null,
        error: `Enter a whole number between ${MIN_STUDY_MINUTES} and ${MAX_STUDY_MINUTES} minutes.`,
      };
    }
    numericValue = Number(trimmed);
  } else {
    return {
      valid: false,
      value: null,
      error: `Enter a duration between ${MIN_STUDY_MINUTES} and ${MAX_STUDY_MINUTES} minutes.`,
    };
  }

  if (numericValue < MIN_STUDY_MINUTES || numericValue > MAX_STUDY_MINUTES) {
    return {
      valid: false,
      value: null,
      error: `Duration must be between ${MIN_STUDY_MINUTES} and ${MAX_STUDY_MINUTES} minutes.`,
    };
  }

  return {
    valid: true,
    value: numericValue,
    error: "",
  };
}

/**
 * Resolves the active study duration from preset dropdown + optional manual input.
 * Manual input takes precedence when non-empty.
 */
export function resolveDurationSelection(presetValue, manualValue) {
  const hasManual =
    manualValue !== undefined &&
    manualValue !== null &&
    String(manualValue).trim() !== "";

  if (hasManual) {
    const validation = validateStudyMinutes(manualValue);
    return {
      ...validation,
      source: "manual",
    };
  }

  const validation = validateStudyMinutes(presetValue);
  return {
    ...validation,
    source: "preset",
  };
}

/**
 * Builds a case-insensitively deduplicated list of subjects preserving the first seen casing.
 */
export function collectKnownSubjects({
  savedSubjects = [],
  tasks = [],
  logs = [],
  extraSubjects = [],
} = {}) {
  const seen = new Set();
  const result = [];

  const addCandidate = (raw) => {
    const normalized = normalizeSubjectName(raw);
    if (!normalized) return;
    const key = normalized.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    result.push(normalized);
  };

  if (Array.isArray(savedSubjects)) {
    savedSubjects.forEach(addCandidate);
  }
  if (Array.isArray(tasks)) {
    tasks.forEach((task) => addCandidate(task?.subject));
  }
  if (Array.isArray(logs)) {
    logs.forEach((log) => addCandidate(log?.subject));
  }
  if (Array.isArray(extraSubjects)) {
    extraSubjects.forEach(addCandidate);
  }

  return result;
}

/**
 * Returns the canonical casing of an existing subject if matched case-insensitively,
 * otherwise returns the normalized input string.
 */
export function resolveCanonicalSubject(name, knownSubjects = []) {
  const normalized = normalizeSubjectName(name);
  if (!normalized) return "";
  const key = normalized.toLowerCase();

  if (Array.isArray(knownSubjects)) {
    const match = knownSubjects.find((item) => getSubjectKey(item) === key);
    if (match) {
      return normalizeSubjectName(match);
    }
  }

  return normalized;
}

/**
 * Filters known subjects dynamically (case-insensitive), ranking prefix matches before substrings.
 */
export function getSubjectSuggestions(query, knownSubjects = []) {
  const deduped = collectKnownSubjects({ savedSubjects: knownSubjects });
  const normalizedQuery = normalizeSubjectName(query).toLowerCase();

  if (!normalizedQuery) {
    return deduped;
  }

  const prefixMatches = [];
  const substringMatches = [];

  for (const subject of deduped) {
    const lower = subject.toLowerCase();
    if (lower.startsWith(normalizedQuery)) {
      prefixMatches.push(subject);
    } else if (lower.includes(normalizedQuery)) {
      substringMatches.push(subject);
    }
  }

  return [...prefixMatches, ...substringMatches];
}

/**
 * Returns true if the subject has an explicitly saved valid custom timing.
 */
export function hasCustomTiming(subject, customTimings = {}) {
  const key = getSubjectKey(subject);
  if (!key || !isPlainObject(customTimings)) {
    return false;
  }
  if (!Object.prototype.hasOwnProperty.call(customTimings, key)) {
    return false;
  }
  return validateStudyMinutes(customTimings[key]).valid;
}

/**
 * Gets a subject's custom timing if valid, otherwise returns DEFAULT_STUDY_MINUTES (25).
 */
export function getSubjectTiming(subject, customTimings = {}) {
  const key = getSubjectKey(subject);
  if (!key || !isPlainObject(customTimings)) {
    return DEFAULT_STUDY_MINUTES;
  }
  if (!Object.prototype.hasOwnProperty.call(customTimings, key)) {
    return DEFAULT_STUDY_MINUTES;
  }
  const validation = validateStudyMinutes(customTimings[key]);
  return validation.valid ? validation.value : DEFAULT_STUDY_MINUTES;
}

/**
 * Creates a clean empty preferences structure.
 */
export function createEmptySubjectPreferences() {
  return {
    savedSubjects: [],
    customTimings: {},
  };
}

/**
 * Normalizes a raw preferences object, dropping invalid entries without throwing.
 */
export function normalizeSubjectPreferences(raw) {
  if (!isPlainObject(raw)) {
    return createEmptySubjectPreferences();
  }

  const savedSubjects = collectKnownSubjects({
    savedSubjects: Array.isArray(raw.savedSubjects) ? raw.savedSubjects : [],
  });

  const customTimings = {};
  if (isPlainObject(raw.customTimings)) {
    for (const [rawKey, rawMinutes] of Object.entries(raw.customTimings)) {
      const key = getSubjectKey(rawKey);
      if (!key) continue;
      const validation = validateStudyMinutes(rawMinutes);
      if (validation.valid) {
        customTimings[key] = validation.value;
      }
    }
  }

  return {
    savedSubjects,
    customTimings,
  };
}

/**
 * Immutably remembers a subject name, preventing case-insensitive duplicates.
 */
export function addSavedSubject(prefs, subject) {
  const current = normalizeSubjectPreferences(prefs);
  const validation = validateSubjectName(subject);
  if (!validation.valid) {
    return {
      prefs: current,
      subject: "",
      added: false,
      error: validation.error,
    };
  }

  const key = getSubjectKey(validation.value);
  const existing = current.savedSubjects.find((item) => getSubjectKey(item) === key);
  if (existing) {
    return {
      prefs: current,
      subject: existing,
      added: false,
      error: "",
    };
  }

  return {
    prefs: {
      savedSubjects: [...current.savedSubjects, validation.value],
      customTimings: { ...current.customTimings },
    },
    subject: validation.value,
    added: true,
    error: "",
  };
}

/**
 * Immutably sets a validated custom study duration for one subject without affecting others.
 */
export function setSubjectTiming(prefs, subject, minutes) {
  const current = normalizeSubjectPreferences(prefs);
  const nameValidation = validateSubjectName(subject);
  if (!nameValidation.valid) {
    return {
      prefs: current,
      error: nameValidation.error,
    };
  }

  const minutesValidation = validateStudyMinutes(minutes);
  if (!minutesValidation.valid) {
    return {
      prefs: current,
      error: minutesValidation.error,
    };
  }

  const key = getSubjectKey(nameValidation.value);
  const existing = current.savedSubjects.find((item) => getSubjectKey(item) === key);
  const savedSubjects = existing
    ? current.savedSubjects
    : [...current.savedSubjects, nameValidation.value];

  return {
    prefs: {
      savedSubjects,
      customTimings: {
        ...current.customTimings,
        [key]: minutesValidation.value,
      },
    },
    error: "",
  };
}

/**
 * Immutably removes a subject's custom timing while keeping the subject in savedSubjects.
 */
export function resetSubjectTiming(prefs, subject) {
  const current = normalizeSubjectPreferences(prefs);
  const key = getSubjectKey(subject);
  if (!key || !Object.prototype.hasOwnProperty.call(current.customTimings, key)) {
    return current;
  }

  const nextTimings = { ...current.customTimings };
  delete nextTimings[key];

  return {
    savedSubjects: current.savedSubjects,
    customTimings: nextTimings,
  };
}

/**
 * Reads subject preferences from storage safely without throwing on missing or corrupt JSON.
 */
export function inspectSubjectPreferences(storage) {
  if (!storage || typeof storage.getItem !== "function") {
    return {
      status: "unavailable",
      prefs: createEmptySubjectPreferences(),
    };
  }

  try {
    const raw = storage.getItem(SUBJECT_PREFERENCES_KEY);
    if (raw === null || raw === undefined || raw === "") {
      return {
        status: "missing",
        prefs: createEmptySubjectPreferences(),
      };
    }

    const parsed = JSON.parse(raw);
    if (!isPlainObject(parsed)) {
      return {
        status: "invalid",
        prefs: createEmptySubjectPreferences(),
      };
    }

    return {
      status: "ok",
      prefs: normalizeSubjectPreferences(parsed),
    };
  } catch {
    return {
      status: "corrupt",
      prefs: createEmptySubjectPreferences(),
    };
  }
}

/**
 * Convenience reader returning normalized subject preferences.
 */
export function readSubjectPreferences(storage) {
  return inspectSubjectPreferences(storage).prefs;
}

/**
 * Persists subject preferences safely without throwing on quota/access errors.
 */
export function writeSubjectPreferences(storage, prefs) {
  if (!storage || typeof storage.setItem !== "function") {
    return false;
  }

  try {
    const normalized = normalizeSubjectPreferences(prefs);
    storage.setItem(SUBJECT_PREFERENCES_KEY, JSON.stringify(normalized));
    return true;
  } catch {
    return false;
  }
}

/**
 * Converts a duration into paired { preset, manual } state for DurationControls.
 */
export function splitDurationForControls(
  minutes,
  fallbackPreset = DEFAULT_STUDY_MINUTES
) {
  const validation = validateStudyMinutes(minutes);
  const safeFallback = STUDY_DURATION_PRESETS.includes(fallbackPreset)
    ? fallbackPreset
    : DEFAULT_STUDY_MINUTES;

  if (!validation.valid) {
    return {
      preset: safeFallback,
      manual: "",
    };
  }

  if (STUDY_DURATION_PRESETS.includes(validation.value)) {
    return {
      preset: validation.value,
      manual: "",
    };
  }

  return {
    preset: safeFallback,
    manual: String(validation.value),
  };
}

function pad2(value) {
  return String(Math.max(0, Math.floor(value))).padStart(2, "0");
}

/**
 * Returns the matching preset duration if totalMinutes is one of STUDY_DURATION_PRESETS,
 * otherwise returns null.
 */
export function getMatchingPreset(totalMinutes) {
  const validation = validateStudyMinutes(totalMinutes);
  if (!validation.valid) {
    return null;
  }
  return STUDY_DURATION_PRESETS.includes(validation.value)
    ? validation.value
    : null;
}

/**
 * Splits a valid duration in minutes into zero-padded { hours, minutes } strings.
 * Example: 90 -> { hours: "01", minutes: "30" }, 12 -> { hours: "00", minutes: "12" }.
 */
export function splitMinutesToHoursMinutes(totalMinutes) {
  const validation = validateStudyMinutes(totalMinutes);
  if (!validation.valid) {
    return { hours: "00", minutes: "00" };
  }
  const hrs = Math.floor(validation.value / 60);
  const mins = validation.value % 60;
  return {
    hours: pad2(hrs),
    minutes: pad2(mins),
  };
}

/**
 * Strictly validates separate Hours and Minutes fields (total 1–240 whole minutes).
 * Allows leaving one field blank (treated as 0) as long as the other is valid and total is 1–240.
 * Allows entering >59 in Minutes when Hours is 0 (e.g. Hours: 00, Minutes: 90 -> 90 min).
 */
export function parseHoursMinutes(hoursValue, minutesValue) {
  const rawHours =
    hoursValue === undefined || hoursValue === null ? "" : String(hoursValue).trim();
  const rawMinutes =
    minutesValue === undefined || minutesValue === null ? "" : String(minutesValue).trim();

  if (rawHours === "" && rawMinutes === "") {
    return {
      valid: false,
      value: null,
      error: `Enter a duration between ${MIN_STUDY_MINUTES} and ${MAX_STUDY_MINUTES} minutes.`,
    };
  }

  if (rawHours !== "" && !POSITIVE_INTEGER_PATTERN.test(rawHours)) {
    return {
      valid: false,
      value: null,
      error: "Hours must be a non-negative whole number.",
    };
  }

  if (rawMinutes !== "" && !POSITIVE_INTEGER_PATTERN.test(rawMinutes)) {
    return {
      valid: false,
      value: null,
      error: "Minutes must be a non-negative whole number.",
    };
  }

  const parsedHours = rawHours === "" ? 0 : Number(rawHours);
  const parsedMinutes = rawMinutes === "" ? 0 : Number(rawMinutes);
  const totalMinutes = parsedHours * 60 + parsedMinutes;

  return validateStudyMinutes(totalMinutes);
}

/**
 * Builds synchronized state for the Flexible Study Duration controls from a total minutes value.
 * Presets highlight when totalMinutes matches a preset; non-preset values clear preset highlight.
 */
export function createDurationState(totalMinutes = DEFAULT_STUDY_MINUTES) {
  const validation = validateStudyMinutes(totalMinutes);
  const safeMinutes = validation.valid ? validation.value : DEFAULT_STUDY_MINUTES;
  const { hours, minutes } = splitMinutesToHoursMinutes(safeMinutes);

  return {
    totalMinutes: safeMinutes,
    selectedPreset: getMatchingPreset(safeMinutes),
    hours,
    minutes,
  };
}

/**
 * Updates duration state when a user selects a quick preset button.
 * Automatically updates both Hours and Minutes fields.
 */
export function applyPresetToDurationState(presetMinutes) {
  const safePreset = STUDY_DURATION_PRESETS.includes(Number(presetMinutes))
    ? Number(presetMinutes)
    : DEFAULT_STUDY_MINUTES;
  const { hours, minutes } = splitMinutesToHoursMinutes(safePreset);

  return {
    totalMinutes: safePreset,
    selectedPreset: safePreset,
    hours,
    minutes,
    error: "",
  };
}

/**
 * Updates duration state when a user manually edits Hours or Minutes.
 * Always clears the active preset selection so manual editing is unambiguous.
 */
export function applyManualHoursMinutesEdit(hoursValue, minutesValue) {
  const parsed = parseHoursMinutes(hoursValue, minutesValue);
  return {
    selectedPreset: null,
    hours: hoursValue,
    minutes: minutesValue,
    totalMinutes: parsed.valid ? parsed.value : null,
    error: parsed.valid ? "" : parsed.error,
    valid: parsed.valid,
  };
}
