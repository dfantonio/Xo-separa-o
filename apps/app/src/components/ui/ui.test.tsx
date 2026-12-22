import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { Avatar, Button, Card, Input, Modal, Tabs, Tooltip } from './index';

describe('UI primitives', () => {
  it('Button renders label and disables while loading', () => {
    render(<Button loading>Save</Button>);
    const button = screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement;
    expect(button.disabled).toBe(true);
  });

  it('Input associates label, hint and error', () => {
    render(<Input label="Name" hint="Visible" error="Required" />);
    const input = screen.getByLabelText('Name');
    expect(input.getAttribute('aria-invalid')).toBe('true');
    expect(input.getAttribute('aria-describedby')).toContain('hint');
    expect(input.getAttribute('aria-describedby')).toContain('error');
    expect(screen.getByRole('alert').textContent).toBe('Required');
  });

  it('Tabs switches panels on click', () => {
    render(
      <Tabs
        items={[
          { id: 'a', label: 'One', content: 'Panel A' },
          { id: 'b', label: 'Two', content: 'Panel B' },
        ]}
      />,
    );
    expect(screen.getByText('Panel A')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Two' }));
    expect(screen.getByText('Panel B')).toBeTruthy();
  });

  it('Tooltip toggles on click and Escape closes it', () => {
    render(
      <Tooltip content="Points">
        ?
      </Tooltip>,
    );
    const trigger = screen.getByRole('button');
    fireEvent.click(trigger);
    expect(screen.getByRole('tooltip').textContent).toBe('Points');
    fireEvent.keyDown(trigger, { key: 'Escape' });
    expect(screen.queryByRole('tooltip')).toBeNull();
  });

  it('Modal renders dialog and closes with Escape', () => {
    const onClose = vi.fn();
    render(
      <Modal open title="Confirm" onClose={onClose}>
        Body
      </Modal>,
    );
    expect(screen.getByRole('dialog', { name: 'Confirm' })).toBeTruthy();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('Card and Avatar render children and initials', () => {
    render(
      <Card>
        <Avatar name="Alex Morgan" />
      </Card>,
    );
    expect(screen.getByRole('img', { name: 'Alex Morgan' }).textContent).toBe('AM');
  });
});
