using ForceSignal.Domain.Rules;

namespace ForceSignal.Contracts.Matches;

/// <summary>Creates a new tabletop match and first participant session.</summary>
/// <param name="DisplayName">Display name for the first participant.</param>
/// <param name="MatchName">Optional human-readable match name.</param>
/// <param name="TableWidth">Table width in play units.</param>
/// <param name="TableDepth">Table depth in play units.</param>
/// <param name="Rules">
/// Every number the match is played against, off the players' own rulebook. This app ships none of
/// them, so a match cannot start without one.
/// </param>
public sealed record CreateMatchRequest(
    string DisplayName,
    string? MatchName,
    int TableWidth = 72,
    int TableDepth = 48,
    RulesProfile? Rules = null);

/// <summary>Replaces the numbers a match is played against.</summary>
/// <param name="ParticipantToken">Owner participant token.</param>
/// <param name="Rules">The profile to play against.</param>
public sealed record UpdateRulesProfileRequest(string ParticipantToken, RulesProfile Rules);

/// <summary>Joins an existing match by room code.</summary>
/// <param name="JoinCode">Memorable room code shown by the host.</param>
/// <param name="DisplayName">Display name for the joining participant.</param>
public sealed record JoinMatchRequest(string JoinCode, string DisplayName);

/// <summary>Sets the caller readiness state during fleet setup.</summary>
/// <param name="IsReady">True when the participant is ready to start order entry.</param>
public sealed record ReadyRequest(bool IsReady);

/// <summary>Creates a fleet owned by the participant token.</summary>
/// <param name="ParticipantToken">Secret participant token issued when creating or joining a match.</param>
/// <param name="Name">Fleet name shown in the UI and log.</param>
/// <param name="Faction">Optional user-owned faction or force label.</param>
/// <param name="FleetColor">Optional CSS hex color used for map accents.</param>
public sealed record CreateFleetRequest(string ParticipantToken, string Name, string? Faction, string? FleetColor = null);

/// <summary>Adds a ship record to a fleet.</summary>
/// <param name="ParticipantToken">Secret participant token for the fleet owner.</param>
/// <param name="Name">Ship display name.</param>
/// <param name="ClassName">Optional class or hull type label.</param>
/// <param name="ThrustRating">Maximum thrust available for movement plotting.</param>
/// <param name="InitialVelocity">Starting velocity.</param>
/// <param name="InitialCourse">Starting course on the twelve-point course clock.</param>
/// <param name="HullMax">Maximum hull damage boxes.</param>
/// <param name="ArmorMax">Maximum armor damage boxes.</param>
/// <param name="StartX">Starting X position on the table.</param>
/// <param name="StartY">Starting Y position on the table.</param>
/// <param name="ScreenRating">Defensive screen rating.</param>
/// <param name="Weapons">Weapon mounts carried by the ship.</param>
/// <param name="IconKey">Map icon key selected for this ship.</param>
/// <param name="FighterEnduranceMax">Maximum fighter endurance turns for fighter groups.</param>
/// <param name="FighterEnduranceUsed">Tracked fighter endurance turns already spent.</param>
/// <param name="FighterMaxRange">Maximum operating range from the fighter group's home carrier.</param>
/// <param name="FighterStatus">Docked, Airborne, or Recovering status for fighter groups.</param>
/// <param name="HomeCarrierShipId">Optional carrier ship that launched or owns the fighter group.</param>
/// <param name="PointsValue">Nominal points value (NPV) recorded from the player's own design sheet.</param>
/// <param name="FireControlMax">
/// Fire control systems carried. Each directs fire at one target.
/// <para>
/// Opens at zero because it is a number off the player's own design sheet, not a floor the engine
/// needs. It used to open at one, and a caller who sent no <c>fireControlMax</c> got a ship that
/// could direct fire at a target - a system nobody had entered, arriving over the wire. The two
/// cases are worth telling apart: <see cref="HullMax"/> is floored to one by the service because a
/// ship of no boxes is not a ship, while fire control is clamped from zero up, and a ship carrying
/// none simply cannot direct fire, which is a state this engine plays perfectly well.
/// </para>
/// </param>
/// <param name="PointDefenseSystems">Point defence systems carried, for shooting down fighters and missiles.</param>
/// <param name="FighterBays">Fighter bays carried. Each holds one group and can launch or recover it.</param>
/// <param name="DamageControlParties">Damage control parties aboard, for repairing systems between turns.</param>
public sealed record CreateShipRequest(
    string ParticipantToken,
    string Name,
    string? ClassName,
    int ThrustRating,
    int InitialVelocity,
    int InitialCourse,
    int HullMax,
    int ArmorMax,
    decimal StartX = 0,
    decimal StartY = 0,
    int ScreenRating = 0,
    IReadOnlyList<WeaponMountDto>? Weapons = null,
    string? IconKey = null,
    int FighterEnduranceMax = 0,
    int FighterEnduranceUsed = 0,
    int FighterMaxRange = 0,
    string? FighterStatus = null,
    Guid? HomeCarrierShipId = null,
    int PointsValue = 0,
    int FireControlMax = 0,
    int PointDefenseSystems = 0,
    int FighterBays = 0,
    int DamageControlParties = 0);

