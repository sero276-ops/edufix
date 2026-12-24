// Формы ответов edufix-backend (Spring Boot). Строки из JdbcClient.listOfRows() приходят в snake_case.

export type Topic = 'linear_equations' | 'quadratic_equations' | 'integrals' | 'derivatives' | 'other';

export interface TestDto {
  id: string;
  title: string;
  topic: string | null;
  time_limit_s: number;
  strict_mode: boolean;
}

export interface QuestionDto {
  id: string;
  latex: string;
  points: number;
}

export interface StartAttemptDto {
  attemptId: string;
  questions: QuestionDto[];
}

export type AttemptStatus = 'IN_PROGRESS' | 'SUBMITTED' | 'ANNULLED' | 'EXPIRED';

export interface AttemptDto {
  id: string;
  test_id: string;
  status: AttemptStatus;
  score: number | null;
}

export interface ProblemDto {
  id: string;
  latex: string;
  topic: string;
  status?: string;
}

export interface HintDto {
  level: 1 | 2 | 3;
  content: string;
  verified: boolean;
}

export interface TopicErrorsDto {
  topic: string;
  total: number;
  errors: number;
}

export interface Api {
  ping(): Promise<{ status: string }>;
  listTests(): Promise<TestDto[]>;
  startTest(testId: string): Promise<StartAttemptDto>;
  heartbeat(attemptId: string): Promise<AttemptDto>;
  annul(attemptId: string): Promise<AttemptDto>;
  /** Аннулировать при закрытии вкладки: должно уйти даже если страница выгружается. */
  annulOnUnload(attemptId: string): void;
  getAttempt(attemptId: string): Promise<AttemptDto>;
  submit(attemptId: string, answers: Record<string, string>): Promise<AttemptDto>;
  recognize(imageBase64: string, mimeType: string): Promise<ProblemDto>;
  createProblem(latex: string, topic: string): Promise<ProblemDto>;
  getProblem(id: string): Promise<ProblemDto>;
  hint(problemId: string, level: 1 | 2 | 3): Promise<HintDto>;
  errorsByTopic(): Promise<TopicErrorsDto[]>;
}
