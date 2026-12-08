using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace ForceSignal.Api.Tests;

public sealed class GroundConcludeEndpointTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    [Fact]
    public async Task Test11_EndRoutesNeedTheTokenAnswerTheSnapshotAndRefuseLaterCommands()
    {
        using var factory = new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.UseSetting("Features:StarGrunt", "true");
            builder.UseSetting("Features:Dirtside", "true");
        });
        using var client = factory.CreateClient();
        await CheckStarGrunt(client);
        await CheckDirtside(client);
    }

    private static async Task CheckStarGrunt(HttpClient client)
    {
        var createdResponse = await client.PostAsJsonAsync("/api/stargrunt/games", new { name = "Test" }, JsonOptions);
        createdResponse.EnsureSuccessStatusCode();
        using var created = JsonDocument.Parse(await createdResponse.Content.ReadAsStringAsync());
        var id = created.RootElement.GetProperty("gameId").GetGuid();
        var token = created.RootElement.GetProperty("token").GetString()!;
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsJsonAsync($"/api/stargrunt/games/{id}/end", new { concludedBy = "Blue phone" }, JsonOptions)).StatusCode);
        client.DefaultRequestHeaders.Add("X-Game-Token", token);
        var ended = await client.PostAsJsonAsync($"/api/stargrunt/games/{id}/end", new { concludedBy = "Blue phone" }, JsonOptions);
        ended.EnsureSuccessStatusCode();
        using var snapshot = JsonDocument.Parse(await ended.Content.ReadAsStringAsync());
        var concluded = snapshot.RootElement.GetProperty("concluded");
        Assert.Equal("Blue phone", concluded.GetProperty("concludedBy").GetString());
        Assert.True(concluded.GetProperty("concludedAt").GetDateTimeOffset() <= DateTimeOffset.UtcNow);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsJsonAsync($"/api/stargrunt/games/{id}/end", new { concludedBy = "again" }, JsonOptions)).StatusCode);
        var commandAfterEnd = await client.PostAsync($"/api/stargrunt/games/{id}/turns/begin", null);
        Assert.Equal(HttpStatusCode.BadRequest, commandAfterEnd.StatusCode);
        using var refusal = JsonDocument.Parse(await commandAfterEnd.Content.ReadAsStringAsync());
        Assert.Equal("This game was ended by Blue phone. Nothing more can be played.", refusal.RootElement.GetProperty("detail").GetString());
        client.DefaultRequestHeaders.Remove("X-Game-Token");
    }

    private static async Task CheckDirtside(HttpClient client)
    {
        var createdResponse = await client.PostAsJsonAsync("/api/dirtside/games", new { name = "Test" }, JsonOptions);
        createdResponse.EnsureSuccessStatusCode();
        using var created = JsonDocument.Parse(await createdResponse.Content.ReadAsStringAsync());
        var id = created.RootElement.GetProperty("gameId").GetGuid();
        var token = created.RootElement.GetProperty("token").GetString()!;
        Assert.Equal(HttpStatusCode.Unauthorized, (await client.PostAsJsonAsync($"/api/dirtside/games/{id}/end", new { concludedBy = "Red phone" }, JsonOptions)).StatusCode);
        client.DefaultRequestHeaders.Add("X-Game-Token", token);
        var ended = await client.PostAsJsonAsync($"/api/dirtside/games/{id}/end", new { concludedBy = "Red phone" }, JsonOptions);
        ended.EnsureSuccessStatusCode();
        using var snapshot = JsonDocument.Parse(await ended.Content.ReadAsStringAsync());
        Assert.Equal("Red phone", snapshot.RootElement.GetProperty("concluded").GetProperty("concludedBy").GetString());
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsJsonAsync($"/api/dirtside/games/{id}/end", new { }, JsonOptions)).StatusCode);
        Assert.Equal(HttpStatusCode.BadRequest, (await client.PostAsync($"/api/dirtside/games/{id}/turns", null)).StatusCode);
    }
}
