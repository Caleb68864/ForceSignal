using ForceSignal.Application.Matches;
using ForceSignal.Contracts.Matches;
using ForceSignal.Domain.Rules;

namespace ForceSignal.Application.Tests;

public sealed class InMemoryMatchServiceReopenSetupTests
{
    private sealed record Table(InMemoryMatchService Service, Guid Id, string Host, string GuestToken, ShipDto Blue, ShipDto Red);

    private static Table Create(bool start = true)
    {
        var service = new InMemoryMatchService(_ => 6);
        var host = service.CreateMatch(new CreateMatchRequest("Blue Admiral", "Reopen test", 72, 48, Rules: TestRules.Invented));
        var guest = service.JoinMatch(new JoinMatchRequest(host.JoinCode, "Red Admiral"));
        var blueFleet = service.CreateFleet(host.MatchId, new CreateFleetRequest(host.ParticipantToken, "Blue fleet", null)).Fleets.Single(fleet => fleet.OwnerParticipantId == host.ParticipantId);
        var redFleet = service.CreateFleet(host.MatchId, new CreateFleetRequest(guest.ParticipantToken, "Red fleet", null)).Fleets.Single(fleet => fleet.OwnerParticipantId == guest.ParticipantId);
        var blue = service.CreateShip(blueFleet.Id, new CreateShipRequest(host.ParticipantToken, "Blue ship", "Cruiser", 4, 0, 1, 12, 0)).Ships.Single(ship => ship.Name == "Blue ship");
        var red = service.CreateShip(redFleet.Id, new CreateShipRequest(guest.ParticipantToken, "Red ship", "Cruiser", 4, 0, 1, 12, 0)).Ships.Single(ship => ship.Name == "Red ship");
        if (start)
        {
            service.SetReady(host.MatchId, host.ParticipantToken, true);
            service.SetReady(host.MatchId, guest.ParticipantToken, true);
            TestFlow.StartBattle(service, host.MatchId, host.ParticipantToken);
        }

        return new Table(service, host.MatchId, host.ParticipantToken, guest.ParticipantToken, blue, red);
    }

    private static MatchSnapshotDto Reopen(Table t) => t.Service.ReopenSetup(t.Id, new ReopenSetupRequest(t.Host));
    private static UpdateShipProfileRequest Profile(string token, ShipDto ship) => new(token, ship.Name, ship.ClassName,
        ship.ThrustRating, ship.CurrentVelocity, ship.CurrentCourse, ship.HullMax, ship.ArmorMax,
        PositionX: ship.PositionX, PositionY: ship.PositionY);
    private static void Lock(Table t) => t.Service.CommitOrder(t.Id,
        new CommitOrderRequest(t.Host, t.Blue.Id, new MovementOrder(0, 0, TurnDirection.None), "invented-test-salt"));

    [Fact]
    public void Test01_HostReopensFromOrderEntryOnTurnOne()
    {
        var t = Create();
        var result = Reopen(t);
        Assert.Equal("FleetSetup", result.Phase);
        Assert.Equal(1, result.TurnNumber);
        Assert.Contains(result.MatchLog, entry => entry.Category == "Setup"
            && entry.Message == "Blue Admiral sent everyone back to fleet setup. Everyone needs to press Ready again.");
    }

    [Fact]
    public void Test02_ReopenClearsEveryReadyAndPlottingFlag()
    {
        var t = Create();
        var plotting = t.Service.DeclareOrdersComplete(t.Id, new DeclareOrdersCompleteRequest(t.GuestToken));
        Assert.All(plotting.OrderStatuses, status => Assert.False(status.IsCommitted));
        Assert.True(plotting.Participants.Single(player => player.DisplayName == "Red Admiral").OrdersComplete);
        var result = Reopen(t);
        Assert.All(result.Participants, player => Assert.False(player.IsReady));
        Assert.All(result.Participants, player => Assert.False(player.OrdersComplete));
    }

    [Fact]
    public void Test03_GuestCannotReopen()
    {
        var t = Create();
        var error = Assert.Throws<UnauthorizedAccessException>(() => t.Service.ReopenSetup(t.Id, new ReopenSetupRequest(t.GuestToken)));
        Assert.Equal("Only the host can send everyone back to setup.", error.Message);
    }

    [Fact]
    public void Test04_ReopenRefusedAfterAnOrderIsLocked()
    {
        var t = Create(); Lock(t);
        Assert.Throws<InvalidOperationException>(() => Reopen(t));
    }

