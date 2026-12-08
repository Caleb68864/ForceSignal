using ForceSignal.Application;
using ForceSignal.Application.Ground;
using ForceSignal.Contracts.Ground;
using ForceSignal.TestSupport;

namespace ForceSignal.Application.Tests;

public sealed class GroundRosterServiceTests
{
    [Fact]
    public void Test04_StarGruntRemoveAndReplaceAreStoredAndReloaded()
    {
        var store = new MemoryStore();
        var service = new StarGruntGameService(null, store);
        var game = service.CreateGame(StarGruntTestProfile.CreateGame("Test table")).GameId;
        service.AddUnit(game, Squad("alpha", "Old", "blue"));
        service.AddUnit(game, Squad("bravo", "Bravo", "red"));

        var replaced = service.ReplaceUnit(game, "alpha", Squad("ignored", "New", "blue") with { QualityDie = 12 });

        Assert.Equal("alpha", Assert.Single(replaced.Units, unit => unit.Id == "alpha").Id);
        Assert.Equal("New", replaced.Units.Single(unit => unit.Id == "alpha").Name);
        Assert.Equal(12, replaced.Units.Single(unit => unit.Id == "alpha").QualityDie);
        Assert.Equal(replaced.Units.Single(unit => unit.Id == "alpha").FullStrength, replaced.Units.Single(unit => unit.Id == "alpha").Figures.Count);
        var reloaded = new StarGruntGameService(null, store).GetSnapshot(game);
        Assert.Equal("New", reloaded.Units.Single(unit => unit.Id == "alpha").Name);
        Assert.Equal(12, reloaded.Units.Single(unit => unit.Id == "alpha").QualityDie);
        Assert.Single(service.RemoveUnit(game, "bravo").Units);
    }

    [Fact]
    public void Test05_DirtsideRemoveAndReplaceAreStoredAndReloaded()
    {
        var store = new MemoryStore();
        var service = new DirtsideGameService(null, store);
        var game = service.CreateGame(DirtsideTestProfile.CreateGame("Test table")).GameId;
        service.AddPlatoon(game, Platoon("alpha", "Old", "blue"));
        service.AddPlatoon(game, Platoon("bravo", "Bravo", "red"));

        var replaced = service.ReplacePlatoon(game, "alpha", Platoon("ignored", "New", "blue"));

        Assert.Equal("alpha", replaced.Units.Single(unit => unit.Id == "alpha").Id);
        Assert.Equal("New", replaced.Units.Single(unit => unit.Id == "alpha").Name);
        var reloaded = new DirtsideGameService(null, store).GetSnapshot(game);
        Assert.Equal("New", reloaded.Units.Single(unit => unit.Id == "alpha").Name);
        Assert.Single(service.RemovePlatoon(game, "bravo").Units);
    }

    [Fact]
    public void Test06_BothEnginesRefuseAfterTheFirstTurnOpens()
    {
        var star = new StarGruntGameService();
        var starGame = star.CreateGame(StarGruntTestProfile.CreateGame("Test table")).GameId;
        star.AddUnit(starGame, Squad("alpha", "Alpha", "blue"));
        star.AddUnit(starGame, Squad("bravo", "Bravo", "red"));
        star.BeginTurn(starGame);
        Assert.Throws<InvalidOperationException>(() => star.RemoveUnit(starGame, "alpha"));
        Assert.Throws<InvalidOperationException>(() => star.ReplaceUnit(starGame, "alpha", Squad("alpha", "Changed", "blue")));

        var dirt = new DirtsideGameService();
        var dirtGame = dirt.CreateGame(DirtsideTestProfile.CreateGame("Test table")).GameId;
        dirt.AddPlatoon(dirtGame, Platoon("alpha", "Alpha", "blue"));
        dirt.AddPlatoon(dirtGame, Platoon("bravo", "Bravo", "red"));
        dirt.BeginTurn(dirtGame);
        Assert.Throws<InvalidOperationException>(() => dirt.RemovePlatoon(dirtGame, "alpha"));
        Assert.Throws<InvalidOperationException>(() => dirt.ReplacePlatoon(dirtGame, "alpha", Platoon("alpha", "Changed", "blue")));
    }

    [Fact]
    public void Test07_AFailedReplaceLeavesTheGameAsItWas()
    {
        var star = new StarGruntGameService();
        var game = star.CreateGame(StarGruntTestProfile.CreateGame("Test table")).GameId;
        star.AddUnit(game, Squad("alpha", "Alpha", "blue"));
        star.AddUnit(game, Squad("charlie", "Charlie", "blue"));
        star.AddUnit(game, Squad("bravo", "Bravo", "red"));
        var before = star.GetSnapshot(game).Version;
        Assert.Throws<InvalidOperationException>(() => star.ReplaceUnit(game, "alpha", Squad("x", "Third side", "green")));
        Assert.Throws<InvalidOperationException>(() => star.ReplaceUnit(game, "alpha", Squad("x", "Bad leadership", "blue") with { LeadershipValue = 99 }));
        Assert.Equal(before, star.GetSnapshot(game).Version);
        Assert.Equal("Alpha", star.GetSnapshot(game).Units.Single(unit => unit.Id == "alpha").Name);
    }

    [Fact]
    public void Test08_UnknownUnitIsNotFound()
    {
        var star = new StarGruntGameService();
        var starGame = star.CreateGame(StarGruntTestProfile.CreateGame("Test table")).GameId;
        var dirt = new DirtsideGameService();
        var dirtGame = dirt.CreateGame(DirtsideTestProfile.CreateGame("Test table")).GameId;
        Assert.Throws<NotFoundException>(() => star.RemoveUnit(starGame, "missing"));
        Assert.Throws<NotFoundException>(() => star.ReplaceUnit(starGame, "missing", Squad("x", "X", "blue")));
        Assert.Throws<NotFoundException>(() => dirt.RemovePlatoon(dirtGame, "missing"));
        Assert.Throws<NotFoundException>(() => dirt.ReplacePlatoon(dirtGame, "missing", Platoon("x", "X", "blue")));
    }

    private static AddStarGruntUnitRequest Squad(string id, string name, string side) => new(id, name, side, "Squad", 8, 3,
        [new StarGruntFigureDto(6), new StarGruntFigureDto(6)], [new StarGruntWeaponDto("Invented weapon", 8)]);

    private static AddDirtsidePlatoonRequest Platoon(string id, string name, string side) => new(id, name, side, "Armour", false,
        [new DirtsideElementDto("element", "Vehicle", "Enhanced", 2, 3, 12, [])], QualityDie: "D8", LeadershipValue: 3);
}
