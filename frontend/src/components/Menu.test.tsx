import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Menu } from './Menu';

function renderMenu(disabled = false) {
  const pdf = jest.fn();
  const csv = jest.fn();
  render(
    <>
      <Menu
        label="Export"
        icon="download"
        disabled={disabled}
        items={[
          { label: 'PDF document', hint: '.pdf', icon: 'fileText', onSelect: pdf },
          { label: 'Spreadsheet', hint: '.csv', icon: 'table', onSelect: csv },
        ]}
      />
      <p>outside</p>
    </>,
  );
  return { pdf, csv };
}

describe('Menu', () => {
  it('opens, runs the chosen item and closes', async () => {
    const { csv } = renderMenu();
    const trigger = screen.getByRole('button', { name: /export/i });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(trigger);
    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(screen.getByRole('menuitem', { name: /spreadsheet/i }));

    expect(csv).toHaveBeenCalled();
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('moves with the arrow keys and closes on Escape', async () => {
    const { pdf } = renderMenu();
    await userEvent.click(screen.getByRole('button', { name: /export/i }));

    const items = screen.getAllByRole('menuitem');
    expect(items[0]).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(items[1]).toHaveFocus();
    await userEvent.keyboard('{ArrowDown}');
    expect(items[0]).toHaveFocus();
    await userEvent.keyboard('{ArrowUp}');
    expect(items[1]).toHaveFocus();

    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: /export/i })).toHaveFocus();
    expect(pdf).not.toHaveBeenCalled();
  });

  it('closes when clicking elsewhere', async () => {
    renderMenu();
    await userEvent.click(screen.getByRole('button', { name: /export/i }));
    await userEvent.click(screen.getByText('outside'));
    expect(screen.queryByRole('menu')).not.toBeInTheDocument();
  });

  it('does nothing while disabled', () => {
    renderMenu(true);
    expect(screen.getByRole('button', { name: /export/i })).toBeDisabled();
  });
});
