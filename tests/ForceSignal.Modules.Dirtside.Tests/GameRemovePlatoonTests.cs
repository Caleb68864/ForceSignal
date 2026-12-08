using ForceSignal.Modules.GroundCombat.Sequence;
using ForceSignal.Modules.Dirtside.Game;

namespace ForceSignal.Modules.Dirtside.Tests;

public sealed class GameRemovePlatoonTests
{
    [Fact]
    public void Test03_PlatoonRemovalWorksAndIsRefusedAfterTurnOne()
    {
        var game = GameFixtures.TwoPlatoonGame();
        var reduced = game.WithoutUnit(GameFixtures.Bravo);
        Assert.Single(reduced.Units);
        Assert.False(reduced.Statuses.ContainsKey(GameFixtures.Bravo));
        var begun = game.BeginTurn().Value!;
        Assert.Throws<InvalidOperationException>(() => begun.WithoutUnit(GameFixtures.Bravo));
    }
}
