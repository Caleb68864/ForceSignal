using System.Text.Json;
using ForceSignal.Application.Matches;
using ForceSignal.Contracts.Matches;

namespace ForceSignal.Application.Tests;

public sealed class InMemoryMatchServiceSeatTests
{
    private static (InMemoryMatchService Service, MatchRestoredResponse Restored, MatchJoinedResponse Red, MatchJoinedResponse Blue) RestoredTable()
    {
        var source = new InMemoryMatchService();
        var blue = source.CreateMatch(new CreateMatchRequest("Blue", "Seats", Rules: TestRules.Invented));
        var red = source.JoinMatch(new JoinMatchRequest(blue.JoinCode, "Red"));
        source.SetReady(blue.MatchId, blue.ParticipantToken, true);
        var fleet = source.CreateFleet(blue.MatchId, new CreateFleetRequest(blue.ParticipantToken, "Fleet", null)).Fleets.Single();
        source.CreateShip(fleet.Id, new CreateShipRequest(blue.ParticipantToken, "Ship", "Class", 1, 1, 1, 1, 1));
        var service = new InMemoryMatchService();
        var restored = service.RestoreMatch(source.GetSnapshot(blue.MatchId), null);
        var blueSeat = restored.Seats.Single(s => s.DisplayName == "Blue");
        var redSeat = restored.Seats.Single(s => s.DisplayName == "Red");
        var blueClaim = service.ClaimSeat(restored.MatchId, blueSeat.ParticipantId, new ClaimSeatRequest("Blue", restored.JoinCode));
        var redClaim = service.ClaimSeat(restored.MatchId, redSeat.ParticipantId, new ClaimSeatRequest("Red", restored.JoinCode));
        return (service, restored, redClaim, blueClaim);
    }

    [Fact] public void Test01_AnOfflineClaimedSeatIsListedAsClaimableAndOffline()
    {
        var t = RestoredTable();
        t.Service.SetParticipantConnection(t.Restored.MatchId, t.Red.ParticipantToken, true);
        t.Service.SetParticipantConnection(t.Restored.MatchId, t.Red.ParticipantToken, false);
        var red = t.Service.GetSeats(t.Restored.MatchId, t.Restored.JoinCode).Single(s => s.DisplayName == "Red");
        Assert.True(red.IsClaimed); Assert.False(red.IsOnline);
    }

    [Fact] public void Test02_APlayerWhoHoldsASeatCannotClaimTheHostsOfflineSeat()
    {
        var t = RestoredTable();
        t.Service.SetParticipantConnection(t.Restored.MatchId, t.Blue.ParticipantToken, true);
        t.Service.SetParticipantConnection(t.Restored.MatchId, t.Blue.ParticipantToken, false);
        var host = t.Restored.Seats.Single(s => s.Role == "Owner");
        var error = Assert.Throws<InvalidOperationException>(() => t.Service.ClaimSeat(t.Restored.MatchId, host.ParticipantId, new ClaimSeatRequest("Blue", t.Restored.JoinCode, t.Red.ParticipantToken)));
        Assert.Contains("already holds a seat", error.Message); Assert.True(t.Service.IsMatchParticipant(t.Restored.MatchId, t.Blue.ParticipantToken));
    }

    [Fact] public void Test03_AnOnlineSeatCannotBeTakenOver()
    {
        var t = RestoredTable(); t.Service.SetParticipantConnection(t.Restored.MatchId, t.Red.ParticipantToken, true);
        var error = Assert.Throws<InvalidOperationException>(() => t.Service.ClaimSeat(t.Restored.MatchId, t.Restored.Seats.Single(s => s.DisplayName == "Red").ParticipantId, new ClaimSeatRequest("Red", t.Restored.JoinCode)));
        Assert.Contains("online", error.Message);
    }

    [Fact] public void Test04_ReclaimIssuesANewTokenAndRejectsTheOldOne()
    {
        var t = RestoredTable(); t.Service.SetParticipantConnection(t.Restored.MatchId, t.Red.ParticipantToken, true); t.Service.SetParticipantConnection(t.Restored.MatchId, t.Red.ParticipantToken, false);
        var seat = t.Restored.Seats.Single(s => s.DisplayName == "Red"); var fresh = t.Service.ClaimSeat(t.Restored.MatchId, seat.ParticipantId, new ClaimSeatRequest("Red Admiral", t.Restored.JoinCode));
        Assert.NotEqual(t.Red.ParticipantToken, fresh.ParticipantToken); Assert.False(t.Service.IsMatchParticipant(t.Restored.MatchId, t.Red.ParticipantToken)); Assert.True(t.Service.IsMatchParticipant(t.Restored.MatchId, fresh.ParticipantToken)); Assert.Null(t.Service.SetParticipantConnection(t.Restored.MatchId, t.Red.ParticipantToken, true));
    }

