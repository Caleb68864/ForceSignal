using System.Collections.Immutable;
using System.Text.Json;
using ForceSignal.Application.Matches;
using ForceSignal.Contracts.Ground;
using ForceSignal.Modules.Dirtside.Chits;
using ForceSignal.Modules.Dirtside.Combat;
using ForceSignal.Modules.Dirtside.Game;
using ForceSignal.Modules.Dirtside.Morale;
using ForceSignal.Modules.Dirtside.Sequence;
using ForceSignal.Modules.GroundCombat.Dice;
using ForceSignal.Modules.GroundCombat.Morale;
using ForceSignal.Modules.GroundCombat.Sequence;
using ForceSignal.Modules.GroundCombat.Text;

namespace ForceSignal.Application.Ground;

/// <summary>Application boundary for a Dirtside game.</summary>
public interface IDirtsideGameService : IGroundGameService
{
    /// <summary>Starts a game.</summary>
    DirtsideGameCreatedResponse CreateGame(CreateDirtsideGameRequest request);

    /// <summary>Opens a game by its room code.</summary>
    GroundGameJoinedResponse JoinByCode(string joinCode);

    /// <summary>Sets or clears the rules profile before the first turn opens.</summary>
    DirtsideSnapshotDto SetProfile(Guid gameId, SetDirtsideProfileRequest request);

    /// <summary>Ends a game without calculating a winner.</summary>
    DirtsideSnapshotDto EndGame(Guid gameId, EndGroundGameRequest request);

    /// <summary>Puts a platoon on the table.</summary>
    DirtsideSnapshotDto AddPlatoon(Guid gameId, AddDirtsidePlatoonRequest request);

    /// <summary>Removes a platoon while the roster is open.</summary>
    DirtsideSnapshotDto RemovePlatoon(Guid gameId, string unitId);

    /// <summary>Replaces a platoon while the roster is open.</summary>
    DirtsideSnapshotDto ReplacePlatoon(Guid gameId, string unitId, AddDirtsidePlatoonRequest request);

    /// <summary>Reads a game without changing it.</summary>
    DirtsideSnapshotDto GetSnapshot(Guid gameId);

    /// <summary>Opens the next turn.</summary>
    DirtsideSnapshotDto BeginTurn(Guid gameId);

    /// <summary>Settles who takes the first activation.</summary>
    DirtsideSnapshotDto ChooseFirstActivator(Guid gameId, ChooseDirtsideFirstActivatorRequest request);

    /// <summary>Opens an activation.</summary>
    DirtsideSnapshotDto BeginActivation(Guid gameId, BeginDirtsideActivationRequest request);

    /// <summary>Moves one element.</summary>
    DirtsideSnapshotDto MoveElement(Guid gameId, MoveDirtsideElementRequest request);

    /// <summary>Fights a firefight with stands of the platoon acting.</summary>
    DirtsideSnapshotDto Firefight(Guid gameId, DirtsideFirefightRequest request);

    /// <summary>Gives up a platoon's activation to fire on the mover that opened the window.</summary>
    DirtsideSnapshotDto AnswerOpportunityFire(Guid gameId, DirtsideOpportunityFireRequest request);

    /// <summary>Lets the mover go, as far as this platoon is concerned.</summary>
    DirtsideSnapshotDto DeclineOpportunityFire(Guid gameId, DirtsideOpportunityFireRequest request);

    /// <summary>Takes a confidence test at the threat level the player reads off their own table.</summary>
    DirtsideSnapshotDto TakeConfidenceTest(Guid gameId, DirtsideNerveTestRequest request);

    /// <summary>Takes the reaction test the activating platoon's move is waiting on.</summary>
    DirtsideSnapshotDto TakeReactionTest(Guid gameId, DirtsideNerveTestRequest request);

    /// <summary>Declares whether a platoon's next move advances on the enemy.</summary>
    DirtsideSnapshotDto DeclareAdvance(Guid gameId, DirtsideDeclareAdvanceRequest request);

    /// <summary>Declares whether a platoon has come out of integrity.</summary>
    DirtsideSnapshotDto SetDisorganised(Guid gameId, DirtsideDisorganisedRequest request);

    /// <summary>Declares that an element is sitting the turn out.</summary>
    DirtsideSnapshotDto StandDown(Guid gameId, DirtsideStandDownRequest request);

    /// <summary>Switches an element's area-defence sensors on or off.</summary>
    DirtsideSnapshotDto SetAreaDefenceSensors(Guid gameId, DirtsideSensorsRequest request);

    /// <summary>
    /// Answers an area-defence interception, which this engine always refuses.
    /// </summary>
    /// <remarks>
    /// Never returns a snapshot. The refusal is the whole of it, and it names what is missing: the
    /// element's own gates first, then the four rules nobody has written down. See
    /// <c>DirtsideGame.InterceptionProcedureIsNotRecorded</c>.
    /// </remarks>
    /// <exception cref="InvalidOperationException">Always, carrying the refusal.</exception>
    DirtsideSnapshotDto Intercept(Guid gameId, DirtsideInterceptRequest request);

    /// <summary>Fires one element's weapon at one designated element.</summary>
    DirtsideSnapshotDto Fire(Guid gameId, DirtsideFireRequest request);

    /// <summary>Tries to get an element's Systems Down marker off.</summary>
    DirtsideSnapshotDto RecoverSystems(Guid gameId, DirtsideRecoverSystemsRequest request);

    /// <summary>Orders the activated platoon in against a position, and rolls its nerve to go.</summary>
    DirtsideSnapshotDto LaunchAssault(Guid gameId, LaunchDirtsideAssaultRequest request);

    /// <summary>Rolls the assaulted platoon's nerve to stand, or give up the position.</summary>
    DirtsideSnapshotDto DefenderStands(Guid gameId, DirtsideAssaultStandRequest request);

    /// <summary>Fights one round of the open assault.</summary>
    DirtsideSnapshotDto FightAssaultRound(Guid gameId);

    /// <summary>Takes the tests after a round: who, if anybody, has had enough.</summary>
    DirtsideSnapshotDto ResolveAssaultAftermath(Guid gameId, DirtsideAssaultAftermathRequest request);

    /// <summary>The winner's test to drive on through the position it has taken.</summary>
    DirtsideSnapshotDto FollowThrough(Guid gameId, DirtsideFollowThroughRequest request);

    /// <summary>Closes the open activation.</summary>
    DirtsideSnapshotDto EndActivation(Guid gameId);

    /// <summary>Declines to activate anything.</summary>
    DirtsideSnapshotDto Pass(Guid gameId, DirtsidePassRequest request);

    /// <summary>Closes the turn.</summary>
    DirtsideSnapshotDto EndTurn(Guid gameId);
}

