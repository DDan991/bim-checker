import { create } from 'zustand';
import { Rule } from '../types/rule';

interface RuleState {
  rules: Rule[];
  currentRule: Rule | null;
  setRules: (rules: Rule[]) => void;
  setCurrentRule: (rule: Rule | null) => void;
  addRule: (rule: Rule) => void;
  updateRule: (id: number, updates: Partial<Rule>) => void;
}

export const useRuleStore = create<RuleState>((set) => ({
  rules: [],
  currentRule: null,
  setRules: (rules) => set({ rules }),
  setCurrentRule: (rule) => set({ currentRule: rule }),
  addRule: (rule) => set((state) => ({ rules: [...state.rules, rule] })),
  updateRule: (id, updates) =>
    set((state) => ({
      rules: state.rules.map((rule) =>
        rule.id === id ? { ...rule, ...updates } : rule
      )
    }))
}));
