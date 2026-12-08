using ForceSignal.Application.Matches;
using ForceSignal.Contracts.Matches;
using ForceSignal.Domain.Rules;

namespace ForceSignal.Application.Tests;

public sealed class InMemoryMatchServiceTurnFlowTests
{
    [Fact]
    public void SoloLocalMatch_CanRunAFullTurnWithoutASecondParticipant()
    {
        var service = new InMemoryMatchService();
        var owner = service.CreateMatch(new CreateMatchRequest("Solo Admiral", "Single Device", Rules: TestRules.Invented));
        var fleet = service.CreateFleet(owner.MatchId, new CreateFleetRequest(owner.ParticipantToken, "Home Watch", null)).Fleets.Single();
        var ship = service.CreateShip(fleet.Id, new CreateShipRequest(
            owner.ParticipantToken,
            "Lone Star",
            "Cruiser",
            4,
            6,
            3,
            12,
            2,
            StartX: 20,
            StartY: 24)).Ships.Single();

        service.SetReady(owner.MatchId, owner.ParticipantToken, true);
        var orderEntry = TestFlow.StartBattle(service, owner.MatchId, owner.ParticipantToken);
        Assert.Equal("OrderEntry", orderEntry.Phase);

        var order = new MovementOrder(1, 1, TurnDirection.Starboard, [new TurnManeuver(TurnDirection.Starboard, 1)]);
        Assert.Equal("OrdersLocked", service.CommitOrder(owner.MatchId, new CommitOrderRequest(owner.ParticipantToken, ship.Id, order, "solo-salt")).Phase);
        Assert.Equal("Firing", service.RevealOrder(owner.MatchId, new RevealOrderRequest(owner.ParticipantToken, ship.Id, order, "solo-salt")).Phase);

        var firing = TestFlow.FinishMovement(service, owner.MatchId, owner.ParticipantToken);
        Assert.Equal("Firing", firing.Phase);
        var moved = firing.Ships.Single();
        Assert.Equal(7, moved.CurrentVelocity);
        Assert.Equal(4, moved.CurrentCourse);

        var nextTurn = service.AdvanceTurn(owner.MatchId, owner.ParticipantToken);
        Assert.Equal("OrderEntry", nextTurn.Phase);
        Assert.Equal(2, nextTurn.TurnNumber);
    }

