using ForceSignal.Application.Matches;
using ForceSignal.Contracts.Matches;

namespace ForceSignal.Application.Tests;

public sealed class InMemoryMatchServiceRemoveShipTests
{
    private sealed record Table(InMemoryMatchService Service, Guid MatchId, string HostToken, string GuestToken,
        Guid HostFleetId, Guid GuestFleetId, ShipDto HostShip, ShipDto GuestShip);

    private static Table CreateTable()
    {
        var service = new InMemoryMatchService(_ => 6);
        var host = service.CreateMatch(new CreateMatchRequest("Blue Admiral", "Remove Ship", Rules: TestRules.Invented));
        var guest = service.JoinMatch(new JoinMatchRequest(host.JoinCode, "Red Admiral"));
        var hostFleet = service.CreateFleet(host.MatchId, new CreateFleetRequest(host.ParticipantToken, "Patrol Group", null)).Fleets.Single(fleet => fleet.OwnerParticipantId == host.ParticipantId);
        var guestFleet = service.CreateFleet(host.MatchId, new CreateFleetRequest(guest.ParticipantToken, "Red Fleet", null)).Fleets.Single(fleet => fleet.OwnerParticipantId == guest.ParticipantId);
        // Invented fixture values; no game numbers are supplied by this test.
        var hostShip = service.CreateShip(hostFleet.Id, new CreateShipRequest(host.ParticipantToken, "Vigil", "Carrier", 0, 0, 1, 1, 0)).Ships.Single();
        var guestShip = service.CreateShip(guestFleet.Id, new CreateShipRequest(guest.ParticipantToken, "Valiant", "Test", 0, 0, 1, 1, 0)).Ships.Single(ship => ship.Name == "Valiant");
        return new Table(service, host.MatchId, host.ParticipantToken, guest.ParticipantToken, hostFleet.Id, guestFleet.Id, hostShip, guestShip);
    }

    [Fact]
    public void Test01_OwnerRemovesAShipInFleetSetup()
    {
        var t = CreateTable();
        var result = t.Service.RemoveShip(t.HostShip.Id, new RemoveShipRequest(t.HostToken));
        Assert.DoesNotContain(result.Ships, s => s.Id == t.HostShip.Id);
        Assert.Contains(result.Ships, s => s.Id == t.GuestShip.Id);
    }

    [Fact]
    public void Test02_AnotherPlayersShipIsRefused()
    {
        var t = CreateTable();
        Assert.Throws<UnauthorizedAccessException>(() => t.Service.RemoveShip(t.HostShip.Id, new RemoveShipRequest(t.GuestToken)));
        Assert.Contains(t.Service.GetSnapshot(t.MatchId).Ships, s => s.Id == t.HostShip.Id);
    }

    [Fact]
    public void Test03_RefusedOutsideFleetSetup()
    {
        var t = CreateTable();
        t.Service.SetReady(t.MatchId, t.HostToken, true);
        t.Service.SetReady(t.MatchId, t.GuestToken, true);
        TestFlow.StartBattle(t.Service, t.MatchId, t.HostToken);
        var error = Assert.Throws<InvalidOperationException>(() => t.Service.RemoveShip(t.HostShip.Id, new RemoveShipRequest(t.HostToken)));
        Assert.Contains("fleet setup", error.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void Test04_CarrierReferenceIsCleared()
    {
        var t = CreateTable();
        var wing = t.Service.CreateShip(t.HostFleetId, new CreateShipRequest(t.HostToken, "Wing", "Test", 0, 0, 1, 1, 0, IconKey: "fighter-group", HomeCarrierShipId: t.HostShip.Id)).Ships.Single(s => s.Name == "Wing");
        var result = t.Service.RemoveShip(t.HostShip.Id, new RemoveShipRequest(t.HostToken));
        Assert.Null(result.Ships.Single(s => s.Id == wing.Id).HomeCarrierShipId);
    }

    [Fact]
    public void Test05_ShipIdIsGoneFromTheIndex()
    {
        var t = CreateTable();
        t.Service.RemoveShip(t.HostShip.Id, new RemoveShipRequest(t.HostToken));
        Assert.Throws<NotFoundException>(() => t.Service.RemoveShip(t.HostShip.Id, new RemoveShipRequest(t.HostToken)));
        Assert.Throws<NotFoundException>(() => t.Service.UpdateShipDamage(t.HostShip.Id, new UpdateShipDamageRequest(t.HostToken, 0, 0, 0, 0, 0)));
    }

    [Fact]
    public void Test06_ARemovedShipFreesRoom()
    {
        var t = CreateTable();
        var before = t.Service.GetSnapshot(t.MatchId).Ships.Count;
        var after = t.Service.RemoveShip(t.HostShip.Id, new RemoveShipRequest(t.HostToken));
        Assert.Equal(before - 1, after.Ships.Count);
    }

    [Fact]
    public void Test07_LogLineNamesTheShip()
    {
        var t = CreateTable();
        var result = t.Service.RemoveShip(t.HostShip.Id, new RemoveShipRequest(t.HostToken));
        Assert.Contains("removed", result.MatchLog[^1].Message, StringComparison.OrdinalIgnoreCase);
        Assert.Contains("Vigil", result.MatchLog[^1].Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Test08_FleetSurvivesWithNoShips()
    {
        var t = CreateTable();
        var result = t.Service.RemoveShip(t.HostShip.Id, new RemoveShipRequest(t.HostToken));
        Assert.Contains(result.Fleets, f => f.Id == t.HostFleetId);
    }

    [Fact]
    public void Test09_ReadyFlagIsNotChanged()
    {
        var t = CreateTable();
        t.Service.SetReady(t.MatchId, t.HostToken, true);
        var result = t.Service.RemoveShip(t.HostShip.Id, new RemoveShipRequest(t.HostToken));
        Assert.True(result.Participants.Single(p => p.DisplayName == "Blue Admiral").IsReady);
    }

    [Fact]
    public void Test10_RemoveBumpsTheVersion()
    {
        var t = CreateTable();
        var before = t.Service.GetSnapshot(t.MatchId).Version;
        var result = t.Service.RemoveShip(t.HostShip.Id, new RemoveShipRequest(t.HostToken));
        Assert.Equal(before + 1, result.Version);
    }
}
