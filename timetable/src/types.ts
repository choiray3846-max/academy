/**
 * 학원 좌석 시간표 – 도메인 타입
 *
 * 판 구조는 고정이다: 월~토 6일 × 3교시(A/B/C) × 12좌석.
 * 좌석은 3개씩 묶여 4개 그룹이 되고, 그룹마다 담당 강사(T) 1명이 붙는다.
 * 좌석 하나에는 학생 1명 + 과목 + 관리 담당(M)이 배정된다.
 */

export type ID = string;
/** 'YYYY-MM-DD' */
export type DateStr = string;

export const DAYS_PER_WEEK = 7; // 월~일 (일요일은 기본 휴원, 운영 설정에서 열 수 있음)
export const SUNDAY = 6;
export const BLOCKS_PER_DAY = 4; // 판에 저장되는 최대 교시 수 (A~D). 학기는 앞 3개만, 방학은 4개 모두 사용
export const TERM_BLOCKS = 3; // 학기: A·B·C
export const VACATION_BLOCKS = 4; // 방학: A·B·C·D (A 뒤 점심시간)
export type ScheduleMode = 'term' | 'vacation';
export const SEATS_PER_BLOCK = 12;
export const SEATS_PER_GROUP = 3;
export const GROUPS_PER_BLOCK = SEATS_PER_BLOCK / SEATS_PER_GROUP; // 4

export const BLOCK_NAMES = ['A', 'B', 'C', 'D'] as const;

/** 학생 한 명이 하루에 들을 수 있는 최대 수업(교시) 수 */
export const MAX_SESSIONS_PER_DAY = 2;
export const DAY_LABELS = ['월', '화', '수', '목', '금', '토', '일'] as const;

/** 학생의 과목별 등록 (예: 수학 주3회, 영어 주1회) */
export interface Enrollment {
  subject: string;
  weeklyCount: number;
}

export interface Student {
  id: ID;
  name: string;
  grade: string;          // 예: '중3', '고1'
  /** 과목별 등록 목록. 자동 배치·회차 집계의 기준이다. */
  enrollments?: Enrollment[];
  /** @deprecated enrollments로 대체됨. 옛 데이터 호환용으로만 남아 있다. */
  defaultSubject?: string;
  /** @deprecated enrollments로 대체됨. */
  weeklyCount?: number;
  /** 올 수 있는 시간대. '요일-교시' 키 목록 (예: '0-1' = 월 B교시) */
  availability?: string[];
  /**
   * 과목별 강사 관계. 과목 이름 → (강사 id → 'must'|'prefer').
   * 'must'(지정)가 있으면 그 과목은 그 강사(들)에게만 배치되고,
   * 'prefer'(선호)는 자동 배치에서 우선순위를 높인다.
   * 예: { 수학: { t1: 'must' }, 영어: { t3: 'prefer' } }
   */
  subjectTeacherPrefs?: Record<string, Record<ID, 'must' | 'prefer'>>;
  /** @deprecated subjectTeacherPrefs로 대체됨. 옛 데이터 호환용. */
  teacherPrefs?: Record<ID, 'must' | 'prefer'>;
  memo?: string;
  archived?: boolean;
}

export interface Teacher {
  id: ID;
  name: string;
  /** 담당 과목. 쉼표로 여러 개 적을 수 있다 (예: '수학, 물리') */
  subject?: string;
  /** 근무 가능한 시간대. '요일-교시' 키 목록 */
  availability?: string[];
  archived?: boolean;
}

/** 학생의 등록 목록. 옛 데이터(defaultSubject/weeklyCount)도 변환해서 돌려준다. */
export function studentEnrollments(s: Student): Enrollment[] {
  if (s.enrollments && s.enrollments.length > 0) return s.enrollments;
  if (s.weeklyCount || s.defaultSubject) {
    return [{ subject: s.defaultSubject?.trim() ?? '', weeklyCount: s.weeklyCount ?? 0 }];
  }
  return [];
}

/**
 * 이 학생의 이 과목에 적용되는 강사 관계.
 * 과목별 설정이 있으면 그것을, 없으면 옛 학생 단위 설정을 쓴다.
 */
export function prefsForSubject(
  st: Student,
  subject: string,
): Record<ID, 'must' | 'prefer'> {
  return st.subjectTeacherPrefs?.[subject] ?? st.teacherPrefs ?? {};
}

/**
 * 학년 정렬용 순위. '초1'~'초6' → 1~6, '중1'~'중3' → 11~13,
 * '고1'~'고3' → 21~23. 형식이 다르면 맨 뒤(99).
 */
export function gradeRank(grade: string): number {
  const m = grade.trim().match(/(초|중|고)\s*(\d)/);
  if (!m) return 99;
  const base = m[1] === '초' ? 0 : m[1] === '중' ? 10 : 20;
  return base + Number(m[2]);
}

