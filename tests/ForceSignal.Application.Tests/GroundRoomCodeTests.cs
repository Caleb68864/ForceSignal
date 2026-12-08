using System.Text.Json.Nodes;
using ForceSignal.Application.Ground;
using ForceSignal.Application.Matches;
using ForceSignal.Contracts.Ground;
using ForceSignal.Contracts.Matches;
using ForceSignal.TestSupport;

namespace ForceSignal.Application.Tests;

public sealed class GroundRoomCodeTests
{
    private static readonly string[] Words = ["BLUE", "COMET", "SEVEN", "IRON", "ORBIT", "NOVA", "VECTOR", "LANCE", "DRIFT", "EMBER", "AXIS", "BRAVO", "CINDER", "DELTA", "ECHO", "FLARE", "GAMMA", "HELIX", "INDIGO", "JUNO", "KILO", "LUMEN", "MERIDIAN", "NADIR", "OSPREY", "PULSAR", "QUASAR", "RAVEN", "SIGMA", "TALON", "UMBRA", "ZENITH", "ANCHOR", "BEACON", "CANYON", "COBALT", "CRIMSON", "DAGGER", "EAGLE", "FALCON", "GRANITE", "HARBOR", "JASPER", "KESTREL", "LOTUS", "MAGNET", "MARBLE", "MONSOON", "ONYX", "PHOENIX", "PIVOT", "RIVER", "RUBY", "SABLE", "SUMMIT", "TEMPO", "THUNDER", "TOPAZ", "VIOLET", "WALNUT", "WILLOW", "YONDER", "ZEBRA", "CASTLE"];
    [Fact]
    public void Test01_RoomCodesCreateGivesFourWordsAndSkipsTakenCodes()
    {
        string? first = null;
        var attempts = 0;
        var result = RoomCodes.Create(code =>
        {
            attempts++;
            first ??= code;
            return attempts == 1;
        });
        Assert.NotEqual(first, result);
        Assert.Equal(2, attempts);
        Assert.Equal(4, result.Split('-').Length);
        Assert.All(result.Split('-'), word => Assert.Contains(word, Words));
    }

    [Fact]
    public void Test02_RoomCodesNormalizeMatchesTheMatchServiceTypingRules()
    {
        const string expected = "ZENITH-TEMPO-LUMEN-FALCON";
        foreach (var separator in new[] { " ", "  ", " - ", ".", "_" })
        {
            var typed = string.Join(separator, expected.Split('-')).ToLowerInvariant();
            Assert.Equal(expected, RoomCodes.Normalize(typed));
        }
    }

    [Fact]
    public void Test03_AStarGruntGameGetsACodeThatOpensIt()
    {
        var service = new StarGruntGameService();
        var created = service.CreateGame(new CreateStarGruntGameRequest("Test table"));
        var opened = service.JoinByCode(created.Snapshot.JoinCode!);
        Assert.Equal(created.GameId, opened.GameId);
        Assert.Equal(created.Token, opened.Token);
        Assert.Equal(created.Snapshot.JoinCode, service.GetSnapshot(created.GameId).JoinCode);
    }

    [Fact]
    public void Test04_ADirtsideGameGetsACodeThatOpensIt()
    {
        var service = new DirtsideGameService();
        var created = service.CreateGame(new CreateDirtsideGameRequest("Test table"));
        var opened = service.JoinByCode(created.Snapshot.JoinCode!);
        Assert.Equal(created.GameId, opened.GameId);
        Assert.Equal(created.Token, opened.Token);
        Assert.Equal(created.Snapshot.JoinCode, service.GetSnapshot(created.GameId).JoinCode);
    }

    [Fact]
    public void Test05_AnUnknownCodeIsNotFoundAndSoIsABlankOne()
    {
        var starGrunt = new StarGruntGameService();
        var dirtside = new DirtsideGameService();
        Assert.Throws<NotFoundException>(() => starGrunt.JoinByCode(" "));
        Assert.Throws<NotFoundException>(() => starGrunt.JoinByCode("NOT-A-GAME"));
        Assert.Throws<NotFoundException>(() => dirtside.JoinByCode(" "));
        Assert.Throws<NotFoundException>(() => dirtside.JoinByCode("NOT-A-GAME"));
    }

