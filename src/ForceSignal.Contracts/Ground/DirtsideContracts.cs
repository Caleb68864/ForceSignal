namespace ForceSignal.Contracts.Ground;

/// <summary>
/// The wire shapes for a Dirtside game.
/// </summary>
/// <remarks>
/// <para>
/// A platoon activates and the elements inside it decide, so almost everything here names an
/// element. A request that named only the platoon would have no rule to apply: there is no action
/// budget at that level.
/// </para>
/// <para>
/// No stats are supplied by any of this. Every number a client sends - gunnery, signature, armour,
/// chit counts, what colours a weapon's chits may count - is one the user read off their own record
/// card. This assembly ships none of them.
/// </para>
/// </remarks>
/// <remarks>
/// <para>
/// These are the words themselves, and they are the only copy anything is allowed to keep. The
/// service builds every refusal about an unrecognised value out of them, so a player who sends
/// something else is told exactly what this list says; the web client imports the same names from
/// one module rather than typing them out beside each dropdown; and the module tests hold each
/// array against the engine enum it stands for, so a rung added to a ladder cannot quietly leave
/// the wire behind. Three copies of a vocabulary with no authority among them is how the API comes
/// to accept a word that no screen offers.
/// </para>
/// <para>
/// The arrays are ordered as a table reads them, which is not always the order the enum declares:
/// the range bands carry the die shift as their value, so Close, Medium and Long number 1, 0 and
/// -1 and would come back reversed from the enum. The tests compare the contents, and this order is
/// what the client's dropdowns present.
/// </para>
/// </remarks>
public static class DirtsideWire
{
    /// <summary>Range bands a shot can be measured at.</summary>
    public static readonly string[] Bands = ["Close", "Medium", "Long"];

    /// <summary>Gunnery levels an element can have.</summary>
    public static readonly string[] FireControls = ["Basic", "Enhanced", "Superior"];

    /// <summary>Dice a platoon's command marker can name.</summary>
    public static readonly string[] QualityDice = ["D4", "D6", "D8", "D10", "D12"];

    /// <summary>Where an assault can stand, as the snapshot reports it.</summary>
    public static readonly string[] AssaultStages = ["AwaitingDefender", "AwaitingRound", "AwaitingAftermath", "AwaitingFollowThrough"];

    /// <summary>Colours a numerical chit can be printed in.</summary>
    public static readonly string[] ChitColours = ["Red", "Yellow", "Green"];

    /// <summary>The non-numerical chits, by the name each one goes by.</summary>
    public static readonly string[] ChitSpecials = ["Mobility", "SystemsDownTarget", "SystemsDownFirer", "Boom"];

    /// <summary>How a validity row says the numbers on the chits read.</summary>
    /// <remarks>
    /// Every word <c>ChitValueScale</c> carries, and <c>DirtsideGameService</c> parses a row against
    /// that enum. It was the one Dirtside vocabulary with a dropdown and a server parser and no
    /// shared list: the screen spelled it out beside the control, so the refusal message could not
    /// name what it would have accepted the way the band refusal beside it does.
    /// </remarks>
    public static readonly string[] ValueScales = ["Doubled", "FaceValue", "Halved"];

    /// <summary>Postures a target can be in, as a die table names them.</summary>
    /// <remarks>
    /// <c>None</c> is not here. A target doing nothing about being shot at throws no second die, so
    /// there is no row for it on anybody's card and offering one would invite a player to enter a
    /// die that nothing would ever roll.
    /// </remarks>
    public static readonly string[] Postures = ["SoftCover", "Evading", "HullDown", "TurretDown"];

    /// <summary>The colour sets a validity row may name.</summary>
    /// <remarks>
    /// Not the same list as <see cref="ChitColours"/>, which is the colours a chit is printed in.
    /// This is what a weapon may <em>count</em>, and the engine models it as a <c>[Flags]</c> enum -
    /// so what the screens offer is the four single-word spellings a player picks from rather than
    /// every value the enum can hold. The pairs (Red and Yellow but not Green) and the empty set are
    /// reachable in the engine and offered by nothing, which is a gap recorded in the maintainability
    /// notes and deliberately not closed here: this array is the vocabulary the screens use, and
    /// widening it is a UI decision rather than a spelling one.
    /// </remarks>
    public static readonly string[] ChitColourSets = ["All", "Red", "Yellow", "Green"];
}

