using ForceSignal.Modules.GroundCombat.Sequence;
using ForceSignal.Modules.StarGrunt.Game;

namespace ForceSignal.Modules.StarGrunt.Tests;

public sealed class GameRemoveUnitTests
{
    [Fact]
    public void Test01_RemovingAUnitRebuildsTheRosterAndSession()
    {
        var reduced = GameFixtures.TwoSquadGame().WithoutUnit(GameFixtures.Bravo);
        Assert.Single(reduced.Units);
        Assert.False(reduced.Statuses.ContainsKey(GameFixtures.Bravo));
        Assert.Empty(reduced.Session.Sides);
        var added = reduced.WithUnit(GameFixtures.Squad(new("charlie"), "Charlie", new("green")));
        Assert.Equal(2, added.Units.Count);
    }

    [Fact]
    public void Test02_RemoveIsRefusedOnceTurnOneHasBegun()
    {
        var game = GameFixtures.TwoSquadGame().BeginTurn().Value!;
        var error = Assert.Throws<InvalidOperationException>(() => game.WithoutUnit(GameFixtures.Bravo));
        Assert.Contains("has begun", error.Message);
        Assert.Throws<ArgumentException>(() => game.WithoutUnit(new("missing")));
    }
}
