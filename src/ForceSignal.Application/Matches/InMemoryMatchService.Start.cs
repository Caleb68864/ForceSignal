using ForceSignal.Contracts.Matches;

namespace ForceSignal.Application.Matches;

public sealed partial class InMemoryMatchService
{
    public MatchSnapshotDto StartMatch(Guid matchId, StartMatchRequest request)
    {
        lock (_gate)
        {
            var match = FindMatch(matchId);
            var participant = FindParticipant(match, request.ParticipantToken);
            if (participant.Role != "Owner")
            {
                throw new UnauthorizedAccessException("Only the host can start the battle.");
            }

            if (match.Phase != MatchPhase.FleetSetup)
            {
                throw new InvalidOperationException("The battle has already started.");
            }

            var unready = match.Participants.Where(p => !p.IsReady).Select(p => p.DisplayName).ToArray();
            if (unready.Length > 0)
            {
                throw new InvalidOperationException(
                    $"Not everyone is ready: {string.Join(", ", unready)}. Everyone presses Ready first.");
            }

            if (match.Ships.Count == 0 || match.Ships.Count < match.Participants.Count)
            {
                throw new InvalidOperationException("Every player needs at least one ship before the battle can start.");
            }

            if (!match.Rules.IsPlayable)
            {
                throw new InvalidOperationException(
                    "This match has no rules layer yet, so every shot would score nothing. "
                        + "The owner needs to fill one in before anyone declares ready.");
            }

            foreach (var player in match.Participants)
            {
                var overBy = PointsOverLimit(match, player.Id);
                if (overBy > 0)
                {
                    throw new InvalidOperationException(
                        $"{player.DisplayName} is {overBy} points over the {match.PointsLimit} point limit. Trim the fleet or ask the owner to change the limit.");
                }
            }

            OpenOrderEntry(match);
            match.Touch("MatchStarted");
            return ToSnapshot(match);
        }
    }
}