/** 학생 정렬: 학년순(초→중→고) → 같은 학년은 이름 가나다순 */
export function compareStudents(a: Student, b: Student): number {
  return gradeRank(a.grade) - gradeRank(b.grade) || a.name.localeCompare(b.name, 'ko');
}

/** 강사 과목 문자열을 과목 목록으로 (쉼표·가운뎃점·빗금 구분) */
export function teacherSubjects(t: Teacher): string[] {
  return (t.subject ?? '')
    .split(/[,·/]+/)
    .map((x) => x.trim())
    .filter(Boolean);
}

/** '요일-교시' 슬롯 키 */
export function slotKey(dayIndex: number, blockIndex: number): string {
  return `${dayIndex}-${blockIndex}`;
}

/** 관리 담당(M열) */
export interface Manager {
  id: ID;
  name: string;
  archived?: boolean;
}

export interface SeatAssign {
  studentId?: ID;
  subject?: string;
  managerId?: ID;
}

export interface GroupAssign {
  teacherId?: ID;
  seats: SeatAssign[]; // 길이 SEATS_PER_GROUP
}

export interface BlockBoard {
  groups: GroupAssign[]; // 길이 GROUPS_PER_BLOCK
}

export interface DayBoard {
  blocks: BlockBoard[]; // 길이 BLOCKS_PER_DAY
}

/** 한 주의 판. weekStart는 그 주 월요일 날짜 */
/** 특정 주의 요일별 운영 설정 (추석 연휴 등 평소와 다른 주에 사용) */
export interface DaySetting {
  /** 휴원: 자동 배치 제외, 화면·인쇄에 휴원 표시 */
  closed?: boolean;
  /** 이날만 쓰는 교시 시간 라벨 3개. 없으면 기본(평일/토요일) 시간 */
  times?: string[];
  /** 표시용 메모 (예: '추석 연휴') */
  note?: string;
}

export interface WeekBoard {
  weekStart: DateStr;
  days: DayBoard[]; // 길이 DAYS_PER_WEEK (0=월 … 6=일)
  /** 요일 번호(0=월 … 5=토) → 이 주만의 운영 설정 */
  daySettings?: Record<number, DaySetting>;
  /** 이번 주 시간표 종류 (없으면 settings.scheduleMode). 방학이면 D교시까지 사용 */
  mode?: ScheduleMode;
  /** 이번 주만 다른 가능 시간 (강사·학생 id → '요일-교시' 키 목록). 없으면 명단의 기본 가능 시간 사용 */
  availability?: Record<ID, string[]>;
}

export interface Settings {
  academyName: string;
  /** 평일 교시 시간 라벨 (표시용 텍스트) */
  weekdayTimes: string[]; // 길이 3, 예: '5:00~6:30'
  /** 토요일 교시 시간 라벨 */
  saturdayTimes: string[];
  /** 방학 교시 시간 라벨 (길이 4, A·B·C·D). 방학엔 요일 구분 없이 이 시간을 쓴다 */
  vacationTimes: string[];
  /** 기본 시간표 종류. 주별로는 WeekBoard.mode로 바꿀 수 있다 */
  scheduleMode?: ScheduleMode;
  /** 새 배정 때 기본으로 채울 관리 담당 */
  defaultManagerId?: ID;
}

/* ------------------------------------------------------------------ */
/* 학생 주간 보고서                                                     */
/* ------------------------------------------------------------------ */

export type AttitudeLevel = 'excellent' | 'good' | 'normal' | 'poor';

export const ATTITUDE_LABEL: Record<AttitudeLevel, string> = {
  excellent: '우수',
  good: '양호',
  normal: '보통',
  poor: '미흡',
};

/** 하루치 기록 */
export interface ReportDay {
  /** 등원 'HH:MM' */
  arrival?: string;
  /** 하원 'HH:MM' */
  departure?: string;
  /** 취침시간 'HH:MM' */
  bedtime?: string;
  /** 학습실 태도 */
  attitude?: AttitudeLevel;
  note?: string;
}

/** 한 학생의 한 주 보고서 */
export interface StudentReport {
  /** 요일 번호(0=월 … 5=토) → 기록 */
  days: Record<number, ReportDay>;
  /** 종합 의견 (요일 기록과 별도) */
  comment?: string;
  updatedAt?: string;
}

export interface TimetableData {
  version: number;
  students: Student[];
  teachers: Teacher[];
  managers: Manager[];
  settings: Settings;
  /** weekStart('YYYY-MM-DD') → 그 주의 판 */
  weeks: Record<DateStr, WeekBoard>;
  /** weekStart → (학생 id → 주간 보고서) */
  reports: Record<DateStr, Record<ID, StudentReport>>;
}
