export interface SurveyAnswer {
  id: number;
  text: string;
}

export interface SurveyQuestion {
  id: number;
  text: string;
  answers: SurveyAnswer[];
  allowMultipleAnswers: boolean;
}