/// <summary>How many chits of one colour and number the pot holds.</summary>
/// <param name="Colour">The colour printed on them: Red, Yellow or Green.</param>
/// <param name="Value">The number printed on them. Zero is a real chit, not an absence.</param>
/// <param name="Count">How many of that exact chit are in the bag.</param>
public sealed record DirtsideNumericalChitsDto(string Colour, int Value, int Count);

/// <summary>How many of one special chit the pot holds.</summary>
/// <param name="Special">Which special: Mobility, SystemsDownTarget, SystemsDownFirer or Boom.</param>
/// <param name="Count">How many of them are in the bag.</param>
public sealed record DirtsideSpecialChitsDto(string Special, int Count);

/// <summary>
/// Everything in the chit pot, counted off the player's own counter sheet.
/// </summary>
/// <remarks>
/// <para>
/// This is the single most sensitive input in the whole damage model - every probability in the game
/// moves when it moves - so it is the player's, counted from the counters in front of them, and this
/// assembly ships none of it. It is supplied once, when the game is created, and carried with that
/// game for the rest of its life.
/// </para>
/// <para>
/// Counted rather than listed: a hundred and eighteen individual chits on the wire would be the same
/// information spelled out at length, and nobody counting a sheet counts it that way.
/// </para>
/// </remarks>
/// <param name="Numericals">The numbered chits, by colour and number.</param>
/// <param name="Specials">The special chits, by kind.</param>
/// <param name="IsBuiltInDefaultGuess">
/// Reported by the server, ignored on the way in. True when these counts are the built-in default
/// rather than the player's own - which matters, because the default's special counts are a guess.
/// See the readiness warning.
/// </param>
public sealed record DirtsideChitPotDto(
    IReadOnlyList<DirtsideNumericalChitsDto> Numericals,
    IReadOnlyList<DirtsideSpecialChitsDto> Specials,
    bool IsBuiltInDefaultGuess = false);

/// <summary>One row of a die table: a key off the record card, and the die it rolls.</summary>
/// <remarks>
/// Rows rather than a fixed set of fields, for the same reason the chit pot is counted rather than
/// listed: a table enters the rows their rulebook has, and a row nobody entered stays a row nobody
/// entered rather than becoming a zero.
/// </remarks>
/// <param name="Key">
/// What the row is about: a fire control level, a posture, or a signature written as a number.
/// </param>
/// <param name="Die">The die that row rolls: D4, D6, D8, D10 or D12.</param>
public sealed record DirtsideDieRowDto(string Key, string Die);

/// <summary>
/// Every die and number a Dirtside game is settled with, off the players' own rulebook.
/// </summary>
/// <remarks>
/// <para>
/// This app ships none of these. The engine owns the procedures - which die is thrown against
/// which, that a longer shot moves the firer down the ladder, that the target keeps the better of
/// its two dice - and the players own every die those procedures read.
/// </para>
/// <para>
/// Nothing here is required. A game created with no profile can be set up, moved around and talked
/// about; its first shot is refused with the name of the row it is missing, rather than settled on a
/// die nobody entered. Only the rows a given shot reads have to be there, because a complete profile
/// is not something this app can define.
/// </para>
/// </remarks>
/// <param name="FireControl">What each gunnery level rolls: Basic, Enhanced or Superior.</param>
/// <param name="Posture">What each posture is worth: SoftCover, Evading, HullDown or TurretDown.</param>
/// <param name="Signature">What each signature rolls, keyed by the number on the card, 1 to 5.</param>
/// <param name="SystemsDownRecoveryDie">The die a crew throws to get a Systems Down marker off.</param>
/// <param name="SystemsDownRecoveryRoll">The number that throw has to reach without backup systems.</param>
/// <param name="SystemsDownRecoveryRollWithBackup">The number it has to reach with them.</param>
/// <param name="AreaDefenceReach">
/// How far an area-defence system reaches to intercept, in your own distance units.
/// <para>
/// The only part of interception this app can hold, because it is the only part that is a number.
/// What an interception rolls, what it rolls against, what a success does to the incoming shot and
/// whether an element may do it twice in a turn are rules, and this app ships none - so an
/// interception is refused whatever is entered here, and says so. Entering this is what makes an
/// element eligible to answer, which is the half the snapshot can report today.
/// </para>
/// </param>
/// <param name="LowestLeadershipValue">
/// The smallest number a command marker in this game may carry as a Leadership Value, or null when
/// not entered. Both ends or neither: one bound on its own is refused rather than half-honoured.
/// </param>
/// <param name="HighestLeadershipValue">The largest, or null when not entered.</param>
/// <param name="RungsLostUnderFire">
/// How many rungs an Under Fire marker costs a fire-effectiveness check, or null when not entered.
/// </param>
/// <param name="FirerWalk">
/// How far the firer's die moves for a close shot, a long shot and a hurried shot, or null when not
/// entered. See <see cref="DirtsideFirerWalkDto"/>.
/// </param>
public sealed record DirtsideRulesProfileDto(
    IReadOnlyList<DirtsideDieRowDto>? FireControl = null,
    IReadOnlyList<DirtsideDieRowDto>? Posture = null,
    IReadOnlyList<DirtsideDieRowDto>? Signature = null,
    string? SystemsDownRecoveryDie = null,
    int SystemsDownRecoveryRoll = 0,
    int SystemsDownRecoveryRollWithBackup = 0,
    int AreaDefenceReach = 0,
    int? LowestLeadershipValue = null,
    int? HighestLeadershipValue = null,
    int? RungsLostUnderFire = null,
    DirtsideFirerWalkDto? FirerWalk = null);

