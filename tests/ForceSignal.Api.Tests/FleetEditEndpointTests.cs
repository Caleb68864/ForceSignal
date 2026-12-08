using System.Net;
using System.Net.Http.Json;
using System.Text.Json;
using System.Text.Json.Serialization;
using ForceSignal.Application.Matches;
using ForceSignal.Contracts.Matches;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.AspNetCore.TestHost;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;

namespace ForceSignal.Api.Tests;

public sealed class FleetEditEndpointTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web) { Converters = { new JsonStringEnumConverter() } };

    [Fact]
    public async Task Test11_EndpointsRenameAndRemove()
    {
        var service = new InMemoryMatchService(_ => 6);
        using var factory = Factory(service);
        using var client = factory.CreateClient();
        var (matchId, host, _, fleetId) = await CreateFleet(client);
        using var rename = await client.PostAsJsonAsync($"/api/fleets/{fleetId}", new UpdateFleetRequest(host, "Crimson Wing", "Invented faction"), JsonOptions);
        Assert.Equal(HttpStatusCode.OK, rename.StatusCode);
        var renamed = await rename.Content.ReadFromJsonAsync<MatchSnapshotDto>(JsonOptions);
        Assert.NotNull(renamed);
        Assert.Equal("Crimson Wing", renamed.Fleets.Single(f => f.Id == fleetId).Name);
        using var remove = await client.PostAsJsonAsync($"/api/fleets/{fleetId}/remove", new RemoveFleetRequest(host), JsonOptions);
        Assert.Equal(HttpStatusCode.OK, remove.StatusCode);
        var removed = await remove.Content.ReadFromJsonAsync<MatchSnapshotDto>(JsonOptions);
        Assert.NotNull(removed);
        Assert.DoesNotContain(removed.Fleets, f => f.Id == fleetId);
        using var again = await client.PostAsJsonAsync($"/api/fleets/{fleetId}/remove", new RemoveFleetRequest(host), JsonOptions);
        Assert.Equal(HttpStatusCode.NotFound, again.StatusCode);
        Assert.NotEqual(Guid.Empty, matchId);
    }

    [Fact]
    public async Task Test12_EndpointsRefuseAGuestAndALateRemove()
    {
        var service = new InMemoryMatchService(_ => 6);
        using var factory = Factory(service);
        using var client = factory.CreateClient();
        var (matchId, host, guest, fleetId) = await CreateFleet(client);
        using var guestRename = await client.PostAsJsonAsync($"/api/fleets/{fleetId}", new UpdateFleetRequest(guest, "Nope", null), JsonOptions);
        using var guestRemove = await client.PostAsJsonAsync($"/api/fleets/{fleetId}/remove", new RemoveFleetRequest(guest), JsonOptions);
        Assert.Equal(HttpStatusCode.Forbidden, guestRename.StatusCode);
        Assert.Equal(HttpStatusCode.Forbidden, guestRemove.StatusCode);
        service.SetReady(matchId, host, true);
        service.SetReady(matchId, guest, true);
        if (service.GetSnapshot(matchId).Phase == "FleetSetup")
        {
            service.StartMatch(matchId, new StartMatchRequest(host));
        }
        using var late = await client.PostAsJsonAsync($"/api/fleets/{fleetId}/remove", new RemoveFleetRequest(host), JsonOptions);
        Assert.Equal(HttpStatusCode.BadRequest, late.StatusCode);
        Assert.Contains("fleet setup", await late.Content.ReadAsStringAsync(), StringComparison.OrdinalIgnoreCase);
    }

    private static WebApplicationFactory<Program> Factory(InMemoryMatchService service) =>
        new WebApplicationFactory<Program>().WithWebHostBuilder(builder =>
        {
            builder.UseEnvironment("Development");
            builder.ConfigureTestServices(services =>
            {
                services.Remove(services.Single(d => d.ServiceType == typeof(IMatchService)));
                services.AddSingleton<IMatchService>(service);
            });
        });

    private static async Task<(Guid MatchId, string Host, string Guest, Guid FleetId)> CreateFleet(HttpClient client)
    {
        var created = await client.PostAsJsonAsync("/api/matches", new CreateMatchRequest("Blue", "Fleet edits", Rules: TestRules.Invented), JsonOptions);
        var session = await created.Content.ReadFromJsonAsync<MatchCreatedResponse>(JsonOptions);
        Assert.NotNull(session);
        var joined = await client.PostAsJsonAsync("/api/matches/join", new JoinMatchRequest(session.JoinCode, "Red"), JsonOptions);
        var guest = await joined.Content.ReadFromJsonAsync<MatchJoinedResponse>(JsonOptions);
        Assert.NotNull(guest);
        var fleetResponse = await client.PostAsJsonAsync($"/api/matches/{session.MatchId}/fleets", new CreateFleetRequest(session.ParticipantToken, "Red Squadron", null), JsonOptions);
        var snapshot = await fleetResponse.Content.ReadFromJsonAsync<MatchSnapshotDto>(JsonOptions);
        Assert.NotNull(snapshot);
        // Invented fixture values; no game numbers are supplied by this test.
        var hostFleetId = Assert.Single(snapshot.Fleets).Id;
        await client.PostAsJsonAsync($"/api/fleets/{hostFleetId}/ships", new CreateShipRequest(session.ParticipantToken, "Host Ship", "Test", 0, 0, 1, 1, 0), JsonOptions);
        var guestFleetResponse = await client.PostAsJsonAsync($"/api/matches/{session.MatchId}/fleets", new CreateFleetRequest(guest.ParticipantToken, "Guest Fleet", null), JsonOptions);
        var guestSnapshot = await guestFleetResponse.Content.ReadFromJsonAsync<MatchSnapshotDto>(JsonOptions);
        Assert.NotNull(guestSnapshot);
        var guestFleetId = guestSnapshot.Fleets.Single(f => f.OwnerParticipantId == guest.ParticipantId).Id;
        await client.PostAsJsonAsync($"/api/fleets/{guestFleetId}/ships", new CreateShipRequest(guest.ParticipantToken, "Guest Ship", "Test", 0, 0, 1, 1, 0), JsonOptions);
        return (session.MatchId, session.ParticipantToken, guest.ParticipantToken, hostFleetId);
    }
}