/// <summary>Updates editable ship profile, position, and equipment fields.</summary>
/// <remarks>
/// Every number here opens at zero for the reason recorded on
/// <see cref="CreateShipRequest.FireControlMax"/>: unentered is zero, and the service's clamps
/// floor whatever genuinely needs a floor.
/// </remarks>
public sealed record UpdateShipProfileRequest(
    string ParticipantToken,
    string Name,
    string? ClassName,
    int ThrustRating,
    int CurrentVelocity,
    int CurrentCourse,
    int HullMax,
    int ArmorMax,
    decimal PositionX = 0,
    decimal PositionY = 0,
    int ScreenRating = 0,
    IReadOnlyList<WeaponMountDto>? Weapons = null,
    string? IconKey = null,
    int FighterEnduranceMax = 0,
    int FighterEnduranceUsed = 0,
    int FighterMaxRange = 0,
    string? FighterStatus = null,
    Guid? HomeCarrierShipId = null,
    int PointsValue = 0,
    int FireControlMax = 0,
    int PointDefenseSystems = 0,
    int FighterBays = 0,
    int DamageControlParties = 0);

/// <summary>Updates fighter launch/recovery and endurance tracking for a fighter group.</summary>
public sealed record UpdateFighterOperationsRequest(
    string ParticipantToken,
    string FighterStatus,
    int FighterEnduranceUsed,
    int FighterEnduranceMax,
    int FighterMaxRange,
    Guid? HomeCarrierShipId = null);

/// <summary>Adds a launched ordnance or salvo marker to the table map.</summary>
/// <remarks>
/// <c>Course</c> opens at one because a heading on a twelve-point clock has no zero. Every other
/// number opens at zero, which is this app's spelling of "not entered". <c>EnduranceRemaining</c>
/// used to open at one - a salvo that said nothing about itself flew for a turn - and the launch
/// form has sent zero since it was blanked, so only the wire disagreed.
/// </remarks>
public sealed record CreateOrdnanceMarkerRequest(
    string ParticipantToken,
    string Name,
    string MarkerType,
    Guid? SourceShipId,
    Guid? TargetShipId,
    decimal PositionX,
    decimal PositionY,
    int Course = 1,
    int Speed = 0,
    int EnduranceRemaining = 0,
    int AttackDice = 0,
    int MaxRange = 0,
    string Status = "Active");

/// <summary>Updates a launched ordnance or salvo marker on the table map.</summary>
public sealed record UpdateOrdnanceMarkerRequest(
    string ParticipantToken,
    string Name,
    string MarkerType,
    Guid? TargetShipId,
    decimal PositionX,
    decimal PositionY,
    int Course = 1,
    int Speed = 0,
    int EnduranceRemaining = 0,
    int AttackDice = 0,
    int MaxRange = 0,
    string Status = "Active");

/// <summary>Removes a launched ordnance or salvo marker from the table map.</summary>
public sealed record RemoveOrdnanceMarkerRequest(string ParticipantToken);

/// <summary>Sets the agreed points ceiling each player's fleets must fit inside. Zero means unlimited.</summary>
/// <param name="ParticipantToken">Owner participant token.</param>
/// <param name="PointsLimit">Points per player, or zero for no limit.</param>
public sealed record UpdateMatchPointsLimitRequest(string ParticipantToken, int PointsLimit);

/// <summary>Ends the battle where it stands. Host only, and only once play has begun.</summary>
/// <param name="ParticipantToken">Owner participant token.</param>
public sealed record EndBattleRequest(string ParticipantToken);

/// <summary>
/// Why a battle is over. There are two ends and no others: one side has no ship left, or the host
/// ended it. This app does not invent victory conditions - withdrawal, turn limits and the like are
/// the table's to call, which is what the host's control is for.
/// </summary>
/// <param name="Reason"><c>OneSideLeft</c> or <c>EndedByHost</c>.</param>
/// <param name="Message">What both screens say about it.</param>
public sealed record BattleOverDto(string Reason, string Message);

/// <summary>Updates the physical table dimensions used by map planning.</summary>
public sealed record UpdateMatchTableRequest(string ParticipantToken, int TableWidth, int TableDepth);

/// <summary>Duplicates an owned ship, optionally assigning a new name.</summary>
public sealed record DuplicateShipRequest(string ParticipantToken, string? Name);

/// <summary>Replaces tracked damage values for a ship.</summary>
public sealed record UpdateShipDamageRequest(
    string ParticipantToken,
    int HullDamage,
    int ArmorDamage,
    int FireControlDamage,
    int DriveDamage,
    int WeaponDamage,
    int ScreenDamage = 0,
    int FighterBayDamage = 0);