/// <summary>
/// How far the firer's die moves from the die its sight rolls at medium range. Optional on the
/// profile: a game without it plays the walk this app always played - one rung for each - and says so
/// by leaving the entry null when the profile is read back, rather than refusing the shot.
/// </summary>
/// <param name="RungsUpAtClose">Rungs up for a shot in the close band.</param>
/// <param name="RungsDownAtLong">Rungs down for a shot in the long band.</param>
/// <param name="RungsDownMovingOverHalf">Rungs down for a firer that moved, or will move, over half.</param>
public sealed record DirtsideFirerWalkDto(int RungsUpAtClose, int RungsDownAtLong, int RungsDownMovingOverHalf);

/// <summary>Starts a new game.</summary>
/// <param name="Name">What to call it.</param>
/// <param name="ChitPot">
/// What is in the pot this game draws damage from, off the player's own counter sheet. Optional for
/// one release only: a game created without it falls back to a built-in default whose special counts
/// are a documented guess, and readiness says so out loud.
/// </param>
/// <param name="Profile">
/// The dice this game is settled with, off the players' own rulebook. Optional, and unlike the chit
/// pot it is optional permanently and with no fallback: a game without it plays until somebody fires,
/// and then refuses the shot naming the row it needs. Optional rather than required because a
/// mismatched stored row is skipped and not migrated, so making this a required field would retire
/// every Dirtside game already on the machine.
/// </param>
public sealed record CreateDirtsideGameRequest(
    string Name,
    DirtsideChitPotDto? ChitPot = null,
    DirtsideRulesProfileDto? Profile = null);

/// <summary>
/// What one weapon system's chits may count, at one range band, off the record card.
/// </summary>
/// <param name="Colours">Which chit colours count: any of Red, Yellow, Green, or All.</param>
/// <param name="ValueScale">How the numbers read: Doubled, FaceValue or Halved.</param>
/// <param name="SpecialsCount">True when the special chits do something.</param>
/// <param name="IsIneffective">True when this weapon cannot harm this target at this band at all.</param>
public sealed record DirtsideValidityDto(
    string Colours = "All",
    string ValueScale = "FaceValue",
    bool SpecialsCount = true,
    bool IsIneffective = false);

/// <summary>One weapon system on an element.</summary>
/// <param name="Name">What the card calls it.</param>
/// <param name="ChitCount">How many chits each hit draws.</param>
/// <param name="Barrels">Weapons of the same type in the mount, fired together at one target.</param>
/// <param name="IsFixedMount">True when it is aimed by pointing the whole vehicle.</param>
/// <param name="Close">What its chits may count at close range.</param>
/// <param name="Medium">What its chits may count at medium range.</param>
/// <param name="Long">What its chits may count at long range.</param>
/// <param name="IsInterceptable">
/// True when an area-defence gun could shoot down what it throws. Recorded off the card and not yet
/// consulted: it is the other half of the interception this API cannot resolve, the half that says
/// which shots may be answered. Kept rather than dropped because it is the player's own reading of
/// their card, and the engine already knows which elements could do the answering.
/// </param>
// "Long" is the range band's name on the card and the JSON key the client already sends; the
// analyzer objects because it is also a type name, which is not what it means here.
#pragma warning disable CA1720
public sealed record DirtsideWeaponDto(
    string Name,
    int ChitCount,
    int Barrels = 1,
    bool IsFixedMount = false,
    DirtsideValidityDto? Close = null,
    DirtsideValidityDto? Medium = null,
    DirtsideValidityDto? Long = null,
    bool IsInterceptable = false);
