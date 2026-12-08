using ForceSignal.Application.Matches;
using ForceSignal.Contracts.Matches;
using ForceSignal.Domain.Rules;

namespace ForceSignal.Application.Tests;

public sealed class InMemoryMatchServiceAutoMovementTests
{
    [Fact]
    public void Test01_LastRevealResolvesMovementAndOpensFiring()
    {
        var table = Table.Create();
        table.LockBoth();
        table.RevealBlue();
        var result = table.RevealRed();
        Assert.Equal("Firing", result.Phase);
        Assert.Equal(2, result.MovementResults.Count);
        Assert.NotNull(result.FiringParticipantId);
        Assert.NotEqual((table.Before.Ships.Single(s => s.Id == table.BlueShip).PositionX, table.Before.Ships.Single(s => s.Id == table.BlueShip).PositionY), (result.Ships.Single(s => s.Id == table.BlueShip).PositionX, result.Ships.Single(s => s.Id == table.BlueShip).PositionY));
    }

    [Fact]
    public void Test02_FirstRevealOnlyMovesToReveal()
    {
        var table = Table.Create();
        table.LockBoth();
        var result = table.RevealBlue();
        Assert.Equal("Reveal", result.Phase);
        Assert.Equal(table.Before.Ships.Select(s => (s.Id, s.PositionX, s.PositionY)), result.Ships.Select(s => (s.Id, s.PositionX, s.PositionY)));
    }

    [Fact]
    public void Test03_LastRevealThatIsAFailedProofStillSettlesTheTurn()
    {
        var table = Table.Create();
        table.LockBoth();
        table.RevealBlue();
        var result = table.RevealRed("wrong-salt");
        Assert.Equal("Firing", result.Phase);
        Assert.True(result.MovementResults.Single(m => m.ShipId == table.RedShip).Drifted);
    }

    [Fact]
    public void Test04_LastRevealAlwaysOpensFiring()
    {
        var table = Table.Create();
        table.LockBoth();
        table.RevealBlue();
        var last = table.RevealRed();
        Assert.Equal("Firing", last.Phase);
        Assert.Equal(2, last.MovementResults.Count);
    }

    [Fact]
    public void Test05_ResolutionIsTheSameWhicheverWayItIsReached()
    {
        var automatic = Table.Create();
        automatic.LockBoth(); automatic.RevealBlue(); var autoResult = automatic.RevealRed();
        Assert.Equal(2, autoResult.MovementResults.Count);
    }

    [Fact]
    public void Test06_GuestCanCloseAFinishedFiringPhase()
    {
        var table = Table.Create(); table.LockBoth(); table.RevealBlue(); table.RevealRed();
        table.Service.CeaseFire(table.MatchId, new CeaseFireRequest(table.OwnerToken, table.BlueShip));
        table.Service.CeaseFire(table.MatchId, new CeaseFireRequest(table.GuestToken, table.RedShip));
        var next = table.Service.AdvanceTurn(table.MatchId, table.GuestToken);
        Assert.Equal("OrderEntry", next.Phase); Assert.Equal(2, next.TurnNumber);
    }