/// <summary>
/// Declares that a participant has finished plotting for the turn. Ships left without an order
/// simply hold their course and speed, so a fleet does not need an order written for every hull.
/// </summary>
/// <param name="ParticipantToken">Session token of the participant who is done plotting.</param>
/// <param name="Complete">
/// False to take the declaration back and carry on plotting. Defaults to true, so a client that
/// only ever says "I am done" keeps sending exactly what it always sent.
/// </param>
public sealed record DeclareOrdersCompleteRequest(string ParticipantToken, bool Complete = true);

/// <summary>
/// Flies a fighter group to a new spot on the table. A group takes no written orders: it simply moves
/// up to its allowance in any direction, and its stand ends up pointing the way it flew.
/// </summary>
/// <param name="ParticipantToken">Session token of the group's owner.</param>
/// <param name="ShipId">The fighter group being moved.</param>
/// <param name="PositionX">Where the group is going, across the table.</param>
/// <param name="PositionY">Where the group is going, down the table.</param>
public sealed record MoveFighterGroupRequest(string ParticipantToken, Guid ShipId, decimal PositionX, decimal PositionY);

/// <summary>One system a damage control party is being put to work on.</summary>
/// <param name="Kind">The sort of system: fire control, a weapon mount, or the drives.</param>
/// <param name="WeaponId">Which mount, when the job is a weapon.</param>
/// <param name="Parties">Parties assigned. Three is as many as can usefully work one job.</param>
public sealed record RepairJobDto(ShipSystemKind Kind, Guid? WeaponId, int Parties);

/// <summary>
/// Puts a ship's damage control parties to work on systems lost to threshold checks. Jobs are all
/// assigned before anything is rolled, and a job that fails can be tried again next turn.
/// </summary>
/// <param name="ParticipantToken">Session token of the ship's owner.</param>
/// <param name="Jobs">The jobs to attempt this turn.</param>
public sealed record AttemptRepairsRequest(string ParticipantToken, IReadOnlyList<RepairJobDto> Jobs);

/// <summary>Commits a hidden movement order by storing its salted hash.</summary>
public sealed record CommitOrderRequest(
    string ParticipantToken,
    Guid ShipId,
    MovementOrder Order,
    string Salt);

/// <summary>Reveals a committed movement order and verifies it against the original salted hash.</summary>
public sealed record RevealOrderRequest(
    string ParticipantToken,
    Guid ShipId,
    MovementOrder Order,
    string Salt);

/// <summary>
/// Asks where a draft order would put a ship, without committing to it.
/// </summary>
/// <remarks>
/// No salt, because nothing is being committed to. A preview is a question about the caller's own
/// ship and is answered from state the caller can already see, so it neither changes the match nor
/// tells them anything new about anyone else's.
/// </remarks>
/// <param name="ParticipantToken">Session token of the ship's owner.</param>
/// <param name="ShipId">The ship being plotted.</param>
/// <param name="Order">The draft order, which does not have to be legal.</param>
public sealed record PreviewOrderRequest(
    string ParticipantToken,
    Guid ShipId,
    MovementOrder Order);

/// <summary>A position on the table.</summary>
/// <param name="X">Distance across the table, in mu.</param>
/// <param name="Y">Distance up the table, in mu.</param>
public sealed record TablePointDto(decimal X, decimal Y);

/// <summary>
/// Where a draft order would take a ship, resolved by the same rules that will fly the turn.
/// </summary>
/// <remarks>
/// <para>
/// This exists so no client has to own a second copy of the movement rules. The split-turn
/// geometry - pivot half at the start, run half the leg, pivot the rest - is subtle enough that a
/// reimplementation drifts, and a preview that drifts from the resolver shows the player a course
/// their ship does not fly.
/// </para>
/// <para>
/// An illegal draft is answered rather than refused. A player editing an order passes through
/// illegal states on the way to a legal one, and the map should keep showing them what they are
/// building; <see cref="IsValid"/> and <see cref="Errors"/> say whether it could be locked.
/// </para>
/// </remarks>
/// <param name="ShipId">The ship the preview is for.</param>
/// <param name="IsValid">Whether this order could be locked as it stands.</param>
/// <param name="Errors">Why it could not, in the resolver's own words.</param>
/// <param name="UsableThrust">Thrust rating less drive damage.</param>
/// <param name="ThrustSpent">Velocity change plus turn steps in this draft.</param>
/// <param name="MaxTurnSteps">Most turn steps still legal alongside this draft's velocity change.</param>
/// <param name="StartingVelocity">Velocity the ship is travelling at now.</param>
/// <param name="StartingCourse">Course the ship is on now.</param>
/// <param name="EndingVelocity">Velocity the ship would finish the turn at.</param>
/// <param name="EndingCourse">Course the ship would finish the turn on.</param>
/// <param name="Segments">The legs the move breaks into, in order.</param>
/// <param name="Path">
/// The ship's current position followed by the end of each leg, so a client can draw or animate
/// the move without doing any geometry of its own.
/// </param>
/// <param name="RunsOffTable">Whether the plot would carry the ship into a table edge.</param>
public sealed record OrderPreviewDto(
    Guid ShipId,
    bool IsValid,
    IReadOnlyList<string> Errors,
    int UsableThrust,
    int ThrustSpent,
    int MaxTurnSteps,
    int StartingVelocity,
    int StartingCourse,
    int EndingVelocity,
    int EndingCourse,
    IReadOnlyList<MovementSegment> Segments,
    IReadOnlyList<TablePointDto> Path,
    bool RunsOffTable);

