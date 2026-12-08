using ForceSignal.Application.Ground;
using ForceSignal.Contracts.Ground;
using ForceSignal.TestSupport;
using ForceSignal.Modules.StarGrunt.Sequence;

namespace ForceSignal.Application.Tests;

public sealed class GroundProfileAfterCreateTests
{
    [Fact]
    public void Test01_AGameCanBeCreatedWithNoProfileAtAll()
    {
        var star = new StarGruntGameService().CreateGame(new CreateStarGruntGameRequest("Test"));
        var dirt = new DirtsideGameService().CreateGame(new CreateDirtsideGameRequest("Test"));
        Assert.Empty(star.Snapshot.Profile!.BandWidths!);
        Assert.Null(star.Snapshot.Profile.EffectiveBands);
        Assert.Empty(dirt.Snapshot.Profile!.FireControl!);
        Assert.Null(dirt.Snapshot.Profile.LowestLeadershipValue);
    }

    [Fact]
    public void Test02_StarGruntProfileCanBeSetAtTurnZeroAndIsUsed()
    {
        var service = new StarGruntGameService();
        var game = service.CreateGame(new CreateStarGruntGameRequest("Test"));
        // Invented test profile values only; they are not a rules reference.
        var entered = new StarGruntRulesProfileDto([new StarGruntBandWidthDto(8, 7)], [], EffectiveBands: 2, SoftCoverShift: 1,
            LowestLeadershipValue: 1, HighestLeadershipValue: 3);
        var result = service.SetProfile(game.GameId, new SetStarGruntProfileRequest(entered));
        Assert.Equal(2, result.Profile!.EffectiveBands);
        service.AddUnit(game.GameId, new AddStarGruntUnitRequest("alpha", "Alpha", "blue", "Squad", 8, 2,
            [new StarGruntFigureDto(6)], [new StarGruntWeaponDto("Rifles", 10)]));
        service.AddUnit(game.GameId, new AddStarGruntUnitRequest("bravo", "Bravo", "red", "Squad", 8, 2,
            [new StarGruntFigureDto(6)], []));
        service.BeginTurn(game.GameId);
        service.ChooseFirstActivator(game.GameId, new ChooseFirstActivatorRequest("blue", TakeIt: true));
        service.BeginActivation(game.GameId, new BeginStarGruntActivationRequest("blue", "alpha"));
        var refusal = Assert.Throws<InvalidOperationException>(() => service.Fire(game.GameId,
            new StarGruntFireRequest("alpha", "bravo", "Rifles", 10, [], 9, "Soft")));
        Assert.Contains("range die", refusal.Message, StringComparison.OrdinalIgnoreCase);
        Assert.DoesNotContain("range band is for D8 troops", refusal.Message, StringComparison.OrdinalIgnoreCase);
    }

    [Fact]
    public void Test03_DirtsideProfileAndChitPotCanBeSetAtTurnZero()
    {
        var service = new DirtsideGameService();
        var game = service.CreateGame(new CreateDirtsideGameRequest("Test"));
        // Invented range values only; they are not a Dirtside rules reference.
        var profile = new DirtsideRulesProfileDto(LowestLeadershipValue: 2, HighestLeadershipValue: 5);
        // Invented test count only; it is not a Dirtside rule value.
        var pot = new DirtsideChitPotDto([new DirtsideNumericalChitsDto("Red", 4, 1)], []);
        var result = service.SetProfile(game.GameId, new SetDirtsideProfileRequest(profile, pot));
        Assert.Equal(2, result.Profile!.LowestLeadershipValue);
        Assert.Equal(5, result.Profile.HighestLeadershipValue);
        Assert.Equal(pot.Numericals, result.ChitPot!.Numericals);
        Assert.False(result.ChitPot.IsBuiltInDefaultGuess);
    }

    [Fact]
    public void Test04_SettingNullClearsTheProfile()
    {
        var service = new StarGruntGameService();
        // Invented test profile values only; they are not a rules reference.
        var game = service.CreateGame(new CreateStarGruntGameRequest("Test", new StarGruntRulesProfileDto([], [], EffectiveBands: 2)));
        Assert.Equal(2, game.Snapshot.Profile!.EffectiveBands);
        var cleared = service.SetProfile(game.GameId, new SetStarGruntProfileRequest(null)).Profile!;
        Assert.Empty(cleared.BandWidths!);
        Assert.Null(cleared.EffectiveBands);

        var dirt = new DirtsideGameService();
        // Invented range values only; they are not a Dirtside rules reference.
        var dirtGame = dirt.CreateGame(new CreateDirtsideGameRequest("Test", Profile: new DirtsideRulesProfileDto(LowestLeadershipValue: 2, HighestLeadershipValue: 5)));
        Assert.Equal(2, dirtGame.Snapshot.Profile!.LowestLeadershipValue);
        var dirtCleared = dirt.SetProfile(dirtGame.GameId, new SetDirtsideProfileRequest(null)).Profile!;
        Assert.Null(dirtCleared.LowestLeadershipValue);
        Assert.Null(dirtCleared.HighestLeadershipValue);
    }

