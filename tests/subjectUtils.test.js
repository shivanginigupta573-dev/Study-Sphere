import test from "node:test";
import assert from "node:assert/strict";
import {
  DEFAULT_STUDY_MINUTES,
  MAX_STUDY_MINUTES,
  MAX_SUBJECT_LENGTH,
  MIN_STUDY_MINUTES,
  STUDY_DURATION_PRESETS,
  SUBJECT_PREFERENCES_KEY,
  addSavedSubject,
  applyManualHoursMinutesEdit,
  applyPresetToDurationState,
  collectKnownSubjects,
  createDurationState,
  createEmptySubjectPreferences,
  getMatchingPreset,
  getSubjectKey,
  getSubjectSuggestions,
  getSubjectTiming,
  hasCustomTiming,
  inspectSubjectPreferences,
  normalizeSubjectName,
  parseHoursMinutes,
  readSubjectPreferences,
  resetSubjectTiming,
  resolveCanonicalSubject,
  resolveDurationSelection,
  setSubjectTiming,
  splitDurationForControls,
  splitMinutesToHoursMinutes,
  validateStudyMinutes,
  validateSubjectName,
  writeSubjectPreferences,
} from "../src/utils/subjectUtils.js";

function createMemoryStorage(initial = {}) {
  const store = new Map(Object.entries(initial));
  return {
    getItem: (key) => (store.has(key) ? store.get(key) : null),
    setItem: (key, value) => {
      store.set(key, String(value));
    },
  };
}

test("constants expose expected preset durations and default", () => {
  assert.deepEqual(STUDY_DURATION_PRESETS, [15, 25, 30, 45, 60, 90]);
  assert.equal(DEFAULT_STUDY_MINUTES, 25);
  assert.equal(MIN_STUDY_MINUTES, 1);
  assert.equal(MAX_STUDY_MINUTES, 240);
});

test("subject suggestions filter dynamically, case-insensitively, and rank prefix matches first", () => {
  const subjects = [
    "Database Management",
    "DSA",
    "Applied Math",
    "Machine Learning",
    "Math",
    "Discrete Math",
  ];

  // Empty query returns all unique known subjects
  assert.deepEqual(getSubjectSuggestions("", subjects), subjects);

  // Prefix matches precede substring matches (case-insensitive)
  assert.deepEqual(getSubjectSuggestions("math", subjects), [
    "Math",
    "Applied Math",
    "Discrete Math",
  ]);

  assert.deepEqual(getSubjectSuggestions("  DS", subjects), ["DSA"]);
  assert.deepEqual(getSubjectSuggestions("learn", subjects), [
    "Machine Learning",
  ]);
  assert.deepEqual(getSubjectSuggestions("biology", subjects), []);
});

test("duplicate prevention deduplicates case-insensitively across tasks, logs, and saved subjects", () => {
  const combined = collectKnownSubjects({
    savedSubjects: ["DSA", "dsa", "  Machine   Learning  "],
    tasks: [
      { subject: "machine learning" },
      { subject: "Operating Systems" },
      { subject: "   " },
    ],
    logs: [
      { subject: "OPERATING systems" },
      { subject: "DBMS" },
    ],
    extraSubjects: ["General", "dsa", "Math"],
  });

  assert.deepEqual(combined, [
    "DSA",
    "Machine Learning",
    "Operating Systems",
    "DBMS",
    "General",
    "Math",
  ]);

  const prefs = createEmptySubjectPreferences();
  const first = addSavedSubject(prefs, "  Data   Structures ");
  assert.equal(first.added, true);
  assert.equal(first.subject, "Data Structures");

  const dup = addSavedSubject(first.prefs, "data structures");
  assert.equal(dup.added, false);
  assert.equal(dup.subject, "Data Structures");
  assert.deepEqual(dup.prefs.savedSubjects, ["Data Structures"]);
});