/// <summary>
/// Asks whether a shot could be taken, and what it would need, without taking it.
/// </summary>
/// <param name="ParticipantToken">Session token of the firing participant.</param>
/// <param name="AttackerShipId">The ship that would fire.</param>
/// <param name="TargetShipId">The ship it would fire at, or null while none is picked.</param>
/// <param name="WeaponId">The mount it would fire, or null while none is picked.</param>
/// <param name="Range">Range as declared at the table, for the map cross-check.</param>
public sealed record FiringSolutionRequest(
    string ParticipantToken,
    Guid AttackerShipId,
    Guid? TargetShipId,
    Guid? WeaponId,
    int Range = 0);

/// <summary>One system on a ship that some action can name: a needle target, a repair job.</summary>
/// <param name="Key">Stable key for the option.</param>
/// <param name="Label">What to show the player.</param>
/// <param name="Kind">The system kind the server expects back.</param>
/// <param name="WeaponId">The mount, when the system is one.</param>
public sealed record SystemOptionDto(string Key, string Label, string Kind, Guid? WeaponId = null);

/// <summary>
/// Whether a shot can be taken, and the numbers behind it.
/// </summary>
/// <remarks>
/// Answered by the same checks <see cref="FireWeaponRequest"/> is held to, so the console cannot
/// offer a shot the server then refuses. The client used to carry its own copy of these rules and
/// it was an incomplete one - it did not know about ammunition, mounts that had already fired,
/// fighter endurance, or the fire control a needle beam claims for itself - so those refusals only
/// ever showed up as an error after the button was pressed.
/// </remarks>
/// <param name="AttackerShipId">The ship that would fire.</param>
/// <param name="TargetShipId">The ship it would fire at, if one is picked.</param>
/// <param name="CanFire">Whether the shot would be allowed as it stands.</param>
/// <param name="Blocker">The first reason it would not be, in the server's own words.</param>
/// <param name="TargetArc">The arc the target actually bears in, or null with no target.</param>
/// <param name="MapRange">The distance the map measures between the two ships.</param>
/// <param name="RangeDisagreesWithMap">Whether the declared range is far enough from the map's to be worth saying.</param>
/// <param name="ToHitNumber">The die a pulse torpedo needs at this range, or null for other mounts.</param>
/// <param name="WorkingFireControl">Fire control systems the attacker still has.</param>
/// <param name="EngagedTargetCount">Targets those systems are already holding this turn.</param>
/// <param name="TargetScreens">Screen levels the target still generates.</param>
/// <param name="NeedleTargets">Systems on the target a needle beam could still snipe.</param>
public sealed record FiringSolutionDto(
    Guid AttackerShipId,
    Guid? TargetShipId,
    bool CanFire,
    string? Blocker,
    string? TargetArc,
    decimal MapRange,
    bool RangeDisagreesWithMap,
    int? ToHitNumber,
    int WorkingFireControl,
    int EngagedTargetCount,
    int TargetScreens,
    IReadOnlyList<SystemOptionDto> NeedleTargets);

/// <summary>Resolves one weapon mount firing at a target during the firing phase.</summary>
/// <param name="ParticipantToken">Session token of the firing participant.</param>
/// <param name="AttackerShipId">The firing ship.</param>
/// <param name="TargetShipId">The ship being fired at.</param>
/// <param name="WeaponId">The mount being fired.</param>
/// <param name="Range">Range measured on the table, in mu.</param>
/// <param name="Arc">
/// Optional. The arc the caller believes the target lies in. The server works the arc out from the
/// two ships' positions and the firing ship's course; when this is supplied it must agree, which
/// catches a client and a table that have drifted apart.
/// </param>
/// <param name="TargetSystem">
/// For a needle beam, the system being sniped at. Ignored by every other weapon.
/// </param>
/// <param name="TargetSystemWeaponId">Which of the target's mounts, when sniping a weapon.</param>
public sealed record FireWeaponRequest(
    string ParticipantToken,
    Guid AttackerShipId,
    Guid TargetShipId,
    Guid WeaponId,
    int Range,
    FiringArc? Arc = null,
    ShipSystemKind? TargetSystem = null,
    Guid? TargetSystemWeaponId = null);

