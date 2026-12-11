import { useState } from 'react';
import { request } from '../services/api';
export function useCalendar() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [calendar, setCalendar] = useState({ goals: [], events: [] });
  const loadCalendar = async () => setCalendar(await request(`/calendar?month=${month}`));
  return { calendar, month, setMonth, loadCalendar };
}