    [Fact] public void Test05_AFreshDeviceWithOnlyTheRoomCodeCanTakeAnOfflineSeat()
    {
        var t = RestoredTable(); var seat = t.Restored.Seats.Single(s => s.DisplayName == "Red");
        var fleet = t.Service.CreateFleet(t.Restored.MatchId, new CreateFleetRequest(t.Red.ParticipantToken, "Red Fleet", null)).Fleets.Single(f => f.Name == "Red Fleet");
        t.Service.CreateShip(fleet.Id, new CreateShipRequest(t.Red.ParticipantToken, "Red Ship", "Class", 1, 1, 1, 1, 1));
        var before = t.Service.GetSnapshot(t.Restored.MatchId);
        t.Service.SetParticipantConnection(t.Restored.MatchId, t.Red.ParticipantToken, true); t.Service.SetParticipantConnection(t.Restored.MatchId, t.Red.ParticipantToken, false);
        var fresh = t.Service.ClaimSeat(t.Restored.MatchId, seat.ParticipantId, new ClaimSeatRequest("Red Admiral", t.Restored.JoinCode)); var after = t.Service.GetSnapshot(t.Restored.MatchId);
        var fleetIds = before.Fleets.Where(f => f.OwnerParticipantId == seat.ParticipantId).Select(f => f.Id).ToHashSet();
        Assert.NotNull(fresh.ParticipantToken);
        Assert.Equal(before.Fleets.Where(f => f.OwnerParticipantId == seat.ParticipantId), after.Fleets.Where(f => f.OwnerParticipantId == seat.ParticipantId));
        Assert.Equal(JsonSerializer.Serialize(before.Ships.Where(s => fleetIds.Contains(s.FleetId))), JsonSerializer.Serialize(after.Ships.Where(s => fleetIds.Contains(s.FleetId))));
        Assert.Equal(before.Participants.Single(p => p.Id == seat.ParticipantId).IsReady, after.Participants.Single(p => p.Id == seat.ParticipantId).IsReady);
    }

    [Fact] public void Test06_ReclaimIsWrittenToTheLogForBothPlayers()
    {
        var t = RestoredTable(); t.Service.SetParticipantConnection(t.Restored.MatchId, t.Red.ParticipantToken, true); t.Service.SetParticipantConnection(t.Restored.MatchId, t.Red.ParticipantToken, false);
        t.Service.ClaimSeat(t.Restored.MatchId, t.Restored.Seats.Single(s => s.DisplayName == "Red").ParticipantId, new ClaimSeatRequest("Red", t.Restored.JoinCode));
        Assert.Contains(t.Service.GetSnapshot(t.Restored.MatchId).MatchLog, e => e.Message == "Red took their seat back on a new device.");
    }

    [Fact] public void Test07_WrongRoomCodeIsRefusedOnClaimAndOnSeats()
    {
        var t = RestoredTable(); Assert.Throws<UnauthorizedAccessException>(() => t.Service.GetSeats(t.Restored.MatchId, "WRONG"));
        Assert.Throws<UnauthorizedAccessException>(() => t.Service.ClaimSeat(t.Restored.MatchId, t.Restored.Seats[0].ParticipantId, new ClaimSeatRequest("X", "WRONG")));
    }

    [Fact] public void Test08_FindByCodeReportsOfflineSeats()
    {
        var t = RestoredTable(); Assert.True(t.Service.FindMatchByCode(t.Restored.JoinCode).HasOfflineSeats);
        foreach (var p in t.Service.GetSnapshot(t.Restored.MatchId).Participants) t.Service.SetParticipantConnection(t.Restored.MatchId, t.Service.GetSnapshot(t.Restored.MatchId).Participants.First(x => x.Id == p.Id).Id == t.Restored.Seats.First(s => s.Role == "Owner").ParticipantId ? t.Blue.ParticipantToken : t.Red.ParticipantToken, true);
        Assert.False(t.Service.FindMatchByCode(t.Restored.JoinCode).HasOfflineSeats);
    }

    [Fact] public void Test09_JoinIsRefusedOnceTheBattleHasStarted()
    {
        var t = RestoredTable();
        var redFleet = t.Service.CreateFleet(t.Restored.MatchId, new CreateFleetRequest(t.Red.ParticipantToken, "Red Fleet", null)).Fleets.Single(f => f.Name == "Red Fleet");
        t.Service.CreateShip(redFleet.Id, new CreateShipRequest(t.Red.ParticipantToken, "Red Ship", "Class", 1, 1, 1, 1, 1));
        t.Service.SetReady(t.Restored.MatchId, t.Red.ParticipantToken, true);
        t.Service.StartMatch(t.Restored.MatchId, new StartMatchRequest(t.Blue.ParticipantToken));
        var error = Assert.Throws<InvalidOperationException>(() => t.Service.JoinMatch(new JoinMatchRequest(t.Restored.JoinCode, "New")));
        Assert.Contains("battle has started", error.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact] public void Test10_JoinStillWorksInFleetSetupAndRestoredMatchesStillSayClaim()
    {
        var service = new InMemoryMatchService(); var owner = service.CreateMatch(new CreateMatchRequest("Blue", "Setup", Rules: TestRules.Invented));
        Assert.NotNull(service.JoinMatch(new JoinMatchRequest(owner.JoinCode, "Red")).ParticipantToken);
        var source = new InMemoryMatchService(); var restoredFrom = source.CreateMatch(new CreateMatchRequest("Blue", "Restore", Rules: TestRules.Invented)); var fleet = source.CreateFleet(restoredFrom.MatchId, new CreateFleetRequest(restoredFrom.ParticipantToken, "Fleet", null)).Fleets.Single(); source.CreateShip(fleet.Id, new CreateShipRequest(restoredFrom.ParticipantToken, "Ship", "Class", 1, 1, 1, 1, 1));
        var restored = service.RestoreMatch(source.GetSnapshot(restoredFrom.MatchId), null); var error = Assert.Throws<InvalidOperationException>(() => service.JoinMatch(new JoinMatchRequest(restored.JoinCode, "New"))); Assert.Contains("claim", error.Message, StringComparison.OrdinalIgnoreCase);
    }
}