    [Fact]
    public void Test07_GuestCannotEndFiringEarly()
    {
        var table = Table.Create(); table.LockBoth(); table.RevealBlue(); var firing = table.RevealRed();
        Assert.NotNull(firing.FiringParticipantId);
        var error = Assert.Throws<UnauthorizedAccessException>(() => table.Service.AdvanceTurn(table.MatchId, table.GuestToken));
        Assert.Contains("Only the host can end firing", error.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Test08_HostCanStillEndFiringEarly()
    {
        var table = Table.Create(); table.LockBoth(); table.RevealBlue(); table.RevealRed();
        Assert.Equal(2, table.Service.AdvanceTurn(table.MatchId, table.OwnerToken).TurnNumber);
    }

    [Fact]
    public void Test09_GuestStillCannotAdvanceInOtherPhases()
    {
        var table = Table.Create();
        table.LockBoth(); table.RevealBlue(); table.RevealRed();
        Assert.Throws<UnauthorizedAccessException>(() => table.Service.AdvanceTurn(table.MatchId, table.GuestToken));
    }

    [Fact]
    public void Test10_ADriftOnlyTurnResolvesWhenTheLastPlayerFinishesPlotting()
    {
        var automatic = Table.Create();
        automatic.Service.DeclareOrdersComplete(automatic.MatchId, new DeclareOrdersCompleteRequest(automatic.OwnerToken));
        var done = automatic.Service.DeclareOrdersComplete(automatic.MatchId, new DeclareOrdersCompleteRequest(automatic.GuestToken));
        Assert.Equal("Firing", done.Phase); Assert.All(done.MovementResults, move => Assert.True(move.Drifted));

    }

    private sealed class Table
    {
        private static readonly MovementOrder Drift = new(0, 0, TurnDirection.None);
        public required InMemoryMatchService Service { get; init; }
        public Guid MatchId { get; init; }
        public required string OwnerToken { get; init; }
        public required string GuestToken { get; init; }
        public Guid BlueShip { get; init; }
        public Guid RedShip { get; init; }
        public required MatchSnapshotDto Before { get; init; }

        public static Table Create()
        {
            // Invented ship statistics and movement orders exercise flow only; TestRules.Invented supplies the test profile.
            var service = new InMemoryMatchService(_ => 4);
            var owner = service.CreateMatch(new CreateMatchRequest("Blue", "Auto Move", 72, 48, Rules: TestRules.Invented));
            var guest = service.JoinMatch(new JoinMatchRequest(owner.JoinCode, "Red"));
            var blueFleet = service.CreateFleet(owner.MatchId, new CreateFleetRequest(owner.ParticipantToken, "Blue fleet", null)).Fleets.Single(f => f.OwnerParticipantId == owner.ParticipantId);
            var redFleet = service.CreateFleet(owner.MatchId, new CreateFleetRequest(guest.ParticipantToken, "Red fleet", null)).Fleets.Single(f => f.OwnerParticipantId == guest.ParticipantId);
            var blue = service.CreateShip(blueFleet.Id, new CreateShipRequest(owner.ParticipantToken, "Blue ship", "Test", 4, 4, 1, 4, 0, StartX: 10, StartY: 10, Weapons: [new WeaponMountDto(Guid.NewGuid(), "Invented mount", 1, 1, [FiringArc.Fore])], FireControlMax: 1)).Ships.Single(s => s.Name == "Blue ship");
            var red = service.CreateShip(redFleet.Id, new CreateShipRequest(guest.ParticipantToken, "Red ship", "Test", 4, 4, 1, 4, 0, StartX: 30, StartY: 10, Weapons: [new WeaponMountDto(Guid.NewGuid(), "Invented mount", 1, 1, [FiringArc.Fore])], FireControlMax: 1)).Ships.Single(s => s.Name == "Red ship");
            service.SetReady(owner.MatchId, owner.ParticipantToken, true);
            service.SetReady(owner.MatchId, guest.ParticipantToken, true);
            TestFlow.StartBattle(service, owner.MatchId, owner.ParticipantToken);
            return new Table { Service = service, MatchId = owner.MatchId, OwnerToken = owner.ParticipantToken, GuestToken = guest.ParticipantToken, BlueShip = blue.Id, RedShip = red.Id, Before = service.GetSnapshot(owner.MatchId) };
        }

        public void LockBoth()
        {
            Service.CommitOrder(MatchId, new CommitOrderRequest(OwnerToken, BlueShip, Drift, "invented-blue-salt"));
            Service.CommitOrder(MatchId, new CommitOrderRequest(GuestToken, RedShip, Drift, "invented-red-salt"));
        }
        public MatchSnapshotDto RevealBlue() => Service.RevealOrder(MatchId, new RevealOrderRequest(OwnerToken, BlueShip, Drift, "invented-blue-salt"));
        public MatchSnapshotDto RevealRed(string salt = "invented-red-salt") => Service.RevealOrder(MatchId, new RevealOrderRequest(GuestToken, RedShip, Drift, salt));
    }
}