    [Fact]
    public void CommitOrder_DuringFleetSetup_IsRejected()
    {
        var table = TestMatch.Create();

        var error = Assert.Throws<InvalidOperationException>(() =>
            table.Service.CommitOrder(table.MatchId, new CommitOrderRequest(
                table.OwnerToken,
                table.BlueLead.Id,
                new MovementOrder(0, 0, TurnDirection.None),
                "salt")));

        Assert.Contains("order entry", error.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void RevealOrder_BeforeEveryLiveShipLocks_IsRejected()
    {
        var table = TestMatch.Create();
        table.MarkBothReady();
        table.Service.CommitOrder(table.MatchId, new CommitOrderRequest(table.OwnerToken, table.BlueLead.Id, Drift, "blue-salt"));

        var error = Assert.Throws<InvalidOperationException>(() =>
            table.Service.RevealOrder(table.MatchId, new RevealOrderRequest(table.OwnerToken, table.BlueLead.Id, Drift, "blue-salt")));

        Assert.Contains("revealed", error.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void FailedReveal_CanBeRepairedByRelockingWhileNothingIsPublicYet()
    {
        var table = TestMatch.Create();
        table.MarkBothReady();
        var accelerate = new MovementOrder(1, 0, TurnDirection.None);
        table.Service.CommitOrder(table.MatchId, new CommitOrderRequest(table.OwnerToken, table.BlueLead.Id, accelerate, "blue-salt"));
        table.Service.CommitOrder(table.MatchId, new CommitOrderRequest(table.OwnerToken, table.BlueEscort.Id, Drift, "escort-salt"));
        table.Service.CommitOrder(table.MatchId, new CommitOrderRequest(table.OpponentToken, table.RedLead.Id, Drift, "red-salt"));

        // The first reveal of the turn fails verification. Nothing is public, so nobody can have
        // learned anything, and this is almost always what it looks like: a mistyped salt or a
        // device that lost its keys. The turn must stay recoverable.
        var mismatched = table.Service.RevealOrder(table.MatchId, new RevealOrderRequest(table.OwnerToken, table.BlueLead.Id, Drift, "blue-salt"));
        var failedStatus = mismatched.OrderStatuses.Single(status => status.ShipId == table.BlueLead.Id);
        Assert.True(failedStatus.VerificationFailed);
        Assert.False(failedStatus.IsRevealed);
        Assert.Contains(mismatched.MatchLog, entry => entry.Category == "Orders" && entry.Message.Contains("did not match", StringComparison.OrdinalIgnoreCase));

        table.Service.CommitOrder(table.MatchId, new CommitOrderRequest(table.OwnerToken, table.BlueLead.Id, accelerate, "blue-salt-2"));
        table.Service.RevealOrder(table.MatchId, new RevealOrderRequest(table.OwnerToken, table.BlueLead.Id, accelerate, "blue-salt-2"));
        table.Service.RevealOrder(table.MatchId, new RevealOrderRequest(table.OpponentToken, table.RedLead.Id, Drift, "red-salt"));
        table.Service.RevealOrder(table.MatchId, new RevealOrderRequest(table.OwnerToken, table.BlueEscort.Id, Drift, "escort-salt"));

        var firing = TestFlow.FinishMovement(table.Service, table.MatchId, table.OwnerToken);
        Assert.Equal("Firing", firing.Phase);
    }

    [Fact]
    public void FailedReveal_CannotBeRelockedOnceAnyOrderIsPublic()
    {
        // The whole point of locking an order in advance is that it is chosen without knowing what
        // the other side chose. A player controls whether their own reveal fails - they need only
        // reveal with the wrong salt - so if a failure bought a fresh plot, the sequence would be:
        // fail on purpose, read every opponent order and its resolved movement out of the snapshot,
        // then re-lock knowing exactly where every enemy ship will end up. That has to be refused.
        var table = TestMatch.Create();
        table.MarkBothReady();
        var accelerate = new MovementOrder(1, 0, TurnDirection.None);
        table.Service.CommitOrder(table.MatchId, new CommitOrderRequest(table.OwnerToken, table.BlueLead.Id, accelerate, "blue-salt"));
        table.Service.CommitOrder(table.MatchId, new CommitOrderRequest(table.OwnerToken, table.BlueEscort.Id, Drift, "escort-salt"));
        table.Service.CommitOrder(table.MatchId, new CommitOrderRequest(table.OpponentToken, table.RedLead.Id, Drift, "red-salt"));

        var opponentRevealed = table.Service.RevealOrder(table.MatchId, new RevealOrderRequest(table.OpponentToken, table.RedLead.Id, Drift, "red-salt"));
        Assert.Contains(opponentRevealed.RevealedOrders, order => order.ShipId == table.RedLead.Id);

        // Blue now reveals something other than what it locked, having seen Red's plot.
        var mismatched = table.Service.RevealOrder(table.MatchId, new RevealOrderRequest(table.OwnerToken, table.BlueLead.Id, Drift, "blue-salt"));

        // The order is gone rather than pending: an order that cannot be proved, once other orders
        // are on the table, is an order that was not given. The ship holds course like any
        // unordered ship, which settles the turn instead of deadlocking it.
        var status = mismatched.OrderStatuses.Single(entry => entry.ShipId == table.BlueLead.Id);
        Assert.False(status.IsCommitted);
        Assert.False(status.IsRevealed);
        Assert.Contains(mismatched.MatchLog, entry => entry.Message.Contains("holds course and speed", StringComparison.OrdinalIgnoreCase));

        // And it cannot be re-plotted with what it just learned.
        var refused = Assert.Throws<InvalidOperationException>(() =>
            table.Service.CommitOrder(table.MatchId, new CommitOrderRequest(
                table.OwnerToken, table.BlueLead.Id, accelerate, "blue-salt-2")));
        Assert.Contains("re-locked", refused.Message, StringComparison.OrdinalIgnoreCase);

        // The turn still finishes.
        table.Service.RevealOrder(table.MatchId, new RevealOrderRequest(table.OwnerToken, table.BlueEscort.Id, Drift, "escort-salt"));
        var firing = TestFlow.FinishMovement(table.Service, table.MatchId, table.OwnerToken);
        Assert.Equal("Firing", firing.Phase);
    }

    [Fact]
    public void CommitOrder_UsesThrustLeftAfterDriveDamage()
    {
        var table = TestMatch.Create();
        table.MarkBothReady();
        // Blue Lead has thrust 4; three drive hits leave 1 thrust point.
        table.Service.UpdateShipDamage(table.BlueLead.Id, new UpdateShipDamageRequest(table.OwnerToken, 0, 0, 0, 3, 0));

        var overspend = Assert.Throws<InvalidOperationException>(() =>
            table.Service.CommitOrder(table.MatchId, new CommitOrderRequest(
                table.OwnerToken,
                table.BlueLead.Id,
                new MovementOrder(2, 0, TurnDirection.None),
                "blue-salt")));
        Assert.Contains("thrust", overspend.Message, StringComparison.OrdinalIgnoreCase);

        var locked = table.Service.CommitOrder(table.MatchId, new CommitOrderRequest(
            table.OwnerToken,
            table.BlueLead.Id,
            new MovementOrder(1, 0, TurnDirection.None),
            "blue-salt"));
        Assert.True(locked.OrderStatuses.Single(status => status.ShipId == table.BlueLead.Id).IsCommitted);
    }

    [Fact]
    public void AdvanceTurn_DiscardsOrdersForShipsDestroyedBeforeMovement()
    {
        var table = TestMatch.Create();
        table.MarkBothReady();
        table.Service.CommitOrder(table.MatchId, new CommitOrderRequest(table.OwnerToken, table.BlueLead.Id, Drift, "blue-salt"));
        table.Service.CommitOrder(table.MatchId, new CommitOrderRequest(table.OwnerToken, table.BlueEscort.Id, new MovementOrder(2, 0, TurnDirection.None), "escort-salt"));
        table.Service.CommitOrder(table.MatchId, new CommitOrderRequest(table.OpponentToken, table.RedLead.Id, Drift, "red-salt"));
        table.Service.RevealOrder(table.MatchId, new RevealOrderRequest(table.OwnerToken, table.BlueLead.Id, Drift, "blue-salt"));
        table.Service.RevealOrder(table.MatchId, new RevealOrderRequest(table.OwnerToken, table.BlueEscort.Id, new MovementOrder(2, 0, TurnDirection.None), "escort-salt"));
        table.Service.UpdateShipDamage(table.BlueEscort.Id, new UpdateShipDamageRequest(table.OwnerToken, table.BlueEscort.HullMax, 0, 0, 0, 0));
        table.Service.RevealOrder(table.MatchId, new RevealOrderRequest(table.OpponentToken, table.RedLead.Id, Drift, "red-salt"));

        var firing = TestFlow.FinishMovement(table.Service, table.MatchId, table.OwnerToken);

        var wreck = firing.Ships.Single(ship => ship.Id == table.BlueEscort.Id);
        Assert.Equal(table.BlueEscort.CurrentVelocity, wreck.CurrentVelocity);
        Assert.Contains(firing.MatchLog, entry => entry.Message.Contains("destroyed before movement", StringComparison.OrdinalIgnoreCase));
    }

    [Fact]
    public void DestroyedShips_DoNotBlockLockAndRevealGates()
    {
        var table = TestMatch.Create();
        table.MarkBothReady();
        var wreckSnapshot = table.Service.UpdateShipDamage(table.BlueEscort.Id, new UpdateShipDamageRequest(
            table.OwnerToken,
            table.BlueEscort.HullMax,
            0,
            0,
            0,
            0));
        Assert.True(wreckSnapshot.Ships.Single(ship => ship.Id == table.BlueEscort.Id).IsDestroyed);

        var wreckOrder = Assert.Throws<InvalidOperationException>(() =>
            table.Service.CommitOrder(table.MatchId, new CommitOrderRequest(table.OwnerToken, table.BlueEscort.Id, Drift, "wreck-salt")));
        Assert.Contains("destroyed", wreckOrder.Message, StringComparison.OrdinalIgnoreCase);

        table.Service.CommitOrder(table.MatchId, new CommitOrderRequest(table.OwnerToken, table.BlueLead.Id, Drift, "blue-salt"));
        var locked = table.Service.CommitOrder(table.MatchId, new CommitOrderRequest(table.OpponentToken, table.RedLead.Id, Drift, "red-salt"));
        Assert.Equal("OrdersLocked", locked.Phase);

        table.Service.RevealOrder(table.MatchId, new RevealOrderRequest(table.OwnerToken, table.BlueLead.Id, Drift, "blue-salt"));
        var revealed = table.Service.RevealOrder(table.MatchId, new RevealOrderRequest(table.OpponentToken, table.RedLead.Id, Drift, "red-salt"));
        Assert.Equal("Firing", revealed.Phase);

        Assert.Equal("OrderEntry", table.Service.AdvanceTurn(table.MatchId, table.OwnerToken).Phase);
    }

    [Fact]
    public void FireWeapon_RejectsDestroyedAttackerAndDestroyedTarget()
    {
        var table = TestMatch.Create();
        table.MarkBothReady();
        table.Service.CommitOrder(table.MatchId, new CommitOrderRequest(table.OwnerToken, table.BlueLead.Id, Drift, "blue-salt"));
        table.Service.CommitOrder(table.MatchId, new CommitOrderRequest(table.OwnerToken, table.BlueEscort.Id, Drift, "escort-salt"));
        table.Service.CommitOrder(table.MatchId, new CommitOrderRequest(table.OpponentToken, table.RedLead.Id, Drift, "red-salt"));
        table.Service.RevealOrder(table.MatchId, new RevealOrderRequest(table.OwnerToken, table.BlueLead.Id, Drift, "blue-salt"));
        table.Service.RevealOrder(table.MatchId, new RevealOrderRequest(table.OwnerToken, table.BlueEscort.Id, Drift, "escort-salt"));
        table.Service.RevealOrder(table.MatchId, new RevealOrderRequest(table.OpponentToken, table.RedLead.Id, Drift, "red-salt"));
        TestFlow.FinishMovement(table.Service, table.MatchId, table.OwnerToken);

        table.Service.UpdateShipDamage(table.RedLead.Id, new UpdateShipDamageRequest(table.OpponentToken, table.RedLead.HullMax, 0, 0, 0, 0));
        var deadTarget = Assert.Throws<InvalidOperationException>(() =>
            table.Service.FireWeapon(table.MatchId, new FireWeaponRequest(table.OwnerToken, table.BlueLead.Id, table.RedLead.Id, table.BlueWeaponId, 6)));
        Assert.Contains("already destroyed", deadTarget.Message, StringComparison.OrdinalIgnoreCase);

        table.Service.UpdateShipDamage(table.RedLead.Id, new UpdateShipDamageRequest(table.OpponentToken, 0, 0, 0, 0, 0));
        table.Service.UpdateShipDamage(table.BlueLead.Id, new UpdateShipDamageRequest(table.OwnerToken, table.BlueLead.HullMax, 0, 0, 0, 0));
        var deadAttacker = Assert.Throws<InvalidOperationException>(() =>
            table.Service.FireWeapon(table.MatchId, new FireWeaponRequest(table.OwnerToken, table.BlueLead.Id, table.RedLead.Id, table.BlueWeaponId, 6)));
        Assert.Contains("cannot fire", deadAttacker.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void CreateShip_WithForeignHomeCarrierId_ImportsAsUnassignedInsteadOfFailing()
    {
        var table = TestMatch.Create();

        var snapshot = table.Service.CreateShip(table.BlueFleetId, new CreateShipRequest(
            table.OwnerToken,
            "Alpha Wing",
            "Fighter Group",
            6,
            12,
            1,
            6,
            0,
            IconKey: "fighter-group",
            FighterEnduranceMax: 6,
            FighterMaxRange: 24,
            HomeCarrierShipId: Guid.NewGuid()));

        var fighter = snapshot.Ships.Single(ship => ship.Name == "Alpha Wing");
        Assert.Null(fighter.HomeCarrierShipId);
        Assert.Equal("Airborne", table.Service.UpdateFighterOperations(fighter.Id, new UpdateFighterOperationsRequest(
            table.OwnerToken,
            "Airborne",
            0,
            6,
            24)).Ships.Single(ship => ship.Id == fighter.Id).FighterStatus);
    }

    [Fact]
    public void BlankDisplayTextFallsBackInsteadOfCreatingNamelessRecords()
    {
        var service = new InMemoryMatchService();
        var owner = service.CreateMatch(new CreateMatchRequest("   ", "  ", 72, 48, Rules: TestRules.Invented));
        var joined = service.JoinMatch(new JoinMatchRequest(owner.JoinCode, ""));
        var snapshot = service.CreateFleet(owner.MatchId, new CreateFleetRequest(owner.ParticipantToken, "  ", null));
        var fleet = snapshot.Fleets.Single(f => f.OwnerParticipantId == owner.ParticipantId);
        var withShip = service.CreateShip(fleet.Id, new CreateShipRequest(
            owner.ParticipantToken,
            "  ",
            "  ",
            4,
            0,
            1,
            10,
            0));

        Assert.Equal("Admiral", withShip.Participants.Single(p => p.Id == owner.ParticipantId).DisplayName);
        Assert.Equal("Player", withShip.Participants.Single(p => p.Id == joined.ParticipantId).DisplayName);
        Assert.Equal("Fleet", fleet.Name);
        Assert.Equal("Unnamed Ship", withShip.Ships.Single().Name);
        Assert.Null(withShip.Ships.Single().ClassName);
    }

    [Fact]
    public void CreateShip_ClampsThrustRatingToTheSupportedRange()
    {
        var table = TestMatch.Create();

        var snapshot = table.Service.CreateShip(table.BlueFleetId, new CreateShipRequest(
            table.OwnerToken,
            "Overthrust",
            "Cruiser",
            9999,
            0,
            1,
            12,
            0));

        Assert.Equal(20, snapshot.Ships.Single(ship => ship.Name == "Overthrust").ThrustRating);
    }

    [Fact]
    public void IsMatchParticipant_AcceptsIssuedTokensAndRejectsOthers()
    {
        var table = TestMatch.Create();

        Assert.True(table.Service.IsMatchParticipant(table.MatchId, table.OwnerToken));
        Assert.True(table.Service.IsMatchParticipant(table.MatchId, table.OpponentToken));
        Assert.False(table.Service.IsMatchParticipant(table.MatchId, "not-a-token"));
        Assert.False(table.Service.IsMatchParticipant(table.MatchId, string.Empty));
        Assert.False(table.Service.IsMatchParticipant(Guid.NewGuid(), table.OwnerToken));
    }

    [Fact]
    public void AnEarlyTapOfFinishedPlotting_CanBeTakenBackWhileTheOtherAdmiralIsStillPlotting()
    {
        var table = TestMatch.Create();
        table.MarkBothReady();

        // Tapped before writing a single order, which is what a fat finger on a tablet at the table
        // does. This used to stand until the turn had been played out, and the ship drifted for it.
        var declared = table.Service.DeclareOrdersComplete(
            table.MatchId, new DeclareOrdersCompleteRequest(table.OwnerToken));
        Assert.True(declared.Participants.Single(p => p.DisplayName == "Blue Admiral").OrdersComplete);
        Assert.Equal("OrderEntry", declared.Phase);

        var withdrawn = table.Service.DeclareOrdersComplete(
            table.MatchId, new DeclareOrdersCompleteRequest(table.OwnerToken, Complete: false));

        Assert.False(withdrawn.Participants.Single(p => p.DisplayName == "Blue Admiral").OrdersComplete);
        Assert.Equal("OrderEntry", withdrawn.Phase);
        Assert.Contains(withdrawn.MatchLog, entry => entry.Message.Contains("Blue Admiral is plotting again", StringComparison.Ordinal));

        // And the order that should have been written the first time still lands.
        var ordered = table.Service.CommitOrder(table.MatchId, new CommitOrderRequest(
            table.OwnerToken, table.BlueLead.Id, new MovementOrder(2, 0, TurnDirection.None), "blue-salt"));
        Assert.True(ordered.OrderStatuses.Single(status => status.ShipId == table.BlueLead.Id).IsCommitted);
    }

    [Fact]
    public void OncePlottingIsClosedForEveryone_ItIsNoLongerOneAdmiralsToReopen()
    {
        var table = TestMatch.Create();
        table.MarkBothReady();
        table.Service.CommitOrder(table.MatchId, new CommitOrderRequest(
            table.OwnerToken, table.BlueLead.Id, new MovementOrder(1, 0, TurnDirection.None), "blue-salt"));

        table.Service.DeclareOrdersComplete(table.MatchId, new DeclareOrdersCompleteRequest(table.OwnerToken));
        var closed = table.Service.DeclareOrdersComplete(table.MatchId, new DeclareOrdersCompleteRequest(table.OpponentToken));
        Assert.Equal("OrdersLocked", closed.Phase);

        // The last declaration seals the turn. Taking one back now would re-open orders the other
        // side has already committed to, so it is the table's business and not one player's.
        var refused = Assert.Throws<InvalidOperationException>(() => table.Service.DeclareOrdersComplete(
            table.MatchId, new DeclareOrdersCompleteRequest(table.OwnerToken, Complete: false)));

        Assert.Contains("sealed", refused.Message, StringComparison.OrdinalIgnoreCase);
    }

    private static MovementOrder Drift => new(0, 0, TurnDirection.None);

    private sealed record TestMatch(
        InMemoryMatchService Service,
        Guid MatchId,
        string OwnerToken,
        string OpponentToken,
        Guid BlueFleetId,
        ShipDto BlueLead,
        ShipDto BlueEscort,
        ShipDto RedLead,
        Guid BlueWeaponId)
    {
        public static TestMatch Create()
        {
            var service = new InMemoryMatchService();
            var owner = service.CreateMatch(new CreateMatchRequest("Blue Admiral", "Turn Flow Test", Rules: TestRules.Invented));
            var opponent = service.JoinMatch(new JoinMatchRequest(owner.JoinCode, "Red Admiral"));
            var blueFleet = service.CreateFleet(owner.MatchId, new CreateFleetRequest(owner.ParticipantToken, "Blue", "Test"))
                .Fleets.Single(fleet => fleet.OwnerParticipantId == owner.ParticipantId);
            var redFleet = service.CreateFleet(owner.MatchId, new CreateFleetRequest(opponent.ParticipantToken, "Red", "Test"))
                .Fleets.Single(fleet => fleet.OwnerParticipantId == opponent.ParticipantId);
            var blueWeaponId = Guid.NewGuid();

            var blueLead = service.CreateShip(blueFleet.Id, new CreateShipRequest(
                owner.ParticipantToken,
                "Blue Lead",
                "Cruiser",
                4,
                0,
                1,
                12,
                0,
                StartX: 18,
                StartY: 24,
                Weapons: [new WeaponMountDto(blueWeaponId, "Class-3 Beam", 3, 24, [.. FiringArcs.Firable])])).Ships.Single(ship => ship.Name == "Blue Lead");
            var blueEscort = service.CreateShip(blueFleet.Id, new CreateShipRequest(
                owner.ParticipantToken,
                "Blue Escort",
                "Escort",
                6,
                0,
                1,
                6,
                0,
                StartX: 20,
                StartY: 24)).Ships.Single(ship => ship.Name == "Blue Escort");
            var redLead = service.CreateShip(redFleet.Id, new CreateShipRequest(
                opponent.ParticipantToken,
                "Red Lead",
                "Destroyer",
                4,
                0,
                7,
                10,
                0,
                StartX: 22,
                StartY: 24)).Ships.Single(ship => ship.Name == "Red Lead");

            return new TestMatch(
                service,
                owner.MatchId,
                owner.ParticipantToken,
                opponent.ParticipantToken,
                blueFleet.Id,
                blueLead,
                blueEscort,
                redLead,
                blueWeaponId);
        }

        public void MarkBothReady()
        {
            Service.SetReady(MatchId, OwnerToken, true);
            Service.SetReady(MatchId, OpponentToken, true);
            var snapshot = TestFlow.StartBattle(Service, MatchId, OwnerToken);
            Assert.Equal("OrderEntry", snapshot.Phase);
        }
    }
}
