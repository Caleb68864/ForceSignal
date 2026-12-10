// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { groundNextStep } from '../../lib/groundNextStep.ts';
import { looksLikeRoomCode, toGameCode } from '../../lib/groundShare.ts';
import type { GameHandle } from '../../types.ts';
import { GroundShare } from './GroundShare.tsx';
import { StarGruntView } from './StarGruntView.tsx';
import { starGruntGameKey } from '../../constants.ts';
import { dirtsideGameKey } from '../../constants.ts';
import { ApiRequestError } from '../../lib/api.ts';
import { DirtsideView } from './DirtsideView.tsx';

const starMocks = vi.hoisted(() => ({ readGame: vi.fn(), endGame: vi.fn(), joinByCode: vi.fn() }));
const dirtMocks = vi.hoisted(() => ({ readGame: vi.fn(), endGame: vi.fn(), joinByCode: vi.fn() }));
vi.mock('../../lib/groundLive.ts', () => ({ useGroundLive: () => 'offline' }));
vi.mock('../../lib/starGruntApi.ts', () => starMocks);
vi.mock('../../lib/dirtsideApi.ts', () => dirtMocks);

const game: GameHandle = { gameId: '0f8fad5b-d9cb-469f-a165-70867728950e', token: 'a'.repeat(64) };
afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.restoreAllMocks();
});

function dirtSnapshot(concluded?: { concludedBy: string }) {
  return {
    gameId: game.gameId,
    name: 'Ridge Line',
    turnNumber: 1,
    phase: 'Activations',
    sides: ['blue', 'red'],
    units: [],
    elementsStillToChoose: [],
    canEndActivation: false,
    whyActivationCannotEnd: '',
    assault: null,
    profile: { fireControl: [], posture: [], signature: [] },
    log: [],
    ...(concluded ? { concluded } : {}),
  } as unknown as import('../../types.ts').DirtsideSnapshot;
}

function starSnapshot(concluded?: { concludedBy: string }, turnNumber = 1) {
  return {
    gameId: game.gameId,
    name: 'Hill 43',
    turnNumber,
    phase: 'Activating',
    sides: ['blue', 'red'],
    activeSide: 'blue',
    units: [],
    profile: { bandWidths: [], rangeDice: [] },
    log: [],
    ...(concluded ? { concluded } : {}),
  } as unknown as import('../../types.ts').StarGruntSnapshot;
}

async function openStar(concluded?: { concludedBy: string }) {
  localStorage.setItem(starGruntGameKey, JSON.stringify(game));
  starMocks.readGame.mockResolvedValue(starSnapshot(concluded));
  render(<StarGruntView />);
  await screen.findByText('Reopened Hill 43.', { selector: '.next-step-notice span' });
}

async function openDirt(concluded?: { concludedBy: string }) {
  localStorage.setItem(dirtsideGameKey, JSON.stringify(game));
  dirtMocks.readGame.mockResolvedValue(dirtSnapshot(concluded));
  render(<DirtsideView />);
  await screen.findByText('Reopened Ridge Line.', { selector: '.next-step-notice span' });
}

