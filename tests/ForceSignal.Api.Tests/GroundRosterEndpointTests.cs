using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using ForceSignal.Contracts.Ground;
using ForceSignal.TestSupport;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace ForceSignal.Api.Tests;

public sealed class GroundRosterEndpointTests
{
    private const string TokenHeader = "X-Game-Token";
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
    };

    [Fact]
    public async Task Test09_StarGruntEndpointsRemoveAndReplaceWithTheGameToken()
    {
        using var factory = Factory(true, false);
        using var client = factory.CreateClient();
        var (game, token) = await CreateStar(client);
        client.DefaultRequestHeaders.Add(TokenHeader, token);
        await client.PostAsJsonAsync($"/api/stargrunt/games/{game}/units", Squad("alpha", "Alpha", "blue"));
        await client.PostAsJsonAsync($"/api/stargrunt/games/{game}/units", Squad("bravo", "Bravo", "red"));

        using var put = await client.PutAsJsonAsync($"/api/stargrunt/games/{game}/units/alpha", Squad("ignored", "Changed", "blue"));
        Assert.Equal(HttpStatusCode.OK, put.StatusCode);
        Assert.Equal("Changed", (await put.Content.ReadFromJsonAsync<StarGruntSnapshotDto>(JsonOptions))!.Units.Single(unit => unit.Id == "alpha").Name);
        using var delete = await client.DeleteAsync($"/api/stargrunt/games/{game}/units/bravo");
        Assert.Equal(HttpStatusCode.OK, delete.StatusCode);
        Assert.Single((await delete.Content.ReadFromJsonAsync<StarGruntSnapshotDto>(JsonOptions))!.Units);

        client.DefaultRequestHeaders.Remove(TokenHeader);
        using var missing = await client.DeleteAsync($"/api/stargrunt/games/{game}/units/alpha");
        Assert.Equal(HttpStatusCode.Unauthorized, missing.StatusCode);
        client.DefaultRequestHeaders.Add(TokenHeader, new string('0', 64));
        using var wrong = await client.DeleteAsync($"/api/stargrunt/games/{game}/units/alpha");
        Assert.Equal(HttpStatusCode.Forbidden, wrong.StatusCode);
    }

    [Fact]
    public async Task Test10_DirtsideEndpointsRemoveAndReplaceWithTheGameToken()
    {
        using var factory = Factory(false, true);
        using var client = factory.CreateClient();
        var (game, token) = await CreateDirt(client);
        client.DefaultRequestHeaders.Add(TokenHeader, token);
        await client.PostAsJsonAsync($"/api/dirtside/games/{game}/units", Platoon("alpha", "Alpha", "blue"));
        await client.PostAsJsonAsync($"/api/dirtside/games/{game}/units", Platoon("bravo", "Bravo", "red"));
        await client.PostAsJsonAsync($"/api/dirtside/games/{game}/units", Platoon("charlie", "Charlie", "red"));

        using var put = await client.PutAsJsonAsync($"/api/dirtside/games/{game}/units/alpha", Platoon("ignored", "Changed", "blue"));
        Assert.Equal(HttpStatusCode.OK, put.StatusCode);
        Assert.Equal("Changed", (await put.Content.ReadFromJsonAsync<DirtsideSnapshotDto>(JsonOptions))!.Units.Single(unit => unit.Id == "alpha").Name);
        using var delete = await client.DeleteAsync($"/api/dirtside/games/{game}/units/bravo");
        Assert.Equal(HttpStatusCode.OK, delete.StatusCode);

        using var begin = await client.PostAsJsonAsync($"/api/dirtside/games/{game}/turns", new { });
        Assert.Equal(HttpStatusCode.OK, begin.StatusCode);
        using var refused = await client.DeleteAsync($"/api/dirtside/games/{game}/units/alpha");
        Assert.Equal(HttpStatusCode.BadRequest, refused.StatusCode);
        Assert.Contains("has begun", (await refused.Content.ReadFromJsonAsync<JsonElement>()).GetProperty("detail").GetString(), StringComparison.Ordinal);
    }

    [Fact]
    public async Task Test11_ReplaceBodyIsTheAddRequestShapeAndItsIdIsIgnored()
    {
        using var factory = Factory(true, false);
        using var client = factory.CreateClient();
        var (game, token) = await CreateStar(client);
        client.DefaultRequestHeaders.Add(TokenHeader, token);
        await client.PostAsJsonAsync($"/api/stargrunt/games/{game}/units", Squad("alpha", "Alpha", "blue"));
        var request = Squad("different-body-id", "Replaced", "blue");
        var body = JsonSerializer.SerializeToElement(request, JsonOptions);
        Assert.Equal(
            ["id", "name", "side", "level", "qualityDie", "leadershipValue", "figures", "weapons", "fatigue"],
            body.EnumerateObject().Select(property => property.Name));
        Assert.Equal("Fresh", body.GetProperty("fatigue").GetString());
        using var response = await client.PutAsJsonAsync($"/api/stargrunt/games/{game}/units/alpha", request);
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var snapshot = await response.Content.ReadFromJsonAsync<StarGruntSnapshotDto>(JsonOptions);
        Assert.Equal("alpha", Assert.Single(snapshot!.Units).Id);
        Assert.Equal("Replaced", snapshot.Units[0].Name);
    }

    private static async Task<(Guid Game, string Token)> CreateStar(HttpClient client)
    {
        using var response = await client.PostAsJsonAsync("/api/stargrunt/games", StarGruntTestProfile.CreateGame("Test table"));
        var created = await response.Content.ReadFromJsonAsync<StarGruntGameCreatedResponse>(JsonOptions);
        return (created!.GameId, created.Token);
    }

    private static async Task<(Guid Game, string Token)> CreateDirt(HttpClient client)
    {
        using var response = await client.PostAsJsonAsync("/api/dirtside/games", DirtsideTestProfile.CreateGame("Test table"));
        var created = await response.Content.ReadFromJsonAsync<DirtsideGameCreatedResponse>(JsonOptions);
        return (created!.GameId, created.Token);
    }

    private static AddStarGruntUnitRequest Squad(string id, string name, string side) => new(id, name, side, "Squad", 8, 3,
        [new StarGruntFigureDto(6), new StarGruntFigureDto(6)], [new StarGruntWeaponDto("Invented weapon", 8)]);

    private static AddDirtsidePlatoonRequest Platoon(string id, string name, string side) => new(id, name, side, "Armour", false,
        [new DirtsideElementDto($"{id}-element", "Vehicle", "Basic", 2, 3, 12, [])], QualityDie: "D8", LeadershipValue: 3);

    private static WebApplicationFactory<Program> Factory(bool starGrunt, bool dirtside) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.UseSetting("Features:StarGrunt", starGrunt ? "true" : "false");
            builder.UseSetting("Features:Dirtside", dirtside ? "true" : "false");
        });
}
