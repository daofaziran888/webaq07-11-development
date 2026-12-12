import { createInitialState } from './seed'
import type { ContinuationState, ScenarioMode } from './types'

// 回执续办场景的独立持久化键，与通用工作台 entries、印制校样 proofs 分开。
const STORAGE_KEY = 'exam-proof-desk:receipt-continuation-v1'

function clone<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T
}

function storageAvailable(): boolean {
  return typeof window !== 'undefined' && !!window.localStorage
}

/** 读取场景状态；首次访问时播种初始验收场景（默认场景一：回执可作依据）。 */
export function loadContinuationState(mode?: ScenarioMode): ContinuationState {
  const initial = createInitialState(mode ?? 'receipt-basis')
  if (!storageAvailable()) return initial
  const raw = window.localStorage.getItem(STORAGE_KEY)
  if (!raw) {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(initial))
    return clone(initial)
  }
  try {
    const parsed = JSON.parse(raw) as ContinuationState
    if (!parsed || parsed.version !== 1 || !Array.isArray(parsed.stockUnits)) {
      const reseeded = createInitialState(mode ?? parsed?.mode ?? 'receipt-basis')
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reseeded))
      return clone(reseeded)
    }
    // 深拷贝返回，避免视图直接持有缓存对象。
    return clone(parsed)
  } catch {
    const reseeded = createInitialState(mode ?? 'receipt-basis')
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(reseeded))
    return clone(reseeded)
  }
}

export function saveContinuationState(state: ContinuationState): void {
  if (!storageAvailable()) return
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
}

/** 重置整套验收场景，并指定本次走哪条查办路径。 */
export function resetContinuationScenario(mode: ScenarioMode): ContinuationState {
  const state = createInitialState(mode)
  saveContinuationState(state)
  return clone(state)
}

export function clearContinuationState(): void {
  if (storageAvailable()) window.localStorage.removeItem(STORAGE_KEY)
}

export function continuationStorageKey(): string {
  return STORAGE_KEY
}
