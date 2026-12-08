using System.Collections.Immutable;
using System.Text.Json;
using ForceSignal.Application.Matches;
using ForceSignal.Contracts.Ground;
using ForceSignal.Modules.GroundCombat.Dice;
using ForceSignal.Modules.GroundCombat.Morale;
using ForceSignal.Modules.GroundCombat.Sequence;
using ForceSignal.Modules.StarGrunt.Assault;
using ForceSignal.Modules.StarGrunt.Combat;
using ForceSignal.Modules.StarGrunt.Game;
using ForceSignal.Modules.StarGrunt.Morale;
using ForceSignal.Modules.StarGrunt.Sequence;

namespace ForceSignal.Application.Ground;

/// <summary>Application boundary for a StarGrunt game.</summary>
public interface IStarGruntGameService : IGroundGameService
{
    /// <summary>Starts a game.</summary>
    StarGruntGameCreatedResponse CreateGame(CreateStarGruntGameRequest request);

    /// <summary>Opens a game by its room code.</summary>
    GroundGameJoinedResponse JoinByCode(string joinCode);

    /// <summary>Sets or clears the rules profile before the first turn opens.</summary>
    StarGruntSnapshotDto SetProfile(Guid gameId, SetStarGruntProfileRequest request);

    /// <summary>Ends a game without calculating a winner.</summary>
    StarGruntSnapshotDto EndGame(Guid gameId, EndGroundGameRequest request);

    /// <summary>Puts a unit on the table.</summary>
    StarGruntSnapshotDto AddUnit(Guid gameId, AddStarGruntUnitRequest request);

    /// <summary>Removes a unit while the roster is open.</summary>
    StarGruntSnapshotDto RemoveUnit(Guid gameId, string unitId);

    /// <summary>Replaces a unit while the roster is open.</summary>
    StarGruntSnapshotDto ReplaceUnit(Guid gameId, string unitId, AddStarGruntUnitRequest request);

    /// <summary>Reads a game without changing it.</summary>
    StarGruntSnapshotDto GetSnapshot(Guid gameId);

    /// <summary>Opens the next turn.</summary>
    StarGruntSnapshotDto BeginTurn(Guid gameId);

    /// <summary>Settles who takes the first activation.</summary>
    StarGruntSnapshotDto ChooseFirstActivator(Guid gameId, ChooseFirstActivatorRequest request);

    /// <summary>Opens an activation.</summary>
    StarGruntSnapshotDto BeginActivation(Guid gameId, BeginStarGruntActivationRequest request);

    /// <summary>Spends an action on something other than shooting.</summary>
    StarGruntSnapshotDto TakeStep(Guid gameId, StarGruntStepRequest request);

    /// <summary>Fires one weapon at another unit.</summary>
    StarGruntSnapshotDto Fire(Guid gameId, StarGruntFireRequest request);

    /// <summary>Spends an action trying to shake off one suppression marker.</summary>
    StarGruntSnapshotDto RemoveSuppression(Guid gameId, StarGruntUnitActionRequest request);

    /// <summary>Puts a unit's nerve to the test.</summary>
    StarGruntSnapshotDto TakeConfidenceTest(Guid gameId, StarGruntConfidenceTestRequest request);

    /// <summary>Spends a command element's action steadying a subordinate.</summary>
    StarGruntSnapshotDto Rally(Guid gameId, StarGruntRallyRequest request);

    /// <summary>Spends an action putting a scattered unit back in order.</summary>
    StarGruntSnapshotDto Reorganise(Guid gameId, StarGruntUnitActionRequest request);

    /// <summary>Declares whether a unit has scattered out of integrity.</summary>
    StarGruntSnapshotDto SetDisorganised(Guid gameId, StarGruntDisorganisedRequest request);

    /// <summary>Rolls to see whether troops have the nerve for a risky order.</summary>
    StarGruntSnapshotDto TakeReactionTest(Guid gameId, StarGruntReactionTestRequest request);

    /// <summary>Declares that a unit's next move leaves cover.</summary>
    StarGruntSnapshotDto SetLeavesCover(Guid gameId, StarGruntLeavesCoverRequest request);