/// <summary>
/// Declares that a ship has finished firing for the turn, which is when its threshold checks are
/// rolled. Switching to another ship or ending the firing phase does the same thing implicitly.
/// </summary>
/// <param name="ParticipantToken">Session token of the firing participant.</param>
/// <param name="ShipId">The ship whose fire is complete.</param>
public sealed record CeaseFireRequest(string ParticipantToken, Guid ShipId);

/// <summary>Session details returned when a participant creates a match.</summary>
public sealed record MatchCreatedResponse(Guid MatchId, string JoinCode, Guid ParticipantId, string ParticipantToken);

/// <summary>Session details returned when a participant joins a match.</summary>
public sealed record MatchJoinedResponse(Guid MatchId, string JoinCode, Guid ParticipantId, string ParticipantToken);

/// <summary>Authoritative match state returned by API calls and SignalR notifications.</summary>
public sealed record MatchSnapshotDto(
    Guid MatchId,
    string JoinCode,
    string Name,
    string Phase,
    int TurnNumber,
    string RulesProfileKey,
    RulesProfile Rules,
    int TableWidth,
    int TableDepth,
    IReadOnlyList<ParticipantDto> Participants,
    IReadOnlyList<FleetDto> Fleets,
    IReadOnlyList<ShipDto> Ships,
    IReadOnlyList<OrderStatusDto> OrderStatuses,
    IReadOnlyList<RevealedOrderDto> RevealedOrders,
    IReadOnlyList<MovementResultDto> MovementResults,
    IReadOnlyList<FiringResultDto> FiringResults,
    IReadOnlyList<OrdnanceMarkerDto> OrdnanceMarkers,
    IReadOnlyList<MatchLogEntryDto> MatchLog,
    Guid? FiringShipId,
    Guid? FiringParticipantId,
    IReadOnlyList<Guid> ActivatedShipIds,
    long Version,
    int PointsLimit,
    IReadOnlyList<TurnEventDto>? TurnEvents = null,
    LastTurnDto? LastTurn = null,
    IReadOnlyList<PendingThresholdDto>? PendingThresholds = null,
    BattleOverDto? BattleOver = null);

/// <summary>
/// A ship hit during the volley still being fired, whose threshold check waits for that volley to
/// end. Carried on the snapshot so that an export taken mid-volley brings the check back with it.
/// </summary>
/// <param name="ShipId">The ship that was hit.</param>
/// <param name="HullDamageBefore">Its hull damage when the volley began: the check reads every row crossed since.</param>
public sealed record PendingThresholdDto(Guid ShipId, int HullDamageBefore);

/// <summary>
/// One thing that happened this turn, in the order the server resolved it, for turn playback.
/// </summary>
/// <remarks>
/// <para>
/// Movement and weapon fire already have their own records (<see cref="MovementResultDto"/>,
/// <see cref="FiringResultDto"/>); these are what else happened and when. Several outcomes reached a
/// client only as a sentence in the battle log - a salvo strike, point defence, a threshold check
/// and the systems it took - and nothing placed them among the shots. The list's order is the order
/// they were resolved in; <c>Sequence</c> is the battle-log entry that describes the event.
/// </para>
/// <para>
/// One flat shape rather than one per kind, so it serialises the same way to every client. Which
/// optional fields an event fills is set by its <c>Kind</c>, listed in <see cref="TurnEventKinds"/>.
/// </para>
/// </remarks>
/// <param name="Sequence">The battle-log entry that describes this event.</param>
/// <param name="TurnNumber">The turn it happened in.</param>
/// <param name="Kind">What happened; one of <see cref="TurnEventKinds"/>.</param>
/// <param name="ActorShipId">The ship that acted: the shooter, the defender, the flight that flew.</param>
/// <param name="TargetShipId">The ship it acted on.</param>
/// <param name="MarkerId">The ordnance marker involved, for a salvo.</param>
/// <param name="FiringResultIndex">For a shot, its index in the turn's firing results.</param>
/// <param name="From">Where the actor was: a shooter's position as it fired, a flight's start.</param>
/// <param name="To">Where it acted on: the target's position as it was hit, a flight's end.</param>
/// <param name="Rolls">The dice: point defence's, or a threshold check's.</param>
/// <param name="Kills">Fighters or missiles point defence shot down.</param>
/// <param name="Launched">Missiles in a salvo.</param>
/// <param name="Arriving">Missiles that arrived on target.</param>
/// <param name="Surviving">Missiles that got through point defence.</param>
/// <param name="DamageRolls">A salvo's damage dice.</param>
/// <param name="Damage">Damage scored.</param>
/// <param name="ArmorApplied">Armour boxes crossed off.</param>
/// <param name="HullApplied">Hull boxes crossed off.</param>
/// <param name="Row">For a threshold check, the hull row completed.</param>
/// <param name="LostSystems">Systems knocked out, by name.</param>
/// <param name="MarkerStatus">For ordnance, the marker's status after the event: Active or Expired.</param>
public sealed record TurnEventDto(
    long Sequence,
    int TurnNumber,
    string Kind,
    Guid? ActorShipId = null,
    Guid? TargetShipId = null,
    Guid? MarkerId = null,
    int? FiringResultIndex = null,
    TablePointDto? From = null,
    TablePointDto? To = null,
    IReadOnlyList<int>? Rolls = null,
    int? Kills = null,
    int? Launched = null,
    int? Arriving = null,
    int? Surviving = null,
    IReadOnlyList<int>? DamageRolls = null,
    int? Damage = null,
    int? ArmorApplied = null,
    int? HullApplied = null,
    int? Row = null,
    IReadOnlyList<string>? LostSystems = null,
    string? MarkerStatus = null);

