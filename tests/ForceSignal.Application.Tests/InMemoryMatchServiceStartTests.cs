using ForceSignal.Application.Matches;
using ForceSignal.Contracts.Matches;
using ForceSignal.Domain.Rules;

namespace ForceSignal.Application.Tests;

public sealed class InMemoryMatchServiceStartTests
{
    private sealed record Table(InMemoryMatchService Service, Guid Id, string Host, string Guest, Guid HostParticipant, Guid GuestParticipant);

    private static Table MakeTable(bool ships = true, int participants = 2, RulesProfile? rules = null)
    {
        var service = new InMemoryMatchService(_ => 6);
        var host = service.CreateMatch(new CreateMatchRequest("Blue Admiral", "Start Test", Rules: rules ?? TestRules.Invented));
        var guest = participants == 2 ? service.JoinMatch(new JoinMatchRequest(host.JoinCode, "Red Admiral")) : null;
        if (ships)
        {
            var hostFleet = service.CreateFleet(host.MatchId, new CreateFleetRequest(host.ParticipantToken, "Blue", null)).Fleets.Single(f => f.OwnerParticipantId == host.ParticipantId);
            // Invented fixture values; they are only used to satisfy the service's profile shape.
            service.CreateShip(hostFleet.Id, new CreateShipRequest(host.ParticipantToken, "Blue Ship", "Test", 0, 0, 6, 10, 0, PointsValue: 10));
            if (guest is not null)
            {
                var guestFleet = service.CreateFleet(host.MatchId, new CreateFleetRequest(guest.ParticipantToken, "Red", null)).Fleets.Single(f => f.OwnerParticipantId == guest.ParticipantId);
                service.CreateShip(guestFleet.Id, new CreateShipRequest(guest.ParticipantToken, "Red Ship", "Test", 0, 0, 6, 10, 0, PointsValue: 10));
            }
        }

        return new Table(service, host.MatchId, host.ParticipantToken, guest?.ParticipantToken ?? string.Empty,
            host.ParticipantId, guest?.ParticipantId ?? Guid.Empty);
    }

    [Fact]
    public void Test01_HostStartsOnceEveryoneIsReady()
    {
        var t = MakeTable();
        t.Service.SetReady(t.Id, t.Host, true);
        t.Service.SetReady(t.Id, t.Guest, true);
        var started = t.Service.StartMatch(t.Id, new StartMatchRequest(t.Host));
        Assert.Equal("OrderEntry", started.Phase);
        Assert.Equal(1, started.TurnNumber);
        Assert.Contains(started.MatchLog, line => line.Message.Contains("Order entry opened", StringComparison.Ordinal));
    }

    [Fact]
    public void Test02_ReadyAloneDoesNotStartTheBattle()
    {
        var t = MakeTable();
        t.Service.SetReady(t.Id, t.Host, true); t.Service.SetReady(t.Id, t.Guest, true);
        Assert.Equal("FleetSetup", t.Service.GetSnapshot(t.Id).Phase);
    }

    [Fact]
    public void Test03_GuestCannotStart()
    {
        var t = MakeTable(); t.Service.SetReady(t.Id, t.Host, true); t.Service.SetReady(t.Id, t.Guest, true);
        Assert.Equal("Only the host can start the battle.", Assert.Throws<UnauthorizedAccessException>(() => t.Service.StartMatch(t.Id, new StartMatchRequest(t.Guest))).Message);
    }

    [Fact]
    public void Test04_NotEveryoneReadyIsRefusedAndNamesThem()
    {
        var t = MakeTable(); t.Service.SetReady(t.Id, t.Host, true);
        var error = Assert.Throws<InvalidOperationException>(() => t.Service.StartMatch(t.Id, new StartMatchRequest(t.Host)));
        Assert.Contains("Red Admiral", error.Message);
    }

    [Fact]
    public void Test05_NoShipsIsRefused()
    {
        var t = MakeTable(ships: false); t.Service.SetReady(t.Id, t.Host, true); t.Service.SetReady(t.Id, t.Guest, true);
        Assert.Equal("Every player needs at least one ship before the battle can start.", Assert.Throws<InvalidOperationException>(() => t.Service.StartMatch(t.Id, new StartMatchRequest(t.Host))).Message);
    }

    [Fact]
    public void Test06_ReadyStillRefusesUnplayableRules()
    {
        var service = new InMemoryMatchService();
        var host = service.CreateMatch(new CreateMatchRequest("Blue", "No Rules"));
        Assert.Contains("no rules layer", Assert.Throws<InvalidOperationException>(() => service.SetReady(host.MatchId, host.ParticipantToken, true)).Message);
    }

    [Fact]
    public void Test07_OverThePointsLimitIsRefused()
    {
        var t = MakeTable();
        t.Service.UpdatePointsLimit(t.Id, new UpdateMatchPointsLimitRequest(t.Host, 1));
        t.Service.UpdatePointsLimit(t.Id, new UpdateMatchPointsLimitRequest(t.Host, 0));
        t.Service.SetReady(t.Id, t.Host, true); t.Service.SetReady(t.Id, t.Guest, true);
        t.Service.UpdatePointsLimit(t.Id, new UpdateMatchPointsLimitRequest(t.Host, 1));
        Assert.Contains("points over", Assert.Throws<InvalidOperationException>(() => t.Service.StartMatch(t.Id, new StartMatchRequest(t.Host))).Message);
    }

    [Fact]
    public void Test08_SingleDeviceMatchCanStart()
    {
        var t = MakeTable(participants: 1); t.Service.SetReady(t.Id, t.Host, true);
        Assert.Equal("OrderEntry", t.Service.StartMatch(t.Id, new StartMatchRequest(t.Host)).Phase);
    }

    [Fact]
    public void Test09_StartTwiceIsRefused()
    {
        var t = MakeTable(); t.Service.SetReady(t.Id, t.Host, true); t.Service.SetReady(t.Id, t.Guest, true);
        t.Service.StartMatch(t.Id, new StartMatchRequest(t.Host));
        Assert.Equal("The battle has already started.", Assert.Throws<InvalidOperationException>(() => t.Service.StartMatch(t.Id, new StartMatchRequest(t.Host))).Message);
    }

    [Fact]
    public void Test10_ExplicitStartOpensOrderEntryAfterReadiness()
    {
        var t = MakeTable(); t.Service.SetReady(t.Id, t.Host, true); t.Service.SetReady(t.Id, t.Guest, true);
        Assert.Equal("FleetSetup", t.Service.GetSnapshot(t.Id).Phase);
        Assert.Equal("OrderEntry", TestFlow.StartBattle(t.Service, t.Id, t.Host).Phase);
    }
}