#pragma warning restore CA1720

/// <summary>One vehicle, stand or model inside a platoon.</summary>
/// <param name="Id">How the game will name it. Must be unique in the platoon.</param>
/// <param name="Name">What the players call it.</param>
/// <param name="FireControl">Its gunnery: Basic, Enhanced or Superior.</param>
/// <param name="Signature">How loud it is: 1 for the largest, up to 5 for the smallest.</param>
/// <param name="ArmourValue">The armour on the face most likely to be hit.</param>
/// <param name="Movement">How far it moves in one go, in the player's own units.</param>
/// <param name="Weapons">What it can shoot with.</param>
/// <param name="HasBackupSystems">True when backup systems were bought at design time, which makes systems-down recovery an even chance.</param>
/// <param name="AssaultChits">
/// How many chits it draws in a close assault, off the card. Leave it out for an element that never
/// assaults; one without it cannot be committed to an assault.
/// </param>
/// <param name="KillThreshold">
/// The valid total that removes it in a close assault, off the card. Leave it out for an element
/// that is never assaulted; one without it cannot hold a position.
/// </param>
public sealed record DirtsideElementDto(
    string Id,
    string Name,
    string FireControl,
    int Signature,
    int ArmourValue,
    int Movement,
    IReadOnlyList<DirtsideWeaponDto> Weapons,
    bool HasBackupSystems = false,
    int? AssaultChits = null,
    int? KillThreshold = null);

/// <summary>Puts a platoon on the table.</summary>
/// <param name="Id">How the game will name it. Must be unique in the game.</param>
/// <param name="Name">What the players call it.</param>
/// <param name="Side">Which side it belongs to.</param>
/// <param name="Kind">Which column of the confidence table it reads: DismountedInfantry or Armour.</param>
/// <param name="IsCybertank">True for a vehicle that carries no confidence marker at all.</param>
/// <param name="Elements">What it is made of.</param>
/// <param name="QualityDie">The die on its command marker: D4, D6, D8, D10 or D12. Needed before its nerve can be tested.</param>
/// <param name="LeadershipValue">The number on its command marker. Needed before its nerve can be tested.</param>
public sealed record AddDirtsidePlatoonRequest(
    string Id,
    string Name,
    string Side,
    string Kind,
    bool IsCybertank,
    IReadOnlyList<DirtsideElementDto> Elements,
    string? QualityDie = null,
    int? LeadershipValue = null);

/// <summary>Settles who takes the first activation this turn.</summary>
/// <param name="Side">The side making the choice.</param>
/// <param name="TakeIt">True to go first, false to give it away.</param>
public sealed record ChooseDirtsideFirstActivatorRequest(string Side, bool TakeIt);

/// <summary>Opens an activation.</summary>
/// <param name="Side">The side activating.</param>
/// <param name="UnitId">The platoon being activated.</param>
public sealed record BeginDirtsideActivationRequest(string Side, string UnitId);

/// <summary>Moves one element.</summary>
/// <param name="ElementId">The element moving.</param>
/// <param name="OverHalfItsMovement">
/// True when the move covers more than half its movement, which spoils its shooting. Measured with a
/// tape at the table, so it is answered rather than computed.
/// </param>
/// <param name="SeenBy">
/// The enemy platoons that can see the move, by tape and eyeball. Those still to activate may give up
/// their activation to fire on it. Left out, nothing is watching and no window opens.
/// </param>
public sealed record MoveDirtsideElementRequest(
    string ElementId,
    bool OverHalfItsMovement = false,
    IReadOnlyList<string>? SeenBy = null);

/// <summary>Fights a firefight with stands of the platoon acting.</summary>
/// <param name="Weapon">The small arms each stand fires, by the name on its card.</param>
/// <param name="StandIds">The stands joining in, in the order the player would have them fire.</param>
/// <param name="TargetUnitId">The infantry platoon being fired on.</param>
/// <param name="TargetElementId">The stand being fired on.</param>
/// <param name="MeasuredBand">The band the tape read.</param>
public sealed record DirtsideFirefightRequest(
    string Weapon,
    IReadOnlyList<string> StandIds,
    string TargetUnitId,
    string TargetElementId,
    string MeasuredBand);

