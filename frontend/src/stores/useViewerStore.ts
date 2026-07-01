import { create } from 'zustand';
import { CheckResultDetail } from '../types/check';

interface ViewerState {
  selectedElementId: string | null;
  violations: CheckResultDetail[];
  showViolations: boolean;
  setSelectedElementId: (id: string | null) => void;
  setViolations: (violations: CheckResultDetail[]) => void;
  setShowViolations: (show: boolean) => void;
}

export const useViewerStore = create<ViewerState>((set) => ({
  selectedElementId: null,
  violations: [],
  showViolations: false,
  setSelectedElementId: (id) => set({ selectedElementId: id }),
  setViolations: (violations) => set({ violations }),
  setShowViolations: (show) => set({ showViolations: show })
}));