/// <summary>
/// Holds Dirtside games in memory, writes them to a store, and turns refusals into errors.
/// </summary>
/// <remarks>
/// <para>
/// The same shape as the StarGrunt service, deliberately: games behind a lock, a version bumped on
/// every change, the state written to disk inside the lock so a crash cannot leave the game ahead of
/// the file.
/// </para>
/// <para>
/// This is also the boundary where a refusal becomes an error. Inside the game a refusal is an
/// answer, because a player asking and a player doing are different acts. By the time a command has
/// been sent, the asking is over.
/// </para>
/// <para>
/// And it is the boundary that knows who may touch a game. The game is a hot-seat screen - one
/// device, both sides - so there is one token per game rather than one per side, minted when the
/// game is created and required on everything after. The rules never see it.
/// </para>
/// </remarks>
public sealed class DirtsideGameService : IDirtsideGameService
{
    private readonly IQualityDiceRoller _dice;
    private readonly Func<ChitPotComposition, IChitPot> _pot;
    private readonly IMatchStore _store;
    private readonly Lock _gate = new();
    private readonly Dictionary<Guid, Held> _games = [];
    private readonly Dictionary<string, Guid> _joinCodes = new(StringComparer.OrdinalIgnoreCase);
    private readonly List<SkippedSave> _skippedSaves = [];

    /// <summary>
    /// How the settings blob is written into the stored row. Web defaults so the field names match
    /// the ones the same DTO carries on the wire - a row and a snapshot describing the same pot in
    /// two spellings is the kind of drift this codebase has already paid for once.
    /// </summary>
    private static readonly JsonSerializerOptions SettingsJson = new(JsonSerializerDefaults.Web);

    /// <summary>
    /// Builds the service and brings back whatever the store was holding, so a restart resumes the
    /// games rather than ending them.
    /// </summary>
    /// <param name="rollDie">Die source, injectable so tests can script a firefight.</param>
    /// <param name="store">Where games are written so they survive a restart.</param>
    /// <param name="pot">
    /// How a pot is made from a composition, injectable so a test can put a known chit on the table.
    /// A factory rather than a pot, because the composition is the players' and belongs to one game:
    /// a single injected pot was a process-wide singleton, which meant every table on the server drew
    /// from the same bag of chits and none of them could say what was in it. Production builds a
    /// properly shuffled <see cref="ChitPot"/> around whatever that game's players counted.
    /// </param>
    public DirtsideGameService(
        IQualityDiceRoller? rollDie = null,
        IMatchStore? store = null,
        Func<ChitPotComposition, IChitPot>? pot = null)
    {
        _dice = rollDie ?? new QualityDiceRoller();
        _pot = pot ?? (composition => new ChitPot(composition));
        _store = store ?? NoMatchStore.Instance;
        RestoreAll();
    }

    /// <inheritdoc />
    public IReadOnlyList<SkippedSave> SkippedSaves => _skippedSaves;

    /// <summary>
    /// Brings back whatever the store was holding.
    /// </summary>
    /// <remarks>
    /// A save that cannot be read is skipped rather than allowed to stop the others loading, and
    /// the catch is as wide as that promise: a row that parses and then falls over being rebuilt
    /// used to escape here and take every Dirtside route down with it. The table is this engine's
    /// own, so every skip is a real loss, and each is kept with its reason for the host to log.
    /// </remarks>
    private void RestoreAll()
    {
        foreach (var saved in _store.LoadAll())
        {
            try
            {
                var row = GroundGameRecord.Unwrap(saved.State);

                // A row stored before the pot became the players' carries no settings at all, and
                // falls back exactly as a create request that names no pot does. That fallback is
                // the whole reason the default survives this release: without it every stored
                // Dirtside game on the machine would have been retired by this change.
                var (composition, isDefault) = ReadStoredPot(row.Settings);

                // The profile falls back to blank rather than to anything, which is not the same
                // kind of fallback as the pot's: a blank profile is not a guess this app is making,
                // it is the absence of one, and the first shot says so by name.
                _games[saved.MatchId] = new Held(
                    DirtsideGameSerialization.Restore(row.Game),
                    1,
                    row.Token,
                    row.LastActivity,
                    composition,
                    isDefault,
                    _pot(composition),
                    ReadStoredProfile(row.Settings),
                    ReadStoredLogStart(row.Settings),
                    ReadStoredConclusion(row.Settings),
                    RoomCodes.FromId(saved.MatchId),
                    OrderedUnits: [.. DirtsideGameSerialization.Restore(row.Game).Units.Keys.Select(id => id.Value)]);
                _joinCodes[_games[saved.MatchId].JoinCode] = saved.MatchId;
            }
#pragma warning disable CA1031 // Every failure is the same failure here: this row does not load.
            catch (Exception ex)
#pragma warning restore CA1031
            {
                _skippedSaves.Add(new SkippedSave(saved.MatchId, ex.Message));
            }
        }
    }

