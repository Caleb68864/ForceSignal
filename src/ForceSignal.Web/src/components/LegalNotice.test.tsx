// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, describe, expect, it } from 'vitest';
import { officialRulesUrl } from '../constants.ts';
import { LegalNotice } from './LegalNotice.tsx';

afterEach(cleanup);
describe('LegalNotice', () => {
  it('test_09_the_notice_is_one_line_with_a_closed_details_disclosure', () => {
    render(<LegalNotice />);
    const notice = screen.getByLabelText('Unofficial companion notice');
    expect(notice.querySelector('.legal-line')?.textContent).toContain('Unofficial companion');
    expect(notice.querySelector('.legal-line')?.textContent).toContain('Ground Zero Games');
    expect(screen.getByText('Details', { selector: 'summary' }).parentElement?.hasAttribute('open')).toBe(false);
  });
  it('test_10_the_full_text_the_credit_and_the_marker_are_inside_the_details', () => {
    render(<LegalNotice />);
    const details = screen.getByText('Details', { selector: 'summary' }).parentElement as HTMLElement;
    expect(details.textContent).toContain('not affiliated with, endorsed by, or sponsored by Ground Zero Games');
    for (const artist of ['Lorc', 'Delapouite', 'Skoll', 'sbed']) expect(details.textContent).toContain(artist);
    expect(details.querySelector('p.icon-credit[data-icon-status="shipped-not-shown"]')).toBeTruthy();
    expect(within(details).getByRole('link', { name: 'Rules' }).getAttribute('href')).toBe(officialRulesUrl);
  });
  it('test_11_it_is_closed_again_on_every_mount', () => {
    const view = render(<LegalNotice />);
    const details = screen.getByText('Details', { selector: 'summary' }).parentElement as HTMLDetailsElement;
    fireEvent.click(screen.getByText('Details', { selector: 'summary' }));
    expect(details.open).toBe(true);
    view.unmount(); render(<LegalNotice />);
    expect((screen.getByText('Details', { selector: 'summary' }).parentElement as HTMLDetailsElement).open).toBe(false);
  });
  it('test_12_the_credit_links_open_in_a_new_tab_safely', () => {
    render(<LegalNotice />);
    const details = screen.getByText('Details', { selector: 'summary' }).parentElement as HTMLElement;
    for (const link of within(details).getAllByRole('link')) {
      expect(link.getAttribute('target')).toBe('_blank');
      expect(link.getAttribute('rel')).toContain('noreferrer');
    }
  });
});