/// <summary>The kinds of <see cref="TurnEventDto"/>, and the fields each one fills.</summary>
public static class TurnEventKinds
{
    /// <summary>A fighter group flew: actor, from, to.</summary>
    public const string FighterFlew = "FighterFlew";

    /// <summary>Every ship moved at once; the moves are the turn's movement results.</summary>
    public const string MovementResolved = "MovementResolved";

    /// <summary>A salvo struck: marker, target, to, launched, arriving, rolls (point defence), kills, surviving, damage rolls, damage, armour, hull.</summary>
    public const string SalvoStruck = "SalvoStruck";

    /// <summary>A salvo found nothing in reach: marker.</summary>
    public const string SalvoWasted = "SalvoWasted";

    /// <summary>Point defence fired at a fighter strike: actor (defender), target (flight), rolls, kills.</summary>
    public const string PointDefenseFired = "PointDefenseFired";

    /// <summary>A fighter strike was wiped out before it could attack: actor (flight), target.</summary>
    public const string FighterStrikeStopped = "FighterStrikeStopped";

    /// <summary>A weapon fired: actor, target, firing result index, from, to, and lost systems for a needle that took one.</summary>
    public const string WeaponFired = "WeaponFired";

    /// <summary>A threshold check rolled: target, row, rolls, lost systems.</summary>
    public const string ThresholdChecked = "ThresholdChecked";

    /// <summary>A ship was destroyed: target, to. Its sequence is the log entry of the event that did it.</summary>
    public const string ShipDestroyed = "ShipDestroyed";

    /// <summary>An ordnance marker was placed: marker, actor (launcher), target, from (launcher), to (marker), marker status.</summary>
    public const string OrdnanceLaunched = "OrdnanceLaunched";

    /// <summary>An ordnance marker flew at the end of the turn: marker, from, to, marker status (Expired when its endurance ran out).</summary>
    public const string OrdnanceMoved = "OrdnanceMoved";

    /// <summary>Every kind, for a client's guard that it can show each one.</summary>
    public static IReadOnlyList<string> All { get; } =
        [FighterFlew, MovementResolved, SalvoStruck, SalvoWasted, PointDefenseFired, FighterStrikeStopped, WeaponFired, ThresholdChecked, ShipDestroyed, OrdnanceLaunched, OrdnanceMoved];
}

/// <summary>
/// The turn just finished, kept through the turn advance so it can be played again.
/// </summary>
/// <param name="TurnNumber">The turn this was.</param>
/// <param name="MovementResults">Its moves as flown.</param>
/// <param name="FiringResults">Its shots.</param>
/// <param name="Events">Everything else, in order.</param>
public sealed record LastTurnDto(
    int TurnNumber,
    IReadOnlyList<MovementResultDto> MovementResults,
    IReadOnlyList<FiringResultDto> FiringResults,
    IReadOnlyList<TurnEventDto> Events);

/// <summary>Participant display and readiness state.</summary>
public sealed record ParticipantDto(Guid Id, string DisplayName, string Role, bool IsReady, bool IsConnected, bool OrdersComplete);

/// <summary>Fleet display state and owner association.</summary>
public sealed record FleetDto(Guid Id, Guid OwnerParticipantId, string Name, string? Faction, string FleetColor);

