import { FOCUS_MODE_VALUES, type UserPreferencesState } from "./settings";
export const focusLabels = {
  post: "作品投稿",
  support: "応援",
  collab: "仲間募集",
  event: "イベント",
};
export function focusOrder(prefs?: UserPreferencesState | null) {
  const first = prefs?.defaultLanding;
  const selected = prefs?.focusModes ?? [];
  return [
    ...new Set([
      ...(first && selected.includes(first) ? [first] : []),
      ...selected,
      ...FOCUS_MODE_VALUES,
    ]),
  ];
}
