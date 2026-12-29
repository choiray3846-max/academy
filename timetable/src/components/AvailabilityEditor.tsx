import { Modal } from './Modal';
import { BLOCK_NAMES, DAYS_PER_WEEK, DAY_LABELS, TERM_BLOCKS, VACATION_BLOCKS, slotKey } from '../types';
import type { ScheduleMode } from '../types';

interface AvailabilityEditorProps {
  title: string;
  /** '요일-교시' 키 목록 */
  value: string[];
  weekdayTimes: string[];
  saturdayTimes: string[];
  /** 방학 교시 시간 (A~D) */
  vacationTimes?: string[];
  /** 학기면 A~C 3줄, 방학이면 A~D 4줄 */
  mode?: ScheduleMode;
  onChange: (next: string[]) => void;
  onClose: () => void;
}

/** 월~토 × A/B/C 가능 시간 체크판 */
export function AvailabilityEditor({
  title,
  value,
  weekdayTimes,
  saturdayTimes,
  vacationTimes = [],
  mode = 'term',
  onChange,
  onClose,
}: AvailabilityEditorProps) {
  const set = new Set(value);
  const nBlocks = mode === 'vacation' ? VACATION_BLOCKS : TERM_BLOCKS;
  const rowTimes = mode === 'vacation' ? vacationTimes : weekdayTimes;

  function toggle(key: string) {
    const next = new Set(set);
    if (next.has(key)) next.delete(key);
    else next.add(key);
    onChange([...next].sort());
  }

  function toggleDay(d: number) {
    const keys = Array.from({ length: nBlocks }, (_, b) => slotKey(d, b));
    const allOn = keys.every((k) => set.has(k));
    const next = new Set(set);
    for (const k of keys) {
      if (allOn) next.delete(k);
      else next.add(k);
    }
    onChange([...next].sort());
  }

  function setAll(on: boolean) {
    if (!on) return onChange([]);
    const all: string[] = [];
    for (let d = 0; d < DAYS_PER_WEEK; d++)
      for (let b = 0; b < nBlocks; b++) all.push(slotKey(d, b));
    onChange(all);
  }

  return (
    <Modal
      title={title}
      onClose={onClose}
      footer={
        <>
          <button onClick={() => setAll(true)}>전체 선택</button>
          <button onClick={() => setAll(false)}>전체 해제</button>
          <button className="primary" onClick={onClose}>완료</button>
        </>
      }
    >
      <table className="avail-table">
        <thead>
          <tr>
            <th></th>
            {DAY_LABELS.map((label, d) => (
              <th key={d}>
                <button className="mini" onClick={() => toggleDay(d)} title="요일 전체 선택/해제">
                  {label}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {BLOCK_NAMES.slice(0, nBlocks).map((name, b) => (
            <tr key={b}>
              <th className="avail-block">
                {name}
                <small>{rowTimes[b]}</small>
              </th>
              {DAY_LABELS.map((_, d) => {
                const key = slotKey(d, b);
                const on = set.has(key);
                return (
                  <td key={d}>
                    <button
                      className={`avail-cell${on ? ' on' : ''}`}
                      onClick={() => toggle(key)}
                      aria-pressed={on}
                    >
                      {on ? '✓' : ''}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="hint">
        {mode === 'vacation'
          ? '방학 시간표(A~D) 기준입니다. A 뒤에 점심시간이 있습니다.'
          : `토·일요일 시간대: A ${saturdayTimes[0]} · B ${saturdayTimes[1]} · C ${saturdayTimes[2]}.`}{' '}
        일요일은 운영 설정에서 연 주에만 배정됩니다.
        요일 글자를 누르면 그 요일 전체가 선택/해제됩니다.
        여기는 <b>평소 기본값</b>이고, 특정 주만 다르면 시간표 화면의 [운영 설정]에서 그 주만 바꿀 수 있습니다.
      </p>
    </Modal>
  );
}
