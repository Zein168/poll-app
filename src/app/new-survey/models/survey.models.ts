/** Represents one answer option attached to a survey question. */
export interface SurveyAnswer {
  /** Stable identifier used to update or remove this answer. */
  id: number;
  /** Text displayed for this answer option. */
  text: string;
}

/** Represents a question and its available answer options. */
export interface SurveyQuestion {
  /** Stable identifier used to update or remove this question. */
  id: number;
  /** Text displayed as the question prompt. */
  text: string;
  /** Answer options available to survey participants. */
  answers: SurveyAnswer[];
  /** Whether participants may select more than one answer. */
  allowMultipleAnswers: boolean;
}
