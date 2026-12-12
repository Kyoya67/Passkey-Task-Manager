import { expect, it, vi } from 'vitest';
import { createRoot } from 'react-dom/client';
import { flushSync } from 'react-dom';
import Modal from './Modal';

it('dismisses only when the backdrop itself is clicked', () => {
  const container = document.createElement('div');
  const root = createRoot(container);
  const onClose = vi.fn();
  flushSync(() =>
    root.render(
      <Modal onClose={onClose}>
        <input />
      </Modal>
    )
  );
  container.querySelector('input').click();
  container.querySelector<HTMLElement>('[role=dialog]').click();
  expect(onClose).not.toHaveBeenCalled();
  container.querySelector<HTMLElement>('.modal-backdrop').click();
  expect(onClose).toHaveBeenCalledTimes(1);
  root.unmount();
});