    [Fact]
    public void Test05_BothEnginesRefuseAfterTheFirstTurnOpens()
    {
        var star = new StarGruntGameService();
        var sg = star.CreateGame(new CreateStarGruntGameRequest("Test", new StarGruntRulesProfileDto([], [], LowestLeadershipValue: 1, HighestLeadershipValue: 9)));
        star.AddUnit(sg.GameId, new AddStarGruntUnitRequest("a", "Anvil", "blue", "Squad", 8, 2, [], []));
        star.AddUnit(sg.GameId, new AddStarGruntUnitRequest("h", "Hammer", "red", "Squad", 8, 2, [], []));
        star.BeginTurn(sg.GameId);
        Assert.Contains("settled once the first turn opens", Assert.Throws<InvalidOperationException>(() => star.SetProfile(sg.GameId, new SetStarGruntProfileRequest(null))).Message, StringComparison.Ordinal);

        var dirt = new DirtsideGameService();
        var dg = dirt.CreateGame(new CreateDirtsideGameRequest("Test", Profile: new DirtsideRulesProfileDto(LowestLeadershipValue: 1, HighestLeadershipValue: 9)));
        dirt.AddPlatoon(dg.GameId, new AddDirtsidePlatoonRequest("a", "Anvil", "blue", "Armour", false, [new DirtsideElementDto("a1", "Vehicle", "Basic", 2, 3, 12, [])], QualityDie: "D8", LeadershipValue: 2));
        dirt.AddPlatoon(dg.GameId, new AddDirtsidePlatoonRequest("h", "Hammer", "red", "Armour", false, [new DirtsideElementDto("h1", "Vehicle", "Basic", 2, 3, 12, [])], QualityDie: "D8", LeadershipValue: 2));
        dirt.BeginTurn(dg.GameId);
        Assert.Contains("settled once the first turn opens", Assert.Throws<InvalidOperationException>(() => dirt.SetProfile(dg.GameId, new SetDirtsideProfileRequest(null))).Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Test06_StarGruntLeadershipConflictsNameEveryUnit()
    {
        var service = new StarGruntGameService();
        var game = service.CreateGame(new CreateStarGruntGameRequest("Test", new StarGruntRulesProfileDto([], [], LowestLeadershipValue: 1, HighestLeadershipValue: 9)));
        // Invented unit values and range only; they are not rules references.
        service.AddUnit(game.GameId, new AddStarGruntUnitRequest("a", "Anvil", "blue", "Squad", 8, 9, [], []));
        service.AddUnit(game.GameId, new AddStarGruntUnitRequest("h", "Hammer", "red", "Squad", 8, 1, [], []));
        var range = new StarGruntRulesProfileDto([], [], LowestLeadershipValue: 3, HighestLeadershipValue: 4);
        var refusal = Assert.Throws<InvalidOperationException>(() => service.SetProfile(game.GameId, new SetStarGruntProfileRequest(range)));
        Assert.Contains("Anvil (9), Hammer (1)", refusal.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Test07_DirtsideLeadershipConflictsNameEveryUnit()
    {
        var service = new DirtsideGameService();
        var game = service.CreateGame(new CreateDirtsideGameRequest("Test", Profile: new DirtsideRulesProfileDto(LowestLeadershipValue: 1, HighestLeadershipValue: 9)));
        // Invented unit values and range only; they are not rules references.
        service.AddPlatoon(game.GameId, new AddDirtsidePlatoonRequest("a", "Anvil", "blue", "Armour", false, [new DirtsideElementDto("a1", "Vehicle", "Basic", 2, 3, 12, [])], QualityDie: "D8", LeadershipValue: 9));
        service.AddPlatoon(game.GameId, new AddDirtsidePlatoonRequest("h", "Hammer", "red", "Armour", false, [new DirtsideElementDto("h1", "Vehicle", "Basic", 2, 3, 12, [])], QualityDie: "D8", LeadershipValue: 1));
        var range = new DirtsideRulesProfileDto(LowestLeadershipValue: 3, HighestLeadershipValue: 4);
        var refusal = Assert.Throws<InvalidOperationException>(() => service.SetProfile(game.GameId, new SetDirtsideProfileRequest(range)));
        Assert.Contains("Anvil (9), Hammer (1)", refusal.Message, StringComparison.Ordinal);
    }

    [Fact]
    public void Test08_ASetProfileIsStoredAndReloaded()
    {
        var store = new MemoryStore();
        var service = new StarGruntGameService(store: store);
        var game = service.CreateGame(new CreateStarGruntGameRequest("Test"));
        var entered = new StarGruntRulesProfileDto([], [], EffectiveBands: 2);
        service.SetProfile(game.GameId, new SetStarGruntProfileRequest(entered));
        var restored = new StarGruntGameService(store: store);
        Assert.Equal(2, restored.GetSnapshot(game.GameId).Profile!.EffectiveBands);

        var dirtStore = new MemoryStore();
        var dirt = new DirtsideGameService(store: dirtStore);
        var dirtGame = dirt.CreateGame(new CreateDirtsideGameRequest("Test"));
        // Invented range values only; they are not a rules reference.
        dirt.SetProfile(dirtGame.GameId, new SetDirtsideProfileRequest(new DirtsideRulesProfileDto(LowestLeadershipValue: 2, HighestLeadershipValue: 5)));
        var restoredDirt = new DirtsideGameService(store: dirtStore);
        Assert.Equal(2, restoredDirt.GetSnapshot(dirtGame.GameId).Profile!.LowestLeadershipValue);
    }

    [Fact]
    public void Test09_AMalformedTableIsRefusedLikeAtCreate()
    {
        var service = new StarGruntGameService();
        var game = service.CreateGame(new CreateStarGruntGameRequest("Test"));
        var before = service.GetSnapshot(game.GameId);
        var partial = new StarGruntRulesProfileDto([], [], LowestLeadershipValue: 1);
        var refusal = Assert.Throws<InvalidOperationException>(() => service.SetProfile(game.GameId, new SetStarGruntProfileRequest(partial)));
        Assert.Contains("both ends", refusal.Message, StringComparison.Ordinal);
        Assert.Equal(before.Version, service.GetSnapshot(game.GameId).Version);
    }
}
