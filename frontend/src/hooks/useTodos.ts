import { useState } from 'react';
import type { Todo } from '../types';
import { request } from '../services/api';
export function useTodos({ editor, setEditor, load, setMessage }) {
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
      setMessage('完了タスクを記録しました。');
    } catch (error) {
      setMessage(`完了記録に失敗しました（${error.message}）。`);
    }
  };

  const createTodo = async (event) => {
    event.preventDefault();
    if (!title.trim() || !goalId) {
      setMessage('タスク名と目標を入力してください。');
      return;
    }
    try {
      const plannedOn = new FormData(event.currentTarget).get('plannedOn') || null;
      await request('/todos', {
        method: 'POST',
        body: JSON.stringify({ title: title.trim(), goalId: Number(goalId), plannedOn }),
      });
      setTitle('');
      await load();
      setMessage('タスクを追加しました。');
    } catch (error) {
      setMessage(`タスクの追加に失敗しました（${error.message}）。`);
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
    try {
      await request(`/todos/${todo.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: todo.title,
          status,
          plannedOn: status === 'completed' ? null : todo.plannedOn,
        }),
      });
      await load();
    } catch (error) {
      setMessage(`タスクの更新に失敗しました（${error.message}）。`);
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
      setMessage(`完了記録の移動に失敗しました（${error.message}）。`);
    }
  };
  const saveCompletionEditor = async (event) => {
    event.preventDefault();
    if (!editor || editor.type !== 'completion') return;
    const { target, values } = editor;
    if (!values.title.trim() || !values.completedOn) {
      setMessage('タスク名と完了記録日を入力してください。');
      return;
    }
    try {
      await request(`/todos/${target.id}/completion`, {
        method: 'PUT',
        body: JSON.stringify({ title: values.title.trim(), completedOn: values.completedOn }),
      });
      setEditor(null);
      await load();
      setMessage('完了記録を更新しました。');
    } catch (error) {
      setMessage(`完了記録の変更に失敗しました（${error.message}）。`);
    }
  };
  const saveTodoEditor = async (event) => {
    event.preventDefault();
    if (!editor || editor.type !== 'todo') return;
    const { target, values } = editor;
    if (!values.title.trim()) {
      setMessage('タスク名を入力してください。');
      return;
    }
    try {
      await request(`/todos/${target.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          title: values.title.trim(),
          status: values.status,
          plannedOn: values.status === 'completed' ? null : values.plannedOn || null,
        }),
      });
      setEditor(null);
      await load();
      setMessage('タスクを更新しました。');
    } catch (error) {
      setMessage(`タスクの更新に失敗しました（${error.message}）。`);
    }
  };
  const reorderTodo = async (todo, beforeId) => {
    try {
      await request(`/todos/${todo.id}/position`, {
        method: 'PUT',
        body: JSON.stringify({ beforeId }),
      });
      await load();
    } catch (error) {
      setMessage(`並べ替えに失敗しました（${error.message}）。`);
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