describe('ground end and room code UI', () => {
  it('test_01_the_concluded_step_says_game_over_and_has_no_primary_action', () => {
    expect(
      groundNextStep(
        { turnNumber: 3, phase: 'Activating', sides: [], unitCount: 0, concluded: { concludedBy: 'a device' } },
        'unit',
      ),
    ).toEqual({
      heading: 'Game over',
      you: 'Ended by a device. Nothing more can be played; the log is still here to read.',
      primary: null,
      yourMove: true,
      waiting: null,
    });
  });
  it('test_02_looksLikeRoomCode_accepts_words_with_any_separator_and_an_optional_number_and_rejects_long_codes', () => {
    for (const text of [
      'cobalt raven nova iron',
      'cobalt-raven-nova-iron',
      'cobalt.raven.nova.iron',
      'cobalt_raven_nova_iron',
      'cobalt raven nova iron 12',
    ])
      expect(looksLikeRoomCode(text)).toBe(true);
    expect(looksLikeRoomCode('cobalt raven nova')).toBe(false);
    expect(looksLikeRoomCode(toGameCode(game))).toBe(false);
  });
  it('test_03_menu_end_game_asks_first_and_does_nothing_on_no', async () => {
    localStorage.setItem(starGruntGameKey, JSON.stringify(game));
    starMocks.readGame.mockResolvedValue(starSnapshot());
    render(<StarGruntView menuOpen onCloseMenu={vi.fn()} />);
    await screen.findByText('Reopened Hill 43.', { selector: '.next-step-notice span' });
    await screen.findByText('End game');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false);
    fireEvent.click(screen.getByText('End game', { selector: 'button' }));
    expect(confirm).toHaveBeenCalledWith('End this game for everyone? Nothing more can be played in it.');
    expect(starMocks.endGame).not.toHaveBeenCalled();
  });
  it('test_04_a_confirmed_menu_end_calls_end_game_with_the_device_label', async () => {
    localStorage.setItem(starGruntGameKey, JSON.stringify(game));
    starMocks.readGame.mockResolvedValue(starSnapshot());
    render(<StarGruntView menuOpen onCloseMenu={vi.fn()} />);
    await screen.findByText('Reopened Hill 43.', { selector: '.next-step-notice span' });
    await screen.findByText('End game');
    vi.spyOn(window, 'confirm').mockReturnValue(true);
    starMocks.endGame.mockResolvedValue(starSnapshot({ concludedBy: 'a device' }));
    fireEvent.click(screen.getByText('End game', { selector: 'button' }));
    await screen.findByText('Game ended.', { selector: '.next-step-notice span' });
    expect(starMocks.endGame).toHaveBeenCalledWith(game, 'a device');
  });
  it('test_05_a_concluded_stargrunt_game_shows_the_notice_and_no_turn_buttons_and_no_forms', async () => {
    localStorage.setItem(starGruntGameKey, JSON.stringify(game));
    // Invented fixture values make a roster card available so Edit and Remove are meaningful checks.
    const unit = {
      id: 'alpha',
      name: 'Alpha',
      side: 'blue',
      level: 'Squad',
      qualityDie: 8,
      leadershipValue: 2,
      fatigue: 'Fresh',
      figures: [{ armourDie: 12 }],
      figuresAlive: 1,
      fullStrength: 1,
      figuresWounded: 0,
      isLeaderDown: false,
      suppressionMarkers: 0,
      confidence: 'Confident',
      isDisorganised: false,
      isInCover: false,
      nextMoveLeavesCover: false,
      reactionTestCleared: false,
      hasActivated: false,
      weapons: [],
      canActivate: true,
      activationBlocker: null,
      weaponLegality: [],
    };
    starMocks.readGame.mockResolvedValue({
      ...starSnapshot({ concludedBy: 'a device' }, 0),
      units: [unit],
    });
    render(<StarGruntView />);
    await screen.findByText('Reopened Hill 43.', { selector: '.next-step-notice span' });
    await screen.findByRole('heading', { name: 'Game over' });
    expect(screen.getByRole('heading', { name: 'Game over' })).toBeTruthy();
    expect(screen.getAllByText(/units remaining/)).toHaveLength(2);
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByLabelText('Activate Alpha')).toBeNull();
    expect(screen.queryByLabelText('Edit Alpha')).toBeNull();
    expect(screen.queryByLabelText('Remove Alpha')).toBeNull();
  });
  it('test_06_a_concluded_game_does_not_name_a_winning_side', async () => {
    await openStar({ concludedBy: 'a device' });
    expect(document.body.textContent?.toLowerCase()).not.toMatch(/winner:|victor:|won by/);
  });
  it('test_07_finish_game_in_dirtside_confirms_and_calls_end_game', async () => {
    localStorage.setItem(dirtsideGameKey, JSON.stringify(game));
    dirtMocks.readGame.mockResolvedValue(dirtSnapshot());
    render(<DirtsideView menuOpen onCloseMenu={vi.fn()} />);
    await screen.findByText('Reopened Ridge Line.', { selector: '.next-step-notice span' });
    await screen.findByText('End game');
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    dirtMocks.endGame.mockResolvedValue(dirtSnapshot({ concludedBy: 'a device' }));
    fireEvent.click(screen.getByText('End game', { selector: 'button' }));
    expect(confirm).toHaveBeenCalledWith('End this game for everyone? Nothing more can be played in it.');
    await screen.findByText('Game ended.', { selector: '.next-step-notice span' });
    expect(dirtMocks.endGame).toHaveBeenCalledWith(game, 'a device');
  });
  it('test_08_a_concluded_dirtside_game_hides_turn_buttons_and_shows_the_debrief', async () => {
    await openDirt({ concludedBy: 'Blue' });
    expect(await screen.findByRole('heading', { name: 'Game over' })).toBeTruthy();
    expect(screen.queryByRole('tablist')).toBeNull();
    expect(screen.queryByText('End Turn', { selector: 'button' })).toBeNull();
    expect(screen.queryByText('Finish Game', { selector: 'button' })).toBeNull();
    expect(screen.queryByText('Add Platoon', { selector: 'button' })).toBeNull();
  });
  it('test_09_the_share_panel_shows_the_room_code_when_the_snapshot_has_one', () => {
    render(<GroundShare game={game} link="offline" joinCode="cobalt raven nova iron" />);
    expect(screen.getByText('Room code:').textContent).toContain('cobalt raven nova iron');
  });
  it('test_10_the_share_panel_without_a_join_code_looks_as_before', () => {
    render(<GroundShare game={game} link="offline" />);
    expect(screen.getByText('Show Game Code')).toBeTruthy();
    expect(screen.queryByText(/Room code:/)).toBeNull();
  });
  it('test_11_typing_a_room_code_in_join_calls_join_by_code_and_opens_the_game', async () => {
    starMocks.joinByCode.mockResolvedValue(game);
    starMocks.readGame.mockResolvedValue(starSnapshot());
    render(<StarGruntView />);
    fireEvent.change(screen.getByLabelText('Game code'), { target: { value: 'cobalt raven nova iron' } });
    fireEvent.click(screen.getByText('Join Game'));
    await screen.findByText('Joined Hill 43.', { selector: '.next-step-notice span' });
    expect(starMocks.joinByCode).toHaveBeenCalledWith('cobalt raven nova iron');

    cleanup();
    localStorage.clear();
    dirtMocks.joinByCode.mockResolvedValue(game);
    dirtMocks.readGame.mockResolvedValue(dirtSnapshot());
    render(<DirtsideView />);
    fireEvent.change(screen.getByLabelText('Game code'), { target: { value: 'cobalt raven nova iron' } });
    fireEvent.click(screen.getByText('Join Game'));
    await screen.findByText('Joined Ridge Line.', { selector: '.next-step-notice span' });
    expect(dirtMocks.joinByCode).toHaveBeenCalledWith('cobalt raven nova iron');
  });
  it('test_12_an_unknown_room_code_shows_the_servers_sentence_and_a_long_code_still_joins_as_before', async () => {
    dirtMocks.joinByCode.mockRejectedValue(new ApiRequestError('Not found.', 404));
    render(<DirtsideView />);
    fireEvent.change(screen.getByLabelText('Game code'), { target: { value: 'cobalt raven nova iron' } });
    fireEvent.click(screen.getByText('Join Game'));
    expect(await screen.findByRole('alert')).toHaveProperty(
      'textContent',
      'That room code does not open a game on this server.',
    );

    cleanup();
    localStorage.clear();
    starMocks.readGame.mockResolvedValue(starSnapshot());
    render(<StarGruntView />);
    fireEvent.change(screen.getByLabelText('Game code'), { target: { value: toGameCode(game) } });
    fireEvent.click(screen.getByText('Join Game'));
    await screen.findByText('Joined Hill 43.', { selector: '.next-step-notice span' });
    expect(starMocks.readGame).toHaveBeenCalledWith(game);
  });
});
