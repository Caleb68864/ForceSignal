using System.Text.Json;
using ForceSignal.Application.Ground;
using ForceSignal.Application.Matches;
using ForceSignal.Contracts.Ground;
using ForceSignal.TestSupport;

namespace ForceSignal.Application.Tests;

public sealed class GroundConcludeTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    [Fact]
    public void Test01_EndingSetsTheConclusionOnTheSnapshot()
    {
        var service = new StarGruntGameService();
        var game = service.CreateGame(new CreateStarGruntGameRequest("Test game")).GameId;
        var result = service.EndGame(game, new EndGroundGameRequest("Blue's phone"));
        Assert.Equal("Blue's phone", result.Concluded!.ConcludedBy);
    }

    [Fact]
    public void Test02_EndingSetsTheConclusionOnTheSnapshotDirtside()
    {
        var service = new DirtsideGameService();
        var game = service.CreateGame(DirtsideTestProfile.CreateGame("Test game")).GameId;
        Assert.NotNull(service.EndGame(game, new EndGroundGameRequest("Red's phone")).Concluded);
    }

    [Fact]
    public void Test03_EveryCommandIsRefusedAfterTheEnd()
    {
        var service = new StarGruntGameService();
        var game = service.CreateGame(new CreateStarGruntGameRequest("Test game")).GameId;
        service.EndGame(game, new EndGroundGameRequest("phone"));
        Assert.Contains("was ended", Assert.Throws<InvalidOperationException>(() => service.BeginTurn(game)).Message);
        // Invented fixture fields only; AddUnit is refused before the engine reads them.
        var unit = new AddStarGruntUnitRequest("x", "x", "blue", "Squad", 6, 1, [], []);
        Assert.Contains("was ended", Assert.Throws<InvalidOperationException>(() => service.AddUnit(game, unit)).Message);
        Assert.Contains("was ended", Assert.Throws<InvalidOperationException>(() => service.RemoveUnit(game, "x")).Message);
        Assert.Contains("was ended", Assert.Throws<InvalidOperationException>(() => service.ReplaceUnit(game, "x", unit)).Message);
        Assert.Contains("was ended", Assert.Throws<InvalidOperationException>(() => service.SetProfile(game, new SetStarGruntProfileRequest(null))).Message);
        Assert.Contains("was ended", Assert.Throws<InvalidOperationException>(() => service.EndTurn(game)).Message);
        Assert.NotNull(service.GetSnapshot(game));
    }

    [Fact]
    public void Test04_EveryCommandIsRefusedAfterTheEndDirtside()
    {
        var service = new DirtsideGameService();
        var game = service.CreateGame(DirtsideTestProfile.CreateGame("Test game")).GameId;
        service.EndGame(game, new EndGroundGameRequest("phone"));
        Assert.Contains("was ended", Assert.Throws<InvalidOperationException>(() => service.BeginTurn(game)).Message);
        Assert.Contains("was ended", Assert.Throws<InvalidOperationException>(() => service.AddPlatoon(game, DirtsideGameServiceTests.Platoon("x", "x", "blue"))).Message);
        Assert.Contains("was ended", Assert.Throws<InvalidOperationException>(() => service.RemovePlatoon(game, "x")).Message);
        Assert.Contains("was ended", Assert.Throws<InvalidOperationException>(() => service.ReplacePlatoon(game, "x", DirtsideGameServiceTests.Platoon("x", "x", "blue"))).Message);
        Assert.Contains("was ended", Assert.Throws<InvalidOperationException>(() => service.SetProfile(game, new SetDirtsideProfileRequest(null))).Message);
        Assert.Contains("was ended", Assert.Throws<InvalidOperationException>(() => service.EndTurn(game)).Message);
        Assert.NotNull(service.GetSnapshot(game));
    }

    [Fact]
    public void Test05_AConclusionSurvivesReloadStarGrunt()
    {
        var store = new MemoryStore();
        var service = new StarGruntGameService(null, store);
        var game = service.CreateGame(new CreateStarGruntGameRequest("Test game")).GameId;
        service.EndGame(game, new EndGroundGameRequest("device"));
        Assert.Equal("device", new StarGruntGameService(null, store).GetSnapshot(game).Concluded!.ConcludedBy);
    }

    [Fact]
    public void Test06_AConclusionSurvivesReloadDirtside()
    {
        var store = new MemoryStore();
        var service = new DirtsideGameService(null, store);
        var game = service.CreateGame(DirtsideTestProfile.CreateGame("Test game")).GameId;
        service.EndGame(game, new EndGroundGameRequest("device"));
        Assert.Equal("device", new DirtsideGameService(null, store).GetSnapshot(game).Concluded!.ConcludedBy);
    }

    [Fact]
    public void Test07_EndingTwiceIsRefused()
    {
        var service = new StarGruntGameService();
        var game = service.CreateGame(new CreateStarGruntGameRequest("Test game")).GameId;
        service.EndGame(game, new EndGroundGameRequest("device"));
        Assert.Equal("This game has already been ended.", Assert.Throws<InvalidOperationException>(() => service.EndGame(game, new EndGroundGameRequest())).Message);
    }

    [Fact]
    public void Test08_ABlankDeviceLabelBecomesADefaultAndALongOneIsTruncated()
    {
        var service = new StarGruntGameService();
        var blank = service.CreateGame(new CreateStarGruntGameRequest("Blank")).GameId;
        Assert.Equal("a device", service.EndGame(blank, new EndGroundGameRequest(" ")).Concluded!.ConcludedBy);
        var longLabel = service.CreateGame(new CreateStarGruntGameRequest("Long")).GameId;
        Assert.Equal(120, service.EndGame(longLabel, new EndGroundGameRequest(new string('x', 200))).Concluded!.ConcludedBy.Length);
    }

    [Fact]
    public void Test09_NoWinnerIsComputed()
    {
        var service = new StarGruntGameService();
        var game = service.CreateGame(new CreateStarGruntGameRequest("Test game")).GameId;
        var names = JsonDocument.Parse(JsonSerializer.Serialize(service.EndGame(game, new EndGroundGameRequest("device")), JsonOptions))
            .RootElement.EnumerateObject().Select(property => property.Name).ToArray();
        Assert.DoesNotContain(names, name => name is "winner" or "victor" or "result");
    }

    [Fact]
    public void Test10_AGameThatIsNotConcludedStoresExactlyWhatItDidBefore()
    {
        var store = new MemoryStore();
        var service = new StarGruntGameService(null, store);
        service.CreateGame(new CreateStarGruntGameRequest("Test game"));
        using var row = JsonDocument.Parse(store.LoadAll().Single().State);
        Assert.False(row.RootElement.TryGetProperty("settings", out _));
    }
}
