/** Estado da cortina de pinceladas que faz a transição entre seções. */
import { create } from 'zustand'

export interface CurtainJob {
  label: string
  color: string
  /** executado com a tela toda coberta */
  run: () => void
}

export const useCurtain = create<{ job: CurtainJob | null; start: (job: CurtainJob) => void; end: () => void }>((set, get) => ({
  job: null,
  start: (job) => {
    if (!get().job) set({ job })
  },
  end: () => set({ job: null }),
}))
