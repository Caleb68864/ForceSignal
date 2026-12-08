using ForceSignal.Contracts.Matches;

namespace ForceSignal.Application.Matches;

public sealed partial class InMemoryMatchService
{
    public MatchSnapshotDto ReopenSetup(Guid matchId, ReopenSetupRequest request)
    {
        lock (_gate)
        {
            var match = FindMatch(matchId);
            var participant = FindParticipant(match, request.ParticipantToken);
            if (participant.Role != "Owner")
            {
                throw new UnauthorizedAccessException("Only the host can send everyone back to setup.");
            }

            RequireBattleNotOver(match);
            if (match.Phase != MatchPhase.OrderEntry || match.TurnNumber != 1 || match.Commitments.Count > 0)
            {
                throw new InvalidOperationException("Setup can only be reopened on turn 1 before any order is locked.");
            }

            match.Phase = MatchPhase.FleetSetup;
            foreach (var player in match.Participants)
            {
                player.IsReady = false;
                player.OrdersComplete = false;
            }

            match.AddLog("Setup", match.Phase.ToString(),
                $"{participant.DisplayName} sent everyone back to fleet setup. Everyone needs to press Ready again.");
            match.Touch("SetupReopened");
            return ToSnapshot(match);
        }
    }
}
