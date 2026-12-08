using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using ForceSignal.Contracts.Matches;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;

namespace ForceSignal.Api.Tests;

public sealed class MatchSetupContractTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web);

    [Fact]
    public void Test01_RequestRecordsUseCamelCaseNames()
    {
        AssertRecord(new RemoveShipRequest("t"), "participantToken");
        AssertRecord(new RemoveFleetRequest("t"), "participantToken");
        AssertRecord(new UpdateFleetRequest("t", "Fleet", "Faction", "Blue"), "participantToken", "name", "faction", "fleetColor");
        AssertRecord(new StartMatchRequest("t"), "participantToken");
        AssertRecord(new ReopenSetupRequest("t"), "participantToken");
    }

    [Fact]
    public void Test02_SeatAndIdentityCarryTheNewFlags()
    {
        var onlineSeat = JsonSerializer.Serialize(new MatchSeatDto(Guid.Empty, "A", "Player", true, 0, 0, true), JsonOptions);
        var oldSeat = JsonSerializer.Serialize(new MatchSeatDto(Guid.Empty, "A", "Player", true, 0, 0), JsonOptions);
        var offlineIdentity = JsonSerializer.Serialize(new MatchIdentityDto(Guid.Empty, "ROOM", false, true), JsonOptions);
        var oldIdentity = JsonSerializer.Serialize(new MatchIdentityDto(Guid.Empty, "ROOM", false), JsonOptions);

        Assert.Contains("\"isOnline\":true", onlineSeat, StringComparison.Ordinal);
        Assert.Contains("\"isOnline\":false", oldSeat, StringComparison.Ordinal);
        Assert.Contains("\"hasOfflineSeats\":true", offlineIdentity, StringComparison.Ordinal);
        Assert.Contains("\"hasOfflineSeats\":false", oldIdentity, StringComparison.Ordinal);
    }

    [Fact]
    public async Task Test03_NewRoutesAreMappedAndAnswerUnimplementedAsAnError()
    {
        using var factory = new WebApplicationFactory<Program>()
            .WithWebHostBuilder(builder => builder.UseEnvironment("Development"));
        using var client = factory.CreateClient();
        var id = Guid.NewGuid();
        var paths = new[]
        {
            $"/api/ships/{id}/remove",
            $"/api/fleets/{id}/remove",
            $"/api/fleets/{id}",
            $"/api/matches/{id}/start",
            $"/api/matches/{id}/reopen-setup",
        };

        foreach (var path in paths)
        {
            using var response = await client.PostAsJsonAsync(path, new { participantToken = "x" }, JsonOptions);
            var body = await response.Content.ReadAsStringAsync();
            Assert.NotEqual(HttpStatusCode.MethodNotAllowed, response.StatusCode);
            Assert.False(response.StatusCode == HttpStatusCode.NotFound && string.IsNullOrEmpty(body), path);
            // Mapped is the contract. Later specs implement these routes, so an unimplemented 500 is not asserted.
            Assert.NotEqual(HttpStatusCode.OK, response.StatusCode);
        }
    }

    private static void AssertRecord<T>(T value, params string[] expectedNames)
    {
        var json = JsonSerializer.Serialize(value, JsonOptions);
        using var document = JsonDocument.Parse(json);
        Assert.Equal(expectedNames.Order(), document.RootElement.EnumerateObject().Select(property => property.Name).Order());
        Assert.NotNull(JsonSerializer.Deserialize<T>(json, JsonOptions));
    }
}