test("manual entry of new subjects allows valid new names and rejects empty or invalid ones", () => {
  assert.deepEqual(validateSubjectName("C++"), {
    valid: true,
    value: "C++",
    error: "",
  });
  assert.deepEqual(validateSubjectName("  UI/UX   Design  "), {
    valid: true,
    value: "UI/UX Design",
    error: "",
  });
  assert.deepEqual(validateSubjectName("Quantum Physics 101"), {
    valid: true,
    value: "Quantum Physics 101",
    error: "",
  });

  assert.equal(validateSubjectName("").valid, false);
  assert.equal(validateSubjectName("    ").valid, false);
  assert.equal(validateSubjectName("!!!").valid, false);
  assert.equal(validateSubjectName(null).valid, false);
  assert.equal(
    validateSubjectName("a".repeat(MAX_SUBJECT_LENGTH + 1)).valid,
    false
  );

  // New subject not in suggestions keeps its normalized manual casing
  assert.equal(
    resolveCanonicalSubject("  Rust  Systems ", ["DSA", "DBMS"]),
    "Rust Systems"
  );
  // Existing subject resolves to canonical casing
  assert.equal(
    resolveCanonicalSubject("  dbms ", ["DSA", "DBMS"]),
    "DBMS"
  );
  assert.equal(normalizeSubjectName("  Linear   Algebra "), "Linear Algebra");
  assert.equal(getSubjectKey("  Linear   Algebra "), "linear algebra");
});

test("custom study timings support multiple independent subjects with default fallback", () => {
  let prefs = createEmptySubjectPreferences();

  // Default fallback when no custom timing exists
  assert.equal(getSubjectTiming("DSA", prefs.customTimings), 25);
  assert.equal(hasCustomTiming("DSA", prefs.customTimings), false);

  // Set custom timings for multiple subjects
  const setDsa = setSubjectTiming(prefs, "DSA", 45);
  assert.equal(setDsa.error, "");
  prefs = setDsa.prefs;

  const setDbms = setSubjectTiming(prefs, "DBMS", 75);
  assert.equal(setDbms.error, "");
  prefs = setDbms.prefs;

  assert.equal(getSubjectTiming("DSA", prefs.customTimings), 45);
  assert.equal(getSubjectTiming("dsa", prefs.customTimings), 45);
  assert.equal(getSubjectTiming("DBMS", prefs.customTimings), 75);
  assert.equal(getSubjectTiming("Physics", prefs.customTimings), 25);
  assert.equal(hasCustomTiming("DBMS", prefs.customTimings), true);
  assert.equal(hasCustomTiming("Physics", prefs.customTimings), false);

  // Changing one subject does not mutate or alter other subjects
  const beforeRef = prefs.customTimings;
  const updatedDsa = setSubjectTiming(prefs, "dsa", 60);
  assert.equal(updatedDsa.error, "");
  assert.notEqual(updatedDsa.prefs.customTimings, beforeRef);
  assert.equal(getSubjectTiming("DSA", updatedDsa.prefs.customTimings), 60);
  assert.equal(getSubjectTiming("DBMS", updatedDsa.prefs.customTimings), 75);
  // No duplicate entry added to savedSubjects
  assert.deepEqual(updatedDsa.prefs.savedSubjects, ["DSA", "DBMS"]);

  // Resetting one subject restores default without affecting others or removing subject name
  const afterReset = resetSubjectTiming(updatedDsa.prefs, "DSA");
  assert.equal(getSubjectTiming("DSA", afterReset.customTimings), 25);
  assert.equal(getSubjectTiming("DBMS", afterReset.customTimings), 75);
  assert.deepEqual(afterReset.savedSubjects, ["DSA", "DBMS"]);
});

