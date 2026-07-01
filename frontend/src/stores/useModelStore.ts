import { create } from 'zustand';
import { Model } from '../types/model';

interface ModelState {
  currentModel: Model | null;
  models: Model[];
  setCurrentModel: (model: Model | null) => void;
  setModels: (models: Model[]) => void;
  addModel: (model: Model) => void;
}

export const useModelStore = create<ModelState>((set) => ({
  currentModel: null,
  models: [],
  setCurrentModel: (model) => set({ currentModel: model }),
  setModels: (models) => set({ models }),
  addModel: (model) => set((state) => ({ models: [...state.models, model] }))
}));
