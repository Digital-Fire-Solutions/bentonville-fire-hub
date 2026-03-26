# Codebase Architecture Guide

## The Golden Rules

### 1. Where does this code live?
| What | Where |
|---|---|
| Data fetching (`useQuery`) | `hooks/` |
| Mutations (`useMutation`) | `hooks/useSchedulerMutations.js` |
| Shared constants / config arrays | `constants/scheduler.js` |
| Pure transforms / calculations | `utils/shiftUtils.js` or `utils/` |
| Notifications (SMS/email) | `utils/notifications.js` |
| UI only | `components/` |

### 2. No inline queries in components
All `useQuery` and `useMutation` calls belong in hooks. Components receive data as props or via a hook call — never fetch directly inside JSX files.

```js
// ❌ Bad — query inside a component
export default function MyComponent() {
  const { data } = useQuery({ queryKey: ['shifts'], queryFn: ... });
}

// ✅ Good — query in a hook, component stays clean
export function useShifts() {
  return useQuery({ queryKey: ['shifts'], queryFn: ... });
}
```

### 3. The 100-line component rule
If a component file exceeds ~100 lines, split it. Extract sub-components into their own files under the same folder.

### 4. Check before you create
Before writing a new constant array or filter function, check:
- `constants/scheduler.js` — role lists, colors, labels, presets
- `utils/shiftUtils.js` — shift rotation logic, time calculations, auto-generation
- `hooks/useDailyData.js` — per-day data + derived memos
- `hooks/useSchedulerData.js` — all entity fetching
- `hooks/useSchedulerMutations.js` — shift/time-off/swap mutations

### 5. The 3-strikes rule
If the same pattern appears in 3+ places (filter by date, resolve display name, etc.), extract it into a shared utility. No copy-pasting.

---

## Existing Hook Contracts

### `useSchedulerData({ currentUser, isAdmin, currentMonth })`
Returns: `{ stations, users, manualShifts, shifts, timeOffRequests, shiftSwaps, leaveBalance, employeeRoles, isLoading }`

### `useDailyData({ date, shifts, users })`
Returns: `{ dateStr, userPreferences, dayTimeOff, timeOffEmails, dayShifts, daySwaps, dayStandbyEvents, dayNotes, getDisplayName }`

### `useSchedulerMutations({ currentUser, users, shifts })`
Returns: `{ createShiftMutation, updateShiftMutation, deleteShiftMutation, createTimeOffMutation, approveTimeOffMutation, denyTimeOffMutation, createSwapMutation }`

### `useStandbyMutations({ users, preferences })`
Returns: `{ createStandbyMutation, updateStandbyMutation, deleteStandbyMutation }`

### `useMoveStaff(shifts, stations)`
Returns: `{ isSaving, executeMove }`

---

## Query Key Registry
Reuse these exact keys so React Query caches correctly across components:

| Key | Data |
|---|---|
| `['stations']` | Active stations |
| `['users-list']` | All users (admin only) |
| `['employee-shifts']` | All manual shifts |
| `['time-off-requests']` | All time-off requests |
| `['shift-swaps']` | All shift swaps |
| `['standby-events', dateStr]` | Standby events for a date |
| `['daily-notes', dateStr]` | Daily notes for a date |
| `['leave-balance', email]` | Leave balance for a user |
| `['employee-roles']` | Active employee roles |
| `['app-theme']` | Active app theme |