export interface User {
  id: number;
  email: string;
  is_admin: boolean;
  created_at: string;
}

export type ProjectType = 'calendar' | 'day' | 'goals';

export type AchievementCriteriaType =
  | 'streak'
  | 'project_count'
  | 'month_progress'
  | 'note_count'
  | 'weekend_marked'
  | 'goal_streak'
  | 'global_streak'
  | 'tasks_completed_total'
  | 'tasks_completed_day'
  | 'balance_usd';

export interface Project {
  id: number;
  user_id: number;
  name: string;
  description: string | null;
  project_type: ProjectType;
  is_mutable: boolean;
  created_at: string;
  marked_count: number;
}

export interface DayNote {
  id: number;
  project_id: number;
  date: string;
  content: string;
  updated_at: string;
}

export type NotesSortMode = 'date' | 'project';

export interface DayNoteListItem extends DayNote {
  project_name: string;
}

export interface NotesListResult {
  notes: DayNoteListItem[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  sort: NotesSortMode;
}

export interface ProjectStats {
  totalMarked: number;
  markedThisMonth: number;
  daysInMonth: number;
  monthProgress: number;
  currentStreak: number;
  longestStreak: number;
}

export interface DashboardProjectSummary {
  id: number;
  name: string;
  marked_count: number;
  markedThisMonth: number;
  currentStreak: number;
  longestStreak: number;
}

export type DashboardWeekDayCellState = 'empty' | 'marked' | 'goal-success' | 'goal-missed' | 'goal-pending';

export interface DashboardWeekDayCell {
  date: string;
  state: DashboardWeekDayCellState;
}

export interface DashboardWeeklyProjectRow {
  id: number;
  name: string;
  project_type: ProjectType;
  days: DashboardWeekDayCell[];
  weekProgress: number;
  mobileWeekProgress: number;
}

export interface DashboardWeeklyMatrix {
  dates: string[];
  projects: DashboardWeeklyProjectRow[];
}

export interface DashboardMonthlyProjectRow {
  id: number;
  name: string;
  project_type: ProjectType;
  completed: number;
  total: number;
  progress: number;
}

export interface DashboardMonthlyStats {
  year: number;
  month: number;
  projects: DashboardMonthlyProjectRow[];
}

export interface DashboardStats {
  projectsCount: number;
  totalMarked: number;
  markedThisMonth: number;
  monthProgress: number;
  bestCurrentStreak: number;
  bestLongestStreak: number;
  projects: DashboardProjectSummary[];
  weeklyMatrix: DashboardWeeklyMatrix;
  todayGoals: DashboardTodayGoals;
}

export interface DashboardTodayGoalItem {
  projectId: number;
  projectName: string;
  projectType: ProjectType;
  completed: boolean;
}

export interface DashboardTodayGoals {
  date: string;
  goals: DashboardTodayGoalItem[];
}

export interface Achievement {
  id: number;
  code: string;
  name: string;
  description: string;
  criteria_type: AchievementCriteriaType;
  streak_days: number;
  project_type: ProjectType;
}

export interface UserAchievementView extends Achievement {
  earned: boolean;
  earned_at: string | null;
}

export type TaskPriority = 1 | 2 | 3 | 4;

export type TaskSortMode = 'priority' | 'created';

export interface Tag {
  id: number;
  name: string;
  color: string;
  created_at: string;
}

export interface Task {
  id: number;
  title: string;
  description: string;
  priority: TaskPriority;
  completed: boolean;
  archived: boolean;
  created_at: string;
  completed_at: string | null;
  due_date: string | null;
  folder_id: number | null;
  tags: Tag[];
}

export interface Folder {
  id: number;
  name: string;
  created_at: string;
}

export type FinanceEntryKind = 'income' | 'expense';

export interface FinanceCategory {
  id: number;
  kind: FinanceEntryKind;
  name: string;
  color: string;
  icon: string;
  created_at: string;
}

export interface FinanceAccount {
  id: number;
  name: string;
  color: string;
  icon: string;
  created_at: string;
  archived: boolean;
}

export interface FinanceEntry {
  id: number;
  kind: FinanceEntryKind;
  amount_cents: number;
  currency: string;
  category_id: number | null;
  account_id: number | null;
  rate: number | null;
  rate_currency: string | null;
  rate_mode: FinanceRateMode;
  date: string;
  note: string;
  created_at: string;
  balance_after_cents: number | null;
}

export type FinanceRateMode = 'fixed' | 'floating';

/** Остаток за всё время по счёту в конкретной валюте; account_id null — операции без счёта. */
export interface FinanceBalance {
  account_id: number | null;
  currency: string;
  cents: number;
}

export interface FinanceTransfer {
  id: number;
  from_account_id: number | null;
  to_account_id: number | null;
  amount_cents: number;
  currency: string;
  to_amount_cents: number;
  to_currency: string;
  /**
   * Сколько to_currency за 1 единицу currency без комиссии.
   * Комиссия входит в amount_cents и из курса исключается.
   * null, если валюта не менялась.
   */
  rate: number | null;
  /** Комиссия в валюте списания. Входит в amount_cents. */
  fee_cents: number;
  date: string;
  note: string;
  created_at: string;
  from_balance_after_cents: number | null;
  to_balance_after_cents: number | null;
}

export interface TodayRates {
  base: string;
  /** Сколько основной валюты за 1 единицу валюты. */
  rates: Record<string, number>;
  manual: string[];
  /** Рыночный курс к основной валюте (без кастомных). */
  marketRates: Record<string, number>;
  /** Сохранённые кастомные курсы (до обновления с биржи). */
  customRates: Record<string, number>;
  market: { source: 'myfin' | 'nbrb' | 'nbg'; fetchedAt: string } | null;
}

export interface UserSettings {
  baseCurrency: string;
  /** Счета, скрытые в списке баланса: id счёта или 'none' для операций без счёта. */
  hiddenBalanceAccounts: string[];
  /** Валюты, доступные в выпадающих списках финансов. */
  enabledCurrencies: string[];
}

export interface FinanceOverview {
  from: string;
  to: string;
  baseCurrency: string;
  hiddenBalanceAccounts: string[];
  enabledCurrencies: string[];
  todayRates: TodayRates;
  transfers: FinanceTransfer[];
  balances: FinanceBalance[];
  categories: FinanceCategory[];
  accounts: FinanceAccount[];
  entries: FinanceEntry[];
}

export class AuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AuthError';
  }
}

export class ApiDataError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ApiDataError';
  }
}