    /// <summary>Declares a close assault and rolls the attacker's nerve to make it.</summary>
    StarGruntSnapshotDto DeclareCharge(Guid gameId, StarGruntChargeRequest request);

    /// <summary>Rolls the defender's nerve to stand and receive a charge.</summary>
    StarGruntSnapshotDto DefenderStands(Guid gameId, StarGruntStandRequest request);

    /// <summary>Fights one round of melee.</summary>
    StarGruntSnapshotDto FightMelee(Guid gameId, StarGruntMeleeRequest request);

    /// <summary>Rolls what became of the figures a unit had downed.</summary>
    StarGruntSnapshotDto SettleTheDowned(Guid gameId, StarGruntSettleDownedRequest request);

    /// <summary>Closes the open activation.</summary>
    StarGruntSnapshotDto EndActivation(Guid gameId);

    /// <summary>Declines to activate anything.</summary>
    StarGruntSnapshotDto Pass(Guid gameId, StarGruntPassRequest request);

    /// <summary>Ends the turn.</summary>
    StarGruntSnapshotDto EndTurn(Guid gameId);
}

/// <summary>
/// Holds StarGrunt games and takes commands against them.
/// </summary>
/// <remarks>
/// <para>
/// Deliberately thin. Every rule lives in <see cref="StarGruntGame"/>, which is a value in a module
/// with no dependencies; this adds a lock, an id, a version counter and the mapping to the wire.
/// That split is what would let a client that is not a browser host the game directly, without any
/// of this.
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
public sealed class StarGruntGameService : IStarGruntGameService
{
    private readonly IQualityDiceRoller _dice;
    private readonly IFigureAllocator _allocator;
    private readonly IMatchStore _store;
    private readonly Lock _gate = new();
    private readonly Dictionary<Guid, Held> _games = [];
    private readonly Dictionary<string, Guid> _joinCodes = new(StringComparer.OrdinalIgnoreCase);
    private readonly List<SkippedSave> _skippedSaves = [];

    /// <summary>
    /// How the settings blob is written into the stored row. Web defaults so the field names match
    /// the ones the same DTO carries on the wire, as Dirtside's do.
    /// </summary>
    private static readonly JsonSerializerOptions SettingsJson = new(JsonSerializerDefaults.Web);