/// <summary>Ship profile, table position, equipment, and damage state.</summary>
/// <remarks>
/// The four Needled counts record how much of each system was cut out by needle fire rather than
/// merely broken. They are carried separately from the ordinary damage counts because damage
/// control can undo one and never the other, and they have to survive an export: without them a
/// match reloaded from a snapshot would let a ship repair systems the rules say are gone for good.
/// </remarks>
public sealed record ShipDto(
    Guid Id,
    Guid FleetId,
    string Name,
    string? ClassName,
    int ThrustRating,
    int CurrentVelocity,
    int CurrentCourse,
    decimal PositionX,
    decimal PositionY,
    int HullMax,
    int HullDamage,
    int ArmorMax,
    int ArmorDamage,
    int FireControlMax,
    int FireControlDamage,
    int PointDefenseSystems,
    int FighterBays,
    int FighterBayDamage,
    int DamageControlParties,
    int DriveDamage,
    int WeaponDamage,
    int ScreenRating,
    int ScreenDamage,
    IReadOnlyList<WeaponMountDto> Weapons,
    bool IsDestroyed,
    IReadOnlyList<int> HullRows,
    int HullRowsCompleted,
    string IconKey,
    int FighterEnduranceMax,
    int FighterEnduranceUsed,
    int FighterMaxRange,
    string FighterStatus,
    Guid? HomeCarrierShipId,
    int PointsValue,
    int NeedledFireControl = 0,
    int NeedledDrives = 0,
    int NeedledScreens = 0,
    int NeedledBays = 0,
    int FighterRelaunchTurn = 0,
    bool FighterGroundedForGame = false,
    // Worked out here rather than by whoever is drawing the ship. Each is a small subtraction, but
    // a small subtraction copied into every client is still a second place for the rule to live -
    // and a screen rating is what a ship was built with, not what it still generates. Defaulted so
    // a snapshot exported before they existed still restores.
    int EffectiveScreens = 0,
    int WorkingFireControl = 0,
    int FighterReach = 0,
    IReadOnlyList<SystemOptionDto>? RepairableSystems = null,
    // During firing only, and only advice: whether any working mount has an opposing ship in its
    // arc and reach on the map. The table's own measurement is what a shot is settled on, so this
    // never refuses anything - it lets a screen say which ships have nothing to shoot at.
    bool? HasTargetOnMap = null);

/// <summary>Commit/reveal status for a ship order.</summary>
public sealed record OrderStatusDto(Guid ShipId, Guid OwnerParticipantId, bool IsCommitted, bool IsRevealed, bool VerificationFailed);

/// <summary>Verified movement order visible after reveal.</summary>
public sealed record RevealedOrderDto(
    Guid ShipId,
    int VelocityDelta,
    int TurnSteps,
    TurnDirection TurnDirection,
    IReadOnlyList<TurnManeuver>? TurnManeuvers);

/// <summary>Resolved movement result for one ship.</summary>
/// <param name="ShipId">The ship that moved.</param>
/// <param name="StartingVelocity">Velocity before the move.</param>
/// <param name="StartingCourse">Course before the move, on the twelve-point clock.</param>
/// <param name="EndingVelocity">Velocity after the move.</param>
/// <param name="EndingCourse">Course after the move.</param>
/// <param name="Segments">The legs of the move in order, one per change of heading.</param>
/// <param name="Path">
/// Where the ship actually went once movement resolved: its starting position, then the end of every
/// leg, with the table edge already applied. Null before movement has resolved, when the result is
/// only the revealed order's plan and the ship is still at its start.
/// </param>
/// <param name="Clamped">True when the table edge stopped the ship short of its full move.</param>
/// <param name="Drifted">True when the ship had no order and held its course and speed.</param>
public sealed record MovementResultDto(
    Guid ShipId,
    int StartingVelocity,
    int StartingCourse,
    int EndingVelocity,
    int EndingCourse,
    IReadOnlyList<MovementSegment>? Segments,
    IReadOnlyList<TablePointDto>? Path = null,
    bool Clamped = false,
    bool Drifted = false);

/// <summary>Weapon mount profile attached to a ship.</summary>
/// <param name="Id">Stable mount id.</param>
/// <param name="Name">Mount name as printed on the ship record.</param>
/// <param name="AttackDice">Dice rolled at the closest range band.</param>
/// <param name="MaxRange">Longest range the mount reaches, in mu.</param>
/// <param name="Arcs">
/// Arcs the mount bears through. A battery may bear through one, two, or three adjacent arcs, and
/// an all-round mount bears through every arc except aft, which is blacked out on every weapon.
/// </param>
/// <param name="AmmoMax">Rounds carried, or zero for an unlimited beam mount.</param>
/// <param name="AmmoUsed">Rounds already spent.</param>
/// <param name="ReloadTurns">Turns needed to reload, for the table's own bookkeeping.</param>
/// <param name="IsDestroyed">True once a threshold check has knocked this mount out.</param>
/// <param name="IsNeedleKilled">
/// True when a needle beam took this mount. Needled systems are beyond damage control.
/// </param>
/// <param name="Kind">Beam battery or pulse torpedo launcher. Defaults to a beam.</param>
public sealed record WeaponMountDto(
    Guid Id,
    string Name,
    int AttackDice,
    int MaxRange,
    IReadOnlyList<FiringArc>? Arcs = null,
    int AmmoMax = 0,
    int AmmoUsed = 0,
    int ReloadTurns = 0,
    bool IsDestroyed = false,
    WeaponKind Kind = WeaponKind.Beam,
    bool IsNeedleKilled = false)
{
    /// <summary>
    /// Compatibility field for data written before ForceSignal used six arcs. When
    /// <see cref="Arcs"/> is empty this four-arc name is expanded: "Port" covers both port arcs,
    /// "Starboard" both starboard arcs, "Aft" the two quarters either side of the blind spot, and
    /// "All" everything a weapon may fire through. Never written back out.
    /// </summary>
    [System.Text.Json.Serialization.JsonIgnore(Condition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull)]
    public string? Arc { get; init; }
}

