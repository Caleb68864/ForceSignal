using ForceSignal.Application.Matches;
using ForceSignal.Contracts.Matches;

namespace ForceSignal.Application.Tests;

public sealed class InMemoryMatchServiceFleetEditTests
{
    private sealed record Table(InMemoryMatchService Service, Guid MatchId, string Host, string Guest, Guid HostFleet, Guid GuestFleet, Guid HostShip, Guid GuestShip);

    private static Table CreateTable()
    {
        var service = new InMemoryMatchService(_ => 6);
        var host = service.CreateMatch(new CreateMatchRequest("Blue", "Fleet edits", Rules: TestRules.Invented));
        var guest = service.JoinMatch(new JoinMatchRequest(host.JoinCode, "Red"));
        var hostFleet = service.CreateFleet(host.MatchId, new CreateFleetRequest(host.ParticipantToken, "Red Squadron", null, "#ef4444")).Fleets.Single();
        var guestFleet = service.CreateFleet(host.MatchId, new CreateFleetRequest(guest.ParticipantToken, "Guest Fleet", null)).Fleets.Single(f => f.OwnerParticipantId == guest.ParticipantId);
        // Invented fixture values; no game numbers are supplied by this test.
        var hostShip = service.CreateShip(hostFleet.Id, new CreateShipRequest(host.ParticipantToken, "Carrier", "Test", 0, 0, 1, 1, 0, FighterBays: 1)).Ships.Single();
        var guestShip = service.CreateShip(guestFleet.Id, new CreateShipRequest(guest.ParticipantToken, "Guest Ship", "Test", 0, 0, 1, 1, 0)).Ships.Single(s => s.FleetId == guestFleet.Id);
        return new Table(service, host.MatchId, host.ParticipantToken, guest.ParticipantToken, hostFleet.Id, guestFleet.Id, hostShip.Id, guestShip.Id);
    }

    [Fact]
    public void Test01_OwnerRemovesAFleetAndItsShips()
    {
        var t = CreateTable();
        var result = t.Service.RemoveFleet(t.HostFleet, new RemoveFleetRequest(t.Host));
        Assert.DoesNotContain(result.Fleets, f => f.Id == t.HostFleet);
        Assert.DoesNotContain(result.Ships, s => s.FleetId == t.HostFleet);
        Assert.Contains(result.Fleets, f => f.Id == t.GuestFleet);
    }

    [Fact]
    public void Test02_RemovingAFleetClearsCarrierReferencesFromOtherFleets()
    {
        var t = CreateTable();
        var wing = t.Service.CreateShip(t.GuestFleet, new CreateShipRequest(t.Guest, "Wing", "Test", 0, 0, 1, 1, 0, IconKey: "fighter-group", HomeCarrierShipId: t.HostShip)).Ships.Single(s => s.Name == "Wing");
        var result = t.Service.RemoveFleet(t.HostFleet, new RemoveFleetRequest(t.Host));
        Assert.Null(result.Ships.Single(s => s.Id == wing.Id).HomeCarrierShipId);
    }

    [Fact]
    public void Test03_AnotherPlayersFleetCannotBeRemoved()
    {
        var t = CreateTable();
        Assert.Throws<UnauthorizedAccessException>(() => t.Service.RemoveFleet(t.HostFleet, new RemoveFleetRequest(t.Guest)));
    }

    [Fact]
    public void Test04_RemoveRefusedOutsideFleetSetup()
    {
        var t = CreateTable();
        t.Service.SetReady(t.MatchId, t.Host, true);
        t.Service.SetReady(t.MatchId, t.Guest, true);
        TestFlow.StartBattle(t.Service, t.MatchId, t.Host);
        var error = Assert.Throws<InvalidOperationException>(() => t.Service.RemoveFleet(t.HostFleet, new RemoveFleetRequest(t.Host)));
        Assert.Contains("fleet setup", error.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void Test05_RemovedFleetAndShipsAreGoneFromTheIndexes()
    {
        var t = CreateTable();
        t.Service.RemoveFleet(t.HostFleet, new RemoveFleetRequest(t.Host));
        Assert.Throws<NotFoundException>(() => t.Service.CreateShip(t.HostFleet, new CreateShipRequest(t.Host, "No fleet", "Test", 0, 0, 1, 1, 0)));
        Assert.Throws<NotFoundException>(() => t.Service.UpdateShipDamage(t.HostShip, new UpdateShipDamageRequest(t.Host, 0, 0, 0, 0, 0)));
    }

    [Fact]
    public void Test06_RenameChangesNameFactionAndColour()
    {
        var t = CreateTable();
        var result = t.Service.UpdateFleet(t.HostFleet, new UpdateFleetRequest(t.Host, "Crimson Wing", "Invented faction", "#123456"));
        var fleet = result.Fleets.Single(f => f.Id == t.HostFleet);
        Assert.Equal("Crimson Wing", fleet.Name);
        Assert.Equal("Invented faction", fleet.Faction);
        Assert.Equal("#123456", fleet.FleetColor);
    }

    [Fact]
    public void Test07_RenameKeepsTheColourWhenNoneIsSent()
    {
        var t = CreateTable();
        var result = t.Service.UpdateFleet(t.HostFleet, new UpdateFleetRequest(t.Host, "Crimson Wing", null));
        Assert.Equal("#ef4444", result.Fleets.Single(f => f.Id == t.HostFleet).FleetColor);
    }

    [Fact]
    public void Test08_RenameWorksInEveryPhase()
    {
        var t = CreateTable();
        t.Service.SetReady(t.MatchId, t.Host, true);
        t.Service.SetReady(t.MatchId, t.Guest, true);
        TestFlow.StartBattle(t.Service, t.MatchId, t.Host);
        var result = t.Service.UpdateFleet(t.HostFleet, new UpdateFleetRequest(t.Host, "After Start", null));
        Assert.Equal("After Start", result.Fleets.Single(f => f.Id == t.HostFleet).Name);
    }

    [Fact]
    public void Test09_AnotherPlayerCannotRename()
    {
        var t = CreateTable();
        Assert.Throws<UnauthorizedAccessException>(() => t.Service.UpdateFleet(t.HostFleet, new UpdateFleetRequest(t.Guest, "Nope", null)));
    }

    [Fact]
    public void Test10_BlankNameKeepsTheOldName()
    {
        var t = CreateTable();
        var result = t.Service.UpdateFleet(t.HostFleet, new UpdateFleetRequest(t.Host, "  ", null));
        Assert.Equal("Red Squadron", result.Fleets.Single(f => f.Id == t.HostFleet).Name);
    }
}
