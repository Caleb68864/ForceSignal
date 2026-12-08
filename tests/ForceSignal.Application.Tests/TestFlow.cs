using ForceSignal.Contracts.Matches;
using ForceSignal.Application.Matches;

namespace ForceSignal.Application.Tests;

public static class TestFlow
{
    public static MatchSnapshotDto StartBattle(InMemoryMatchService service, Guid matchId, string ownerToken)
    {
        var snapshot = service.GetSnapshot(matchId);
        return snapshot.Phase == "FleetSetup"
            ? service.StartMatch(matchId, new StartMatchRequest(ownerToken))
            : snapshot;
    }

    public static MatchSnapshotDto FinishMovement(InMemoryMatchService service, Guid matchId, string ownerToken)
    {
        var snapshot = service.GetSnapshot(matchId);
        return snapshot.Phase == "Movement"
            ? service.AdvanceTurn(matchId, ownerToken)
            : snapshot;
    }
}
