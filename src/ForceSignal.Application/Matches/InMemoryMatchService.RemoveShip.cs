using ForceSignal.Contracts.Matches;

namespace ForceSignal.Application.Matches;

public sealed partial class InMemoryMatchService
{
    public MatchSnapshotDto RemoveShip(Guid shipId, RemoveShipRequest request)
    {
        lock (_gate)
        {
            var match = FindMatchByShip(shipId);
            var participant = FindParticipant(match, request.ParticipantToken);
            var ship = FindOwnedShip(match, participant.Id, shipId);
            if (match.Phase != MatchPhase.FleetSetup)
            {
                throw new InvalidOperationException("Ships can only be removed during fleet setup, before the battle starts.");
            }

            var fleet = match.Fleets.Single(f => f.Id == ship.FleetId);
            var description = DescribeShip(match, ship);
            match.AddLog("Setup", match.Phase.ToString(), $"{description} removed from {fleet.Name}.");
            match.Ships.Remove(ship);
            _shipToMatch.Remove(ship.Id);
            foreach (var otherShip in match.Ships.Where(s => s.HomeCarrierShipId == shipId))
            {
                otherShip.HomeCarrierShipId = null;
            }

            match.Touch("ShipRemoved");
            return ToSnapshot(match);
        }
    }
}
