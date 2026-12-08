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

public sealed class RemoveShipEndpointTests
{
    private static readonly JsonSerializerOptions JsonOptions = new(JsonSerializerDefaults.Web)
    {
        Converters = { new JsonStringEnumConverter() },
    };

    [Fact]
    public async Task Test11_EndpointRemovesTheShipAndReturnsTheSnapshot()
    {
        var service = new InMemoryMatchService(_ => 6);
        using var factory = Factory(service);
        using var client = factory.CreateClient();
        var (matchId, host, _, shipId) = await CreateShip(client);
        using var response = await client.PostAsJsonAsync($"/api/ships/{shipId}/remove", new RemoveShipRequest(host));
        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        var snapshot = await response.Content.ReadFromJsonAsync<MatchSnapshotDto>(JsonOptions);
        Assert.NotNull(snapshot);
        Assert.DoesNotContain(snapshot.Ships, ship => ship.Id == shipId);
        using var second = await client.PostAsJsonAsync($"/api/ships/{shipId}/remove", new RemoveShipRequest(host));
        Assert.Equal(HttpStatusCode.NotFound, second.StatusCode);
    }

    [Fact]
    public async Task Test12_EndpointRefusesAGuestAndALateRemove()
    {
        var service = new InMemoryMatchService(_ => 6);
        using var factory = Factory(service);
        using var client = factory.CreateClient();
        var (matchId, host, guest, shipId) = await CreateShip(client);
        using var guestResponse = await client.PostAsJsonAsync($"/api/ships/{shipId}/remove", new RemoveShipRequest(guest));
        Assert.Equal(HttpStatusCode.Forbidden, guestResponse.StatusCode);
        Assert.Contains("title", await guestResponse.Content.ReadAsStringAsync(), StringComparison.Ordinal);

        service.SetReady(matchId, host, true);
        service.SetReady(matchId, guest, true);
        if (service.GetSnapshot(matchId).Phase == "FleetSetup")
        {
            service.StartMatch(matchId, new StartMatchRequest(host));
        }
        using var lateResponse = await client.PostAsJsonAsync($"/api/ships/{shipId}/remove", new RemoveShipRequest(host));
        Assert.Equal(HttpStatusCode.BadRequest, lateResponse.StatusCode);
        Assert.Contains("fleet setup", await lateResponse.Content.ReadAsStringAsync(), StringComparison.OrdinalIgnoreCase);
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

    private static async Task<(Guid MatchId, string Host, string Guest, Guid ShipId)> CreateShip(HttpClient client)
    {
        var created = await client.PostAsJsonAsync("/api/matches", new CreateMatchRequest("Blue Admiral", "Remove Ship", Rules: TestRules.Invented), JsonOptions);
        var session = await created.Content.ReadFromJsonAsync<MatchCreatedResponse>(JsonOptions);
        Assert.NotNull(session);
        var joined = await client.PostAsJsonAsync("/api/matches/join", new JoinMatchRequest(session.JoinCode, "Red Admiral"), JsonOptions);
        var guest = await joined.Content.ReadFromJsonAsync<MatchJoinedResponse>(JsonOptions);
        Assert.NotNull(guest);
        var fleetResponse = await client.PostAsJsonAsync($"/api/matches/{session.MatchId}/fleets", new CreateFleetRequest(session.ParticipantToken, "Blue Fleet", null), JsonOptions);
        var fleet = await fleetResponse.Content.ReadFromJsonAsync<MatchSnapshotDto>(JsonOptions);
        Assert.NotNull(fleet);
        var fleetId = Assert.Single(fleet.Fleets).Id;
        // Invented fixture values; no game numbers are supplied by this test.
        var shipResponse = await client.PostAsJsonAsync($"/api/fleets/{fleetId}/ships", new CreateShipRequest(session.ParticipantToken, "Vigil", "Test", 0, 0, 1, 1, 0), JsonOptions);
        var ships = await shipResponse.Content.ReadFromJsonAsync<MatchSnapshotDto>(JsonOptions);
        Assert.NotNull(ships);
        var shipId = Assert.Single(ships.Ships).Id;
        var guestFleetResponse = await client.PostAsJsonAsync($"/api/matches/{session.MatchId}/fleets", new CreateFleetRequest(guest.ParticipantToken, "Red Fleet", null), JsonOptions);
        var guestFleets = await guestFleetResponse.Content.ReadFromJsonAsync<MatchSnapshotDto>(JsonOptions);
        Assert.NotNull(guestFleets);
        var guestFleetId = guestFleets.Fleets.Single(fleet => fleet.OwnerParticipantId == guest.ParticipantId).Id;
        await client.PostAsJsonAsync($"/api/fleets/{guestFleetId}/ships", new CreateShipRequest(guest.ParticipantToken, "Valiant", "Test", 0, 0, 1, 1, 0), JsonOptions);
        return (session.MatchId, session.ParticipantToken, guest.ParticipantToken, shipId);
    }
}
