import type {
  Exercise,
  GrammarTopic,
  ListeningItem,
  ReadingPassage,
  ShadowingItem,
  SpeakingExamPrompt,
  VocabularyItem,
  WritingPrompt,
} from "./content-types";
import type { WritingReview } from "./writing-types";

export interface LessonCounts {
  vocabulary: number;
  grammar: number;
  exercises: number;
  workbook?: number;
  custom?: number;
  writingPrompts: number;
  shadowing: number;
  exams: number;
}

export interface LessonSummary {
  id: string;
  number: number;
  level: string;
  title: string;
  subtitle: string;
  available: boolean;
  bookReference: string | null;
  counts: LessonCounts;
}

export interface CatalogResponse {
  lessons: LessonSummary[];
}

export interface LessonBundle {
  lesson: LessonSummary;
  objectives: string[];
  vocabulary: VocabularyItem[];
  grammarTopics: GrammarTopic[];
  exercises: Exercise[];
  reading: ReadingPassage | null;
  listening: ListeningItem | null;
  writingPrompts: WritingPrompt[];
  speaking: {
    shadowing: ShadowingItem[];
    examPrompts: SpeakingExamPrompt[];
    selfCheck: string[];
  };
}

export interface ExercisePageData {
  exercise: Exercise;
  lesson: LessonSummary | null;
  grammarTopics: GrammarTopic[];
  vocabulary: VocabularyItem[];
}

export type AuthRole = "admin" | "user";

export interface AuthUser {
  id: string;
  email: string | null;
  emailConfirmedAt: string | null;
  createdAt: string;
  role: AuthRole;
}

export interface AuthSession {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresIn: number;
  expiresAt: string | null;
}

export interface AuthResponse {
  user: AuthUser;
  session: AuthSession;
}

export interface RegisterResponse {
  user: AuthUser;
  session: AuthSession | null;
  requiresEmailConfirmation: boolean;
}

export interface WritingReviewResponse {
  review: WritingReview;
  provider: "local" | "ai";
  fallback: boolean;
  reason?: string;
  notice?: string;
}

export type ContentItemType =
  | "vocabulary"
  | "grammar"
  | "exercise"
  | "reading"
  | "listening"
  | "writing"
  | "speaking";

export type ContentStatus = "draft" | "review" | "published" | "archived";
export type RightsStatus = "original" | "licensed" | "reference_only" | "unknown";

export interface AdminLesson {
  id: string;
  publicId: string;
  number: number;
  level: string;
  title: string;
  subtitle: string;
  objectives: string[];
  bookReference: string | null;
  available: boolean;
  status: ContentStatus;
  sortOrder: number;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  itemCount?: number;
}

export interface AdminContentItem {
  id: string;
  publicId: string;
  type: ContentItemType;
  lessonId: string;
  lessonPublicId: string | null;
  lessonTitle: string | null;
  externalKey: string;
  sortOrder: number;
  data: Record<string, unknown>;
  status: ContentStatus;
  rightsStatus: RightsStatus;
  publishable: boolean;
  schemaVersion: number;
  contentVersion: string;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface AdminAuditLog {
  id: string;
  actorId: string | null;
  actorEmail: string | null;
  action: string;
  entityType: string;
  entityId: string;
  details: Record<string, unknown>;
  createdAt: string;
}
