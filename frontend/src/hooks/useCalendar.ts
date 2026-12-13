import { useState } from 'react';
import type { CalendarEvent, Goal } from '../types';
import { request } from '../services/api';
export function useCalendar() {
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const [calendar, setCalendar] = useState<{
    goals: (Omit<Goal, 'id'> & { goalId: number })[];
    events: CalendarEvent[];
  }>({ goals: [], events: [] });
  const loadCalendar = async () => setCalendar(await request(`/calendar?month=${month}`));
  const setPlannedEventDate = (todoId: number, date: string) =>
    setCalendar((current) => ({
      ...current,
      events: current.events.map((event) =>
        event.todoId === todoId && event.type === 'todo_planned' ? { ...event, date } : event
      ),
    }));
  return { calendar, month, setMonth, loadCalendar, setPlannedEventDate };
}
