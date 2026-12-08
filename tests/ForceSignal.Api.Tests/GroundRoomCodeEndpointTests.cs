using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using ForceSignal.Contracts.Ground;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace ForceSignal.Api.Tests;

public sealed class GroundRoomCodeEndpointTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    [Fact]
    public async Task Test10_JoinByCodeReturnsTheHandleForBothEngines()
    {
        using var factory = CreateFactory();
        using var client = factory.CreateClient();
        foreach (var engine in new[] { "stargrunt", "dirtside" })
        {
            var create = await client.PostAsJsonAsync($"/api/{engine}/games", new { name = "Room test" }, JsonOptions);
            create.EnsureSuccessStatusCode();
            using var created = JsonDocument.Parse(await create.Content.ReadAsStringAsync());
            var code = created.RootElement.GetProperty("snapshot").GetProperty("joinCode").GetString()!;
            Assert.NotEmpty(code);
            Assert.True(created.RootElement.GetProperty("snapshot").TryGetProperty("joinCode", out _));

            var join = await client.PostAsJsonAsync($"/api/{engine}/games/join", new JoinGroundGameRequest(code.ToLowerInvariant().Replace('-', ' ')), JsonOptions);
            join.EnsureSuccessStatusCode();
            using var handle = JsonDocument.Parse(await join.Content.ReadAsStringAsync());
            Assert.Equal(created.RootElement.GetProperty("gameId").GetString(), handle.RootElement.GetProperty("gameId").GetString());
            Assert.Equal(created.RootElement.GetProperty("token").GetString(), handle.RootElement.GetProperty("token").GetString());
            Assert.Equal(2, handle.RootElement.EnumerateObject().Count());

            using var tokenRequest = new HttpRequestMessage(HttpMethod.Get,
                $"/api/{engine}/games/{created.RootElement.GetProperty("gameId").GetString()}");
            tokenRequest.Headers.Add("X-Game-Token", created.RootElement.GetProperty("token").GetString());
            using var tokenResponse = await client.SendAsync(tokenRequest);
            Assert.Equal(HttpStatusCode.OK, tokenResponse.StatusCode);
        }

        var wrong = await client.PostAsJsonAsync("/api/stargrunt/games/join", new JoinGroundGameRequest("unknown code"), JsonOptions);
        Assert.Equal(HttpStatusCode.NotFound, wrong.StatusCode);
        var problem = await wrong.Content.ReadAsStringAsync();
        Assert.Contains("That room code does not open a game on this server.", problem, StringComparison.Ordinal);

        var serialised = JsonSerializer.Serialize(new GroundGameJoinedResponse(Guid.NewGuid(), "token"), JsonOptions);
        Assert.Contains("\"gameId\"", serialised, StringComparison.Ordinal);
        Assert.Contains("\"token\"", serialised, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Test11_JoinByCodeIsRateLimited()
    {
        using var factory = CreateFactory();
        using var client = factory.CreateClient();
        HttpResponseMessage? response = null;
        for (var request = 0; request < 21; request++)
        {
            response?.Dispose();
            response = await client.PostAsJsonAsync("/api/dirtside/games/join", new JoinGroundGameRequest("unknown code"), JsonOptions);
        }
        Assert.NotNull(response);
        Assert.Equal(HttpStatusCode.TooManyRequests, response.StatusCode);
        response.Dispose();
    }

    private static WebApplicationFactory<Program> CreateFactory() =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.UseSetting("Features:StarGrunt", "true");
            builder.UseSetting("Features:Dirtside", "true");
        });
}
