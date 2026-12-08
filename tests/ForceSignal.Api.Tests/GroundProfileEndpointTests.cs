using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using ForceSignal.Contracts.Ground;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace ForceSignal.Api.Tests;

public sealed class GroundProfileEndpointTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    [Fact]
    public async Task Test10_StarGruntProfileEndpointNeedsTheTokenAndReturnsTheSnapshot()
    {
        using var factory = CreateFactory();
        using var client = factory.CreateClient();
        var createdResponse = await client.PostAsJsonAsync("/api/stargrunt/games", new CreateStarGruntGameRequest("Test"));
        var created = await createdResponse.Content.ReadFromJsonAsync<StarGruntGameCreatedResponse>(JsonOptions);
        Assert.NotNull(created);
        using var missingToken = await client.PutAsJsonAsync($"/api/stargrunt/games/{created.GameId}/profile", new SetStarGruntProfileRequest(null));
        Assert.Equal(HttpStatusCode.Unauthorized, missingToken.StatusCode);
        client.DefaultRequestHeaders.Add("X-Game-Token", created.Token);
        using var response = await client.PutAsJsonAsync($"/api/stargrunt/games/{created.GameId}/profile", new SetStarGruntProfileRequest(null));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var snapshot = await response.Content.ReadFromJsonAsync<StarGruntSnapshotDto>(JsonOptions);
        Assert.NotNull(snapshot);
        Assert.Equal(created.GameId, snapshot.GameId);
    }

    [Fact]
    public async Task Test11_DirtsideProfileEndpointAndTheRequestShape()
    {
        var json = JsonSerializer.Serialize(new SetDirtsideProfileRequest(null), JsonOptions);
        using var document = JsonDocument.Parse(json);
        Assert.True(document.RootElement.TryGetProperty("profile", out _));
        Assert.True(document.RootElement.TryGetProperty("chitPot", out _));

        using var factory = CreateFactory();
        using var client = factory.CreateClient();
        using var createdResponse = await client.PostAsJsonAsync("/api/dirtside/games", new CreateDirtsideGameRequest("Test"));
        var created = await createdResponse.Content.ReadFromJsonAsync<DirtsideGameCreatedResponse>(JsonOptions);
        Assert.NotNull(created);
        client.DefaultRequestHeaders.Add("X-Game-Token", created.Token);
        using var response = await client.PutAsJsonAsync($"/api/dirtside/games/{created.GameId}/profile", new { profile = (object?)null });
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var snapshot = await response.Content.ReadFromJsonAsync<DirtsideSnapshotDto>(JsonOptions);
        Assert.NotNull(snapshot);
        Assert.Equal(created.Snapshot.ChitPot!.Numericals, snapshot.ChitPot!.Numericals);
        Assert.Equal(created.Snapshot.ChitPot.Specials, snapshot.ChitPot.Specials);
    }

    private static WebApplicationFactory<Program> CreateFactory() => new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
    {
        builder.UseEnvironment("Development");
        builder.UseSetting("Features:StarGrunt", "true");
        builder.UseSetting("Features:Dirtside", "true");
    });
}