test("subject preferences persist and restore across reloads and handle corrupt storage", () => {
  const storage = createMemoryStorage();

  // Missing storage returns clean empty defaults
  const missingMeta = inspectSubjectPreferences(storage);
  assert.equal(missingMeta.status, "missing");
  assert.deepEqual(missingMeta.prefs, createEmptySubjectPreferences());

  // Save and simulate app reload
  let prefs = createEmptySubjectPreferences();
  prefs = addSavedSubject(prefs, "Algorithms").prefs;
  prefs = setSubjectTiming(prefs, "Algorithms", 50).prefs;
  prefs = setSubjectTiming(prefs, "Linear Algebra", 40).prefs;

  assert.equal(writeSubjectPreferences(storage, prefs), true);

  const reloadedMeta = inspectSubjectPreferences(storage);
  assert.equal(reloadedMeta.status, "ok");
  assert.deepEqual(reloadedMeta.prefs, prefs);
  assert.equal(getSubjectTiming("Algorithms", reloadedMeta.prefs.customTimings), 50);
  assert.equal(getSubjectTiming("linear algebra", reloadedMeta.prefs.customTimings), 40);

  // Corrupt JSON does not throw and falls back safely
  const corruptStorage = createMemoryStorage({
    [SUBJECT_PREFERENCES_KEY]: "{not-valid-json",
  });
  const corruptMeta = inspectSubjectPreferences(corruptStorage);
  assert.equal(corruptMeta.status, "corrupt");
  assert.deepEqual(readSubjectPreferences(corruptStorage), createEmptySubjectPreferences());

  // Non-object JSON is handled safely
  const arrayStorage = createMemoryStorage({
    [SUBJECT_PREFERENCES_KEY]: JSON.stringify(["DSA"]),
  });
  assert.equal(inspectSubjectPreferences(arrayStorage).status, "invalid");
  assert.deepEqual(readSubjectPreferences(arrayStorage), createEmptySubjectPreferences());
});

test("validateStudyMinutes rejects invalid timing values and accepts 1–240 whole minutes", () => {
  assert.deepEqual(validateStudyMinutes(1), { valid: true, value: 1, error: "" });
  assert.deepEqual(validateStudyMinutes(25), { valid: true, value: 25, error: "" });
  assert.deepEqual(validateStudyMinutes("40"), { valid: true, value: 40, error: "" });
  assert.deepEqual(validateStudyMinutes(" 240 "), { valid: true, value: 240, error: "" });

  const invalidValues = [
    0,
    -15,
    241,
    25.5,
    NaN,
    Infinity,
    -Infinity,
    "",
    "   ",
    "0",
    "-5",
    "241",
    "25.5",
    "30min",
    "abc",
    "1e2",
    null,
    undefined,
    true,
  ];

  for (const invalid of invalidValues) {
    assert.equal(
      validateStudyMinutes(invalid).valid,
      false,
      `expected ${String(invalid)} to be invalid`
    );
  }

  // setSubjectTiming leaves existing preferences unchanged when minutes are invalid
  const base = setSubjectTiming(createEmptySubjectPreferences(), "DSA", 45).prefs;
  const badUpdate = setSubjectTiming(base, "DSA", 0);
  assert.ok(badUpdate.error);
  assert.equal(getSubjectTiming("DSA", badUpdate.prefs.customTimings), 45);
});

test("resolveDurationSelection and splitDurationForControls coordinate preset and manual controls", () => {
  // Preset used when manual input is empty
  assert.deepEqual(resolveDurationSelection(25, ""), {
    valid: true,
    value: 25,
    error: "",
    source: "preset",
  });
  assert.deepEqual(resolveDurationSelection(60, "   "), {
    valid: true,
    value: 60,
    error: "",
    source: "preset",
  });

  // Manual input overrides preset when populated
  assert.deepEqual(resolveDurationSelection(25, "42"), {
    valid: true,
    value: 42,
    error: "",
    source: "manual",
  });
  assert.equal(resolveDurationSelection(25, "300").valid, false);
  assert.equal(resolveDurationSelection(25, "300").source, "manual");

  // Splitting custom durations back into preset dropdown + manual input
  assert.deepEqual(splitDurationForControls(45), { preset: 45, manual: "" });
  assert.deepEqual(splitDurationForControls(40), { preset: 25, manual: "40" });
  assert.deepEqual(splitDurationForControls(0), { preset: 25, manual: "" });
});