    /// <inheritdoc />
    public DirtsideGameCreatedResponse CreateGame(CreateDirtsideGameRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        var name = string.IsNullOrWhiteSpace(request.Name) ? "Dirtside" : GroundGameGuards.Truncate(request.Name);

        // Read before the lock is taken: a pot that does not describe a bag is a refusal, and there
        // is no reason to hold every other table up while it is worked out.
        var (composition, isDefault) = DirtsideChitPotMapping.FromRequest(request.ChitPot);
        var profile = DirtsideRulesProfileMapping.FromRequest(request.Profile);

        lock (_gate)
        {
            EvictIdleGames();
            var id = Guid.NewGuid();
            var joinCode = RoomCodes.FromId(id);
            for (var attempt = 0; _joinCodes.ContainsKey(joinCode) && attempt < 32; attempt++)
            {
                id = Guid.NewGuid();
                joinCode = RoomCodes.FromId(id);
            }
            if (_joinCodes.ContainsKey(joinCode))
                throw new InvalidOperationException("No room code could be allocated. Close some finished games and try again.");
            var held = new Held(
                DirtsideGame.Create(name),
                1,
                GroundGameGuards.NewToken(),
                DateTimeOffset.UtcNow,
                composition,
                isDefault,
                _pot(composition),
                profile,
                JoinCode: joinCode);
            _games[id] = held;
            _joinCodes[held.JoinCode] = id;
            Persist(id, held);
            return new DirtsideGameCreatedResponse(id, ToSnapshot(id, held), held.Token);
        }
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto SetProfile(Guid gameId, SetDirtsideProfileRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        var profile = DirtsideRulesProfileMapping.FromRequest(request.Profile);
        (ChitPotComposition Composition, bool IsBuiltInDefault)? pot = request.ChitPot is null
            ? null
            : (DirtsideChitPotMapping.FromDto(request.ChitPot), false);
        lock (_gate)
        {
            var held = Find(gameId);
            RequireOpen(held);
            if (held.Game.Session.TurnNumber > 0)
                throw new InvalidOperationException("The numbers are settled once the first turn opens.");

            var conflicts = profile.LeadershipValues.IsEntered
                ? held.UnitOrder.Select(id => held.Game.Units[new UnitId(id)])
                    .Where(unit => unit.LeadershipValue is { } value && LeadershipRefusal(value, profile.LeadershipValues, unit.Name) is not null)
                    .Select(unit => $"{unit.Name} ({unit.LeadershipValue})")
                    .ToArray()
                : [];
            if (conflicts.Length > 0)
                throw new InvalidOperationException($"These units' Leadership Values are outside the range you entered: {string.Join(", ", conflicts)}. Change the units or the range.");

            _games[gameId] = pot is { } replacement
                ? held with { Profile = profile, Composition = replacement.Composition, ChitPotIsBuiltInDefault = replacement.IsBuiltInDefault, Pot = _pot(replacement.Composition) }
                : held with { Profile = profile };
            return Store(gameId, held.Game);
        }
    }

    /// <inheritdoc />
    public void RequireToken(Guid gameId, string token)
    {
        lock (_gate)
        {
            // Looked up without touching the game's activity: a stranger guessing at tokens must
            // not be what keeps a game from being retired.
            if (!_games.TryGetValue(gameId, out var held))
            {
                throw new NotFoundException("Game was not found.");
            }

            if (string.IsNullOrWhiteSpace(token) || !GroundGameGuards.TokensMatch(held.Token, token))
            {
                throw new UnauthorizedAccessException("The game token does not match this game.");
            }
        }
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto EndGame(Guid gameId, EndGroundGameRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        lock (_gate)
        {
            var held = Find(gameId);
            if (held.Concluded is not null) throw new InvalidOperationException("This game has already been ended.");
            var label = string.IsNullOrWhiteSpace(request.ConcludedBy) ? "a device" : GroundGameGuards.Truncate(request.ConcludedBy);
            _games[gameId] = held with { Concluded = new GroundConcludedDto(DateTimeOffset.UtcNow, label) };
            return Store(gameId, held.Game.WithLog($"Game ended by {label}."));
        }
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto AddPlatoon(Guid gameId, AddDirtsidePlatoonRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);

        lock (_gate)
        {
            var held = Find(gameId);
            RequireOpen(held);
            GroundGameGuards.RequireRoom(held.Game.Units.Count, GroundGameGuards.MaxUnitsPerGame, "platoons");
            var platoon = ToDefinition(request, held.Profile.LeadershipValues, held.Composition.Count);
            if (held.Game.HasUnit(platoon.Id))
            {
                throw new InvalidOperationException($"There is already a platoon called '{platoon.Id}' in this game.");
            }

            _games[gameId] = held with { OrderedUnits = [.. held.UnitOrder, platoon.Id.Value] };
            return Store(gameId, held.Game.WithUnit(platoon));
        }
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto RemovePlatoon(Guid gameId, string unitId)
    {
        lock (_gate)
        {
            var held = Find(gameId);
            RequireOpen(held);
            var id = new UnitId(unitId);
            if (!held.Game.HasUnit(id)) throw new NotFoundException("Unit was not found.");
            _games[gameId] = held with { OrderedUnits = [.. held.UnitOrder.Where(unit => unit != id.Value)] };
            return Store(gameId, held.Game.WithoutUnit(id));
        }
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto ReplacePlatoon(Guid gameId, string unitId, AddDirtsidePlatoonRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        lock (_gate)
        {
            var held = Find(gameId);
            RequireOpen(held);
            var id = new UnitId(unitId);
            if (!held.Game.HasUnit(id)) throw new NotFoundException("Unit was not found.");
            var removed = held.Game.WithoutUnit(id);
            var platoon = ToDefinition(request with { Id = unitId }, held.Profile.LeadershipValues, held.Composition.Count);
            GroundGameGuards.RequireRoom(removed.Units.Count, GroundGameGuards.MaxUnitsPerGame, "platoons");
            return Store(gameId, removed.WithUnit(platoon));
        }
    }

    /// <inheritdoc />
    public GroundGameJoinedResponse JoinByCode(string joinCode)
    {
        lock (_gate)
        {
            var normalized = RoomCodes.Normalize(joinCode);
            if (string.IsNullOrWhiteSpace(normalized) || !_joinCodes.TryGetValue(normalized, out var gameId))
                throw new NotFoundException("That room code does not open a game on this server.");
            var held = Find(gameId);
            return new GroundGameJoinedResponse(gameId, held.Token);
        }
    }

    public DirtsideSnapshotDto GetSnapshot(Guid gameId)
    {
        lock (_gate)
        {
            return ToSnapshot(gameId, Find(gameId));
        }
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto BeginTurn(Guid gameId) => Command(gameId, game => game.BeginTurn());

    /// <inheritdoc />
    public DirtsideSnapshotDto ChooseFirstActivator(Guid gameId, ChooseDirtsideFirstActivatorRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.ChooseFirstActivator(new SideId(request.Side), request.TakeIt));
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto BeginActivation(Guid gameId, BeginDirtsideActivationRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.BeginActivation(new SideId(request.Side), new UnitId(request.UnitId)));
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto TakeConfidenceTest(Guid gameId, DirtsideNerveTestRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.TakeConfidenceTest(new UnitId(request.UnitId), GroundGameGuards.EnteredThreat(request.ThreatLevel), _dice));
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto TakeReactionTest(Guid gameId, DirtsideNerveTestRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.TakeReactionTest(new UnitId(request.UnitId), GroundGameGuards.EnteredThreat(request.ThreatLevel), _dice));
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto DeclareAdvance(Guid gameId, DirtsideDeclareAdvanceRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.SetNextMoveAdvances(new UnitId(request.UnitId), request.Advances));
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto SetDisorganised(Guid gameId, DirtsideDisorganisedRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.SetDisorganised(new UnitId(request.UnitId), request.IsDisorganised));
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto MoveElement(Guid gameId, MoveDirtsideElementRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.MoveElement(
            new ElementId(request.ElementId),
            request.OverHalfItsMovement,
            request.SeenBy?.Select(unit => new UnitId(unit)).ToList()));
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto Firefight(Guid gameId, DirtsideFirefightRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);

        lock (_gate)
        {
            var held = Find(gameId);
            RequireOpen(held);
            var firing = held.Game.Session.CurrentFrame?.Unit
                ?? throw new InvalidOperationException("Nothing is activated, so nothing can fire.");
            GroundGameGuards.RequireAtMost(request.StandIds?.Count ?? 0, GroundGameGuards.MaxMembersPerUnit, "stands");

            var outcome = held.Game.Firefight(
                new FirefightCommand(
                    firing,
                    GroundGameGuards.TruncateOptional(request.Weapon) ?? string.Empty,
                    [.. (request.StandIds ?? []).Select(stand => new ElementId(stand))],
                    new UnitId(request.TargetUnitId),
                    new ElementId(request.TargetElementId),
                    Band(request.MeasuredBand)),
                _dice,
                held.Pot,
                held.Profile);

            return outcome.IsAllowed
                ? Store(gameId, outcome.Value!)
                : throw new InvalidOperationException(outcome.Reason);
        }
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto AnswerOpportunityFire(Guid gameId, DirtsideOpportunityFireRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.AnswerOpportunityFire(new UnitId(request.UnitId)));
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto DeclineOpportunityFire(Guid gameId, DirtsideOpportunityFireRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.DeclineOpportunityFire(new UnitId(request.UnitId)));
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto StandDown(Guid gameId, DirtsideStandDownRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.StandDown(new ElementId(request.ElementId)));
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto SetAreaDefenceSensors(Guid gameId, DirtsideSensorsRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.SetAreaDefenceSensors(new ElementId(request.ElementId), request.Live));
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto Intercept(Guid gameId, DirtsideInterceptRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return CommandWithHeld(
            gameId,
            (game, held) => game.InterceptWithAreaDefence(
                new UnitId(request.UnitId), new ElementId(request.ElementId), held.Profile));
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto Fire(Guid gameId, DirtsideFireRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);

        lock (_gate)
        {
            var held = Find(gameId);
            RequireOpen(held);
            var game = held.Game;
            var firing = game.Session.CurrentFrame?.Unit
                ?? throw new InvalidOperationException("Nothing is activated, so nothing can fire.");

            var command = new FireCommand(
                firing,
                new ElementId(request.ElementId),
                GroundGameGuards.TruncateOptional(request.Weapon) ?? string.Empty,
                new UnitId(request.TargetUnitId),
                new ElementId(request.TargetElementId),
                Band(request.MeasuredBand),
                Posture(request.TargetPosture),
                request.WillMoveOverHalf);

            var outcome = game.Fire(command, _dice, held.Pot, held.Profile);
            return outcome.IsAllowed
                ? Store(gameId, outcome.Value!)
                : throw new InvalidOperationException(outcome.Reason);
        }
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto RecoverSystems(Guid gameId, DirtsideRecoverSystemsRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return CommandWithHeld(
            gameId,
            (game, held) => game.RecoverSystems(new ElementId(request.ElementId), _dice, held.Profile));
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto LaunchAssault(Guid gameId, LaunchDirtsideAssaultRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        var commitment = ToCommitment(request.ElementIds, request.ThreatLevel, request.Validity, request.HandToHandValidity);
        return Command(gameId, game => game.LaunchAssault(new UnitId(request.TargetUnitId ?? string.Empty), commitment, _dice));
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto DefenderStands(Guid gameId, DirtsideAssaultStandRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        var commitment = ToCommitment(request.ElementIds, request.ThreatLevel, request.Validity, request.HandToHandValidity);
        return Command(gameId, game => game.DefenderStands(commitment, _dice));
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto FightAssaultRound(Guid gameId) =>
        CommandWithPot(gameId, (game, pot) => game.FightAssaultRound(pot));

    /// <inheritdoc />
    public DirtsideSnapshotDto ResolveAssaultAftermath(Guid gameId, DirtsideAssaultAftermathRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.ResolveAssaultAftermath(request.LightCasualtyThreat, request.HeavyCasualtyThreat, _dice));
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto FollowThrough(Guid gameId, DirtsideFollowThroughRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.FollowThrough(request.ThreatLevel, _dice));
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto EndActivation(Guid gameId) => Command(gameId, game => game.EndActivation());

    /// <inheritdoc />
    public DirtsideSnapshotDto Pass(Guid gameId, DirtsidePassRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.Pass(new SideId(request.Side)));
    }

    /// <inheritdoc />
    public DirtsideSnapshotDto EndTurn(Guid gameId) => Command(gameId, game => game.EndTurn());

    private DirtsideSnapshotDto Command(Guid gameId, Func<DirtsideGame, GameOutcome<DirtsideGame>> command)
    {
        lock (_gate)
        {
            var held = Find(gameId);
            RequireOpen(held);
            var outcome = command(held.Game);
            return outcome.IsAllowed
                ? Store(gameId, outcome.Value!)
                : throw new InvalidOperationException(outcome.Reason);
        }
    }

    /// <summary>
    /// The same, for the commands that draw chits. Separate rather than folded in because the pot is
    /// this game's and has to be looked up with it: a command that reached for a field on the service
    /// would be drawing from whatever bag the last table happened to leave there.
    /// </summary>
    private DirtsideSnapshotDto CommandWithPot(Guid gameId, Func<DirtsideGame, IChitPot, GameOutcome<DirtsideGame>> command)
    {
        ArgumentNullException.ThrowIfNull(command);
        return CommandWithHeld(gameId, (game, held) => command(game, held.Pot));
    }

    /// <summary>
    /// The same again, for the commands that need something else this service holds about the game -
    /// today the rules profile, which is the players' and belongs to one game exactly as the pot does.
    /// </summary>
    private DirtsideSnapshotDto CommandWithHeld(Guid gameId, Func<DirtsideGame, Held, GameOutcome<DirtsideGame>> command)
    {
        lock (_gate)
        {
            var held = Find(gameId);
            RequireOpen(held);
            var outcome = command(held.Game, held);
            return outcome.IsAllowed
                ? Store(gameId, outcome.Value!)
                : throw new InvalidOperationException(outcome.Reason);
        }
    }

    /// <summary>
    /// The game, and a note that it is still in use. Every read and every write comes through
    /// here, so this is the one place that knows a game is not abandoned - a screen watching the
    /// table without touching anything counts.
    /// </summary>
    private Held Find(Guid gameId)
    {
        if (!_games.TryGetValue(gameId, out var held))
        {
            throw new NotFoundException("Game was not found.");
        }

        held = held with { LastActivity = DateTimeOffset.UtcNow };
        _games[gameId] = held;
        return held;
    }

    private DirtsideSnapshotDto Store(Guid gameId, DirtsideGame game)
    {
        var previous = _games[gameId];
        var held = previous with
        {
            Game = TrimLog(game),
            LogStart = previous.LogStart + Math.Max(0, game.Log.Length - GroundGameGuards.MaxLogEntries),
            Version = previous.Version + 1,
            LastActivity = DateTimeOffset.UtcNow,
        };
        _games[gameId] = held;

        // Written inside the lock, for the same reason as everywhere else: the alternative has a
        // window where the game has moved on and the disk has not.
        Persist(gameId, held);
        return ToSnapshot(gameId, held);
    }

    private static void RequireOpen(Held held)
    {
        if (held.Concluded is { } concluded)
            throw new InvalidOperationException($"This game was ended by {concluded.ConcludedBy}. Nothing more can be played.");
    }

    private void Persist(Guid gameId, Held held) =>
        _store.Save(
            gameId,
            GroundGameRecord.Wrap(
                held.Token,
                held.LastActivity,
                DirtsideGameSerialization.Save(held.Game),
                WriteSettings(held)));

    /// <summary>
    /// What this service knows about a game that the module's document does not: the chit pot its
    /// players counted.
    /// </summary>
    /// <remarks>
    /// Written into the row's optional settings field rather than into the module's document, for the
    /// same reason the token is: the module takes a pot as an argument to the two commands that draw
    /// from one and has no field for it, and giving it one would make the game value carry something
    /// no rule reads.
    /// </remarks>
    private static string WriteSettings(Held held) =>
        JsonSerializer.Serialize(
            new StoredSettings(
                DirtsideChitPotMapping.ToDto(held.Composition, held.ChitPotIsBuiltInDefault),
                held.Profile.IsBlank ? null : DirtsideRulesProfileMapping.ToDto(held.Profile),
                held.LogStart,
                held.Concluded),
            SettingsJson);

    /// <summary>How many log lines this game has dropped off the front, or 0 when the row does not say.</summary>
    private static int ReadStoredLogStart(string? settings)
    {
        try
        {
            return Math.Max(0, ReadSettings(settings)?.LogStart ?? 0);
        }
        catch (JsonException)
        {
            return 0;
        }
    }

    /// <summary>Reads the settings back, or nothing when the row carried none.</summary>
    private static StoredSettings? ReadSettings(string? settings) =>
        string.IsNullOrWhiteSpace(settings) ? null : JsonSerializer.Deserialize<StoredSettings>(settings, SettingsJson);

    private static GroundConcludedDto? ReadStoredConclusion(string? settings)
    {
        try
        {
            return ReadSettings(settings)?.Concluded;
        }
        catch (JsonException)
        {
            return null;
        }
    }

    /// <summary>
    /// Reads a stored row's chit pot, falling back the way a row that carries no settings does.
    /// </summary>
    /// <param name="settings">The row's settings blob, or null when it carries none.</param>
    /// <returns>The composition, and whether it is the built-in guess rather than the players'.</returns>
    /// <remarks>
    /// The settings blob is what this service knows about a game beyond the module's document; it
    /// is not the game. So a blob that cannot be read costs the settings and nothing else.
    /// <para>
    /// This used to be read inside the per-row try whose catch is <c>catch (Exception)</c>, which
    /// meant a settings field that was present and not this version's shape - <c>{"chitPot":[]}</c>,
    /// drift rather than garbage - retired the whole game: document, token, turn and all, on a row
    /// that was perfectly readable. The optional-field design was chosen precisely so a settings
    /// mismatch would not do that, and it survived the field being *absent* and not the field being
    /// *present and different*, which is what the next change to this blob produces.
    /// </para>
    /// <para>
    /// Falling back is not silent: the pot comes back flagged as the built-in guess, which readiness
    /// warns about and the screen prints in red beside the turn number, so a table is told the
    /// counts are not theirs before the first shot.
    /// </para>
    /// </remarks>
    private static (ChitPotComposition Composition, bool IsBuiltInDefault) ReadStoredPot(string? settings)
    {
        try
        {
            var stored = ReadSettings(settings);
            return stored?.ChitPot is { } counts
                ? (DirtsideChitPotMapping.FromDto(counts), counts.IsBuiltInDefaultGuess)
                : (ChitPotComposition.Default, true);
        }
        // JsonException is a blob of another shape; InvalidOperationException is a blob whose counts
        // no longer describe a pot this version can build - a colour that has been renamed, say.
        catch (Exception ex) when (ex is JsonException or InvalidOperationException)
        {
            return (ChitPotComposition.Default, true);
        }
    }

    /// <summary>
    /// Reads a stored row's rules profile, or answers a blank one.
    /// </summary>
    /// <param name="settings">The row's settings blob, or null when it carries none.</param>
    /// <returns>The profile the players entered, or a blank one.</returns>
    /// <remarks>
    /// Read in its own try, separately from the pot beside it, for the reason the pot's own remarks
    /// spell out at length: a settings blob that is present and of another shape must cost the
    /// settings and not the game. Reading the two together would mean a profile this version cannot
    /// parse also losing the pot, which is a strictly worse outcome than losing one of them.
    /// <para>
    /// Falling back here is not the silent kind. A blank profile is reported on every snapshot and
    /// refuses the first shot by name, so a table whose profile failed to load finds out at the same
    /// moment a table who never entered one does.
    /// </para>
    /// </remarks>
    private static DirtsideRulesProfile ReadStoredProfile(string? settings)
    {
        try
        {
            return ReadSettings(settings)?.Profile is { } stored
                ? DirtsideRulesProfileMapping.FromDto(stored)
                : DirtsideRulesProfile.Empty;
        }
        // JsonException is a blob of another shape; InvalidOperationException is a blob whose rows
        // no longer describe a profile this version can build - a die that has been renamed, say.
        catch (Exception ex) when (ex is JsonException or InvalidOperationException)
        {
            return DirtsideRulesProfile.Empty;
        }
    }

    /// <summary>
    /// Drops the oldest log lines once the game passes its ceiling. Done here rather than in the
    /// game because the ceiling is this service's concern - the game is a value and does not know
    /// it is being sent over a wire on every change.
    /// </summary>
    private static DirtsideGame TrimLog(DirtsideGame game) =>
        game.Log.Length <= GroundGameGuards.MaxLogEntries
            ? game
            : game with { Log = game.Log.RemoveRange(0, game.Log.Length - GroundGameGuards.MaxLogEntries) };

    /// <summary>
    /// Drops games nobody has touched inside the retention window, and refuses a new one if the
    /// server is still full. Called when a game is opened rather than on a timer, so a process
    /// that is doing nothing stays doing nothing. A live game is never retired to make room.
    /// </summary>
    private void EvictIdleGames()
    {
        var cutoff = DateTimeOffset.UtcNow - GroundGameGuards.IdleGameRetention;
        var stale = _games.Where(entry => entry.Value.LastActivity < cutoff).Select(entry => entry.Key).ToArray();
        foreach (var gameId in stale)
        {
            // Gone on purpose, so the stored copy goes too; otherwise the next restart undoes it.
            if (_games.Remove(gameId, out var evicted)) _joinCodes.Remove(evicted.JoinCode);
            _store.Remove(gameId);
        }

        if (_games.Count >= GroundGameGuards.MaxConcurrentGames)
        {
            throw new InvalidOperationException(
                $"This server is already hosting {GroundGameGuards.MaxConcurrentGames} Dirtside games, which is as many as it holds. Try again later.");
        }
    }

    /// <summary>
    /// Reads what one side commits to an assault off the wire.
    /// </summary>
    /// <remarks>
    /// The validity row is required rather than defaulted to ineffective, as a weapon card's missing
    /// row is: a side that commits to an assault with no idea what its chits count has made a
    /// mistake worth refusing, not a choice worth honouring.
    /// </remarks>
    private static AssaultCommitment ToCommitment(
        IReadOnlyList<string>? elementIds,
        int threatLevel,
        DirtsideValidityDto? validity,
        DirtsideValidityDto? handToHand)
    {
        GroundGameGuards.RequireAtMost(elementIds?.Count ?? 0, GroundGameGuards.MaxMembersPerUnit, "elements");
        if (validity is null)
        {
            throw new InvalidOperationException("An assault has to say what its chits may count.");
        }

        return new AssaultCommitment(
            [.. (elementIds ?? []).Select(id => new ElementId(GroundGameGuards.TruncateOptional(id) ?? string.Empty))],
            ToValidity(validity),
            handToHand is null ? null : ToValidity(handToHand),
            threatLevel);
    }

    /// <summary>Reads a platoon off the wire and onto the table.</summary>
    private static PlatoonDefinition ToDefinition(AddDirtsidePlatoonRequest request, LeadershipRange leadershipValues, int potSize)
    {
        GroundGameGuards.RequireAtMost(request.Elements?.Count ?? 0, GroundGameGuards.MaxMembersPerUnit, "elements");

        var name = Required(request.Name, "A platoon needs a name.");
        return new PlatoonDefinition(
            new UnitId(Required(request.Id, "A platoon needs an id.")),
            name,
            new SideId(Required(request.Side, "A platoon needs a side.")),
            EnumNames.ByName<DirtsideUnitKind>(request.Kind) is { } kind
                ? kind
                : throw new InvalidOperationException(
                    $"'{request.Kind}' is not a unit kind ({string.Join(", ", Enum.GetNames<DirtsideUnitKind>())})."),
            request.IsCybertank,
            [.. (request.Elements ?? []).Select(element => ToElement(element, potSize))],
            Die(request.QualityDie),
            Leadership(request.LeadershipValue, leadershipValues, name));
    }

    /// <summary>
    /// Checks the number on a command marker is one of this game's Leadership Values.
    /// </summary>
    /// <remarks>
    /// <para>
    /// This module used to check nothing: whatever arrived went onto the marker, and a probe put 99
    /// and -4 on one. The other engine did check, against a bound written into its own source. Both
    /// read the one <see cref="ForceSignal.Modules.GroundCombat.Morale.ConfidenceLadder"/>, so they
    /// now read the one entry on the game's rules profile, through the one guard.
    /// </para>
    /// <para>
    /// Null stays null and is never looked up. A marker that does not say is not a marker with a bad
    /// number on it; it is a platoon whose nerve cannot be tested yet, which the game already refuses
    /// by name at the roll. Nothing is being read, so nothing can be missing.
    /// </para>
    /// </remarks>
    private static int? Leadership(int? value, LeadershipRange range, string platoonName) =>
        value is null ? null
        : LeadershipRefusal(value.Value, range, platoonName) is { } refusal
            ? throw new InvalidOperationException(refusal)
            : value;

    private static string? LeadershipRefusal(int value, LeadershipRange range, string platoonName) =>
        range.WhyRefused(value, platoonName);

    /// <summary>Refuses a number of chits that this game's pot could not hand out in one draw.</summary>
    private static void RequireDrawFits(int count, int potSize, string what)
    {
        if (count < 0 || count > potSize)
        {
            throw new InvalidOperationException(
                $"{what} must be from 0 to {potSize}, the number of chits in this game's pot; it was {count}.");
        }
    }

    /// <summary>Reads the die off a command marker, or nothing when the card does not say.</summary>
    private static QualityDie? Die(string? name) =>
        string.IsNullOrWhiteSpace(name) ? null
        : EnumNames.ByName<QualityDie>(name) is { } die ? die
        : throw new InvalidOperationException(
            $"'{name}' is not a quality die ({string.Join(", ", DirtsideWire.QualityDice)}).");

    private static ElementDefinition ToElement(DirtsideElementDto element, int potSize)
    {
        ArgumentNullException.ThrowIfNull(element);

        // A draw has to fit the bag. These went through unchecked, and the pot only objects at the
        // draw - which for an assault is after both sides have committed, so the round was refused
        // on every try, the activation could not end with an assault open, and the game was stuck
        // for good. Said here, by name, while the card is still being filled in.
        if (element.AssaultChits is { } assaultChits)
        {
            RequireDrawFits(assaultChits, potSize, $"{Words.Possessive(element.Name)} assault chits");
        }
        GroundGameGuards.RequireAtMost(element.Weapons?.Count ?? 0, GroundGameGuards.MaxWeaponsPerUnit, "weapons");

        // The add-platoon form opens at zero for "nobody has entered it". Past here the shot's
        // resolver throws on it, so it would be refused as an error on the first shot at this element
        // rather than by name now. The range is the shape of the die table's keys, not a reading.
        if (element.Signature is < 1 or > 5)
        {
            throw new InvalidOperationException(
                $"{element.Name} has no signature entered: enter a row of your signature table, from 1 to 5.");
        }

        return new ElementDefinition(
            new ElementId(Required(element.Id, "An element needs an id.")),
            Required(element.Name, "An element needs a name."),
            EnumNames.ByName<FireControlLevel>(element.FireControl) is { } control
                ? control
                : throw new InvalidOperationException(
                    $"'{element.FireControl}' is not a fire control level ({string.Join(", ", DirtsideWire.FireControls)})."),
            element.Signature,
            element.ArmourValue,
            element.Movement,
            [.. (element.Weapons ?? []).Select(weapon => ToWeapon(weapon, potSize))],
            element.HasBackupSystems,
            element.AssaultChits,
            element.KillThreshold);
    }

    private static WeaponDefinition ToWeapon(DirtsideWeaponDto weapon, int potSize)
    {
        ArgumentNullException.ThrowIfNull(weapon);
        RequireDrawFits(weapon.ChitCount, potSize, $"{Words.Possessive(weapon.Name)} chit count");

        return new WeaponDefinition(
            Required(weapon.Name, "A weapon needs a name."),
            weapon.ChitCount,
            // Clamped at both ends. The floor is what DirectFire.Resolve requires; the ceiling is
            // there because the barrel count is the trip count of a dice loop that runs inside the
            // service's lock, so a mount declaring two billion barrels rolls two billion dice with
            // every other game on the server waiting behind it. StarGruntGame.Assault.cs clamps its
            // downed-figure count for exactly this, and this is the same loop one engine over.
            Math.Clamp(weapon.Barrels, 1, GroundGameGuards.MaxBarrelsPerMount),
            weapon.IsFixedMount,
            new WeaponValidityCard(
                ToValidity(weapon.Close),
                ToValidity(weapon.Medium),
                ToValidity(weapon.Long)),
            weapon.IsInterceptable);
    }

    /// <summary>
    /// Reads one row of a weapon's validity card.
    /// </summary>
    /// <remarks>
    /// A row nobody sent is ineffective rather than permissive. A weapon whose card is half filled in
    /// should do nothing at the bands its owner has not described, not everything.
    /// </remarks>
    private static ChitValidity ToValidity(DirtsideValidityDto? row)
    {
        if (row is null || row.IsIneffective)
        {
            return ChitValidity.Ineffective;
        }

        var colours = Colours(row.Colours)
            ?? throw new InvalidOperationException(
                $"'{row.Colours}' is not a set of chit colours ({string.Join(", ", DirtsideWire.ChitColourSets)}, or names joined by commas).");

        var scale = EnumNames.ByName<ChitValueScale>(row.ValueScale)
            ?? throw new InvalidOperationException(
                $"'{row.ValueScale}' is not a chit value scale ({string.Join(", ", DirtsideWire.ValueScales)}).");

        return new ChitValidity(colours, scale, row.SpecialsCount);
    }

    /// <summary>
    /// Reads the colours a validity row counts: one name, or several joined by commas.
    /// </summary>
    /// <remarks>
    /// A set, so a list of names is a real thing to say ("Red, Yellow" is what most cards print) and
    /// is read, each part by name. A number is not: "7" was every colour and "8" a colour no chit is
    /// printed in. Null when any part names no colour.
    /// </remarks>
    private static ChitColours? Colours(string? words)
    {
        var colours = ChitColours.None;
        foreach (var word in (words ?? string.Empty).Split(','))
        {
            if (EnumNames.ByName<ChitColours>(word) is not { } colour)
            {
                return null;
            }

            colours |= colour;
        }

        return colours;
    }

    /// <summary>
    /// Reads what the firer says the target is doing, or nothing when it is out in the open.
    /// </summary>
    /// <remarks>
    /// Absent and the word <c>None</c> both mean a target doing nothing about being shot at, because
    /// a client that has a dropdown will send the word and one that has not will send nothing, and
    /// refusing either would be this app being particular about a distinction with no meaning. Any
    /// other word is refused by name, with the list it would have taken - the same shape as the band
    /// refusal below it.
    /// </remarks>
    private static DefensivePosture Posture(string? posture) =>
        string.IsNullOrWhiteSpace(posture)
        || string.Equals(posture, nameof(DefensivePosture.None), StringComparison.OrdinalIgnoreCase)
            ? DefensivePosture.None
            : EnumNames.ByName<DefensivePosture>(posture) is { } parsed
                ? parsed
                : throw new InvalidOperationException(
                    $"'{posture}' is not a defensive posture ({string.Join(", ", DirtsideWire.Postures)}, or None).");

    private static WeaponRangeBand Band(string? band) =>
        EnumNames.ByName<WeaponRangeBand>(band) is { } parsed
            ? parsed
            : throw new InvalidOperationException(
                $"'{band}' is not a range band ({string.Join(", ", DirtsideWire.Bands)}).");

    /// <summary>A string the request has to carry, trimmed and cut to the display ceiling.</summary>
    private static string Required(string? value, string message) =>
        string.IsNullOrWhiteSpace(value) ? throw new InvalidOperationException(message) : GroundGameGuards.Truncate(value);

    /// <summary>Turns a game into the shape a table reads.</summary>
    /// <remarks>
    /// Everything a screen needs to disable a button is computed here from the same checks the
    /// commands enforce, so the two cannot drift: the client renders, the game decides. The token
    /// is not here and must never be: a snapshot is what a screen shows, and the token is what lets
    /// it ask.
    /// </remarks>
    private static DirtsideSnapshotDto ToSnapshot(Guid gameId, Held held)
    {
        var game = held.Game;
        var frame = game.Session.CurrentFrame;
        var policy = new DirtsideActivationPolicy(game);
        var stillToChoose = frame is { Kind: FrameKind.Activation }
            ? policy.StillToChoose(frame).Select(element => element.Value).ToArray()
            : [];

        var endOutcome = game.EndActivation();

        return new DirtsideSnapshotDto(
            gameId,
            game.Name,
            game.Session.TurnNumber,
            game.Session.Phase.ToString(),
            [.. game.Sides.Select(side => side.Value)],
            game.Session.ActiveSide is { } active && active != default ? active.Value : null,
            frame?.Unit.Value,
            stillToChoose,
            endOutcome.IsAllowed,
            endOutcome.Reason,
            game.Assault is { } assault ? ToAssaultState(assault) : null,
            [.. game.Units.Values.Select(platoon => ToPlatoonState(game, platoon, frame, held.Profile))],
            [.. game.Log],
            held.Version,

            // On every snapshot rather than only on create, because the composition is the single
            // most sensitive input in the damage model and a table settling an argument about a draw
            // should be able to read what is in the bag without going back to whoever started the
            // game. It carries its own honesty flag: these counts are either theirs or the guess.
            DirtsideChitPotMapping.ToDto(held.Composition, held.ChitPotIsBuiltInDefault),

            // Reported whether or not anything was entered. A blank profile coming back as a blank
            // profile is what lets a screen say "this game has no die tables" before the first shot
            // is refused, rather than after.
            DirtsideRulesProfileMapping.ToDto(held.Profile),
            game.Session.AwaitingAnswer is { Kind: DirtsideActivationPolicy.OpportunityFireWindow } window
                ? new DirtsideOpportunityWindowDto(
                    window.RespondingSide.Value,
                    [.. window.EligibleResponders.Where(window.MayAnswer).Select(unit => unit.Value)])
                : null,

            // Where the first line of Log sits in the game's whole history. A screen counts what a
            // command logged as the change in LogStart + Log.Count; once the ceiling drops a line for
            // every one added, the length alone stops moving.
            held.LogStart,
            held.Concluded,
            held.JoinCode);
    }

    private static DirtsideAssaultDto ToAssaultState(DirtsideAssault assault) => new(
        assault.Attacker.Unit.Value,
        assault.DefenderUnit.Value,
        assault.Stage.ToString(),
        assault.Round,
        [.. assault.Attacker.Stands.Select(element => element.Value)],
        assault.Defender is { } defender ? [.. defender.Stands.Select(element => element.Value)] : []);

    private static DirtsidePlatoonStateDto ToPlatoonState(
        DirtsideGame game,
        PlatoonDefinition platoon,
        ActivationFrame? frame,
        DirtsideRulesProfile profile)
    {
        var status = game.Status(platoon.Id);
        var chosen = frame is { Kind: FrameKind.Activation } && frame.Unit == platoon.Id
            ? frame.Steps.IsDefaultOrEmpty
                ? []
                : frame.Steps.Select(step => step.Subject).OfType<ElementId>().ToImmutableHashSet()
            : ImmutableHashSet<ElementId>.Empty;

        var frameForThisUnit = frame is { Kind: FrameKind.Activation } && frame.Unit == platoon.Id ? frame : null;
        var activation = game.BeginActivation(platoon.Side, platoon.Id);
        var hasActivated = game.Session.Sides
            .FirstOrDefault(side => side.Id == platoon.Side)
            ?.Unactivated.Contains(platoon.Id) == false;

        return new DirtsidePlatoonStateDto(
            platoon.Id.Value,
            platoon.Name,
            platoon.Side.Value,
            platoon.Kind.ToString(),
            platoon.IsCybertank,
            status.Confidence.ToString(),
            status.IsUnderFire,
            status.IsDisorganised,
            hasActivated,
            activation.IsAllowed,
            activation.Reason,
            [.. platoon.Elements.Select(element => ToElementState(game, platoon.Id, status, element, chosen, frameForThisUnit, profile))],
            platoon.Quality?.ToString(),
            platoon.LeadershipValue,
            status.NextMoveAdvancesOnTheEnemy,
            status.ReactionTestCleared,
            game.WhyReactionTestIsRefused(platoon.Id) is null,
            game.WhyReactionTestIsRefused(platoon.Id));
    }

    private static DirtsideElementStateDto ToElementState(
        DirtsideGame game,
        UnitId unit,
        PlatoonStatus status,
        ElementDefinition element,
        ImmutableHashSet<ElementId> chosen,
        ActivationFrame? frame,
        DirtsideRulesProfile profile)
    {
        var state = status.Element(element.Id);

        // Read off the frame's spent resources rather than inferred from the steps, because that is
        // where the activation rules read them too - so a screen cannot come to a different view of
        // what an element has left than the check that will refuse it.
        var hasMoved = frame?.HasSpent(DirtsideSteps.Moved(element.Id)) == true;
        var hasActed = frame?.HasSpent(DirtsideSteps.Acted(element.Id)) == true;
        var hasStoodDown = frame?.HasSpent(DirtsideSteps.StoodDown(element.Id)) == true;

        // Only asked of the platoon whose activation is open: for anybody else the answer is
        // "nothing is activated", which is true and not what a screen wants beside every vehicle.
        var recovery = frame is null ? "Nothing is activated." : game.WhyRecoverSystemsIsRefused(element.Id, profile);

        // Not gated on the open frame, unlike recovery, and that is the rule rather than an
        // oversight: live sensors are a standing capability bought earlier, so an element is as
        // eligible to answer on somebody else's activation as on its own - including one where it
        // has long since gone. Asking "is this element the one that would answer" has an answer at
        // every moment of the turn.
        var interception = game.WhyInterceptionIsRefused(unit, element.Id, profile);

        // What the tape may measure out to now, rather than what the record card says. A DMG marker
        // halves an element's movement, and the engine had that rule written and tested and applied
        // to nothing: the card's number went into the roster and came back out unchanged, so a
        // damaged vehicle reported the same movement it had when it was whole and the player was
        // left to remember. It is a halving of the player's own number, not a number of ours.
        var movement = state.IsDamaged ? DamagedEffects.Movement(element.Movement) : element.Movement;

        return new DirtsideElementStateDto(
            element.Id.Value,
            element.Name,
            state.IsDestroyed,
            state.IsDamaged,
            state.IsSystemsDown,
            state.IsImmobilised,
            state.MovedOverHalf,
            state.AreaDefenceSensorsLive,
            movement,
            chosen.Contains(element.Id),
            hasMoved,
            hasActed,
            hasStoodDown,
            [.. element.Weapons.Select(weapon => weapon.Name)],
            element.HasBackupSystems,
            element.AssaultChits,
            element.KillThreshold,
            recovery is null,
            recovery,
            interception is null,
            interception);
    }

    /// <summary>
    /// One game, the version it is on, the token that opens it, when it was last touched, and the
    /// pot its players counted.
    /// </summary>
    /// <param name="Game">The game itself.</param>
    /// <param name="Version">Bumped on every change.</param>
    /// <param name="Token">What a caller has to present to touch it.</param>
    /// <param name="LastActivity">When it was last read or changed.</param>
    /// <param name="Composition">What is in this game's chit pot.</param>
    /// <param name="ChitPotIsBuiltInDefault">
    /// True when nobody counted a pot for this game and it fell back to the built-in default, whose
    /// special counts are a guess. Carried so the table can be told, and so the fact survives a
    /// restart rather than being re-derived by comparing counts.
    /// </param>
    /// <param name="Pot">
    /// The pot built around <paramref name="Composition"/>, built once when the game is created or
    /// restored rather than per command: a pot is cheap but it holds the shuffle's randomness, and
    /// rebuilding it every draw would hand each resolution a brand-new source.
    /// </param>
    /// <param name="Profile">
    /// The dice this game's players entered off their own rulebook. Here rather than on the game
    /// value for the same reason the pot is: the module takes it as an argument to the commands that
    /// read it and has no field for it. Blank when nobody entered any, which is a playable state and
    /// not an error - it is the first shot that says what is missing.
    /// </param>
    /// <param name="LogStart">How many log lines have been dropped off the front at the ceiling.</param>
    /// <param name="Concluded">When this game ended and the device that ended it.</param>
    /// <param name="JoinCode">The room code that opens the game.</param>
    /// <param name="OrderedUnits">Unit identifiers in the order they were added.</param>
    private sealed record Held(
        DirtsideGame Game,
        int Version,
        string Token,
        DateTimeOffset LastActivity,
        ChitPotComposition Composition,
        bool ChitPotIsBuiltInDefault,
        IChitPot Pot,
        DirtsideRulesProfile Profile,
        int LogStart = 0,
        GroundConcludedDto? Concluded = null,
        string JoinCode = "",
        string[]? OrderedUnits = null)
    {
        public IEnumerable<string> UnitOrder => OrderedUnits ?? Game.Units.Keys.Select(id => id.Value);
    }

    /// <summary>What the stored row's settings field holds for this engine.</summary>
    /// <param name="ChitPot">The pot this game draws from.</param>
    /// <param name="Profile">
    /// The dice this game is settled with, or null when nobody entered any. Optional inside an
    /// already-optional field, and for the same reason it is optional on the create request: a
    /// mismatched <c>GroundGameRecord.FormatVersion</c> is skipped rather than migrated, so a row
    /// written before profiles existed has to keep loading. It does - as a game whose first shot
    /// asks for a row.
    /// </param>
    /// <param name="LogStart">
    /// How many log lines have been dropped off the front of this game's log at the ceiling. Kept so a
    /// restart does not reset the position a screen counts new entries from.
    /// </param>
    /// <param name="Concluded">When this game ended and the device that ended it.</param>
    private sealed record StoredSettings(
        DirtsideChitPotDto? ChitPot,
        DirtsideRulesProfileDto? Profile = null,
        int LogStart = 0,
        [property: System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)]
        GroundConcludedDto? Concluded = null);
}