/// <summary>Answers an open opportunity-fire window.</summary>
/// <param name="UnitId">The platoon answering.</param>
public sealed record DirtsideOpportunityFireRequest(string UnitId);

/// <summary>A move waiting for the other side to fire on it or let it go.</summary>
/// <param name="RespondingSide">The side answering.</param>
/// <param name="YetToAnswer">The platoons that may still answer.</param>
public sealed record DirtsideOpportunityWindowDto(string RespondingSide, IReadOnlyList<string> YetToAnswer);

/// <summary>Declares that an element is sitting this activation out, and therefore the whole turn.</summary>
/// <param name="ElementId">The element standing down.</param>
public sealed record DirtsideStandDownRequest(string ElementId);

/// <summary>Switches an element's area-defence sensors on or off, spending its combat action.</summary>
/// <param name="ElementId">The element.</param>
/// <param name="Live">True to switch them on.</param>
public sealed record DirtsideSensorsRequest(string ElementId, bool Live);

/// <summary>Fires one element's weapon at one designated element.</summary>
/// <param name="ElementId">The element firing.</param>
/// <param name="Weapon">Which of its systems, by the name on the card.</param>
/// <param name="TargetUnitId">The platoon being shot at.</param>
/// <param name="TargetElementId">The element designated, before any dice.</param>
/// <param name="MeasuredBand">The band the tape says the shot falls in: Close, Medium or Long.</param>
/// <param name="TargetPosture">
/// What the target is doing about being shot at, as this firer sees it: SoftCover, Evading, HullDown
/// or TurretDown. Left out, or None, for a target out in the open.
/// <para>
/// Declared per shot beside the measured band, because whether a vehicle is hull down is a statement
/// about one line of sight rather than a property of the vehicle - the same kind of judgement as the
/// range, and settled the same way. What each posture is worth is a row on the game's rules profile
/// and is the players'; this only says which row to read.
/// </para>
/// </param>
/// <param name="WillMoveOverHalf">
/// True when the element is firing first and means to move more than half its movement afterwards.
/// The shot is penalised as if it had already moved, and the element may not then move over half
/// without having said so here.
/// </param>
public sealed record DirtsideFireRequest(
    string ElementId,
    string Weapon,
    string TargetUnitId,
    string TargetElementId,
    string MeasuredBand,
    string? TargetPosture = null,
    bool WillMoveOverHalf = false);

/// <summary>Declines to activate anything.</summary>
/// <param name="Side">The side passing.</param>
public sealed record DirtsidePassRequest(string Side);

/// <summary>Tries to get an element's Systems Down marker off, spending its combat action.</summary>
/// <param name="ElementId">The element whose crew are trying.</param>
public sealed record DirtsideRecoverSystemsRequest(string ElementId);

/// <summary>
/// Answers an area-defence interception with one element's guns.
/// </summary>
/// <remarks>
/// <b>This route always refuses, and it exists in order to refuse.</b> Interception was wired up to
/// the point where the rules run out: the window, the reaction frame, the cost, the sensor gate and
/// the reach are all built and all correct, and what an interception <em>does</em> is recorded in no
/// rulebook this app has been given. The route is here so that the refusal is reachable and says
/// which four sentences are missing, rather than the feature looking absent while a checkbox, a
/// combat action and a profile entry all quietly lead nowhere.
/// </remarks>
/// <param name="UnitId">The platoon answering.</param>
/// <param name="ElementId">The element whose sensors would do it.</param>
public sealed record DirtsideInterceptRequest(string UnitId, string ElementId);

/// <summary>
/// Orders the activated platoon in against a position, and rolls its nerve to go.
/// </summary>
/// <param name="TargetUnitId">The platoon holding the position.</param>
/// <param name="ElementIds">Which of the activated platoon's elements go in. Each spends its combat action, whether or not the troops go.</param>
/// <param name="ThreatLevel">What the order asks of them, which the rules key off the platoon's own confidence. The player's number.</param>
/// <param name="Validity">What the attackers' chits may count in the first round, set by the cover the defenders are in.</param>
/// <param name="HandToHandValidity">What they may count from the second round on, once that cover has stopped mattering. Leave it out when the defenders had no cover to lose.</param>
public sealed record LaunchDirtsideAssaultRequest(
    string TargetUnitId,
    IReadOnlyList<string> ElementIds,
    int ThreatLevel,
    DirtsideValidityDto Validity,
    DirtsideValidityDto? HandToHandValidity = null);

