import { type ActivatedRoute } from '@angular/router';
import { type RealtimeChannel } from '@supabase/supabase-js';

import { type Supabase } from '../../services/supabase';
import { isSelectedAnswers, type SelectedAnswers, type SurveyRecord } from '../utils/survey-detail.utils';

const MINIMUM_VALID_SURVEY_ID = 1;
const SUBMITTED_SURVEY_STORAGE_PREFIX = 'poll-app:submitted-survey:';

/**
 * Returns a positive integer survey ID from the current route.
 * @param {ActivatedRoute} route - Current route containing the survey ID parameter.
 * @returns {number | null} Valid survey ID, or null when the route ID is invalid.
 */
export function getSurveyId(route: ActivatedRoute): number | null {
  const surveyId = Number(route.snapshot.paramMap.get('id'));
  return Number.isInteger(surveyId) && surveyId >= MINIMUM_VALID_SURVEY_ID
    ? surveyId
    : null;
}

/**
 * Reads a valid submitted answer map from local storage.
 * @param {number} surveyId - ID of the survey whose saved answers should be read.
 * @returns {SelectedAnswers | null} Valid saved answers, or null when none are available.
 */
export function readSubmittedAnswers(surveyId: number): SelectedAnswers | null {
  if (typeof window === 'undefined') return null;
  try {
    const saved = window.localStorage.getItem(getStorageKey(surveyId));
    const parsed: unknown = saved ? JSON.parse(saved) : null;
    return isSelectedAnswers(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

/**
 * Saves submitted answer selections in this browser.
 * @param {number | undefined} surveyId - Survey ID, or undefined when no survey is loaded.
 * @param {SelectedAnswers} selectedAnswers - Answer selections to save.
 * @returns {void} No value.
 */
export function storeSubmittedAnswers(
  surveyId: number | undefined,
  selectedAnswers: SelectedAnswers
): void {
  if (surveyId === undefined || typeof window === 'undefined') return;
  try {
    const answerMap = JSON.stringify(selectedAnswers);
    window.localStorage.setItem(getStorageKey(surveyId), answerMap);
  } catch {
  }
}

/**
 * Subscribes to response changes and reloads survey statistics.
 * @param {Supabase} supabase - Service used to subscribe and reload statistics.
 * @param {number} surveyId - ID of the survey whose responses should be observed.
 * @param {() => void} updateResultsScrollbar - Callback to refresh the results scrollbar.
 * @returns {RealtimeChannel | null} Realtime channel, or null when the survey has no questions.
 */
export function subscribeToLiveResults(
  supabase: Supabase,
  surveyId: number,
  updateResultsScrollbar: () => void
): RealtimeChannel | null {
  const questionIds = supabase.questions().map(question => question.id);
  return supabase.listenToSurveyResponses(
    surveyId,
    questionIds,
    () => {
      void supabase.getSurveyStatistics().then(() => {
        requestAnimationFrame(() => updateResultsScrollbar());
      });
    }
  );
}

/**
 * Fetches one survey record by ID, returning null when it cannot be loaded.
 * @param {Supabase} supabase - Service used to query the survey record.
 * @param {number} id - ID of the survey to fetch.
 * @returns {Promise<SurveyRecord | null>} Promise resolving to the survey record or null on error.
 */
export async function fetchSurvey(
  supabase: Supabase,
  id: number
): Promise<SurveyRecord | null> {
  const { data, error } = await supabase.supabase
    .from('surveys')
    .select('*')
    .eq('id', id)
    .single();

  if (error) {
    console.error('error', error);
    return null;
  }
  return data;
}

/**
 * Builds the per-survey local-storage key.
 * @param {number} surveyId - ID of the survey for the storage key.
 * @returns {string} Key used to store this survey's submitted answers.
 */
function getStorageKey(surveyId: number): string {
  return `${SUBMITTED_SURVEY_STORAGE_PREFIX}${surveyId}`;
}
