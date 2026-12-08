using ForceSignal.Contracts.Matches;
using ForceSignal.Domain.Rules;
using ForceSignal.Modules.FullThrust.Movement;

namespace ForceSignal.Application.Matches;

public sealed partial class InMemoryMatchService
{
    private void ResolveMovementAndOpenFiring(MatchState match)
    {
        // Every move as it is flown, so the snapshot can show the path the table allowed rather
        // than leave the client to walk the order's legs back from where the ship ended up -
        // which put a hull the edge had stopped in the wrong place, drew a move for a ship that
        // never made one, and drew nothing for a ship that drifted.
        var resolvedMoves = new List<ResolvedMoveState>();
        foreach (var commitment in match.Commitments.Values)
        {
            var ship = match.Ships.Single(s => s.Id == commitment.ShipId);
            if (IsDestroyed(ship))
            {
                match.AddLog("Movement", match.Phase.ToString(), $"{DescribeShip(match, ship)} was destroyed before movement resolved; its order was discarded.");
                continue;
            }

            var startingVelocity = ship.CurrentVelocity;
            var startingCourse = ship.CurrentCourse;
            var startingX = ship.PositionX;
            var startingY = ship.PositionY;
            var (path, clamped) = WalkPath(ship.PositionX, ship.PositionY, commitment.Result!, match.TableWidth, match.TableDepth);
            ship.CurrentVelocity = commitment.Result!.EndingVelocity;
            ship.CurrentCourse = commitment.Result.EndingCourse;
            (ship.PositionX, ship.PositionY) = path[^1];
            resolvedMoves.Add(new ResolvedMoveState(
                ship.Id,
                startingVelocity,
                startingCourse,
                ship.CurrentVelocity,
                ship.CurrentCourse,
                commitment.Result.Segments is { Count: > 0 } segments ? segments : [new MovementSegment(commitment.Result.EndingCourse, commitment.Result.EndingVelocity)],
                [.. path.Select(point => new ResolvedPoint(point.X, point.Y))],
                clamped,
                Drifted: false));
            var order = commitment.RevealedOrder!;
            match.AddLog("Movement", match.Phase.ToString(), $"{DescribeShip(match, ship)} plotted dV {order.VelocityDelta}, helm {DescribeTurnSequence(order)}; moved v{startingVelocity}/c{startingCourse} to v{ship.CurrentVelocity}/c{ship.CurrentCourse}, position {startingX:0.#},{startingY:0.#} to {ship.PositionX:0.#},{ship.PositionY:0.#}.{PositionEdgeNote(ship, match)}");
        }

        // A ship with no order written keeps the course and speed it already had, and still
        // travels its full velocity.
        foreach (var shipId in DriftingShipIds(match))
        {
            var ship = match.Ships.Single(s => s.Id == shipId);
            var startingX = ship.PositionX;
            var startingY = ship.PositionY;
            bool clamped;
            (ship.PositionX, ship.PositionY, clamped) = StepPosition(ship.PositionX, ship.PositionY, ship.CurrentVelocity, ship.CurrentCourse, match.TableWidth, match.TableDepth);
            resolvedMoves.Add(new ResolvedMoveState(
                ship.Id,
                ship.CurrentVelocity,
                ship.CurrentCourse,
                ship.CurrentVelocity,
                ship.CurrentCourse,
                [new MovementSegment(ship.CurrentCourse, ship.CurrentVelocity)],
                [new ResolvedPoint(startingX, startingY), new ResolvedPoint(ship.PositionX, ship.PositionY)],
                clamped,
                Drifted: true));
            match.AddLog(
                "Movement",
                match.Phase.ToString(),
                $"{DescribeShip(match, ship)} had no order and held course: v{ship.CurrentVelocity}/c{ship.CurrentCourse}, position {startingX:0.#},{startingY:0.#} to {ship.PositionX:0.#},{ship.PositionY:0.#}.{PositionEdgeNote(ship, match)}");
        }

        match.ResolvedMoves = resolvedMoves;
        match.AddEvent(new TurnEventState(TurnEventKinds.MovementResolved));

        // Salvo missiles strike at the end of movement, before anyone opens fire.
        ResolveSalvoMissiles(match);

        match.Phase = MatchPhase.Firing;
        match.AddLog("Phase", match.Phase.ToString(), $"Turn {match.TurnNumber} firing phase opened.");
        match.ActivatedShipIds.Clear();
        RollFiringInitiative(match);
        AddShipStateSnapshot(match, "Start of firing phase");
        AddNoFireTelemetry(match);
    }
}
