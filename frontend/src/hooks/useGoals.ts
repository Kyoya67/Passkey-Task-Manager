import { useState } from 'react';
import type { Goal } from '../types';
import { request } from '../services/api';
export function useGoals({ editor, setEditor, load, setMessage }) {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [goalForm, setGoalForm] = useState({
    name: '',
    color: '#f4d76a',
    startDate: '',
    dueDate: '',
  });
  const loadGoals = async () => setGoals((await request('/goals')).goals || []);
  const createGoal = async (event) => {
    event.preventDefault();
    if (!goalForm.name.trim() || !goalForm.startDate || !goalForm.dueDate) {
      setMessage('目標名・開始日・期限を入力してください。');
      return;
    }
    if (goalForm.startDate > goalForm.dueDate) {
      setMessage('開始日は期限以前の日付にしてください。');
      return;
    }
    try {
      await request('/goals', { method: 'POST', body: JSON.stringify(goalForm) });
      setEditor(null);
      setGoalForm({ name: '', color: '#f4d76a', startDate: '', dueDate: '' });
      await load();
      setMessage('目標を作成しました。');
    } catch (error) {
      setMessage(`目標の作成に失敗しました（${error.message}）。`);
    }
  };

  const editGoal = async (goal) => {
    setEditor({
      type: 'goal',
      target: goal,
      values: {
        name: goal.name,
        color: goal.color,
        startDate: goal.startDate,
        dueDate: goal.dueDate,
      },
    });
  };
  const saveEditor = async (event) => {
    event.preventDefault();
    if (!editor || editor.type !== 'goal') return;
    const { target, values } = editor;
    if (!values.name.trim() || !values.startDate || !values.dueDate) {
      setMessage('目標名・開始日・期限を入力してください。');
      return;
    }
    if (values.startDate > values.dueDate) {
      setMessage('開始日は期限以前の日付にしてください。');
      return;
    }
    try {
      await request(`/goals/${target.id}`, {
        method: 'PUT',
        body: JSON.stringify({
          name: values.name.trim(),
          color: values.color,
          startDate: values.startDate,
          dueDate: values.dueDate,
        }),
      });
      setEditor(null);
      await load();
      setMessage('目標を更新しました。');
    } catch (error) {
      setMessage(`目標の更新に失敗しました（${error.message}）。`);
    }
  };
  const deleteGoal = async (goal) => {
    setEditor({ type: 'delete-goal', target: goal });
  };
  const removeGoal = (id) => request(`/goals/${id}`, { method: 'DELETE' });
  return {
    goals,
    goalForm,
    setGoalForm,
    loadGoals,
    createGoal,
    editGoal,
    saveEditor,
    deleteGoal,
    removeGoal,
  };
}
