using ForceSignal.Application.Matches;
using ForceSignal.Contracts.Matches;
using ForceSignal.Domain.Rules;

namespace ForceSignal.Application.Tests;

public sealed class InMemoryMatchServiceFlowFlipTests
{
    [Fact]
    public void Test01_TheLastReadyDoesNotStartTheBattle()
    {
        var table = Table.Create();
        table.Service.SetReady(table.Id, table.Host, true);
        var snapshot = table.Service.SetReady(table.Id, table.Guest, true);
        Assert.Equal("FleetSetup", snapshot.Phase);
    }

    [Fact]
    public void Test02_StartAfterReadyOpensOrderEntryOnTurnOne()
    {
        var table = Table.Create();
        table.ReadyBoth();
        var snapshot = table.Service.StartMatch(table.Id, new StartMatchRequest(table.Host));
        Assert.Equal("OrderEntry", snapshot.Phase);
        Assert.Equal(1, snapshot.TurnNumber);
    }

    [Fact]
    public void Test03_ReadyIsRefusedOnceTheBattleHasStarted()
    {
        var table = Table.Create();
        table.ReadyBoth();
        table.Service.StartMatch(table.Id, new StartMatchRequest(table.Host));
        foreach (var value in new[] { true, false })
        {
            var error = Assert.Throws<InvalidOperationException>(() => table.Service.SetReady(table.Id, table.Host, value));
            Assert.Contains("fleet setup", error.Message, StringComparison.OrdinalIgnoreCase);
        }
    }

    [Fact]
    public void Test04_UnreadyIsAllowedAnyTimeBeforeStart()
    {
        var table = Table.Create();
        Assert.True(table.Service.SetReady(table.Id, table.Host, true).Participants.Single(p => p.Id == table.HostId).IsReady);
        Assert.False(table.Service.SetReady(table.Id, table.Host, false).Participants.Single(p => p.Id == table.HostId).IsReady);
        Assert.True(table.Service.SetReady(table.Id, table.Host, true).Participants.Single(p => p.Id == table.HostId).IsReady);
    }

    [Fact]
    public void Test05_TheLastRevealMovesTheShipsInTheSameCall()
    {
        var table = Table.Create();
        table.ReadyBoth();
        table.Service.StartMatch(table.Id, new StartMatchRequest(table.Host));
        var order = new MovementOrder(0, 0, TurnDirection.None);
        table.Service.CommitOrder(table.Id, new CommitOrderRequest(table.Host, table.BlueShip, order, "invented-blue"));
        table.Service.CommitOrder(table.Id, new CommitOrderRequest(table.Guest, table.RedShip, order, "invented-red"));
        table.Service.RevealOrder(table.Id, new RevealOrderRequest(table.Host, table.BlueShip, order, "invented-blue"));
        var last = table.Service.RevealOrder(table.Id, new RevealOrderRequest(table.Guest, table.RedShip, order, "invented-red"));
        Assert.Equal("Firing", last.Phase);
        Assert.Equal(2, last.MovementResults.Count);
    }

    [Fact]
    public void Test06_ARestoredMovementPhaseStillAdvancesWithTheHostsCall()
    {
        var table = Table.Create();
        table.ReadyBoth();
        table.Service.StartMatch(table.Id, new StartMatchRequest(table.Host));
        var persistedMovement = table.Service.GetSnapshot(table.Id) with { Phase = "Movement" };
        var restoredService = new InMemoryMatchService();
        var restored = restoredService.RestoreMatch(persistedMovement, null);
        var seat = restored.Seats.Single(s => s.Role == "Owner");
        var session = restoredService.ClaimSeat(restored.MatchId, seat.ParticipantId,
            new ClaimSeatRequest(seat.DisplayName, restored.JoinCode));
        var result = restoredService.AdvanceTurn(restored.MatchId, session.ParticipantToken);
        Assert.Equal("Firing", result.Phase);
    }

    [Fact]
    public void Test07_StartIsRefusedAfterTheBattleHasStarted()
    {
        var table = Table.Create();
        table.ReadyBoth();
        table.Service.StartMatch(table.Id, new StartMatchRequest(table.Host));
        Assert.Throws<InvalidOperationException>(() => table.Service.StartMatch(table.Id, new StartMatchRequest(table.Host)));
    }

    private sealed record Table(InMemoryMatchService Service, Guid Id, string Host, string Guest, Guid HostId, Guid BlueShip, Guid RedShip)
    {
        public static Table Create()
        {
            var service = new InMemoryMatchService(_ => 4);
            var host = service.CreateMatch(new CreateMatchRequest("Blue", "Flow Flip", Rules: TestRules.Invented));
            var guest = service.JoinMatch(new JoinMatchRequest(host.JoinCode, "Red"));
            var blueFleet = service.CreateFleet(host.MatchId, new CreateFleetRequest(host.ParticipantToken, "Blue", null)).Fleets.Single(f => f.OwnerParticipantId == host.ParticipantId);
            var redFleet = service.CreateFleet(host.MatchId, new CreateFleetRequest(guest.ParticipantToken, "Red", null)).Fleets.Single(f => f.OwnerParticipantId == guest.ParticipantId);
            // Invented fixture values exercise phase flow only.
            var blue = service.CreateShip(blueFleet.Id, new CreateShipRequest(host.ParticipantToken, "Blue ship", "Test", 0, 0, 4, 8, 0)).Ships.Single();
            var red = service.CreateShip(redFleet.Id, new CreateShipRequest(guest.ParticipantToken, "Red ship", "Test", 0, 0, 4, 8, 0)).Ships.Single(s => s.Name == "Red ship");
            return new Table(service, host.MatchId, host.ParticipantToken, guest.ParticipantToken, host.ParticipantId, blue.Id, red.Id);
        }

        public void ReadyBoth()
        {
            Service.SetReady(Id, Host, true);
            Service.SetReady(Id, Guest, true);
        }
    }
}