test("preset selection automatically updates hours and minutes fields and highlights matching preset", () => {
  assert.deepEqual(applyPresetToDurationState(15), {
    totalMinutes: 15,
    selectedPreset: 15,
    hours: "00",
    minutes: "15",
    error: "",
  });
  assert.deepEqual(applyPresetToDurationState(25), {
    totalMinutes: 25,
    selectedPreset: 25,
    hours: "00",
    minutes: "25",
    error: "",
  });
  assert.deepEqual(applyPresetToDurationState(60), {
    totalMinutes: 60,
    selectedPreset: 60,
    hours: "01",
    minutes: "00",
    error: "",
  });
  assert.deepEqual(applyPresetToDurationState(90), {
    totalMinutes: 90,
    selectedPreset: 90,
    hours: "01",
    minutes: "30",
    error: "",
  });

  // createDurationState highlights matching presets and clears highlight for non-presets
  assert.equal(createDurationState(45).selectedPreset, 45);
  assert.deepEqual(createDurationState(45), {
    totalMinutes: 45,
    selectedPreset: 45,
    hours: "00",
    minutes: "45",
  });
  assert.deepEqual(createDurationState(72), {
    totalMinutes: 72,
    selectedPreset: null,
    hours: "01",
    minutes: "12",
  });
  assert.equal(getMatchingPreset(30), 30);
  assert.equal(getMatchingPreset(12), null);
  assert.deepEqual(splitMinutesToHoursMinutes(12), {
    hours: "00",
    minutes: "12",
  });
  assert.deepEqual(splitMinutesToHoursMinutes(0), {
    hours: "00",
    minutes: "00",
  });
});

test("manual Hours/Minutes edits clear preset selection and validate bounds strictly", () => {
  // Valid manual edit (00 | 12) clears preset selection
  assert.deepEqual(applyManualHoursMinutesEdit("00", "12"), {
    selectedPreset: null,
    hours: "00",
    minutes: "12",
    totalMinutes: 12,
    error: "",
    valid: true,
  });

  // Even when manual edit equals a preset total (00 | 25), preset highlight is cleared
  const manualMatchesPreset = applyManualHoursMinutesEdit("00", "25");
  assert.equal(manualMatchesPreset.selectedPreset, null);
  assert.equal(manualMatchesPreset.valid, true);
  assert.equal(manualMatchesPreset.totalMinutes, 25);

  // Valid edge cases: 1 min, 04:00 (240 min), 00:90 (90 min)
  assert.deepEqual(parseHoursMinutes("", "1"), {
    valid: true,
    value: 1,
    error: "",
  });
  assert.deepEqual(parseHoursMinutes("4", ""), {
    valid: true,
    value: 240,
    error: "",
  });
  assert.deepEqual(parseHoursMinutes("00", "90"), {
    valid: true,
    value: 90,
    error: "",
  });

  // Invalid combinations: empty, 0 total, negative, decimals, non-numeric, >240
  const invalidPairs = [
    ["", ""],
    ["00", "00"],
    ["0", "0"],
    ["-1", "20"],
    ["0", "-5"],
    ["1.5", "0"],
    ["0", "12.5"],
    ["abc", "10"],
    ["0", "xyz"],
    ["4", "1"],
    ["5", "0"],
    ["0", "241"],
  ];

  for (const [h, m] of invalidPairs) {
    const result = applyManualHoursMinutesEdit(h, m);
    assert.equal(
      result.valid,
      false,
      `expected Hours=${JSON.stringify(h)}, Minutes=${JSON.stringify(m)} to be invalid`
    );
    assert.equal(result.selectedPreset, null);
    assert.ok(result.error);
  }
});