/// <summary>
/// Rolls the assaulted platoon's nerve to stand and receive the assault, or give up the position.
/// </summary>
/// <param name="ElementIds">Which of the defending platoon's elements hold the position.</param>
/// <param name="ThreatLevel">How frightening what is coming is, which the rules key off the sort of troops assaulting. The player's number.</param>
/// <param name="Validity">What the defenders' chits may count in the first round, set by the cover the attackers came from.</param>
/// <param name="HandToHandValidity">What they may count from the second round on. Leave it out when the attackers had no cover to lose.</param>
public sealed record DirtsideAssaultStandRequest(
    IReadOnlyList<string> ElementIds,
    int ThreatLevel,
    DirtsideValidityDto Validity,
    DirtsideValidityDto? HandToHandValidity = null);

/// <summary>The tests after a round of assault: who, if anybody, has had enough.</summary>
/// <param name="LightCasualtyThreat">The threat level a side that lost fewer than half its stands tests at. The player's number.</param>
/// <param name="HeavyCasualtyThreat">The threat level a side that lost half or more tests at. The player's number.</param>
public sealed record DirtsideAssaultAftermathRequest(int LightCasualtyThreat, int HeavyCasualtyThreat);

/// <summary>The winner's test to drive on through the position it has just taken.</summary>
/// <param name="ThreatLevel">What is being asked, which the rules key off whether the defenders were destroyed or pushed back. The player's number.</param>
public sealed record DirtsideFollowThroughRequest(int ThreatLevel);

/// <summary>A close assault part-way through being fought, as the table sees it.</summary>
/// <param name="AttackerUnitId">The platoon that went in.</param>
/// <param name="DefenderUnitId">The platoon holding the position.</param>
/// <param name="Stage">What is owed next: AwaitingDefender, AwaitingRound, AwaitingAftermath or AwaitingFollowThrough.</param>
/// <param name="Round">The round about to be fought, or just fought, counting from one.</param>
/// <param name="AttackerElementIds">The attacker's committed elements still standing.</param>
/// <param name="DefenderElementIds">The defender's committed elements still standing. Empty until it has stood.</param>
public sealed record DirtsideAssaultDto(
    string AttackerUnitId,
    string DefenderUnitId,
    string Stage,
    int Round,
    IReadOnlyList<string> AttackerElementIds,
    IReadOnlyList<string> DefenderElementIds);

