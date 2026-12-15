export interface Goal {
  id: number;
  name: string;
  color: string;
  startDate: string;
  dueDate: string;
}

export interface Todo {
  id: number;
  title: string;
  goalId?: number | null;
  status: 'not_started' | 'in_progress' | 'completed';
  plannedOn?: string | null;
  completedOn?: string | null;
}

export interface CalendarEvent {
  todoId: number;
  goalId: number;
  title: string;
  date: string;
  type: 'todo_completed' | 'todo_planned';
  status?: Todo['status'];
}