    [Fact]
    public void Test06_TwoGamesGetDifferentCodes()
    {
        var service = new StarGruntGameService();
        Assert.NotEqual(service.CreateGame(new CreateStarGruntGameRequest("One")).Snapshot.JoinCode,
            service.CreateGame(new CreateStarGruntGameRequest("Two")).Snapshot.JoinCode);
    }

    [Fact]
    public void Test07_ACodeSurvivesReloadAndAnOldRowWithoutOneGetsOne()
    {
        var store = new MemoryStore();
        var first = new StarGruntGameService(null, store);
        var created = first.CreateGame(new CreateStarGruntGameRequest("Saved"));
        var row = store.LoadAll().Single();
        var json = JsonNode.Parse(row.State)!;
        Assert.Null(json["settings"]);
        var restored = new StarGruntGameService(null, store);
        Assert.Equal(created.Snapshot.JoinCode, restored.GetSnapshot(created.GameId).JoinCode);
        Assert.Equal(created.GameId, restored.JoinByCode(created.Snapshot.JoinCode!).GameId);
    }

    [Fact]
    public void Test10_FromIdIsStableAndNormalizesUnchanged()
    {
        var id = Guid.Parse("0f8fad5b-d9cb-469f-a165-70867728950e");
        var code = RoomCodes.FromId(id);
        Assert.Equal(code, RoomCodes.FromId(id));
        Assert.Equal(code, RoomCodes.Normalize(code));
    }

    [Fact]
    public void Test11_TwoThousandGamesHaveDistinctDerivedCodes()
    {
        var serviceCodes = Enumerable.Range(0, 10)
            .Select(serviceIndex =>
            {
                var service = new StarGruntGameService();
                return Enumerable.Range(0, 200)
                    .Select(gameIndex => service.CreateGame(new CreateStarGruntGameRequest($"Game {serviceIndex}-{gameIndex}"))
                        .Snapshot.JoinCode);
            })
            .Select(codes => codes.ToArray())
            .ToArray();

        // Codes are unique within one service, the lookup a join uses; separate services may repeat one by chance.
        Assert.Equal(2_000, serviceCodes.Sum(codes => codes.Length));
        Assert.All(serviceCodes, codes => Assert.Equal(codes.Length, codes.Distinct(StringComparer.Ordinal).Count()));
    }

    [Fact]
    public void Test12_StarGruntTableSettingsOmitJoinCode()
    {
        var store = new MemoryStore();
        var service = new StarGruntGameService(null, store);
        var game = service.CreateGame(new CreateStarGruntGameRequest("Table", new StarGruntRulesProfileDto([], [], EffectiveBands: 2)));
        var settings = JsonNode.Parse(store.Rows[game.GameId])!["settings"]!;
        Assert.Null(settings["joinCode"]);
    }

    [Fact]
    public void Test13_DirtsideTableSettingsOmitJoinCode()
    {
        var store = new MemoryStore();
        var service = new DirtsideGameService(null, store);
        // These invented values make the entered profile nonblank; they are not a rules profile.
        var profile = new DirtsideRulesProfileDto(LowestLeadershipValue: 8, HighestLeadershipValue: 8);
        var game = service.CreateGame(new CreateDirtsideGameRequest("Table", Profile: profile));
        var settings = JsonNode.Parse(store.Rows[game.GameId])!["settings"]!;
        Assert.Null(settings["joinCode"]);
    }

    [Fact]
    public void Test08_ACodeIsCaseAndSeparatorInsensitive()
    {
        var service = new DirtsideGameService();
        var created = service.CreateGame(new CreateDirtsideGameRequest("Test"));
        Assert.Equal(created.GameId, service.JoinByCode(created.Snapshot.JoinCode!.ToLowerInvariant().Replace('-', ' ')).GameId);
        Assert.Throws<NotFoundException>(() => service.JoinByCode("WRONG-WORD-ENTRY-TEST"));
    }

    [Fact]
    public void Test09_TheLongCodeRoutesStillWork()
    {
        var match = new InMemoryMatchService(_ => 4);
        var created = match.CreateMatch(new CreateMatchRequest("Blue", "Long code"));
        var joined = match.JoinMatch(new JoinMatchRequest(created.JoinCode, "Red"));
        Assert.Equal(created.MatchId, joined.MatchId);
    }
}