    /// <summary>
    /// Builds the service and brings back whatever the store was holding, so a restart resumes the
    /// games rather than ending them.
    /// </summary>
    /// <param name="rollDie">Die source, injectable so tests can script a firefight.</param>
    /// <param name="store">
    /// Where games are written so they survive a restart. Defaults to keeping nothing, which is what
    /// a test and a throwaway session want.
    /// </param>
    /// <param name="allocator">
    /// Who catches the hits, injectable so a test can script allocation as well as the dice. Defaults
    /// to spreading them evenly across the figures still standing.
    /// </param>
    public StarGruntGameService(
        IQualityDiceRoller? rollDie = null,
        IMatchStore? store = null,
        IFigureAllocator? allocator = null)
    {
        _dice = rollDie ?? new QualityDiceRoller();
        _allocator = allocator ?? new FigureAllocator();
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
    /// used to escape here and take every StarGrunt route down with it. The table is this engine's
    /// own, so every skip is a real loss, and each is kept with its reason for the host to log.
    /// </remarks>
    private void RestoreAll()
    {
        foreach (var saved in _store.LoadAll())
        {
            try
            {
                var row = GroundGameRecord.Unwrap(saved.State);

                // A row stored before the range table became the players' carries no settings at
                // all, and reads back as a blank table - a game that opens, plays, and refuses its
                // first shot by name. Not a guess this app is making: the absence of one.
                _games[saved.MatchId] = new Held(
                    StarGruntGameSerialization.Restore(row.Game),
                    1,
                    row.Token,
                    row.LastActivity,
                    ReadStoredProfile(row.Settings),
                    ReadStoredLogStart(row.Settings),
                    ReadStoredConclusion(row.Settings),
                    RoomCodes.FromId(saved.MatchId),
                    OrderedUnits: [.. StarGruntGameSerialization.Restore(row.Game).Units.Keys.Select(id => id.Value)]);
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
    public StarGruntGameCreatedResponse CreateGame(CreateStarGruntGameRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        var name = string.IsNullOrWhiteSpace(request.Name) ? "StarGrunt" : GroundGameGuards.Truncate(request.Name);

        // Read before the lock is taken: a table that does not describe a page is a refusal, and
        // there is no reason to hold every other table up while it is worked out.
        var profile = StarGruntRulesProfileMapping.FromRequest(request.Profile);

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
            var held = new Held(StarGruntGame.Create(name), 1, GroundGameGuards.NewToken(), DateTimeOffset.UtcNow, profile, JoinCode: joinCode);
            _games[id] = held;
            _joinCodes[joinCode] = id;
            Persist(id, held);
            return new StarGruntGameCreatedResponse(id, ToSnapshot(id, held), held.Token);
        }
    }

    /// <inheritdoc />
    public StarGruntSnapshotDto SetProfile(Guid gameId, SetStarGruntProfileRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        var profile = StarGruntRulesProfileMapping.FromRequest(request.Profile);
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

            _games[gameId] = held with { Profile = profile };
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
    public StarGruntSnapshotDto EndGame(Guid gameId, EndGroundGameRequest request)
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
    public StarGruntSnapshotDto AddUnit(Guid gameId, AddStarGruntUnitRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);

        lock (_gate)
        {
            var held = Find(gameId);
            RequireOpen(held);
            GroundGameGuards.RequireRoom(held.Game.Units.Count, GroundGameGuards.MaxUnitsPerGame, "units");
            var unit = ToDefinition(request, held.Profile.LeadershipValues);
            if (held.Game.HasUnit(unit.Id))
            {
                throw new InvalidOperationException($"There is already a unit called '{unit.Id}' in this game.");
            }

            _games[gameId] = held with { OrderedUnits = [.. held.UnitOrder, unit.Id.Value] };
            return Store(gameId, held.Game.WithUnit(unit));
        }
    }

    /// <inheritdoc />
    public StarGruntSnapshotDto RemoveUnit(Guid gameId, string unitId)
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
    public StarGruntSnapshotDto ReplaceUnit(Guid gameId, string unitId, AddStarGruntUnitRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        lock (_gate)
        {
            var held = Find(gameId);
            RequireOpen(held);
            var id = new UnitId(unitId);
            if (!held.Game.HasUnit(id)) throw new NotFoundException("Unit was not found.");
            var removed = held.Game.WithoutUnit(id);
            var unit = ToDefinition(request with { Id = unitId }, held.Profile.LeadershipValues);
            GroundGameGuards.RequireRoom(removed.Units.Count, GroundGameGuards.MaxUnitsPerGame, "units");
            return Store(gameId, removed.WithUnit(unit));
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

    public StarGruntSnapshotDto GetSnapshot(Guid gameId)
    {
        lock (_gate)
        {
            return ToSnapshot(gameId, Find(gameId));
        }
    }

    /// <inheritdoc />
    public StarGruntSnapshotDto BeginTurn(Guid gameId) => Command(gameId, game => game.BeginTurn());

    /// <inheritdoc />
    public StarGruntSnapshotDto ChooseFirstActivator(Guid gameId, ChooseFirstActivatorRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.ChooseFirstActivator(new SideId(request.Side), request.TakeIt));
    }

    /// <inheritdoc />
    public StarGruntSnapshotDto BeginActivation(Guid gameId, BeginStarGruntActivationRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.BeginActivation(new SideId(request.Side), new UnitId(request.UnitId)));
    }

    /// <inheritdoc />
    public StarGruntSnapshotDto TakeStep(Guid gameId, StarGruntStepRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        var step = StepFor(request.Action);
        return Command(gameId, game => game.TakeStep(step));
    }

    /// <inheritdoc />
    public StarGruntSnapshotDto Fire(Guid gameId, StarGruntFireRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        GroundGameGuards.RequireAtMost(request.SupportWeapons?.Count ?? 0, GroundGameGuards.MaxWeaponsPerUnit, "support weapons");
        var command = new FireCommand
        {
            Firer = new UnitId(request.FirerId),
            Target = new UnitId(request.TargetId),
            WeaponName = GroundGameGuards.TruncateOptional(request.WeaponName)!,
            FirepowerDie = Die(request.FirepowerDie, "firepower"),
            SupportWeapons = [.. (request.SupportWeapons ?? []).Select(GroundGameGuards.Truncate)],
            DistanceInches = request.DistanceInches,
            TargetPosture = new TargetPosture(Cover(request.Cover), request.InPosition),
        };

        return CommandWithHeld(gameId, (game, held) => game.Fire(command, _dice, held.Profile, _allocator));
    }

    /// <inheritdoc />
    public StarGruntSnapshotDto RemoveSuppression(Guid gameId, StarGruntUnitActionRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.RemoveSuppression(new UnitId(request.UnitId), _dice));
    }

    /// <inheritdoc />
    public StarGruntSnapshotDto TakeConfidenceTest(Guid gameId, StarGruntConfidenceTestRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.TakeConfidenceTest(new UnitId(request.UnitId), GroundGameGuards.EnteredThreat(request.ThreatLevel), _dice));
    }

    /// <inheritdoc />
    public StarGruntSnapshotDto Rally(Guid gameId, StarGruntRallyRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.Rally(new UnitId(request.RallyingUnitId), new UnitId(request.RalliedUnitId), _dice));
    }