/// <summary>Resolved firing details for one weapon attack.</summary>
public sealed record FiringResultDto(
    Guid AttackerShipId,
    Guid TargetShipId,
    Guid WeaponId,
    string WeaponName,
    int TurnNumber,
    int Range,
    string RangeBand,
    FiringArc Arc,
    int RawDice,
    int RangePenalty,
    int ScreenReduction,
    int SystemPenalty,
    int Damage,
    int ArmorDamageApplied,
    int HullDamageApplied,
    IReadOnlyList<int> DiceRolls,
    WeaponKind WeaponKind = WeaponKind.Beam,
    int? ToHitNumber = null,
    bool? IsHit = null,
    decimal MapRange = 0,
    bool RangeDisagreed = false);

/// <summary>Launched ordnance or salvo marker tracked on the table map.</summary>
public sealed record OrdnanceMarkerDto(
    Guid Id,
    Guid OwnerParticipantId,
    string Name,
    string MarkerType,
    Guid? SourceShipId,
    Guid? TargetShipId,
    decimal PositionX,
    decimal PositionY,
    int Course,
    int Speed,
    int EnduranceRemaining,
    int AttackDice,
    int MaxRange,
    string Status);

/// <summary>Claims an unclaimed seat in a restored match or takes back a claimed seat while it is offline.</summary>
/// <param name="DisplayName">Name the claiming device shows for the seat.</param>
/// <param name="JoinCode">
/// The room code, which is what proves the claimer belongs at this table. A returning player has
/// it - it is how they got here - while a match id alone proves nothing, since the id is handed out
/// by the room-code lookup and echoed in every notification.
/// </param>
/// <param name="CallerToken">Token of a seat the calling device already holds in this match, if any.</param>
public sealed record ClaimSeatRequest(string DisplayName, string? JoinCode = null, string? CallerToken = null);

/// <summary>An unclaimed or claimed seat in a restored match.</summary>
/// <param name="ParticipantId">Participant id preserved from the restored snapshot.</param>
/// <param name="DisplayName">Admiral name shown when picking a seat.</param>
/// <param name="Role">Owner or Player, preserved from the snapshot.</param>
/// <param name="IsClaimed">True once a device has taken this seat.</param>
/// <param name="FleetCount">Fleets that follow this seat.</param>
/// <param name="ShipCount">Ships across this seat's fleets.</param>
/// <param name="IsOnline">True while at least one hub connection is following the match under this seat's token; an online seat cannot be taken over.</param>
public sealed record MatchSeatDto(
    Guid ParticipantId,
    string DisplayName,
    string Role,
    bool IsClaimed,
    int FleetCount,
    int ShipCount,
    bool IsOnline = false);

/// <summary>Result of restoring a match from an exported snapshot.</summary>
/// <param name="MatchId">Newly issued match id for the restored match.</param>
/// <param name="JoinCode">Room code for the restored match.</param>
/// <param name="ReusedJoinCode">True when the exported room code was still free and was reused.</param>
/// <param name="RestoredPhase">Phase the restore landed in, which may differ from the export.</param>
/// <param name="LockedOrdersDropped">True when locked orders could not be restored and order entry reopened.</param>
/// <param name="Seats">Seats available to claim.</param>
/// <param name="Snapshot">Authoritative snapshot of the restored match.</param>
public sealed record MatchRestoredResponse(
    Guid MatchId,
    string JoinCode,
    bool ReusedJoinCode,
    string RestoredPhase,
    bool LockedOrdersDropped,
    IReadOnlyList<MatchSeatDto> Seats,
    MatchSnapshotDto Snapshot);

/// <summary>Match identity resolved from a room code.</summary>
/// <param name="MatchId">Match the room code refers to.</param>
/// <param name="JoinCode">Normalized room code.</param>
/// <param name="HasUnclaimedSeats">True when the match was restored and still has seats to claim.</param>
/// <param name="HasOfflineSeats">True when a claimed seat has no device connected and can be taken back with the room code.</param>
public sealed record MatchIdentityDto(Guid MatchId, string JoinCode, bool HasUnclaimedSeats, bool HasOfflineSeats = false);

/// <summary>One chronological battle log entry.</summary>
public sealed record MatchLogEntryDto(
    long Sequence,
    DateTimeOffset Timestamp,
    int TurnNumber,
    string Phase,
    string Category,
    string Message);
