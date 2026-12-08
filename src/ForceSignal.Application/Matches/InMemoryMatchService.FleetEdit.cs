using ForceSignal.Contracts.Matches;

namespace ForceSignal.Application.Matches;

public sealed partial class InMemoryMatchService
{
    public MatchSnapshotDto RemoveFleet(Guid fleetId, RemoveFleetRequest request)
    {
        lock (_gate)
        {
            var match = FindMatchByFleet(fleetId);
            var participant = FindParticipant(match, request.ParticipantToken);
            var fleet = match.Fleets.Single(f => f.Id == fleetId);
            if (fleet.OwnerParticipantId != participant.Id)
            {
                throw new UnauthorizedAccessException("You can only remove your own fleet.");
            }

            if (match.Phase != MatchPhase.FleetSetup)
            {
                throw new InvalidOperationException("Fleets can only be removed during fleet setup, before the battle starts.");
            }

            var ships = match.Ships.Where(ship => ship.FleetId == fleetId).ToArray();
            var shipIds = ships.Select(ship => ship.Id).ToHashSet();
            match.Ships.RemoveAll(ship => shipIds.Contains(ship.Id));
            foreach (var ship in ships)
            {
                _shipToMatch.Remove(ship.Id);
            }

            foreach (var ship in match.Ships.Where(ship => ship.HomeCarrierShipId is Guid carrierId && shipIds.Contains(carrierId)))
            {
                ship.HomeCarrierShipId = null;
            }

            match.Fleets.Remove(fleet);
            _fleetToMatch.Remove(fleetId);
            match.AddLog("Setup", match.Phase.ToString(), $"{fleet.Name} fleet removed with {ships.Length} ship(s).");
            match.Touch("FleetRemoved");
            return ToSnapshot(match);
        }
    }

    public MatchSnapshotDto UpdateFleet(Guid fleetId, UpdateFleetRequest request)
    {
        lock (_gate)
        {
            var match = FindMatchByFleet(fleetId);
            var participant = FindParticipant(match, request.ParticipantToken);
            var index = match.Fleets.FindIndex(f => f.Id == fleetId);
            var fleet = match.Fleets[index];
            if (fleet.OwnerParticipantId != participant.Id)
            {
                throw new UnauthorizedAccessException("You can only rename your own fleet.");
            }

            var name = NormalizeText(request.Name, fleet.Name);
            var color = string.IsNullOrWhiteSpace(request.FleetColor)
                ? fleet.FleetColor
                : NormalizeFleetColor(request.FleetColor);
            match.Fleets[index] = fleet with
            {
                Name = name,
                Faction = NormalizeOptionalText(request.Faction),
                FleetColor = color,
            };
            match.AddLog("Setup", match.Phase.ToString(), fleet.Name == name
                ? $"{name} fleet details updated."
                : $"{fleet.Name} fleet is now {name}.");
            match.Touch("FleetUpdated");
            return ToSnapshot(match);
        }
    }
}
