import type { OptionKey } from "@/types/api";
import type { AttemptState } from "./attemptStorage";

export type AttemptAction =
  | { type: "select"; questionId: number; key: OptionKey }
  | { type: "clear"; questionId: number }
  | { type: "toggleMark"; questionId: number }
  | { type: "goto"; index: number }
  | { type: "submitStarted"; at: number }
  | { type: "submitSettled" }
  | { type: "replace"; state: AttemptState };

const addUnique = (list: number[], id: number) => (list.includes(id) ? list : [...list, id]);

export function attemptReducer(state: AttemptState, action: AttemptAction): AttemptState {
  switch (action.type) {
    case "select":
      if (state.answers[action.questionId] === action.key) return state;
      return { ...state, answers: { ...state.answers, [action.questionId]: action.key }, visited: addUnique(state.visited, action.questionId) };
    case "clear": {
      if (!(action.questionId in state.answers)) return state;
      const answers = { ...state.answers };
      delete answers[action.questionId];
      return { ...state, answers };
    }
    case "toggleMark":
      return {
        ...state,
        marked: state.marked.includes(action.questionId) ? state.marked.filter((id) => id !== action.questionId) : [...state.marked, action.questionId],
      };
    case "goto": {
      const index = Math.max(0, Math.min(action.index, state.questionIds.length - 1));
      if (index === state.currentIndex) return state;
      const id = state.questionIds[index];
      return { ...state, currentIndex: index, visited: id != null ? addUnique(state.visited, id) : state.visited };
    }
    case "submitStarted":
      return { ...state, submitStartedAt: action.at };
    case "submitSettled":
      return { ...state, submitStartedAt: null };
    case "replace":
      return action.state;
  }
}

export type PaletteStatus = "current" | "answered" | "marked" | "marked-answered" | "unanswered" | "not-visited";

export function paletteStatus(state: AttemptState, index: number): PaletteStatus {
  const id = state.questionIds[index];
  const answered = id in state.answers;
  const marked = state.marked.includes(id);
  if (index === state.currentIndex) return "current";
  if (marked) return answered ? "marked-answered" : "marked";
  if (answered) return "answered";
  if (state.visited.includes(id)) return "unanswered";
  return "not-visited";
}

export function attemptSummary(state: AttemptState) {
  const total = state.questionIds.length;
  const answered = state.questionIds.filter((id) => id in state.answers).length;
  const marked = state.questionIds.filter((id) => state.marked.includes(id)).length;
  const visitedUnanswered = state.questionIds.filter((id) => state.visited.includes(id) && !(id in state.answers)).length;
  return { total, answered, unanswered: total - answered, marked, visitedUnanswered, notVisited: state.questionIds.filter((id) => !state.visited.includes(id)).length };
}
