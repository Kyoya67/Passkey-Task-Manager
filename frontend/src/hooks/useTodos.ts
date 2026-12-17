import { useState } from 'react';
import type { Todo } from '../types';
import { request } from '../services/api';

const localToday = () =>
  new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);

export function useTodos({ editor, setEditor, load }) {
  const [todos, setTodos] = useState<Todo[]>([]);
  const [title, setTitle] = useState('');
  const [goalId, setGoalId] = useState('');
  const [draggedTodo, setDraggedTodo] = useState<Todo | null>(null);
  const loadTodos = async () => {
    const all = [];
    const limit = 100;
    for (;;) {
      const { todos } = await request('/todos?limit=' + limit + '&offset=' + all.length);
      all.push(...todos);
      if (todos.length < limit) break;
    }
    setTodos(all);
  };
  const recordCompleted = async () => {
    try {
      await request('/todos/complete', { method: 'POST' });
      await load();
    } catch (error) {
      console.error('完了記録に失敗しました', error);
    }
  };

  const createTodo = async (event) => {
    event.preventDefault();
    if (!title.trim() || !goalId) {
      return;
    }
    try {
      const plannedOn = localToday();
      await request('/todos', {
        method: 'POST',
        body: JSON.stringify({ title: title.trim(), goalId: Number(goalId), plannedOn }),
      });
      setTitle('');
      await load();
    } catch (error) {
      console.error('タスクの追加に失敗しました', error);
    }
  };

  const editTodo = (todo) => {
    setEditor({
      type: 'todo',
      target: todo,
      values: {
        title: todo.title,
        plannedOn: todo.plannedOn || '',
        status: todo.status,
        goalId: String(todo.goalId || ''),
      },
    });
  };
  const updateTodo = async (todo, status = todo.status) => {
    const previous = todos.find((item) => item.id === todo.id);
    const optimistic = previous
      ? {
          ...previous,
          ...todo,
          status,
          completedOn: status === 'in_progress' ? null : todo.completedOn,
          plannedOn: status === 'completed' ? null : todo.plannedOn || localToday(),
        }
      : null;
    if (optimistic) {
      setTodos((current) => {
        if (status === previous.status) {
          return current.map((item) => (item.id === todo.id ? optimistic : item));
        }
        const next = current.filter((item) => item.id !== todo.id);
        const lastInStatus = next.reduce(
          (last, item, index) => (item.status === status ? index : last),
          -1
        );
        next.splice(lastInStatus + 1, 0, optimistic);
        return next;
      });
    }
    try {
      await request(`/todos/${todo.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: todo.title,
          status,
          plannedOn: status === 'completed' ? null : todo.plannedOn || localToday(),
        }),
      });
    } catch (error) {
      if (previous) {
        setTodos((current) => current.map((item) => (item.id === todo.id ? previous : item)));
      }
      console.error('タスクの更新に失敗しました', error);
      return false;
    }
    return true;
  };
  const deleteTodo = async (todo) => {
    setEditor({ type: 'delete-todo', target: todo });
  };
  const editCompletion = async (todo) => {
    setEditor({
      type: 'completion',
      target: todo,
      values: { title: todo.title, completedOn: todo.completedOn },
    });
  };
  const moveCompletion = async ({ todoId, title }, completedOn) => {
    try {
      await request(`/todos/${todoId}/completion`, {
        method: 'PUT',
        body: JSON.stringify({ title, completedOn }),
      });
      await load();
    } catch (error) {
      console.error('完了記録の移動に失敗しました', error);
    }
  };
  const saveCompletionEditor = async (event) => {
    event.preventDefault();
    if (!editor || editor.type !== 'completion') return;
    const { target, values } = editor;
    if (!values.title.trim() || !values.completedOn) {
      return;
    }
    try {
      await request(`/todos/${target.id}/completion`, {
        method: 'PUT',
        body: JSON.stringify({ title: values.title.trim(), completedOn: values.completedOn }),
      });
      setEditor(null);
      await load();
    } catch (error) {
      console.error('完了記録の変更に失敗しました', error);
    }
  };
  const saveTodoEditor = async (event) => {
    event.preventDefault();
    if (!editor || editor.type !== 'todo') return;
    const { target, values } = editor;
    if (!values.title.trim() || (values.status !== 'completed' && !values.plannedOn)) {
      return;
    }
    try {
      await request(`/todos/${target.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: values.title.trim(),
          status: values.status,
          plannedOn: values.status === 'completed' ? null : values.plannedOn || localToday(),
        }),
      });
      setEditor(null);
      await load();
    } catch (error) {
      console.error('タスクの更新に失敗しました', error);
    }
  };
  const reorderTodo = async (todo, beforeId) => {
    const previous = todos;
    const ordered = todos.filter((item) => item.status === todo.status && !item.completedOn);
    const moving = ordered.find((item) => item.id === todo.id);
    const remaining = ordered.filter((item) => item.id !== todo.id);
    const targetIndex =
      beforeId == null ? remaining.length : remaining.findIndex((item) => item.id === beforeId);
    if (!moving || targetIndex < 0) return;
    remaining.splice(targetIndex, 0, moving);
    setTodos((current) => {
      const next = [...current];
      const slots = next
        .map((item, index) => ({ item, index }))
        .filter(({ item }) => item.status === todo.status && !item.completedOn)
        .map(({ index }) => index);
      slots.forEach((slot, index) => {
        next[slot] = remaining[index];
      });
      return next;
    });
    try {
      await request(`/todos/${todo.id}/position`, {
        method: 'PUT',
        body: JSON.stringify({ beforeId }),
      });
    } catch (error) {
      setTodos(previous);
      console.error('並べ替えに失敗しました', error);
    }
  };

  const removeTodo = (id) => request(`/todos/${id}`, { method: 'DELETE' });
  return {
    removeTodo,
    todos,
    title,
    setTitle,
    goalId,
    setGoalId,
    draggedTodo,
    setDraggedTodo,
    loadTodos,
    recordCompleted,
    createTodo,
    editTodo,
    updateTodo,
    deleteTodo,
    editCompletion,
    moveCompletion,
    saveCompletionEditor,
    saveTodoEditor,
    reorderTodo,
  };
}
