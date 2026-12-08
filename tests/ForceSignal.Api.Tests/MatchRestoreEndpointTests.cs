using System.Net;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using ForceSignal.Contracts.Matches;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace ForceSignal.Api.Tests;

public sealed class MatchRestoreEndpointTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
    };

    [Fact]
    public async Task RestoreAndClaim_RebuildsTheMatchAndIssuesAWorkingToken()
    {
        using var factory = CreateFactory();
        using var client = factory.CreateClient();

        var created = await (await client.PostAsJsonAsync("/api/matches", new CreateMatchRequest("Blue", "Restore Endpoint", 72, 48, Rules: TestRules.Invented)))
            .Content.ReadFromJsonAsync<MatchCreatedResponse>();
        Assert.NotNull(created);
        var fleetSnapshot = await (await client.PostAsJsonAsync($"/api/matches/{created.MatchId}/fleets",
            new CreateFleetRequest(created.ParticipantToken, "Blue Watch", null, "#47f1ff")))
            .Content.ReadFromJsonAsync<MatchSnapshotDto>(JsonOptions);
        var fleet = fleetSnapshot!.Fleets.Single();
        var withShip = await (await client.PostAsJsonAsync($"/api/fleets/{fleet.Id}/ships",
            new CreateShipRequest(created.ParticipantToken, "Valiant", "Cruiser", 4, 6, 3, 12, 4, StartX: 20, StartY: 24)))
            .Content.ReadFromJsonAsync<MatchSnapshotDto>(JsonOptions);
        Assert.NotNull(withShip);

        // Restore accepts the exported wrapper shape, with no participant token.
        var backup = new { savedAt = DateTimeOffset.UtcNow, snapshot = withShip };
        using var restoreResponse = await client.PostAsync("/api/matches/restore",
            new StringContent(JsonSerializer.Serialize(backup, JsonOptions), Encoding.UTF8, "application/json"));
        restoreResponse.EnsureSuccessStatusCode();
        var restored = await restoreResponse.Content.ReadFromJsonAsync<MatchRestoredResponse>(JsonOptions);

        Assert.NotNull(restored);
        Assert.NotEqual(created.MatchId, restored.MatchId);
        var seat = Assert.Single(restored.Seats);
        Assert.False(seat.IsClaimed);
        Assert.Equal(1, seat.ShipCount);

        using var claimResponse = await client.PostAsJsonAsync(
            $"/api/matches/{restored.MatchId}/seats/{seat.ParticipantId}/claim",
            new ClaimSeatRequest(seat.DisplayName, restored.JoinCode));
        claimResponse.EnsureSuccessStatusCode();
        var session = await claimResponse.Content.ReadFromJsonAsync<MatchJoinedResponse>();
        Assert.NotNull(session);

        // The issued token really commands the restored fleet. Ship ids are reissued on restore,
        // so address the restored ship, not the source one.
        using var damage = await client.PostAsJsonAsync($"/api/ships/{restored.Snapshot.Ships.Single().Id}/damage",
            new UpdateShipDamageRequest(session.ParticipantToken, 2, 0, 0, 0, 0));
        damage.EnsureSuccessStatusCode();

        // A second claim from the device that already holds the seat is refused (spec 10).
        using var secondClaimRequest = new HttpRequestMessage(HttpMethod.Post, $"/api/matches/{restored.MatchId}/seats/{seat.ParticipantId}/claim")
        {
            Content = JsonContent.Create(new ClaimSeatRequest(seat.DisplayName, restored.JoinCode)),
        };
        secondClaimRequest.Headers.Add("X-Participant-Token", session.ParticipantToken);
        using var secondClaim = await client.SendAsync(secondClaimRequest);
        Assert.Equal(HttpStatusCode.BadRequest, secondClaim.StatusCode);
    }

    [Theory]
    [InlineData("ships", "ships[0]")]
    [InlineData("fleets", "fleets[0]")]
    [InlineData("participants", "participants[0]")]
    [InlineData("matchLog", "matchLog[0]")]
    public async Task ASnapshotFileWithAnEmptyEntryIsRefusedNamingWhereItIs(string list, string where)
    {
        // Found by a fuzzer: a file with a `null` in any of its lists - hand-edited, or cut short by a
        // tool that wrote one - was answered 500, "Something went wrong on the server", because restore
        // dereferenced the entry. It is a file that cannot be read, and is now told as one.
        using var factory = CreateFactory();
        using var client = factory.CreateClient();
        var created = await (await client.PostAsJsonAsync("/api/matches", new CreateMatchRequest("Blue", "Empty Entry", 72, 48, Rules: TestRules.Invented)))
            .Content.ReadFromJsonAsync<MatchCreatedResponse>();
        var fleetSnapshot = await (await client.PostAsJsonAsync($"/api/matches/{created!.MatchId}/fleets",
            new CreateFleetRequest(created.ParticipantToken, "Blue Watch", null, "#47f1ff")))
            .Content.ReadFromJsonAsync<MatchSnapshotDto>(JsonOptions);
        var withShip = await (await client.PostAsJsonAsync($"/api/fleets/{fleetSnapshot!.Fleets.Single().Id}/ships",
            new CreateShipRequest(created.ParticipantToken, "Valiant", "Cruiser", 4, 6, 3, 12, 4, StartX: 20, StartY: 24)))
            .Content.ReadFromJsonAsync<MatchSnapshotDto>(JsonOptions);
        var file = JsonSerializer.SerializeToNode(withShip, JsonOptions)!.AsObject();
        file[list] = new System.Text.Json.Nodes.JsonArray((System.Text.Json.Nodes.JsonNode?)null);

        using var response = await client.PostAsync("/api/matches/restore",
            new StringContent(file.ToJsonString(), Encoding.UTF8, "application/json"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Contains(where, problem.GetProperty("detail").GetString() ?? string.Empty, StringComparison.Ordinal);
    }

    [Fact]
    public async Task RestoreAcceptsABareSnapshotAndExposesSeatsByRoomCode()
    {
        using var factory = CreateFactory();
        using var client = factory.CreateClient();

        var created = await (await client.PostAsJsonAsync("/api/matches", new CreateMatchRequest("Blue", "Bare Snapshot", 72, 48, Rules: TestRules.Invented)))
            .Content.ReadFromJsonAsync<MatchCreatedResponse>();
        var fleetSnapshot = await (await client.PostAsJsonAsync($"/api/matches/{created!.MatchId}/fleets",
            new CreateFleetRequest(created.ParticipantToken, "Blue Watch", null, "#47f1ff")))
            .Content.ReadFromJsonAsync<MatchSnapshotDto>(JsonOptions);
        var withShip = await (await client.PostAsJsonAsync($"/api/fleets/{fleetSnapshot!.Fleets.Single().Id}/ships",
            new CreateShipRequest(created.ParticipantToken, "Valiant", "Cruiser", 4, 6, 3, 12, 4, StartX: 20, StartY: 24)))
            .Content.ReadFromJsonAsync<MatchSnapshotDto>(JsonOptions);

        // A bare snapshot, with no wrapper, restores too.
        using var restoreResponse = await client.PostAsync("/api/matches/restore",
            new StringContent(JsonSerializer.Serialize(withShip, JsonOptions), Encoding.UTF8, "application/json"));
        restoreResponse.EnsureSuccessStatusCode();
        var restored = await restoreResponse.Content.ReadFromJsonAsync<MatchRestoredResponse>(JsonOptions);

        // A second device only knows the room code: it must reach the seat list from that.
        var identity = await client.GetFromJsonAsync<MatchIdentityDto>($"/api/matches/by-code/{restored!.JoinCode}");
        Assert.NotNull(identity);
        Assert.Equal(restored.MatchId, identity.MatchId);
        Assert.True(identity.HasUnclaimedSeats);

        var seats = await client.GetFromJsonAsync<List<MatchSeatDto>>(
            $"/api/matches/{identity.MatchId}/seats?joinCode={Uri.EscapeDataString(identity.JoinCode)}");
        Assert.Single(seats!);

        // And only from the room code. Seat ids are what a claim is addressed to, so knowing the
        // match id must not be enough to read them - the id is not a secret.
        using var withoutCode = await client.GetAsync($"/api/matches/{identity.MatchId}/seats?joinCode=WRONG");
        Assert.Equal(HttpStatusCode.Forbidden, withoutCode.StatusCode);

        using var unknownCode = await client.GetAsync("/api/matches/by-code/NOPE-NOPE-NOPE");
        Assert.Equal(HttpStatusCode.NotFound, unknownCode.StatusCode);
    }

    [Theory]
    [InlineData("1")]
    [InlineData("\"1\"")]
    public async Task RestoreRefusesAnEnumGivenAsANumberAndNamesWhere(string written)
    {
        // An exported snapshot writes every enum as its name, and that file still restores. The
        // converter used to read a number too, so a hand-edited file could name a member by its
        // position or one that does not exist.
        using var factory = CreateFactory();
        using var client = factory.CreateClient();

        var created = await (await client.PostAsJsonAsync("/api/matches", new CreateMatchRequest("Blue", "Numbered", 72, 48, Rules: TestRules.Invented)))
            .Content.ReadFromJsonAsync<MatchCreatedResponse>();
        var fleetSnapshot = await (await client.PostAsJsonAsync($"/api/matches/{created!.MatchId}/fleets",
            new CreateFleetRequest(created.ParticipantToken, "Blue Watch", null, "#47f1ff")))
            .Content.ReadFromJsonAsync<MatchSnapshotDto>(JsonOptions);
        var withShip = await (await client.PostAsJsonAsync($"/api/fleets/{fleetSnapshot!.Fleets.Single().Id}/ships",
            new CreateShipRequest(created.ParticipantToken, "Valiant", "Cruiser", 4, 6, 3, 12, 4, StartX: 20, StartY: 24)))
            .Content.ReadFromJsonAsync<MatchSnapshotDto>(JsonOptions);
        var exported = JsonSerializer.Serialize(withShip, JsonOptions);
        const string Key = "\"thresholdRows\":\"";
        var at = exported.IndexOf(Key, StringComparison.Ordinal);
        Assert.True(at >= 0, "the snapshot carries the threshold mode by name");
        var named = exported[at..(exported.IndexOf('"', at + Key.Length) + 1)];

        using var asExported = await client.PostAsync("/api/matches/restore",
            new StringContent(exported, Encoding.UTF8, "application/json"));
        asExported.EnsureSuccessStatusCode();

        using var numbered = await client.PostAsync("/api/matches/restore",
            new StringContent(exported.Replace(named, $"\"thresholdRows\":{written}", StringComparison.Ordinal), Encoding.UTF8, "application/json"));

        Assert.Equal(HttpStatusCode.BadRequest, numbered.StatusCode);
        var problem = await numbered.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Contains("thresholdRows", problem.GetProperty("detail").GetString() ?? string.Empty, StringComparison.Ordinal);
    }

    [Theory]
    // Every rejected payload must answer with problem+json, including a file that is not JSON at
    // all - model binding would otherwise return a plain-text 400.
    [InlineData("{ not json at all", "could not be read")]
    [InlineData("", "could not be read")]
    [InlineData("{\"snapshot\":{\"ships\":[]}}", "no participants")]
    [InlineData("{\"participants\":[{\"id\":\"11111111-1111-1111-1111-111111111111\",\"displayName\":\"A\",\"role\":\"Owner\"}],\"ships\":[]}", "no ships")]
    public async Task Restore_WithUnusablePayload_ReturnsProblemDetails(string payload, string expected)
    {
        using var factory = CreateFactory();
        using var client = factory.CreateClient();

        using var response = await client.PostAsync("/api/matches/restore",
            new StringContent(payload, Encoding.UTF8, "application/json"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);
        var problem = await response.Content.ReadFromJsonAsync<JsonElement>();
        Assert.Contains(expected, problem.GetProperty("detail").GetString() ?? string.Empty, StringComparison.OrdinalIgnoreCase);
    }

    private static WebApplicationFactory<Program> CreateFactory() =>
        new WebApplicationFactory<Program>()
            .WithWebHostBuilder(builder => builder.UseEnvironment("Development"));
}
