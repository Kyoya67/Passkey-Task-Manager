import { useState } from 'react';
import type { Goal } from '../types';
import { request } from '../services/api';
import { goalColors } from '../goalColors';

const emptyGoal = { name: '', color: goalColors[0].value, startDate: '', dueDate: '' };

export function useGoals({ editor, setEditor, load }) {
  const [goals, setGoals] = useState<Goal[]>([]);
  const [goalForm, setGoalForm] = useState(emptyGoal);
  const loadGoals = async () => setGoals((await request('/goals')).goals || []);
  const createGoal = async (event) => {
    event.preventDefault();
    if (!goalForm.name.trim() || !goalForm.startDate || !goalForm.dueDate) {
      return;
    }
    if (goalForm.startDate > goalForm.dueDate) {
      return;
    }
    try {
      await request('/goals', { method: 'POST', body: JSON.stringify(goalForm) });
      setEditor(null);
      setGoalForm(emptyGoal);
      await load();
    } catch (error) {
      console.error('目標の作成に失敗しました', error);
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
      return;
    }
    if (values.startDate > values.dueDate) {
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
    } catch (error) {
      console.error('目標の更新に失敗しました', error);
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