    /// <inheritdoc />
    public StarGruntSnapshotDto Reorganise(Guid gameId, StarGruntUnitActionRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.Reorganise(new UnitId(request.UnitId)));
    }

    /// <inheritdoc />
    /// <remarks>
    /// Unit integrity is measured with a ruler at the table, so this is a declaration rather than a
    /// calculation - the same stance taken on cover and range.
    /// </remarks>
    public StarGruntSnapshotDto SetDisorganised(Guid gameId, StarGruntDisorganisedRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        lock (_gate)
        {
            var held = Find(gameId);
            RequireOpen(held);
            var unit = new UnitId(request.UnitId);
            if (!held.Game.HasUnit(unit))
            {
                throw new InvalidOperationException($"There is no unit called '{request.UnitId}' on the table.");
            }

            return Store(gameId, held.Game.WithStatus(unit, status => status with { IsDisorganised = request.IsDisorganised }));
        }
    }

    /// <inheritdoc />
    public StarGruntSnapshotDto TakeReactionTest(Guid gameId, StarGruntReactionTestRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.TakeReactionTest(new UnitId(request.UnitId), GroundGameGuards.EnteredThreat(request.ThreatLevel), _dice));
    }

    /// <inheritdoc />
    public StarGruntSnapshotDto SetLeavesCover(Guid gameId, StarGruntLeavesCoverRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.SetNextMoveLeavesCover(new UnitId(request.UnitId), request.LeavesCover));
    }

    /// <inheritdoc />
    public StarGruntSnapshotDto DeclareCharge(Guid gameId, StarGruntChargeRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.DeclareCloseAssault(
            new UnitId(request.AttackerId), new UnitId(request.DefenderId), request.ThreatLevel, _dice));
    }

    /// <inheritdoc />
    public StarGruntSnapshotDto DefenderStands(Guid gameId, StarGruntStandRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.DefenderStands(
            new UnitId(request.AttackerId), new UnitId(request.DefenderId), request.Terror, _dice));
    }

    /// <inheritdoc />
    public StarGruntSnapshotDto FightMelee(Guid gameId, StarGruntMeleeRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        GroundGameGuards.RequireAtMost(request.Pairings?.Count ?? 0, GroundGameGuards.MaxMeleePairings, "melee pairings");
        // An empty entry is an incomplete request, not a fault: refused by position, as the form
        // numbers them, rather than dereferenced into a 500.
        var pairings = (request.Pairings ?? []).Select((pairing, at) => pairing is null
            ? throw new InvalidOperationException($"Melee pairing {at + 1} was sent empty.")
            : new MeleePairing(
                pairing.AttackerShift,
                pairing.DefenderShift,
                pairing.AttackerPowerArmour,
                pairing.DefenderPowerArmour)).ToArray();

        return CommandWithHeld(gameId, (game, held) => game.FightMeleeRound(
            new UnitId(request.AttackerId),
            new UnitId(request.DefenderId),
            pairings,
            request.DefendersInCover,
            _dice,
            held.Profile));
    }

    /// <inheritdoc />
    public StarGruntSnapshotDto SettleTheDowned(Guid gameId, StarGruntSettleDownedRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.SettleTheDowned(
            new UnitId(request.UnitId),
            request.Downed,
            request.WonTheAssault,
            request.DeadUpTo,
            request.WoundedUpTo,
            // Zero is "the table did not say", not a die of no faces, so it is carried across as
            // nothing rather than run through Die() - which would refuse the request with a
            // sentence about the ladder instead of the one the game has written for it. Anything
            // else is held to the ladder, so a 7 off a typo is refused rather than rounded.
            request.FateDie == 0 ? null : Die(request.FateDie, "downed-figure"),
            _dice));
    }

    /// <inheritdoc />
    public StarGruntSnapshotDto EndActivation(Guid gameId) => Command(gameId, game => game.EndActivation());

    /// <inheritdoc />
    public StarGruntSnapshotDto Pass(Guid gameId, StarGruntPassRequest request)
    {
        ArgumentNullException.ThrowIfNull(request);
        return Command(gameId, game => game.Pass(new SideId(request.Side)));
    }

    /// <inheritdoc />
    public StarGruntSnapshotDto EndTurn(Guid gameId) => Command(gameId, game => game.EndTurn());

    /// <summary>Runs a command, turning its refusal into the error the API reports as a 400.</summary>
    private StarGruntSnapshotDto Command(Guid gameId, Func<StarGruntGame, GameOutcome<StarGruntGame>> command) =>
        CommandWithHeld(gameId, (game, _) => command(game));

    /// <summary>
    /// The same, for a command that needs something this service holds about the game beyond the
    /// game itself - the range table, which is the players' and belongs to one game.
    /// </summary>
    private StarGruntSnapshotDto CommandWithHeld(Guid gameId, Func<StarGruntGame, Held, GameOutcome<StarGruntGame>> command)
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

    private StarGruntSnapshotDto Store(Guid gameId, StarGruntGame game)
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

        // Written inside the lock, like the Full Thrust store: the alternative has a window where
        // the game has moved on and the disk has not, and a crash in that window loses the turn
        // nobody wants to replay.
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
                StarGruntGameSerialization.Save(held.Game),
                WriteSettings(held)));

    /// <summary>
    /// What this service knows about a game that the module's document does not: the range table its
    /// players entered. Null when they entered nothing, so a game with no table writes exactly the
    /// row this service wrote before tables existed.
    /// </summary>
    /// <remarks>
    /// In the row's optional settings field rather than in the module's document, for the reason the
    /// token is: the module takes the table as an argument to the command that reads it and has no
    /// field for it. And optional rather than a format bump, because a mismatched
    /// <c>GroundGameRecord</c> format is skipped rather than migrated - a required field would have
    /// retired every stored StarGrunt game on the machine.
    /// </remarks>
    private static string? WriteSettings(Held held) =>
        held.Profile.IsBlank && held.LogStart == 0 && held.Concluded is null
            ? null
            : JsonSerializer.Serialize(
                new StoredSettings(
                    held.Profile.IsBlank ? null : StarGruntRulesProfileMapping.ToDto(held.Profile),
                    held.LogStart,
                    held.Concluded),
                SettingsJson);

    /// <summary>How many log lines this game has dropped off the front, or 0 when the row does not say.</summary>
    private static int ReadStoredLogStart(string? settings)
    {
        try
        {
            return string.IsNullOrWhiteSpace(settings)
                ? 0
                : Math.Max(0, JsonSerializer.Deserialize<StoredSettings>(settings, SettingsJson)?.LogStart ?? 0);
        }
        catch (JsonException)
        {
            return 0;
        }
    }

    private static GroundConcludedDto? ReadStoredConclusion(string? settings)
    {
        try { return string.IsNullOrWhiteSpace(settings) ? null : JsonSerializer.Deserialize<StoredSettings>(settings, SettingsJson)?.Concluded; }
        catch (JsonException) { return null; }
    }

    /// <summary>
    /// Reads a stored row's range table, or answers a blank one.
    /// </summary>
    /// <param name="settings">The row's settings blob, or null when it carries none.</param>
    /// <returns>The table the players entered, or a blank one.</returns>
    /// <remarks>
    /// In its own try, and narrower than the per-row catch around it, for the reason Dirtside's pot
    /// spelled out after paying for it: the settings are what this service knows about a game, not the
    /// game, so a blob that is present and of another shape must cost the settings and not the
    /// document, the token and the turn. Falling back here is not the silent kind: a blank table is on
    /// every snapshot and refuses the first shot by name, so a table whose profile failed to load
    /// finds out at the same moment as one that never entered it.
    /// </remarks>
    private static StarGruntRulesProfile ReadStoredProfile(string? settings)
    {
        try
        {
            return !string.IsNullOrWhiteSpace(settings)
                && JsonSerializer.Deserialize<StoredSettings>(settings, SettingsJson)?.Profile is { } stored
                    ? StarGruntRulesProfileMapping.FromDto(stored)
                    : StarGruntRulesProfile.Empty;
        }
        // JsonException is a blob of another shape; InvalidOperationException is one whose entries no
        // longer describe a table this version can build - a die that has been renamed, say.
        catch (Exception ex) when (ex is JsonException or InvalidOperationException)
        {
            return StarGruntRulesProfile.Empty;
        }
    }

    /// <summary>
    /// Drops the oldest log lines once the game passes its ceiling. Done here rather than in the
    /// game because the ceiling is this service's concern - the game is a value and does not know
    /// it is being sent over a wire on every change.
    /// </summary>
    private static StarGruntGame TrimLog(StarGruntGame game) =>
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
                $"This server is already hosting {GroundGameGuards.MaxConcurrentGames} StarGrunt games, which is as many as it holds. Try again later.");
        }
    }

    private static UnitDefinition ToDefinition(AddStarGruntUnitRequest request, LeadershipRange leadershipValues)
    {
        GroundGameGuards.RequireAtMost(request.Figures?.Count ?? 0, GroundGameGuards.MaxMembersPerUnit, "figures");
        GroundGameGuards.RequireAtMost(request.Weapons?.Count ?? 0, GroundGameGuards.MaxWeaponsPerUnit, "weapons");

        var name = Required(request.Name, "A unit needs a name.");
        return new UnitDefinition
        {
            Id = new UnitId(Required(request.Id, "A unit needs an id.")),
            Name = name,
            Side = new SideId(Required(request.Side, "A unit needs a side.")),
            Level = EnumNames.ByName<CommandLevel>(request.Level)
                ?? throw new InvalidOperationException(
                    $"'{request.Level}' is not a command level ({string.Join(", ", Enum.GetNames<CommandLevel>())})."),
            QualityDie = Die(request.QualityDie, "quality"),
            LeadershipValue = Leadership(request.LeadershipValue, leadershipValues, name),
            Fatigue = EnumNames.ByName<FatigueLevel>(request.Fatigue)
                ?? throw new InvalidOperationException($"'{request.Fatigue}' is not a fatigue level (Fresh, Tired, Exhausted)."),
            Figures = [.. (request.Figures ?? []).Select(figure => new FigureProfile(Die(figure.ArmourDie, "armour")))],
            Weapons = [.. (request.Weapons ?? []).Select(weapon => new WeaponProfile
            {
                Name = Required(weapon.Name, "A weapon needs a name."),
                ImpactDie = Die(weapon.ImpactDie, "impact"),
                IsSupport = weapon.IsSupport,
                IsCloseRange = weapon.IsCloseRange,
                // Zero is "the card did not give one", not a die of no faces, so it is carried
                // across as nothing rather than run through Die() - which would refuse every
                // weapon that has no business having one.
                SupportFirepowerDie = weapon.SupportFirepowerDie == 0
                    ? null
                    : Die(weapon.SupportFirepowerDie, "support firepower"),
                NeverJoinsSquadFire = weapon.NeverJoinsSquadFire,
            })],
        };
    }

    /// <summary>A string the request has to carry, trimmed and cut to the display ceiling.</summary>
    private static string Required(string? value, string message) =>
        string.IsNullOrWhiteSpace(value) ? throw new InvalidOperationException(message) : GroundGameGuards.Truncate(value);

    /// <summary>
    /// Checks a Leadership Value is one of this game's, as the players entered them.
    /// </summary>
    /// <remarks>
    /// <para>
    /// This used to read <c>value is &gt;= 1 and &lt;= 3</c> and refuse anything else by quoting that
    /// bound back - "not one the rules use (1 to 3, 1 best)". The set of Leadership Values is a
    /// reading off somebody's page, so it is on the game's rules profile now with every other number
    /// these games read, and the refusal names the entry instead of reciting it.
    /// </para>
    /// <para>
    /// Not a die: nothing rolls a leadership die, and every roll against a leader has to beat this
    /// number. Nor is the ordering here - see <see cref="LeadershipRange"/>.
    /// </para>
    /// </remarks>
    private static int Leadership(int value, LeadershipRange range, string unitName) =>
        LeadershipRefusal(value, range, unitName) is { } refusal
            ? throw new InvalidOperationException(refusal)
            : value;

    private static string? LeadershipRefusal(int value, LeadershipRange range, string unitName) =>
        range.WhyRefused(value, unitName);

    /// <summary>Turns a face count into a rung of the ladder, refusing anything that is not one.</summary>
    /// <remarks>
    /// <paramref name="what"/> is the box's name as the screen labels it, in lower case. Zero is what
    /// the screen sends for a die select left on "Not entered", so it is refused as a blank box
    /// rather than as a die nobody owns; the refusal used to carry the C# property name
    /// ("A QualityDie die of 0") and read as if the player had picked a zero-sided die.
    /// </remarks>
    private static QualityDie Die(int faces, string what)
    {
        if (Enum.IsDefined(typeof(QualityDie), faces))
        {
            return (QualityDie)faces;
        }

        if (faces == 0)
        {
            throw new InvalidOperationException(
                $"The {what} die has not been entered: pick one of {string.Join(", ", StarGruntWire.Ladder.Select(rung => $"D{rung}"))}.");
        }

        var article = "aeiou".Contains(what[0], StringComparison.Ordinal) ? "An" : "A";
        throw new InvalidOperationException(
            $"{article} {what} die of {faces} is not on the quality ladder ({string.Join(", ", StarGruntWire.Ladder)}).");
    }

    private static CoverLevel Cover(string? cover) =>
        EnumNames.ByName<CoverLevel>(cover)
            ?? throw new InvalidOperationException($"'{cover}' is not a cover level (None, Soft, Hard).");

    /// <summary>
    /// Turns an action's name into a step.
    /// </summary>
    /// <remarks>
    /// Fire, TransferAction and RemoveSuppression are not reachable here. The first two have to name
    /// what they spend, and a step built with an empty resource set is how a per-activation limit
    /// stops working; the third rolls a die, and this route deliberately has no die source. Each has
    /// a command of its own.
    /// </remarks>
    private static ActivationStep StepFor(string? action)
    {
        var parsed = EnumNames.ByName<StarGruntAction>(action)
            ?? throw new InvalidOperationException($"'{action}' is not an action a unit can take.");

        return parsed is StarGruntAction.Fire or StarGruntAction.TransferAction or StarGruntAction.RemoveSuppression
                or StarGruntAction.Rally or StarGruntAction.Reorganise
            ? throw new InvalidOperationException($"{parsed} has a command of its own, because it names what it spends or rolls for it.")
            : StarGruntSteps.Simple(parsed);
    }

    /// <remarks>
    /// The token is not here and must never be: a snapshot is what a screen shows, and the token
    /// is what lets it ask.
    /// </remarks>
    private static StarGruntSnapshotDto ToSnapshot(Guid gameId, Held held)
    {
        var game = held.Game;
        var legality = game.Legality();
        var activated = game.Session.Sides.SelectMany(side => side.Activated).ToHashSet();

        return new StarGruntSnapshotDto(
            gameId,
            game.Name,
            game.Session.TurnNumber,
            game.Session.Phase.ToString(),
            [.. game.Sides.Select(side => side.Value)],
            game.Session.ActiveSide?.Value,
            game.Session.CurrentFrame?.Unit.Value,
            // A game still being built has an empty session and so nobody entitled to the choice.
            // That is now the guard's own answer rather than a second copy of it here, so the read
            // and the write paths cannot drift apart on what an unbuilt game means.
            SequenceGuards.FirstActivationChooser(game.Session)?.Value,
            [.. game.Units.Values.Select(unit => ToUnitDto(game, unit, legality[unit.Id], activated.Contains(unit.Id)))],
            [.. game.Log],
            held.Version,
            // Reported whether or not anything was entered. A blank table coming back as a blank table
            // is what lets a screen say so before the first shot is refused, rather than after.
            StarGruntRulesProfileMapping.ToDto(held.Profile),
            // Where the first line of Log sits in the game's whole history; see Dirtside's snapshot.
            held.LogStart,
            held.Concluded,
            held.JoinCode);
    }

    private static StarGruntUnitDto ToUnitDto(
        StarGruntGame game,
        UnitDefinition unit,
        UnitLegality legality,
        bool hasActivated)
    {
        var status = game.Status(unit.Id);
        return new StarGruntUnitDto(
            unit.Id.Value,
            unit.Name,
            unit.Side.Value,
            unit.Level.ToString(),
            (int)unit.QualityDie,
            unit.LeadershipValue,
            unit.Fatigue.ToString(),
            // The roster as entered, not what is left of it: these are the dice the player typed,
            // and a client writing the force back out has no other place to read them from.
            [.. unit.Figures.Select(figure => new StarGruntFigureDto((int)figure.ArmourDie))],
            status.FiguresAlive,
            unit.FullStrength,
            status.FiguresWounded,
            status.IsLeaderDown,
            status.SuppressionMarkers,
            status.Confidence.ToString(),
            status.IsDisorganised,
            status.IsInCover,
            status.NextMoveLeavesCover,
            status.ReactionTestCleared,
            hasActivated,
            [.. unit.Weapons.Select(weapon => new StarGruntWeaponDto(
                weapon.Name,
                (int)weapon.ImpactDie,
                weapon.IsSupport,
                weapon.IsCloseRange,
                weapon.SupportFirepowerDie is { } supportDie ? (int)supportDie : 0,
                weapon.NeverJoinsSquadFire))],
            legality.CanActivate,
            legality.ActivationBlocker,
            [.. legality.Weapons.Select(weapon => new StarGruntWeaponLegalityDto(weapon.Name, weapon.CanFire, weapon.Blocker))]);
    }

    /// <summary>
    /// One game, how many times it has changed, the token that opens it, when it was last touched, and
    /// the range table its players entered.
    /// </summary>
    /// <param name="Game">The game itself.</param>
    /// <param name="Version">Bumped on every change.</param>
    /// <param name="Token">What a caller has to present to touch it.</param>
    /// <param name="LastActivity">When it was last read or changed.</param>
    /// <param name="Profile">
    /// The range table, here rather than on the game value for the reason Dirtside's is: the module
    /// takes it as an argument to the command that reads it. Blank when nobody entered one, which is a
    /// playable state and not an error - it is the first shot that says what is missing.
    /// </param>
    /// <param name="LogStart">How many log lines have been dropped off the front at the ceiling.</param>
    /// <param name="Concluded">When this game ended and the device that ended it.</param>
    /// <param name="JoinCode">The room code derived from this game's identifier.</param>
    /// <param name="OrderedUnits">Unit identifiers in the order they were added.</param>
    private sealed record Held(
        StarGruntGame Game,
        long Version,
        string Token,
        DateTimeOffset LastActivity,
        StarGruntRulesProfile Profile,
        int LogStart = 0,
        GroundConcludedDto? Concluded = null,
        string JoinCode = "",
        string[]? OrderedUnits = null)
    {
        public IEnumerable<string> UnitOrder => OrderedUnits ?? Game.Units.Keys.Select(id => id.Value);
    }

    /// <summary>What the stored row's settings field holds for this engine.</summary>
    /// <param name="Profile">The range table, or null when nobody entered one.</param>
    /// <param name="LogStart">How many log lines have been dropped off the front at the ceiling.</param>
    /// <param name="Concluded">When this game ended and the device that ended it.</param>
    private sealed record StoredSettings(
        StarGruntRulesProfileDto? Profile = null,
        int LogStart = 0,
        [property: System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)]
        GroundConcludedDto? Concluded = null);
}