    [Fact]
    public void Test05_ReopenRefusedOnTurnTwo()
    {
        var t = Create();
        Lock(t);
        t.Service.CommitOrder(t.Id, new CommitOrderRequest(t.GuestToken, t.Red.Id, new MovementOrder(0, 0, TurnDirection.None), "invented-test-salt-2"));
        t.Service.RevealOrder(t.Id, new RevealOrderRequest(t.Host, t.Blue.Id, new MovementOrder(0, 0, TurnDirection.None), "invented-test-salt"));
        t.Service.RevealOrder(t.Id, new RevealOrderRequest(t.GuestToken, t.Red.Id, new MovementOrder(0, 0, TurnDirection.None), "invented-test-salt-2"));
        t.Service.AdvanceTurn(t.Id, t.Host);
        Assert.Equal(2, t.Service.GetSnapshot(t.Id).TurnNumber);
        Assert.Throws<InvalidOperationException>(() => Reopen(t));
    }

    [Fact]
    public void Test06_ReopenRefusedInFleetSetupAndInFiring()
    {
        var setup = Create(false);
        Assert.Throws<InvalidOperationException>(() => Reopen(setup));
        var firing = Create(); Lock(firing);
        firing.Service.CommitOrder(firing.Id, new CommitOrderRequest(firing.GuestToken, firing.Red.Id, new MovementOrder(0, 0, TurnDirection.None), "invented-test-salt-2"));
        firing.Service.RevealOrder(firing.Id, new RevealOrderRequest(firing.Host, firing.Blue.Id, new MovementOrder(0, 0, TurnDirection.None), "invented-test-salt"));
        firing.Service.RevealOrder(firing.Id, new RevealOrderRequest(firing.GuestToken, firing.Red.Id, new MovementOrder(0, 0, TurnDirection.None), "invented-test-salt-2"));
        Assert.Equal("Firing", firing.Service.GetSnapshot(firing.Id).Phase);
        Assert.Throws<InvalidOperationException>(() => Reopen(firing));
    }

    [Fact]
    public void Test07_TheTableCanStartAgainAfterReopening()
    {
        var t = Create(); Reopen(t);
        t.Service.SetReady(t.Id, t.Host, true); t.Service.SetReady(t.Id, t.GuestToken, true);
        var result = TestFlow.StartBattle(t.Service, t.Id, t.Host);
        Assert.Equal("OrderEntry", result.Phase); Assert.Equal(1, result.TurnNumber);
    }

    [Fact]
    public void Test08_ShipProfilesCanBeEditedAfterReopening()
    {
        var t = Create(); Reopen(t);
        Assert.Equal("FleetSetup", t.Service.UpdateShipProfile(t.Blue.Id, Profile(t.Host, t.Blue)).Phase);
    }

    [Fact]
    public void Test09_ProfilesStayEditableInOrderEntryBeforeTheFirstLock()
    {
        var t = Create();
        Assert.Equal("OrderEntry", t.Service.UpdateShipProfile(t.Blue.Id, Profile(t.Host, t.Blue)).Phase);
    }

    [Fact]
    public void Test10_ProfilesLockAtTheFirstLockedOrder()
    {
        var t = Create(); Lock(t);
        var error = Assert.Throws<InvalidOperationException>(() => t.Service.UpdateShipProfile(t.Red.Id, Profile(t.GuestToken, t.Red)));
        Assert.Contains("before the first order is locked", error.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Test11_ProfilesRemainLockedInFiring()
    {
        var t = Create(); Lock(t);
        t.Service.CommitOrder(t.Id, new CommitOrderRequest(t.GuestToken, t.Red.Id, new MovementOrder(0, 0, TurnDirection.None), "invented-test-salt-2"));
        t.Service.RevealOrder(t.Id, new RevealOrderRequest(t.Host, t.Blue.Id, new MovementOrder(0, 0, TurnDirection.None), "invented-test-salt"));
        t.Service.RevealOrder(t.Id, new RevealOrderRequest(t.GuestToken, t.Red.Id, new MovementOrder(0, 0, TurnDirection.None), "invented-test-salt-2"));
        var error = Assert.Throws<InvalidOperationException>(() => t.Service.UpdateShipProfile(t.Blue.Id, Profile(t.Host, t.Blue)));
        Assert.Contains("locked", error.Message, StringComparison.OrdinalIgnoreCase);
    }
}