/// <summary>What has happened to one element, as the table sees it.</summary>
/// <param name="Id">The element.</param>
/// <param name="Name">What the players call it.</param>
/// <param name="IsDestroyed">True when it is out of the battle.</param>
/// <param name="IsDamaged">True when it carries a DMG marker.</param>
/// <param name="IsSystemsDown">True when it is doing nothing until its systems are back.</param>
/// <param name="IsImmobilised">True when it will never move again, though it may still fire.</param>
/// <param name="MovedOverHalf">True when it has moved, or has declared it will move, more than half its movement this turn.</param>
/// <param name="AreaDefenceSensorsLive">True when it may intercept for the rest of the turn.</param>
/// <param name="Movement">
/// How far it may go now, in the player's own units: the movement off its record card, halved while
/// it carries a DMG marker. The halving is the engine's rule; the number being halved is the
/// player's.
/// </param>
/// <param name="HasChosen">True when it has said what it is doing in the open activation.</param>
/// <param name="HasMoved">True when it has spent its move this activation.</param>
/// <param name="HasTakenCombatAction">True when it has spent its one combat action.</param>
/// <param name="HasStoodDown">True when it sat this activation out, and so the whole turn.</param>
/// <param name="Weapons">What it can shoot with.</param>
/// <param name="HasBackupSystems">True when backup systems were bought at design time.</param>
/// <param name="AssaultChits">How many chits it draws in a close assault, or null when its card does not say.</param>
/// <param name="KillThreshold">The valid total that removes it in a close assault, or null when its card does not say.</param>
/// <param name="CanRecoverSystems">True when its crew could try to get a Systems Down marker off right now.</param>
/// <param name="WhyItCannotRecoverSystems">Why not, in the words the command would refuse with.</param>
/// <param name="CanIntercept">
/// True when this element is eligible to answer an area-defence interception: alive, systems up, a
/// combat action already spent on live sensors, and a reach entered on the game's rules profile.
/// <para>
/// Eligibility, not capability. Nothing can resolve an interception in this engine, so the command
/// refuses even when this is true - what it rolls and what a success does to the shot are rules
/// nobody has written down. This says which vehicle would answer if it could, which is what a table
/// that spent a combat action on sensors bought and what a screen needs to show it.
/// </para>
/// </param>
/// <param name="WhyItCannotIntercept">Why not, in the words the command would refuse with.</param>
/// <remarks>
/// The move and the combat action are reported separately because they are separate: an element
/// that has moved may still shoot, and one that has shot may still move. A single "has chosen" flag
/// is enough to know whether the activation can close and not enough to drive a screen - which is
/// how a screen came to move one vehicle and then quietly fire a different one.
/// </remarks>
public sealed record DirtsideElementStateDto(
    string Id,
    string Name,
    bool IsDestroyed,
    bool IsDamaged,
    bool IsSystemsDown,
    bool IsImmobilised,
    bool MovedOverHalf,
    bool AreaDefenceSensorsLive,
    int Movement,
    bool HasChosen,
    bool HasMoved,
    bool HasTakenCombatAction,
    bool HasStoodDown,
    IReadOnlyList<string> Weapons,
    bool HasBackupSystems,
    int? AssaultChits,
    int? KillThreshold,
    bool CanRecoverSystems,
    string? WhyItCannotRecoverSystems,
    bool CanIntercept,
    string? WhyItCannotIntercept);

/// <summary>A platoon as the table sees it.</summary>
/// <param name="Id">The platoon.</param>
/// <param name="Name">What the players call it.</param>
/// <param name="Side">Whose it is.</param>
/// <param name="Kind">Which column of the confidence table it reads.</param>
/// <param name="IsCybertank">True when it carries no confidence marker.</param>
/// <param name="Confidence">Where its confidence marker stands.</param>
/// <param name="IsUnderFire">True when it carries an Under Fire marker.</param>
/// <param name="IsDisorganised">True when it may only move to close its ranks.</param>
/// <param name="HasActivated">True when its marker is face down for the turn.</param>
/// <param name="CanActivate">True when it could be activated right now.</param>
/// <param name="WhyItCannotActivate">Why not, in the words the command would refuse with.</param>
/// <param name="Elements">What it is made of.</param>
/// <param name="QualityDie">The die on its command marker, or null when its card does not say.</param>
/// <param name="LeadershipValue">The number on its command marker, or null when its card does not say.</param>
/// <param name="NextMoveAdvancesOnTheEnemy">True when the table has declared its next move an advance.</param>
/// <param name="ReactionTestCleared">True when it has passed the reaction test its move owed.</param>
/// <param name="CanTakeReactionTest">True when a reaction test may be taken now.</param>
/// <param name="WhyItCannotTakeReactionTest">Why not, in the words the route refuses with.</param>
public sealed record DirtsidePlatoonStateDto(
    string Id,
    string Name,
    string Side,
    string Kind,
    bool IsCybertank,
    string Confidence,
    bool IsUnderFire,
    bool IsDisorganised,
    bool HasActivated,
    bool CanActivate,
    string? WhyItCannotActivate,
    IReadOnlyList<DirtsideElementStateDto> Elements,
    string? QualityDie,
    int? LeadershipValue,
    bool NextMoveAdvancesOnTheEnemy = false,
    bool ReactionTestCleared = false,
    bool CanTakeReactionTest = false,
    string? WhyItCannotTakeReactionTest = null);

/// <summary>Takes a confidence test or a reaction test.</summary>
/// <param name="UnitId">The platoon being tested.</param>
/// <param name="ThreatLevel">
/// The threat level, off the player's own table. Nullable so a request that leaves it out is refused
/// by name rather than rolled as threat 0 (playtest M8); a number sent is used as it always was.
/// </param>
public sealed record DirtsideNerveTestRequest(string UnitId, int? ThreatLevel);

/// <summary>Declares whether a platoon's next move takes it toward the enemy or out of cover.</summary>
/// <param name="UnitId">The platoon.</param>
/// <param name="Advances">True when it does. An eyeball judgement, so it is declared.</param>
public sealed record DirtsideDeclareAdvanceRequest(string UnitId, bool Advances);

/// <summary>Declares whether a platoon has come out of integrity.</summary>
/// <param name="UnitId">The platoon.</param>
/// <param name="IsDisorganised">True when it has. Measured at the table, so it is declared.</param>
public sealed record DirtsideDisorganisedRequest(string UnitId, bool IsDisorganised);

/// <summary>A whole Dirtside game as the table sees it.</summary>
/// <param name="GameId">Which game.</param>
/// <param name="Name">What the players call it.</param>
/// <param name="TurnNumber">Which turn it is.</param>
/// <param name="Phase">Where the turn has got to.</param>
/// <param name="Sides">The sides in play.</param>
/// <param name="ActiveSide">Whose go it is, or null.</param>
/// <param name="ActivatingUnitId">The platoon part-way through its activation, or null.</param>
/// <param name="ElementsStillToChoose">
/// Who the open activation is waiting on. The activation cannot close until this is empty, because
/// an element that sits out has given up its go for the whole turn and has to say so.
/// </param>
/// <param name="CanEndActivation">True when the open activation could be closed now.</param>
/// <param name="WhyActivationCannotEnd">Why not, in the words the command would refuse with.</param>
/// <param name="Assault">The close assault being fought, or null when there is none.</param>
/// <param name="Units">Everyone on the table.</param>
/// <param name="Log">What has happened, in the order it happened.</param>
/// <param name="Version">Bumped whenever anything changes, so a client can tell.</param>
/// <param name="ChitPot">
/// What this game's pot holds, so the table can read back the counts it is playing on - including
/// whether they are the player's or the built-in guess. Null only on a snapshot from a server that
/// predates the pot being carried per game.
/// </param>
/// <param name="Profile">
/// The dice this game is settled with, as the players entered them. Reported on every snapshot for
/// the same reason the pot is: a table settling an argument about a roll should be able to read the
/// row without going back to whoever started the game, and a table whose shots are being refused
/// should be able to see that the rows are simply not there.
/// </param>
/// <param name="OpportunityWindow">The move waiting on the other side's answer, or null when none is.</param>
/// <param name="LogStart">
/// How many lines have been dropped off the front of <paramref name="Log"/> at the ceiling, over the
/// game's whole life. A client tells whether a command logged anything from the change in
/// <c>LogStart + Log.Count</c>, which keeps moving after the length stops.
/// </param>
/// <param name="Concluded">When this game ended and the device that ended it, or null while it remains open.</param>
/// <param name="JoinCode">The room code that opens this game.</param>
public sealed record DirtsideSnapshotDto(
    Guid GameId,
    string Name,
    int TurnNumber,
    string Phase,
    IReadOnlyList<string> Sides,
    string? ActiveSide,
    string? ActivatingUnitId,
    IReadOnlyList<string> ElementsStillToChoose,
    bool CanEndActivation,
    string? WhyActivationCannotEnd,
    DirtsideAssaultDto? Assault,
    IReadOnlyList<DirtsidePlatoonStateDto> Units,
    IReadOnlyList<string> Log,
    int Version,
    DirtsideChitPotDto? ChitPot = null,
    DirtsideRulesProfileDto? Profile = null,
    DirtsideOpportunityWindowDto? OpportunityWindow = null,
    int LogStart = 0,
    GroundConcludedDto? Concluded = null,
    string? JoinCode = null);

/// <summary>A game that has just been started.</summary>
/// <param name="GameId">Which game.</param>
/// <param name="Snapshot">Its opening state.</param>
/// <param name="Token">
/// The game token. Handed back here and nowhere else: every other route for this game requires it
/// in the <c>X-Game-Token</c> header, and no snapshot ever carries it. One token for the whole game,
/// because the screen is a hot seat - one device, both sides.
/// </param>
public sealed record DirtsideGameCreatedResponse(Guid GameId, DirtsideSnapshotDto Snapshot, string Token);

/// <summary>Replaces the rules profile and optionally the chit pot while the game is at turn zero.</summary>
/// <param name="Profile">The player's rules tables, or null when no tables are entered.</param>
/// <param name="ChitPot">A replacement pot, or null to keep the current pot.</param>
public sealed record SetDirtsideProfileRequest(DirtsideRulesProfileDto? Profile, DirtsideChitPotDto? ChitPot = null);
